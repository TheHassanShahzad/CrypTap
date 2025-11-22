"""
Network Configuration for Multiple EVM Networks
Defines supported networks and their properties
"""

from typing import Dict, List, Optional
from dataclasses import dataclass


@dataclass
class TokenInfo:
    """Information about a supported token"""
    address: str
    symbol: str
    name: str
    decimals: int
    is_native: bool = False


@dataclass
class NetworkConfig:
    """Configuration for an EVM network"""
    chain_id: int
    name: str
    rpc_url: str
    explorer_url: str
    currency_symbol: str
    is_testnet: bool
    supported_tokens: List[TokenInfo]


# Define supported networks
NETWORKS: Dict[str, NetworkConfig] = {
    "AVES": NetworkConfig(
        chain_id=33333,
        name="Aves Mainnet",
        rpc_url="https://rpc.avescoin.io",
        explorer_url="https://avescan.io",
        currency_symbol="AVS",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="AVS",
                name="AVES",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0x4247D28dF4F1e029AA20ca58Fa7d47819a1916AC",
                symbol="TEST",
                name="TEST",
                decimals=18
            ),
            TokenInfo(
                address="0xdAC17F958D2ee523a2206206994597C13D831ec7",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
            TokenInfo(
                address="0x6B175474E89094C44Da98b954EedeAC495271d0F",
                symbol="DAI",
                name="Dai Stablecoin",
                decimals=18
            ),
        ]
    ),
    # Ethereum Mainnet
    "ethereum": NetworkConfig(
        chain_id=1,
        name="Ethereum Mainnet",
        rpc_url="https://eth.llamarpc.com",
        explorer_url="https://etherscan.io",
        currency_symbol="ETH",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="ETH",
                name="Ethereum",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
                symbol="USDC",
                name="USD Coin",
                decimals=6
            ),
            TokenInfo(
                address="0xdAC17F958D2ee523a2206206994597C13D831ec7",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
            TokenInfo(
                address="0x6B175474E89094C44Da98b954EedeAC495271d0F",
                symbol="DAI",
                name="Dai Stablecoin",
                decimals=18
            ),
        ]
    ),

    # Ethereum Sepolia Testnet
    "sepolia": NetworkConfig(
        chain_id=11155111,
        name="Ethereum Sepolia Testnet",
        rpc_url="https://rpc.sepolia.org",
        explorer_url="https://sepolia.etherscan.io",
        currency_symbol="ETH",
        is_testnet=True,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="ETH",
                name="Ethereum",
                decimals=18,
                is_native=True
            ),
        ]
    ),

    # Polygon Mainnet
    "polygon": NetworkConfig(
        chain_id=137,
        name="Polygon Mainnet",
        rpc_url="https://1rpc.io/matic",
        explorer_url="https://polygonscan.com",
        currency_symbol="MATIC",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="MATIC",
                name="Polygon",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
                symbol="USDC",
                name="USD Coin",
                decimals=6
            ),
            TokenInfo(
                address="0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
            TokenInfo(
                address="0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063",
                symbol="DAI",
                name="Dai Stablecoin",
                decimals=18
            ),
        ]
    ),

    # Polygon Amoy Testnet
    "polygon-amoy": NetworkConfig(
        chain_id=80002,
        name="Polygon Amoy Testnet",
        rpc_url="https://rpc-amoy.polygon.technology",
        explorer_url="https://amoy.polygonscan.com",
        currency_symbol="MATIC",
        is_testnet=True,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="MATIC",
                name="Polygon",
                decimals=18,
                is_native=True
            ),
        ]
    ),

    # BSC Mainnet
    "bsc": NetworkConfig(
        chain_id=56,
        name="BNB Smart Chain Mainnet",
        rpc_url="https://bsc-dataseed.binance.org",
        explorer_url="https://bscscan.com",
        currency_symbol="BNB",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="BNB",
                name="BNB",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
                symbol="USDC",
                name="USD Coin",
                decimals=18
            ),
            TokenInfo(
                address="0x55d398326f99059fF775485246999027B3197955",
                symbol="USDT",
                name="Tether USD",
                decimals=18
            ),
        ]
    ),

    # BSC Testnet
    "bsc-testnet": NetworkConfig(
        chain_id=97,
        name="BNB Smart Chain Testnet",
        rpc_url="https://data-seed-prebsc-1-s1.binance.org:8545",
        explorer_url="https://testnet.bscscan.com",
        currency_symbol="BNB",
        is_testnet=True,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="BNB",
                name="BNB",
                decimals=18,
                is_native=True
            ),
        ]
    ),

    # Arbitrum One
    "arbitrum": NetworkConfig(
        chain_id=42161,
        name="Arbitrum One",
        rpc_url="https://arb1.arbitrum.io/rpc",
        explorer_url="https://arbiscan.io",
        currency_symbol="ETH",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="ETH",
                name="Ethereum",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
                symbol="USDC",
                name="USD Coin",
                decimals=6
            ),
            TokenInfo(
                address="0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
        ]
    ),

    # Optimism
    "optimism": NetworkConfig(
        chain_id=10,
        name="Optimism",
        rpc_url="https://mainnet.optimism.io",
        explorer_url="https://optimistic.etherscan.io",
        currency_symbol="ETH",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="ETH",
                name="Ethereum",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0x7F5c764cBc14f9669B88837ca1490cCa17c31607",
                symbol="USDC",
                name="USD Coin",
                decimals=6
            ),
            TokenInfo(
                address="0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
        ]
    ),

    # Avalanche C-Chain
    "avalanche": NetworkConfig(
        chain_id=43114,
        name="Avalanche C-Chain",
        rpc_url="https://api.avax.network/ext/bc/C/rpc",
        explorer_url="https://snowtrace.io",
        currency_symbol="AVAX",
        is_testnet=False,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="AVAX",
                name="Avalanche",
                decimals=18,
                is_native=True
            ),
            TokenInfo(
                address="0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
                symbol="USDC",
                name="USD Coin",
                decimals=6
            ),
            TokenInfo(
                address="0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",
                symbol="USDT",
                name="Tether USD",
                decimals=6
            ),
        ]
    ),

    # Avescoin Testnet (existing network)
    "avescoin-testnet": NetworkConfig(
        chain_id=42421,
        name="Avescoin Testnet",
        rpc_url="https://rpc.avescoin.io",
        explorer_url="https://explorer.avescoin.io",
        currency_symbol="AVESCOIN",
        is_testnet=True,
        supported_tokens=[
            TokenInfo(
                address="0x0000000000000000000000000000000000000000",
                symbol="AVESCOIN",
                name="Avescoin",
                decimals=18,
                is_native=True
            ),
        ]
    ),
}


