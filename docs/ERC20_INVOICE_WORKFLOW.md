# ERC20 Token Invoice Workflow

This document explains how ERC20 token payments (USDC, USDT, DAI, etc.) work in the invoice system using the V3.0 architecture.

## Overview

ERC20 invoices use the `InvoiceERC20.sol` smart contract which accepts token transfers directly (CEX-compatible) and requires backend-triggered distribution. This eliminates the need for token approval while maintaining security.

## V3.0 Architecture Advantages

**Traditional Approach (V2.0):**
1. Customer approves contract to spend tokens
2. Customer calls contract function to transfer
3. Contract distributes immediately
- **Problem**: Requires 2 transactions, doesn't work with CEX withdrawals

**V3.0 CEX-Compatible Approach:**
1. Customer sends tokens directly to contract (1 transaction)
2. Works from exchanges, wallets, any source
3. Backend monitors balance
4. Backend calls distribute() when paid
- **Benefits**: 1 transaction, CEX-compatible, simpler UX

## High-Level Architecture

```mermaid
graph TB
    A[Merchant] -->|1. Creates Intent| B[Backend API]
    B -->|2. Deploys Contract| C[InvoiceERC20.sol]
    B -->|3. Returns Payment URL| A
    A -->|4. Shares URL| D[Customer]
    D -->|5. Opens Payment Page| E[Frontend]
    E -->|6. Connects Wallet| F[MetaMask]
    F -->|7. Sends ERC20 Tokens| C
    C -->|Tokens Held| C
    B -->|8. Monitors Balance| C
    B -->|9. Calls distribute| C
    C -->|10. Forwards 99.5%| G[Merchant Wallet]
    C -->|10. Forwards 0.5%| H[Developer Wallet]
    B -->|11. Sends Webhook| I[Merchant Server]
```

## Detailed Payment Flow

### Phase 1: Intent Creation (Merchant Side)

```mermaid
sequenceDiagram
    participant M as Merchant
    participant API as Flask API
    participant DB as Payment Intents DB
    participant W3 as Web3.py
    participant BC as Blockchain

    M->>API: POST /intents<br/>{amount: 100, token_address: "0xUSDC"}
    API->>API: Validate token on network
    API->>API: Get token info (decimals, symbol)
    API->>API: Generate intent_id
    API->>W3: Prepare contract deployment
    W3->>BC: Deploy InvoiceERC20.sol<br/>(amount, merchant, dev, token)
    BC-->>W3: Contract Address + TX Hash
    W3-->>API: Deployment successful
    API->>DB: Store payment intent<br/>{is_erc20: true}
    API-->>M: {intent_id, contract_address, payment_url}
    M->>M: Share payment_url with customer
```

**Step-by-Step:**

1. **Merchant Request**: Merchant calls API with ERC20 payment details
   ```json
   {
     "amount": 100,
     "network": "polygon",
     "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
     "callback_url": "https://yourserver.com/webhook"
   }
   ```

2. **Token Validation**: Backend validates token
   ```python
   token_info = get_token_info(network_name, token_address)
   if not token_info:
       return error("Token not supported")

   # Token info contains:
   # - symbol: "USDC"
   # - decimals: 6
   # - address: "0x..."
   ```

3. **Amount Conversion**: Convert to token units
   ```python
   # For USDC with 6 decimals:
   # 100 USDC = 100 * 10^6 = 100000000 token units
   invoice_amount = amount * (10 ** token_info.decimals)
   ```

4. **Contract Deployment**: Deploy `InvoiceERC20.sol`
   ```python
   contract = web3.eth.contract(abi=ERC20_ABI, bytecode=BYTECODE)
   tx = contract.constructor(
       invoice_amount,      # 100000000 (for 100 USDC)
       merchant_address,    # 0x...
       developer_address,   # 0x...
       token_address        # 0x... (USDC)
   ).build_transaction({...})
   ```

5. **Intent Storage**: Store with ERC20 flag
   ```json
   {
     "intent_id": "abc123",
     "amount": 100,
     "currency": "USDC",
     "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
     "is_erc20": true,
     "contract_address": "0x...",
     "status": "pending"
   }
   ```

### Phase 2: Customer Payment (Direct Token Transfer)

