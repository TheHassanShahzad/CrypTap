"""
Multi-Network Invoice Management System with ERC20 Support
Supports multiple EVM networks and both native currency and ERC20 token payments
"""

import json
import os
from decimal import Decimal
from web3 import Web3
from eth_account import Account
from typing import Dict, Tuple, Optional
from network_config import get_network, get_token_info, is_native_token

# Enable unaudited HD wallet features
Account.enable_unaudited_hdwallet_features()


class MultiNetworkInvoiceManager:
    """Manages invoice creation and tracking across multiple EVM networks"""

    def __init__(self, network_name: str, developer_address: str, private_key: Optional[str] = None):
        """
        Initialize the Multi-Network Invoice Manager

        Args:
            network_name: Network identifier (e.g., 'ethereum', 'polygon', 'bsc')
            developer_address: Address to receive 0.5% developer fee
            private_key: Private key for deploying contracts (optional)
        """
        # Get network configuration
        self.network_config = get_network(network_name)
        if not self.network_config:
            raise ValueError(f"Unsupported network: {network_name}")

        self.network_name = network_name
        self.w3 = Web3(Web3.HTTPProvider(self.network_config.rpc_url))

        if not self.w3.is_connected():
            raise ConnectionError(f"Failed to connect to {self.network_config.name}")
        
        print(f'connected to {self.network_config.name}')
        self.developer_address = Web3.to_checksum_address(developer_address)

        if private_key:
            self.account = Account.from_key(private_key)
        else:
            self.account = None

        # Load V3.0 contract ABIs and bytecode from pre-compiled files
        self.native_contract_interface = self._load_contract_abi('./contract/Invoice.sol')
        self.erc20_contract_interface = self._load_contract_abi('./contract/InvoiceERC20.sol')

        print(f"✓ Connected to {self.network_config.name}")
        print(f"  Chain ID: {self.w3.eth.chain_id}")
        print(f"  Block Number: {self.w3.eth.block_number}")

    def generate_address(self) -> Dict[str, str]:
        """Generate a new EVM address with private key"""
        account = Account.create()

        return {
            "address": account.address,
            "private_key": account.key.hex()
        }

    def _load_contract_abi(self, contract_path: str) -> Dict:
        """
        Load V3.0 contract ABI and bytecode from pre-compiled files

        V3.0 ONLY - No backward compatibility with V2.0 contracts
        Requires pre-compiled .abi and .bin files (compile contracts externally)

        Args:
            contract_path: Path to .sol file (e.g., './contract/Invoice.sol')

        Returns:
            Dictionary with 'abi' and 'bin' keys

        Raises:
            FileNotFoundError: If .abi or .bin files not found
        """
        base_path = contract_path.replace('.sol', '')
        abi_path = f"{base_path}.abi"
        bin_path = f"{base_path}.bin"

        # Check for required files
        if not os.path.exists(abi_path):
            raise FileNotFoundError(
                f"V3.0 ABI file not found: {abi_path}\n\n"
                f"Contract ABIs must be pre-compiled externally.\n"
                f"V3.0 contracts use simplified architecture with 8-value getInvoiceDetails()."
            )

        if not os.path.exists(bin_path):
            raise FileNotFoundError(
                f"V3.0 bytecode file not found: {bin_path}\n\n"
                f"Contract bytecode must be pre-compiled externally.\n"
                f"To deploy new contracts, you need the compiled bytecode."
            )

        print(f"✓ Loading V3.0 contract from {abi_path}")

        # Load ABI
        with open(abi_path, 'r') as f:
            abi = json.load(f)

        # Load bytecode
        with open(bin_path, 'r') as f:
            bytecode = f.read().strip()

        # Basic validation
        if not isinstance(abi, list):
            raise ValueError(f"Invalid ABI format in {abi_path} - expected JSON array")

        if not bytecode.startswith('0x') and len(bytecode) > 0:
            # Add 0x prefix if missing
            bytecode = '0x' + bytecode

        return {
            'abi': abi,
            'bin': bytecode
        }

    def create_invoice(
        self,
        invoice_amount: float,
        token_address: Optional[str] = None,
        merchant_address: Optional[str] = None,
        private_key: Optional[str] = None,
        gas_price_gwei: Optional[float] = None
    ) -> Dict[str, any]:
        """
        Deploy an invoice smart contract

        Args:
            invoice_amount: Invoice amount in token/currency units
            token_address: ERC20 token address (None for native currency)
            merchant_address: Address that will RECEIVE payments
                             If None, uses the address from private_key
            private_key: Private key to deploy contract (pays gas fees)
            gas_price_gwei: Custom gas price

        Returns:
            Dictionary with deployment details
        """
        # Setup account for deployment
        if private_key:
            account = Account.from_key(private_key)
        elif self.account:
            account = self.account
        else:
            raise ValueError("No private key provided")

        # Determine merchant address
        if merchant_address:
            merchant_addr = Web3.to_checksum_address(merchant_address)
        else:
            merchant_addr = account.address

        # Check deployer balance
        balance = self.w3.eth.get_balance(account.address)
        balance_eth = self.w3.from_wei(balance, 'ether')

        if balance == 0:
            raise ValueError(
                f"Deployer account {account.address} has 0 balance. "
                f"Please fund this address with {self.network_config.currency_symbol} for gas fees."
            )

        # Determine if this is a native or ERC20 payment
        is_native = token_address is None or token_address == "0x0000000000000000000000000000000000000000"

        if is_native:
            return self._create_native_invoice(
                invoice_amount,
                merchant_addr,
                account,
                gas_price_gwei
            )
        else:
            return self._create_erc20_invoice(
                invoice_amount,
                token_address,
                merchant_addr,
                account,
                gas_price_gwei
            )

    def _create_native_invoice(
        self,
        invoice_amount: float,
        merchant_addr: str,
        account: Account,
        gas_price_gwei: Optional[float]
    ) -> Dict[str, any]:
        """Create invoice for native currency payments"""
        # Convert to Wei
        invoice_amount_wei = self.w3.to_wei(invoice_amount, 'ether')

        # Create contract instance
        Invoice = self.w3.eth.contract(
            abi=self.native_contract_interface['abi'],
            bytecode=self.native_contract_interface['bin']
        )

        # Prepare transaction
        nonce = self.w3.eth.get_transaction_count(account.address)
        gas_price = self.w3.to_wei(gas_price_gwei, 'gwei') if gas_price_gwei else self.w3.eth.gas_price

        # Check deployer balance
        deployer_balance = self.w3.eth.get_balance(account.address)
        gas_price_gwei_display = self.w3.from_wei(gas_price, 'gwei')
        balance_display = self.w3.from_wei(deployer_balance, 'ether')

        print(f"\n💰 Deployer Wallet Check:")
        print(f"   Address: {account.address}")
        print(f"   Balance: {balance_display} {self.network_config.currency_symbol}")
        print(f"   Gas Price: {gas_price_gwei_display} gwei")

        # Warn if balance is low
        estimated_gas_cost = self.w3.from_wei(gas_price * 1000000, 'ether')  # Rough estimate: 1M gas
        if deployer_balance < (gas_price * 500000):  # Minimum 500k gas worth
            print(f"\n⚠️  WARNING: Low balance!")
            print(f"   You have: {balance_display} {self.network_config.currency_symbol}")
            print(f"   Estimated need: ~{estimated_gas_cost} {self.network_config.currency_symbol}")
            print(f"\n   💡 Solution: Send {self.network_config.currency_symbol} to {account.address}")
            raise ValueError(f"Insufficient balance for gas. Address {account.address} has {balance_display} {self.network_config.currency_symbol} but needs ~{estimated_gas_cost} {self.network_config.currency_symbol}. Please fund this wallet.")

        # Build constructor transaction WITH explicit gas to avoid auto-estimation
        # This prevents the "insufficient funds for gas * price + value" error
        construct_txn = Invoice.constructor(
            invoice_amount_wei,
            Web3.to_checksum_address(merchant_addr),
            self.developer_address
        ).build_transaction({
            'from': account.address,
            'nonce': nonce,
            'gasPrice': gas_price,
            'gas': 600000,  # Explicit gas limit to prevent auto-estimation during build
            'value': 0  # Explicitly set value to 0 (deployment should NOT send ETH)
        })

        print(f"📝 Transaction prepared:")
        print(f"   Gas limit: 600000")
        print(f"   Value: 0 (deployment only, no ETH sent)")
        print(f"   Estimated cost: {self.w3.from_wei(gas_price * 600000, 'ether')} {self.network_config.currency_symbol}")

        # Now try to get a better gas estimate
        try:
            estimated_gas = self.w3.eth.estimate_gas(construct_txn)
            if estimated_gas > 0 and estimated_gas < 600000:
                gas_limit = int(estimated_gas * 1.2)
                print(f"   ✅ Refined estimate: {gas_limit} gas")
            else:
                gas_limit = 600000
                print(f"   ⚠️  Using default: {gas_limit} gas")
        except Exception as e:
            print(f"   ⚠️ Gas estimation failed: {str(e)[:100]}")
            gas_limit = 600000
            print(f"   Using fallback: {gas_limit} gas")

        print(f"🚀 Deploying Native Currency Invoice...")
        print(f"   Network: {self.network_config.name}")
        print(f"   Currency: {self.network_config.currency_symbol}")
        print(f"   Amount: {invoice_amount} {self.network_config.currency_symbol}")
        print(f"   Merchant: {merchant_addr}")

        # Build final transaction
        construct_txn = Invoice.constructor(
            invoice_amount_wei,
            Web3.to_checksum_address(merchant_addr),
            self.developer_address
        ).build_transaction({
            'from': account.address,
            'nonce': nonce,
            'gas': gas_limit,
            'gasPrice': gas_price
        })

        # Sign and send transaction
        signed_txn = self.w3.eth.account.sign_transaction(construct_txn, private_key=account.key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.raw_transaction)

        print(f"⛓️  Waiting for transaction... TX: {tx_hash.hex()}")
        tx_receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        print(f"✅ Contract deployed at: {tx_receipt['contractAddress']}")

        return {
            "contract_address": tx_receipt['contractAddress'],
            "transaction_hash": tx_hash.hex(),
            "network": self.network_name,
            "chain_id": self.network_config.chain_id,
            "invoice_amount": invoice_amount,
            "invoice_amount_wei": invoice_amount_wei,
            "currency": self.network_config.currency_symbol,
            "token_address": None,
            "is_native": True,
            "deployer_address": account.address,
            "merchant_address": merchant_addr,
            "developer_address": self.developer_address,
            "gas_used": tx_receipt['gasUsed'],
            "gas_limit": gas_limit,
            "gas_price_gwei": self.w3.from_wei(gas_price, 'gwei'),
            "block_number": tx_receipt['blockNumber'],
            "explorer_url": f"{self.network_config.explorer_url}/tx/{tx_hash.hex()}"
        }

    def _create_erc20_invoice(
        self,
        invoice_amount: float,
        token_address: str,
        merchant_addr: str,
        account: Account,
        gas_price_gwei: Optional[float]
    ) -> Dict[str, any]:
        """Create invoice for ERC20 token payments"""
        token_address = Web3.to_checksum_address(token_address)

        # Get token info
        token_info = get_token_info(self.network_name, token_address)
        if not token_info:
            # Try to get token info from contract
            token_contract = self.w3.eth.contract(
                address=token_address,
                abi=[
                    {"constant": True, "inputs": [], "name": "decimals", "outputs": [{"name": "", "type": "uint8"}], "type": "function"},
                    {"constant": True, "inputs": [], "name": "symbol", "outputs": [{"name": "", "type": "string"}], "type": "function"},
                ]
            )
            try:
                decimals = token_contract.functions.decimals().call()
                symbol = token_contract.functions.symbol().call()
            except:
                raise ValueError(f"Invalid ERC20 token address or token not supported on {self.network_name}")
        else:
            decimals = token_info.decimals
            symbol = token_info.symbol

        # Convert amount to token units with precise Decimal arithmetic
        invoice_amount_units = int(Decimal(str(invoice_amount)) * Decimal(10 ** decimals))

        # Create contract instance
        InvoiceERC20 = self.w3.eth.contract(
            abi=self.erc20_contract_interface['abi'],
            bytecode=self.erc20_contract_interface['bin']
        )

        # Prepare transaction
        nonce = self.w3.eth.get_transaction_count(account.address)
        gas_price = self.w3.to_wei(gas_price_gwei, 'gwei') if gas_price_gwei else self.w3.eth.gas_price

        # Check deployer balance
        deployer_balance = self.w3.eth.get_balance(account.address)
        gas_price_gwei_display = self.w3.from_wei(gas_price, 'gwei')
        balance_display = self.w3.from_wei(deployer_balance, 'ether')

        print(f"\n💰 Deployer Wallet Check (ERC20):")
        print(f"   Address: {account.address}")
        print(f"   Balance: {balance_display} {self.network_config.currency_symbol}")
        print(f"   Gas Price: {gas_price_gwei_display} gwei")
        print(f"   Token: {symbol} ({token_address})")

        # Warn if balance is low (ERC20 deployments need MORE gas)
        estimated_gas_cost = self.w3.from_wei(gas_price * 1500000, 'ether')  # UPDATED
        if deployer_balance < (gas_price * 1000000):  # UPDATED: Minimum 1M gas worth
            print(f"\n⚠️  WARNING: Low balance!")
            print(f"   You have: {balance_display} {self.network_config.currency_symbol}")
            print(f"   Estimated need: ~{estimated_gas_cost} {self.network_config.currency_symbol}")
            print(f"\n   💡 Solution: Send {self.network_config.currency_symbol} to {account.address}")
            raise ValueError(f"Insufficient balance for gas. Address {account.address} has {balance_display} {self.network_config.currency_symbol} but needs ~{estimated_gas_cost} {self.network_config.currency_symbol}. Please fund this wallet.")

        # Build constructor transaction WITH HIGHER gas limit
        construct_txn = InvoiceERC20.constructor(
            invoice_amount_units,
            Web3.to_checksum_address(merchant_addr),
            self.developer_address,
            token_address
        ).build_transaction({
            'from': account.address,
            'nonce': nonce,
            'gasPrice': gas_price,
            'gas': 1500000,  # ← INCREASED from 800000 for PUSH0-less chains
            'value': 0
        })

        print(f"📝 ERC20 Transaction prepared:")
        print(f"   Gas limit: 1,500,000")  # UPDATED
        print(f"   Value: 0 (ERC20 deployment, no ETH sent)")
        print(f"   Estimated cost: {self.w3.from_wei(gas_price * 1500000, 'ether')} {self.network_config.currency_symbol}")

        # Try to get better estimate
        try:
            estimated_gas = self.w3.eth.estimate_gas(construct_txn)
            if estimated_gas > 0 and estimated_gas < 1500000:  # UPDATED
                gas_limit = int(estimated_gas * 1.2)
                print(f"   ✅ Refined estimate: {gas_limit} gas")
            else:
                gas_limit = 1500000  # ← UPDATED from 800000
                print(f"   ⚠️  Using default: {gas_limit} gas")
        except Exception as e:
            print(f"   ⚠️ Gas estimation failed: {str(e)[:100]}")
            gas_limit = 1500000  # ← UPDATED from 800000
            print(f"   Using fallback: {gas_limit} gas")

        print(f"🚀 Deploying ERC20 Token Invoice...")
        print(f"   Network: {self.network_config.name}")
        print(f"   Token: {symbol}")
        print(f"   Amount: {invoice_amount} {symbol}")
        print(f"   Token Address: {token_address}")
        print(f"   Merchant: {merchant_addr}")

        # Build final transaction
        construct_txn = InvoiceERC20.constructor(
            invoice_amount_units,
            Web3.to_checksum_address(merchant_addr),
            self.developer_address,
            token_address
        ).build_transaction({
            'from': account.address,
            'nonce': nonce,
            'gas': gas_limit,
            'gasPrice': gas_price
        })

        # Sign and send transaction
        signed_txn = self.w3.eth.account.sign_transaction(construct_txn, private_key=account.key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.raw_transaction)

        print(f"⛓️  Waiting for transaction... TX: {tx_hash.hex()}")
        tx_receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        # ← NEW: Check if deployment failed
        if tx_receipt['status'] == 0:
            gas_used = tx_receipt['gasUsed']
            print(f"\n❌ CONTRACT DEPLOYMENT FAILED!")
            print(f"   TX: {tx_hash.hex()}")
            print(f"   Gas Used: {gas_used:,} / {gas_limit:,}")
            
            if gas_used >= gas_limit * 0.95:
                reason = "OUT OF GAS - Increase gas limit to 2,000,000"
            else:
                reason = "CONSTRUCTOR REVERTED - Check token address exists on network"
            
            raise Exception(
                f"ERC20 deployment failed: {reason}\n"
                f"TX: {self.network_config.explorer_url}/tx/{tx_hash.hex()}\n"
                f"Solutions:\n"
                f"1. Recompile with Solidity 0.8.19 + paris EVM\n"
                f"2. Verify token exists on {self.network_name}\n"
                f"3. Increase gas limit further"
            )

        print(f"✅ Contract deployed at: {tx_receipt['contractAddress']}")

        return {
            "contract_address": tx_receipt['contractAddress'],
            "transaction_hash": tx_hash.hex(),
            "network": self.network_name,
            "chain_id": self.network_config.chain_id,
            "invoice_amount": invoice_amount,
            "invoice_amount_units": invoice_amount_units,
            "currency": symbol,
            "token_address": token_address,
            "token_decimals": decimals,
            "is_native": False,
            "deployer_address": account.address,
            "merchant_address": merchant_addr,
            "developer_address": self.developer_address,
            "gas_used": tx_receipt['gasUsed'],
            "gas_limit": gas_limit,
            "gas_price_gwei": self.w3.from_wei(gas_price, 'gwei'),
            "block_number": tx_receipt['blockNumber'],
            "explorer_url": f"{self.network_config.explorer_url}/tx/{tx_hash.hex()}"
        }


    def _check_native_invoice(self, contract_address: str, status_map: dict) -> Dict[str, any]:
        """
        Check native currency invoice contract (internal method)
        
        Native contracts return 6 values from getInvoiceDetails():
        merchant, developer, invoiceAmount, amountReceived, status, balance
        """
        contract = self.w3.eth.contract(
            address=contract_address,
            abi=self.native_contract_interface['abi']
        )

        # Get invoice details (6 values for Native)
        details = contract.functions.getInvoiceDetails().call()
        is_paid = contract.functions.isPaid().call()
        
        # Unpack Native structure
        merchant, developer, invoice_amount, amount_received, status, balance = details

        return {
            "contract_address": contract_address,
            "network": self.network_name,
            "network_rpc": self.network_config.rpc_url,
            "chain_id": self.network_config.chain_id,
            "explorer_url": self.network_config.explorer_url,
            "is_erc20": False,
            "currency": self.network_config.currency_symbol,
            "merchant_address": merchant,
            "developer_address": developer,
            "invoice_amount_wei": invoice_amount,
            "invoice_amount": float(self.w3.from_wei(invoice_amount, 'ether')),
            "amount_received_wei": amount_received,
            "amount_received": float(self.w3.from_wei(amount_received, 'ether')),
            "status": status_map[status],
            "is_paid": is_paid,
            "contract_balance_wei": balance,
            "contract_balance": float(self.w3.from_wei(balance, 'ether')),
            "amount_remaining_wei": max(0, invoice_amount - amount_received),
            "amount_remaining": float(self.w3.from_wei(max(0, invoice_amount - amount_received), 'ether'))
        }


    def check_invoice(self, contract_address: str, is_erc20: bool = False) -> Dict[str, any]:
        """
        Check the status and details of an invoice
        
        V3.0 with AUTO-DETECTION: If expected type fails, tries the other type
        """
        contract_address = Web3.to_checksum_address(contract_address)

        status_map = {
            0: "PENDING",
            1: "PAID",
            2: "OVERPAID",
            3: "UNDERPAID",
            4: "CANCELLED",
            5: "DISTRIBUTED"
        }

        # Try the expected type first
        try:
            if is_erc20:
                return self._check_erc20_invoice(contract_address, status_map)
            else:
                return self._check_native_invoice(contract_address, status_map)
        except Exception as first_error:
            # If expected type fails, try the OTHER type (auto-detection)
            print(f"\n⚠️  Expected {'ERC20' if is_erc20 else 'Native'} contract check failed")
            print(f"    Trying {'Native' if is_erc20 else 'ERC20'} contract instead...")
            
            try:
                if is_erc20:
                    # Expected ERC20, but try Native
                    result = self._check_native_invoice(contract_address, status_map)
                    print(f"\n✅ AUTO-DETECTION: Contract is actually NATIVE currency, not ERC20!")
                    return result
                else:
                    # Expected Native, but try ERC20
                    result = self._check_erc20_invoice(contract_address, status_map)
                    print(f"\n✅ AUTO-DETECTION: Contract is actually ERC20 token, not Native!")
                    return result
            except Exception as second_error:
                # Both failed - contract is not deployed or wrong network
                raise Exception(
                    f"Failed to check invoice at {contract_address}:\n"
                    f"Network: {self.network_name} (Chain ID: {self.network_config.chain_id})\n"
                    f"RPC: {self.network_config.rpc_url}\n\n"
                    f"Tried as {'ERC20' if is_erc20 else 'Native'}: {str(first_error)[:150]}\n"
                    f"Tried as {'Native' if is_erc20 else 'ERC20'}: {str(second_error)[:150]}\n\n"
                    f"Possible causes:\n"
                    f"1. Contract not deployed on this network\n"
                    f"2. Wrong network - contract was deployed elsewhere\n"
                    f"3. Contract is not a V3.0 Invoice contract"
                )

    def _check_erc20_invoice(self, contract_address: str, status_map: dict) -> Dict[str, any]:
        """Check ERC20 invoice contract"""
        contract = self.w3.eth.contract(
            address=contract_address,
            abi=self.erc20_contract_interface['abi']
        )

        details = contract.functions.getInvoiceDetails().call()
        is_paid = contract.functions.isPaid().call()
        merchant, developer, deployer, token_addr, invoice_amount, balance, status, distributed_at = details

        token_info = contract.functions.getTokenInfo().call()
        token_address, token_symbol, token_decimals = token_info

        return {
            "contract_address": contract_address,
            "network": self.network_name,
            "chain_id": self.network_config.chain_id,
            "is_erc20": True,
            "token_address": token_address,
            "currency": token_symbol,
            "decimals": token_decimals,
            "merchant_address": merchant,
            "developer_address": developer,
            "invoice_amount": invoice_amount / (10 ** token_decimals),
            "contract_balance": balance / (10 ** token_decimals),
            "status": status_map.get(status, f"UNKNOWN({status})"),
            "is_paid": is_paid,
            "needs_distribution": balance >= invoice_amount and status not in [4, 5]
        }


    def _check_native_invoice(self, contract_address: str, status_map: dict) -> Dict[str, any]:
        """Check native currency invoice contract"""
        contract = self.w3.eth.contract(
            address=contract_address,
            abi=self.native_contract_interface['abi']
        )

        details = contract.functions.getInvoiceDetails().call()
        is_paid = contract.functions.isPaid().call()
        merchant, developer, invoice_amount, amount_received, status, balance = details

        return {
            "contract_address": contract_address,
            "network": self.network_name,
            "chain_id": self.network_config.chain_id,
            "is_erc20": False,
            "currency": self.network_config.currency_symbol,
            "merchant_address": merchant,
            "developer_address": developer,
            "invoice_amount": float(self.w3.from_wei(invoice_amount, 'ether')),
            "amount_received": float(self.w3.from_wei(amount_received, 'ether')),
            "status": status_map[status],
            "is_paid": is_paid,
            "contract_balance": float(self.w3.from_wei(balance, 'ether'))
        }

    # USAGE NOTES:
    # 
    # 1. Replace the existing check_invoice() method in invoice_manager_multi.py with the version above
    # 2. Add the two helper methods _check_erc20_invoice() and _check_native_invoice() to the class
    # 3. That's it! The auto-detection will handle contract type mismatches automatically
    #
    # When a mismatch is detected, you'll see:
    # 
    #   ⚠️  Expected ERC20 contract check failed
    #   Trying Native contract instead...
    #   ✅ AUTO-DETECTION: Contract is actually NATIVE currency, not ERC20!
    #   💡 Intent metadata has wrong is_erc20 value - update to False
    #
    # The payment monitoring will continue working, but you should fix the intent metadata
    # to prevent the warning from appearing on every check.
    def distribute_erc20_payment(
        self,
        contract_address: str,
        private_key: Optional[str] = None,
        gas_price_gwei: Optional[float] = None
    ) -> Dict[str, any]:
        """
        Distribute ERC20 tokens from invoice contract to merchant and developer

        V3.0 Architecture:
        - Users send tokens directly to contract
        - Backend (POS wallet) calls distribute() to forward funds
        - This function is called by the monitoring service when payment is detected

        Args:
            contract_address: The invoice contract address
            private_key: Private key to sign transaction (uses POS_PRIVATE_KEY from env if not provided)
            gas_price_gwei: Custom gas price

        Returns:
            Dictionary with distribution transaction details
        """
        contract_address = Web3.to_checksum_address(contract_address)

        # Setup account
        if private_key:
            account = Account.from_key(private_key)
        elif self.account:
            account = self.account
        else:
            raise ValueError("No private key provided for distribution")

        print(f"\n💰 ERC20 Payment Distribution")
        print(f"   Contract: {contract_address}")
        print(f"   Distributor (POS wallet): {account.address}")

        # Get contract instance
        contract = self.w3.eth.contract(
            address=contract_address,
            abi=self.erc20_contract_interface['abi']
        )

        # Check current status
        status_data = contract.functions.checkStatus().call()
        status, balance, invoice_amount = status_data

        # Get token info for display
        token_info = contract.functions.getTokenInfo().call()
        token_address, token_symbol, token_decimals = token_info

        balance_formatted = balance / (10 ** token_decimals)
        invoice_formatted = invoice_amount / (10 ** token_decimals)

        print(f"   Token: {token_symbol} ({token_address})")
        print(f"   Contract Balance: {balance_formatted} {token_symbol}")
        print(f"   Invoice Amount: {invoice_formatted} {token_symbol}")
        print(f"   Status: {status}")

        # Validate
        if balance < invoice_amount:
            raise ValueError(
                f"Insufficient balance for distribution. "
                f"Balance: {balance_formatted} {token_symbol}, "
                f"Required: {invoice_formatted} {token_symbol}"
            )

        if status in [4, 5]:  # CANCELLED or DISTRIBUTED
            status_names = ["PENDING", "PAID", "OVERPAID", "UNDERPAID", "CANCELLED", "DISTRIBUTED"]
            raise ValueError(f"Cannot distribute: invoice is {status_names[status]}")

        print(f"\n✅ Ready to distribute!")

        # Calculate distribution
        dev_amount = (balance * 5) // 1000  # 0.5%
        merchant_amount = balance - dev_amount

        dev_amount_formatted = dev_amount / (10 ** token_decimals)
        merchant_amount_formatted = merchant_amount / (10 ** token_decimals)

        print(f"   → Merchant: {merchant_amount_formatted} {token_symbol} (99.5%)")
        print(f"   → Developer: {dev_amount_formatted} {token_symbol} (0.5%)")

        # Prepare transaction
        nonce = self.w3.eth.get_transaction_count(account.address)
        gas_price = self.w3.to_wei(gas_price_gwei, 'gwei') if gas_price_gwei else self.w3.eth.gas_price

        # Check POS wallet has enough gas
        deployer_balance = self.w3.eth.get_balance(account.address)
        gas_price_gwei_display = self.w3.from_wei(gas_price, 'gwei')
        balance_display = self.w3.from_wei(deployer_balance, 'ether')

        print(f"\n⛽ Gas Check:")
        print(f"   POS Wallet Balance: {balance_display} {self.network_config.currency_symbol}")
        print(f"   Gas Price: {gas_price_gwei_display} gwei")

        if deployer_balance < (gas_price * 200000):  # Estimate 200k gas for distribute()
            estimated_cost = self.w3.from_wei(gas_price * 200000, 'ether')
            print(f"\n⚠️  WARNING: Low gas balance!")
            print(f"   Estimated cost: ~{estimated_cost} {self.network_config.currency_symbol}")
            raise ValueError(
                f"Insufficient gas in POS wallet. "
                f"Address {account.address} has {balance_display} {self.network_config.currency_symbol} "
                f"but needs ~{estimated_cost} {self.network_config.currency_symbol} for distribution."
            )

        # Build transaction
        distribute_txn = contract.functions.distribute().build_transaction({
            'from': account.address,
            'nonce': nonce,
            'gasPrice': gas_price,
            'gas': 300000  # Distribute: 2 token transfers + state updates
        })

        # Estimate gas for better accuracy
        try:
            estimated_gas = self.w3.eth.estimate_gas(distribute_txn)
            gas_limit = int(estimated_gas * 1.3)  # 30% buffer
            distribute_txn['gas'] = gas_limit
            print(f"   Estimated gas: {gas_limit}")
        except Exception as e:
            print(f"   ⚠️ Gas estimation failed: {str(e)[:100]}")
            print(f"   Using default: 300000 gas")

        print(f"\n🚀 Calling distribute() on contract...")

        # Sign and send transaction
        signed_txn = account.sign_transaction(distribute_txn)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.raw_transaction)

        print(f"   TX Hash: {tx_hash.hex()}")
        print(f"   Waiting for confirmation...")

        # Wait for receipt
        tx_receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash, timeout=300)

        if tx_receipt['status'] == 0:
            print(f"\n❌ Distribution FAILED!")
            raise Exception(f"Distribution transaction reverted. TX: {tx_hash.hex()}")

        # Calculate actual gas cost
        gas_used = tx_receipt['gasUsed']
        gas_cost = self.w3.from_wei(gas_used * gas_price, 'ether')

        print(f"\n✅ Distribution SUCCESSFUL!")
        print(f"   Block: {tx_receipt['blockNumber']}")
        print(f"   Gas Used: {gas_used:,}")
        print(f"   Gas Cost: {gas_cost} {self.network_config.currency_symbol}")
        print(f"   Merchant received: {merchant_amount_formatted} {token_symbol}")
        print(f"   Developer received: {dev_amount_formatted} {token_symbol}")

        return {
            "success": True,
            "transaction_hash": tx_hash.hex(),
            "block_number": tx_receipt['blockNumber'],
            "gas_used": gas_used,
            "gas_cost": float(gas_cost),
            "gas_cost_currency": self.network_config.currency_symbol,
            "merchant_amount": merchant_amount_formatted,
            "developer_amount": dev_amount_formatted,
            "token_symbol": token_symbol,
            "contract_address": contract_address,
            "network": self.network_name
        }