def get_network(network_name: str) -> Optional[NetworkConfig]:
    """Get network configuration by name"""
    return NETWORKS.get(network_name)


def get_network_by_chain_id(chain_id: int) -> Optional[NetworkConfig]:
    """Get network configuration by chain ID"""
    for network in NETWORKS.values():
        if network.chain_id == chain_id:
            return network
    return None


def get_token_info(network_name: str, token_address: str) -> Optional[TokenInfo]:
    """Get token info for a specific network and token address"""
    network = get_network(network_name)
    if not network:
        return None

    # Normalize address for comparison
    token_address_lower = token_address.lower()

    for token in network.supported_tokens:
        if token.address.lower() == token_address_lower:
            return token

    return None


def is_native_token(network_name: str, token_address: str) -> bool:
    """Check if a token is the native token for a network"""
    token = get_token_info(network_name, token_address)
    return token.is_native if token else False


def list_all_networks() -> List[Dict]:
    """List all available networks"""
    return [
        {
            "id": network_id,
            "name": config.name,
            "chain_id": config.chain_id,
            "currency": config.currency_symbol,
            "is_testnet": config.is_testnet,
            "explorer": config.explorer_url
        }
        for network_id, config in NETWORKS.items()
    ]


def list_network_tokens(network_name: str) -> List[Dict]:
    """List all supported tokens for a network"""
    network = get_network(network_name)
    if not network:
        return []

    return [
        {
            "address": token.address,
            "symbol": token.symbol,
            "name": token.name,
            "decimals": token.decimals,
            "is_native": token.is_native
        }
        for token in network.supported_tokens
    ]


if __name__ == "__main__":
    print("=== Supported EVM Networks ===\n")

    for network_id, config in NETWORKS.items():
        print(f"Network: {config.name} ({network_id})")
        print(f"  Chain ID: {config.chain_id}")
        print(f"  Currency: {config.currency_symbol}")
        print(f"  Type: {'Testnet' if config.is_testnet else 'Mainnet'}")
        print(f"  Supported Tokens:")
        for token in config.supported_tokens:
            print(f"    - {token.symbol} ({token.name})")
        print()