```mermaid
sequenceDiagram
    participant C as Customer
    participant UI as Payment Page
    participant MM as MetaMask
    participant TK as ERC20 Token Contract
    participant SC as InvoiceERC20.sol

    C->>UI: Opens payment URL
    UI->>SC: Check invoice details
    SC-->>UI: {amount, token, merchant}
    UI->>TK: Get token info (symbol, decimals)
    TK-->>UI: "USDC", 6
    UI->>C: Display: "Send 100 USDC to contract"

    C->>UI: Click "Pay with Wallet"
    UI->>MM: Request wallet connection
    MM-->>UI: Connected

    UI->>MM: Prepare token transfer<br/>token.transfer(contract, amount)
    MM->>C: Confirm transaction
    C->>MM: Approves

    MM->>TK: transfer(invoiceContract, 100 USDC)
    TK->>TK: balanceOf[customer] -= 100
    TK->>TK: balanceOf[invoiceContract] += 100
    TK->>TK: emit Transfer event
    TK-->>MM: Transaction confirmed
    MM-->>UI: Success
    UI->>C: "Payment sent! Distribution pending..."
```

**Step-by-Step:**

1. **Page Load**: Customer opens payment URL
   ```javascript
   // Frontend loads invoice details
   const invoice = await contract.methods.getInvoiceDetails().call();
   const tokenContract = new web3.eth.Contract(ERC20_ABI, tokenAddress);
   const tokenSymbol = await tokenContract.methods.symbol().call();
   ```

2. **Display Payment Info**:
   - Amount: 100 USDC
   - Contract address: 0x...
   - Network: Polygon
   - QR code for mobile/CEX

3. **Wallet Connection**: Customer connects MetaMask
   ```javascript
   const accounts = await window.ethereum.request({
     method: 'eth_requestAccounts'
   });
   ```

4. **Token Transfer Preparation**:
   ```javascript
   // Prepare direct token transfer
   const tokenContract = new web3.eth.Contract(ERC20_ABI, tokenAddress);
   const amountInUnits = amount * Math.pow(10, decimals);

   const tx = await tokenContract.methods.transfer(
     contractAddress,
     amountInUnits.toString()
   ).send({
     from: accounts[0]
   });
   ```

5. **Customer Approval**: MetaMask shows token transfer
   - "Send 100 USDC to 0x..."
   - Gas fee estimate
   - Total cost

6. **Token Transfer**: ERC20 transfer executed
   ```solidity
   // On USDC contract
   function transfer(address to, uint256 amount) external returns (bool) {
       _balances[msg.sender] -= amount;
       _balances[to] += amount;  // Invoice contract receives tokens
       emit Transfer(msg.sender, to, amount);
       return true;
   }
   ```

7. **Confirmation**: Tokens now in invoice contract
   - Invoice contract balance: 100 USDC
   - Awaiting backend distribution

### Phase 3: Backend Monitoring & Distribution

```mermaid
sequenceDiagram
    participant BM as Background Monitor
    participant W3 as Web3.py
    participant SC as InvoiceERC20.sol
    participant TK as ERC20 Token
    participant MW as Merchant Wallet
    participant DW as Developer Wallet
    participant WH as Webhook Server

    loop Every 10 seconds
        BM->>W3: Check ERC20 invoice status
        W3->>SC: checkStatus()
        SC->>TK: balanceOf(this)
        TK-->>SC: 100 USDC
        SC-->>W3: {status: PENDING, balance: 100, invoice: 100}
        W3-->>BM: Balance >= Invoice amount

        alt Needs distribution
            BM->>BM: Prepare distribute() call
            BM->>W3: Send distribute() transaction
            W3->>SC: distribute()

            Note over SC: Distribution logic
            SC->>SC: Check balance >= invoice
            SC->>SC: Calculate 99.5% / 0.5%
            SC->>TK: transfer(developer, 0.5 USDC)
            TK->>DW: 0.5 USDC
            SC->>TK: transfer(merchant, 99.5 USDC)
            TK->>MW: 99.5 USDC
            SC->>SC: status = DISTRIBUTED
            SC->>SC: emit PaymentDistributed

            SC-->>W3: Transaction successful
            W3-->>BM: Distribution complete

            BM->>BM: Sign webhook with HMAC
            BM->>WH: POST /webhook
            WH-->>BM: 200 OK
            BM->>BM: Mark as notified
        end
    end
```

**Step-by-Step:**

1. **Background Monitoring**: Thread runs every 10 seconds
   ```python
   def background_monitor():
       while monitoring_active:
           for intent in pending_intents:
               if intent['is_erc20']:
                   check_and_distribute_erc20(intent)
           time.sleep(MONITORING_INTERVAL)
   ```