if __name__ == "__main__":
    from network_config import list_all_networks, list_network_tokens

    print("=== Multi-Network Invoice Manager with ERC20 Support ===\n")

    # List all supported networks
    print("Supported Networks:")
    for network in list_all_networks():
        print(f"  - {network['name']} ({network['id']})")
        print(f"    Chain ID: {network['chain_id']}")
        print(f"    Currency: {network['currency']}")
        tokens = list_network_tokens(network['id'])
        if len(tokens) > 1:
            print(f"    Tokens: {', '.join([t['symbol'] for t in tokens if not t['is_native']])}")
        print()

    print("\nExample usage:\n")
    print("# Native currency payment")
    print("manager = MultiNetworkInvoiceManager('polygon', DEVELOPER_ADDRESS, PRIVATE_KEY)")
    print("invoice = manager.create_invoice(invoice_amount=0.1, merchant_address=MERCHANT_ADDRESS)")
    print()
    print("# ERC20 token payment (USDC)")
    print("manager = MultiNetworkInvoiceManager('polygon', DEVELOPER_ADDRESS, PRIVATE_KEY)")
    print("usdc_address = '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174'")
    print("invoice = manager.create_invoice(")
    print("    invoice_amount=100,  # 100 USDC")
    print("    token_address=usdc_address,")
    print("    merchant_address=MERCHANT_ADDRESS")
    print(")")