2. **Status Check**: Check contract balance
   ```python
   # Call contract to check status
   status, balance, invoice_amount = contract.functions.checkStatus().call()

   # Balance returned in token units (e.g., 100000000 for 100 USDC)
   # Invoice amount also in token units
   ```

3. **Distribution Trigger**: If balance >= invoice amount
   ```python
   if balance >= invoice_amount and status != Status.DISTRIBUTED:
       # Trigger distribution
       needs_distribution = True
   ```

4. **Build Distribution Transaction**:
   ```python
   tx = contract.functions.distribute().build_transaction({
       'from': pos_wallet_address,
       'nonce': web3.eth.get_transaction_count(pos_wallet_address),
       'gas': 150000,
       'gasPrice': web3.eth.gas_price
   })
   ```

5. **Sign and Send**:
   ```python
   signed_tx = web3.eth.account.sign_transaction(tx, private_key)
   tx_hash = web3.eth.send_raw_transaction(signed_tx.rawTransaction)
   receipt = web3.eth.wait_for_transaction_receipt(tx_hash)
   ```

6. **Contract Distribution**: `distribute()` executes
   ```solidity
   function distribute() external onlyMerchantOrDeployer {
       uint256 balance = paymentToken.balanceOf(address(this));
       require(balance >= invoiceAmount, "Insufficient payment");

       // Calculate splits
       uint256 devAmount = (balance * 5) / 1000;  // 0.5%
       uint256 merchantAmount = balance - devAmount;

       // Transfer tokens
       paymentToken.transfer(developer, devAmount);
       paymentToken.transfer(merchant, merchantAmount);

       status = Status.DISTRIBUTED;
       emit PaymentDistributed(...);
   }
   ```

7. **Webhook Notification**:
   ```python
   webhook_data = {
       "event": "payment.confirmed",
       "intent_id": intent_id,
       "amount": 100,
       "currency": "USDC",
       "transaction_hash": distribution_tx_hash
   }

   send_webhook(callback_url, webhook_data)
   ```

## Smart Contract Details

### InvoiceERC20.sol State Variables

```solidity
address payable public merchant;      // 99.5% recipient
address payable public developer;     // 0.5% recipient
address public deployer;              // POS wallet (can distribute)
IERC20 public paymentToken;           // ERC20 token contract
uint256 public invoiceAmount;         // Required payment in token units
Status public status;                 // Current status
uint256 public distributedAt;         // Distribution timestamp
```

### Status Enum

```solidity
enum Status {
    PENDING,      // Waiting for payment
    PAID,         // Exact amount distributed
    OVERPAID,     // More than required distributed
    UNDERPAID,    // Partial payment
    CANCELLED,    // Invoice cancelled
    DISTRIBUTED   // Funds distributed successfully
}
```

### Key Functions

#### `distribute()`
Triggered by backend to distribute tokens.

```solidity
function distribute() external onlyMerchantOrDeployer notCancelled notDistributed {
    uint256 contractBalance = paymentToken.balanceOf(address(this));
    require(contractBalance > 0, "No tokens to distribute");
    require(contractBalance >= invoiceAmount, "Insufficient payment received");

    // Update status
    if (contractBalance == invoiceAmount) {
        status = Status.PAID;
    } else if (contractBalance > invoiceAmount) {
        status = Status.OVERPAID;
    }

    // Calculate distribution
    uint256 devAmount = (contractBalance * 5) / 1000;  // 0.5%
    uint256 merchantAmount = contractBalance - devAmount;

    // Transfer tokens
    bool devSuccess = paymentToken.transfer(developer, devAmount);
    require(devSuccess, "Developer transfer failed");

    bool merchantSuccess = paymentToken.transfer(merchant, merchantAmount);
    require(merchantSuccess, "Merchant transfer failed");

    // Mark as distributed
    status = Status.DISTRIBUTED;
    distributedAt = block.timestamp;

    emit PaymentDistributed(merchant, merchantAmount, developer, devAmount, block.timestamp);
}
```

#### `checkStatus()`
Returns current payment status.

```solidity
function checkStatus() external view returns (Status, uint256, uint256) {
    uint256 balance = paymentToken.balanceOf(address(this));
    return (status, balance, invoiceAmount);
}
```

#### `cancelInvoice()`
Cancel and refund tokens.

```solidity
function cancelInvoice() external onlyMerchantOrDeployer notDistributed {
    uint256 balance = paymentToken.balanceOf(address(this));

    status = Status.CANCELLED;

    if (balance > 0) {
        bool success = paymentToken.transfer(merchant, balance);
        require(success, "Refund failed");
    }

    emit InvoiceCancelled(balance, block.timestamp);
}
```

#### `receive()`
Rejects native currency.

```solidity
receive() external payable {
    revert("This contract only accepts ERC20 tokens. Send tokens directly using token transfer.");
}
```

## Timeline Example

Real-world example with USDC on Polygon:

| Time | Event | Gas Cost |
|------|-------|----------|
| T+0s | Merchant creates intent | ~0.02 MATIC (backend) |
| T+3s | InvoiceERC20 deployed | - |
| T+10s | Customer opens payment page | - |
| T+45s | Customer sends 100 USDC | ~0.002 MATIC |
| T+47s | Token transfer confirmed | - |
| T+50s | Background monitor detects | - |
| T+51s | Backend calls distribute() | ~0.01 MATIC (backend) |
| T+53s | Distribution confirmed | - |
| T+54s | Webhook sent | - |

**Total time**: ~55 seconds from intent to webhook
**Customer cost**: ~0.002 MATIC (~$0.0016 USD)
**Merchant cost**: ~0.03 MATIC (~$0.024 USD)

## CEX Compatibility

### Why It Works with Exchanges

Traditional smart contract payments require:
1. User approves contract: `token.approve(contract, amount)`
2. User calls contract: `contract.deposit(amount)`

**Problem**: Exchanges can't call smart contract functions, only send tokens.

**V3.0 Solution**:
- Customer just sends tokens to contract address
- Works with exchange withdrawal forms
- Backend handles the distribution call

### Exchange Withdrawal Example

**Binance Withdrawal:**
1. User selects "Withdraw USDC"
2. Network: Polygon
3. Address: `0x...` (invoice contract address)
4. Amount: 100 USDC
5. Confirm

**System handles the rest:**
- Tokens arrive at contract
- Backend detects balance
- Backend distributes automatically

### Supported CEX Operations

✅ **Binance**: Direct withdrawal to contract
✅ **Coinbase**: Send to address
✅ **Kraken**: Withdraw to address
✅ **Any exchange**: Standard ERC20 send

## Error Handling

### Common Scenarios

#### 1. Insufficient Payment

```
Customer sends: 50 USDC
Invoice amount: 100 USDC
Status: PENDING

Contract holds 50 USDC
Backend does NOT call distribute()
Customer can send additional 50 USDC
Once balance >= 100, distribution triggers
```

#### 2. Overpayment

```
Customer sends: 150 USDC
Invoice amount: 100 USDC
Status: OVERPAID → DISTRIBUTED

Backend calls distribute()
Merchant receives: 149.25 USDC (99.5% of 150)
Developer receives: 0.75 USDC (0.5% of 150)
```

#### 3. Multiple Small Payments

```
Payment 1: 30 USDC → Balance: 30, No distribution
Payment 2: 40 USDC → Balance: 70, No distribution
Payment 3: 30 USDC → Balance: 100, Distribution triggers!
```

#### 4. Distribution Failure

```
Scenario: Merchant address is a smart contract that rejects tokens

Result: distribute() transaction reverts
Tokens remain in invoice contract
Can be recovered via cancelInvoice()
Merchant must fix receiving address and redeploy
```

### Backend Monitoring Safeguards

```python
def check_and_notify_payment(intent_id):
    try:
        # Check status
        status = manager.check_invoice(contract_address, is_erc20=True)

        if status.get('needs_distribution'):
            try:
                # Attempt distribution
                result = manager.distribute_erc20_payment(contract_address)
                print(f"✅ Distributed: {result['transaction_hash']}")
            except Exception as e:
                # Log error but don't crash
                print(f"❌ Distribution failed: {e}")
                # Will retry on next check (10s later)

    except Exception as e:
        print(f"❌ Status check failed: {e}")
        # Network issue, will retry
```

## Integration Examples

### Frontend: Token Payment UI

```html
<script>
async function payWithERC20(contractAddress, tokenAddress, amount, decimals) {
    // Get token contract
    const tokenContract = new web3.eth.Contract(ERC20_ABI, tokenAddress);

    // Check customer balance
    const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
    const balance = await tokenContract.methods.balanceOf(accounts[0]).call();

    const amountInUnits = BigInt(amount * Math.pow(10, decimals));

    if (BigInt(balance) < amountInUnits) {
        alert('Insufficient token balance');
        return;
    }

    // Send tokens directly to contract
    const tx = await tokenContract.methods.transfer(
        contractAddress,
        amountInUnits.toString()
    ).send({ from: accounts[0] });

    // Show pending status
    showPendingMessage("Tokens sent! Waiting for distribution...");

    // Poll for completion
    pollPaymentStatus(contractAddress);
}

async function pollPaymentStatus(contractAddress) {
    const contract = new web3.eth.Contract(INVOICE_ERC20_ABI, contractAddress);

    const interval = setInterval(async () => {
        const isPaid = await contract.methods.isPaid().call();
        if (isPaid) {
            clearInterval(interval);
            showSuccessMessage("Payment completed!");
        }
    }, 5000);  // Check every 5 seconds
}
</script>
```

### Backend: Distribution Logic

```python
class MultiNetworkInvoiceManager:
    def distribute_erc20_payment(self, contract_address: str):
        """Distribute ERC20 tokens from invoice contract"""

        contract = self.web3.eth.contract(
            address=contract_address,
            abi=self.erc20_invoice_abi
        )

        # Check if distribution needed
        status, balance, invoice_amount = contract.functions.checkStatus().call()

        if status == Status.DISTRIBUTED:
            raise Exception("Already distributed")

        if balance < invoice_amount:
            raise Exception(f"Insufficient balance: {balance} < {invoice_amount}")

        # Build transaction
        tx = contract.functions.distribute().build_transaction({
            'from': self.pos_wallet_address,
            'nonce': self.web3.eth.get_transaction_count(self.pos_wallet_address),
            'gas': 150000,
            'gasPrice': self.web3.eth.gas_price
        })

        # Sign and send
        signed_tx = self.web3.eth.account.sign_transaction(tx, self.pos_private_key)
        tx_hash = self.web3.eth.send_raw_transaction(signed_tx.rawTransaction)

        # Wait for confirmation
        receipt = self.web3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)

        if receipt.status == 0:
            raise Exception("Distribution transaction failed")

        return {
            "transaction_hash": tx_hash.hex(),
            "merchant_amount": (balance * 995) / 1000,
            "developer_amount": (balance * 5) / 1000
        }
```

## Advantages of ERC20 V3.0 Architecture

1. **CEX Compatible**: Works with exchange withdrawals
2. **Simple UX**: Customer just sends tokens (1 transaction)
3. **No Approval**: No separate approve step needed
4. **Secure**: Backend controls distribution timing
5. **Flexible**: Supports partial payments and overpayments
6. **Gas Efficient**: Customer only pays for token transfer

## Limitations

1. **Backend Dependency**: Requires backend to trigger distribution
2. **Distribution Delay**: 10-20 seconds delay while monitoring
3. **Gas Cost**: Merchant pays gas for distribution transaction
4. **Single Token**: Each contract only accepts one specific token

## Best Practices

1. **Monitor Frequently**: 10-second polling is recommended
2. **Handle Retries**: Distribution might fail, implement retry logic
3. **Validate Tokens**: Always verify token contract is legitimate
4. **Test Thoroughly**: Test with testnet tokens before mainnet
5. **Set Alerts**: Monitor for failed distributions
6. **Verify Decimals**: Always use correct token decimals for amounts
7. **Checksum Addresses**: Use checksummed addresses for tokens
8. **Gas Buffer**: Ensure POS wallet always has native currency for gas

## Comparison: Native vs ERC20

| Feature | Native Invoice | ERC20 Invoice |
|---------|---------------|---------------|
| Customer transactions | 1 | 1 |
| Auto-distribution | ✅ Immediate | ⏱️ Backend-triggered |
| CEX compatible | ✅ Yes | ✅ Yes |
| Approval needed | ❌ No | ❌ No (V3.0) |
| Backend dependency | ❌ Minimal | ✅ Required |
| Distribution delay | 0 seconds | 10-20 seconds |
| Gas cost (customer) | Native currency | Native currency (small) |
| Gas cost (merchant) | Native currency | Native currency (distribution) |
| Overpayment handling | ✅ Auto-forwards | ✅ Auto-forwards |
| Partial payment | ✅ Supported | ✅ Supported |

## Migration from V2.0

If upgrading from V2.0 architecture:

**V2.0 Flow:**
```
1. approve(contract, amount)  // Transaction 1
2. depositTokens(amount)       // Transaction 2
3. Auto-distribution
```

**V3.0 Flow:**
```
1. transfer(contract, amount)  // Transaction 1
2. Backend calls distribute()  // Transaction 2 (backend)
```

**Migration steps:**
1. Deploy new V3.0 contracts
2. Update frontend to use direct transfer
3. Add backend monitoring logic
4. Remove approval UI/logic
5. Test with small amounts first
