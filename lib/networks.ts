// Network Configuration for Multiple EVM Networks
// Converted from Python network_config.py

import { NetworkConfig, TokenInfo } from '@/types';

// Define supported networks
export const NETWORKS: Record<string, NetworkConfig> = {
  AVES: {
    id: 'AVES',
    name: 'Aves Mainnet',
    chainId: 33333,
    rpcUrl: 'https://rpc.avescoin.io',
    explorerUrl: 'https://avescan.io',
    currencySymbol: 'AVS',
    isTestnet: false,
  },
  ethereum: {
    id: 'ethereum',
    name: 'Ethereum Mainnet',
    chainId: 1,
    rpcUrl: 'https://eth.llamarpc.com',
    explorerUrl: 'https://etherscan.io',
    currencySymbol: 'ETH',
    isTestnet: false,
  },
  sepolia: {
    id: 'sepolia',
    name: 'Ethereum Sepolia Testnet',
    chainId: 11155111,
    rpcUrl: 'https://rpc.sepolia.org',
    explorerUrl: 'https://sepolia.etherscan.io',
    currencySymbol: 'ETH',
    isTestnet: true,
  },
  'polygon': {
    id: 'polygon',
    name: 'Polygon Mainnet',
    chainId: 137,
    rpcUrl: 'https://1rpc.io/matic',
    explorerUrl: 'https://polygonscan.com',
    currencySymbol: 'MATIC',
    isTestnet: false,
  },
  'polygon-amoy': {
    id: 'polygon-amoy',
    name: 'Polygon Amoy Testnet',
    chainId: 80002,
    rpcUrl: 'https://rpc-amoy.polygon.technology',
    explorerUrl: 'https://amoy.polygonscan.com',
    currencySymbol: 'MATIC',
    isTestnet: true,
  },
  bsc: {
    id: 'bsc',
    name: 'BNB Smart Chain Mainnet',
    chainId: 56,
    rpcUrl: 'https://bsc-dataseed.binance.org',
    explorerUrl: 'https://bscscan.com',
    currencySymbol: 'BNB',
    isTestnet: false,
  },
  'bsc-testnet': {
    id: 'bsc-testnet',
    name: 'BNB Smart Chain Testnet',
    chainId: 97,
    rpcUrl: 'https://data-seed-prebsc-1-s1.binance.org:8545',
    explorerUrl: 'https://testnet.bscscan.com',
    currencySymbol: 'BNB',
    isTestnet: true,
  },
  arbitrum: {
    id: 'arbitrum',
    name: 'Arbitrum One',
    chainId: 42161,
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    explorerUrl: 'https://arbiscan.io',
    currencySymbol: 'ETH',
    isTestnet: false,
  },
  optimism: {
    id: 'optimism',
    name: 'Optimism',
    chainId: 10,
    rpcUrl: 'https://mainnet.optimism.io',
    explorerUrl: 'https://optimistic.etherscan.io',
    currencySymbol: 'ETH',
    isTestnet: false,
  },
  avalanche: {
    id: 'avalanche',
    name: 'Avalanche C-Chain',
    chainId: 43114,
    rpcUrl: 'https://api.avax.network/ext/bc/C/rpc',
    explorerUrl: 'https://snowtrace.io',
    currencySymbol: 'AVAX',
    isTestnet: false,
  },
};

// Supported tokens by network
export const NETWORK_TOKENS: Record<string, TokenInfo[]> = {
  AVES: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'AVS',
      name: 'AVES',
      decimals: 18,
    },
    {
      address: '0x4247D28dF4F1e029AA20ca58Fa7d47819a1916AC',
      symbol: 'TEST',
      name: 'TEST',
      decimals: 18,
    },
    {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
    {
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
      symbol: 'DAI',
      name: 'Dai Stablecoin',
      decimals: 18,
    },
  ],
  ethereum: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
    },
    {
      address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
    {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
    {
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
      symbol: 'DAI',
      name: 'Dai Stablecoin',
      decimals: 18,
    },
  ],
  sepolia: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
    },
  ],
  polygon: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'MATIC',
      name: 'Polygon',
      decimals: 18,
    },
    {
      address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
    {
      address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
    {
      address: '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063',
      symbol: 'DAI',
      name: 'Dai Stablecoin',
      decimals: 18,
    },
  ],
  'polygon-amoy': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'MATIC',
      name: 'Polygon',
      decimals: 18,
    },
  ],
  bsc: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'BNB',
      name: 'BNB',
      decimals: 18,
    },
    {
      address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 18,
    },
    {
      address: '0x55d398326f99059fF775485246999027B3197955',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 18,
    },
  ],
  'bsc-testnet': [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'BNB',
      name: 'BNB',
      decimals: 18,
    },
  ],
  arbitrum: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
    },
    {
      address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
    {
      address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
  ],
  optimism: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ethereum',
      decimals: 18,
    },
    {
      address: '0x7F5c764cBc14f9669B88837ca1490cCa17c31607',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
    {
      address: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
  ],
  avalanche: [
    {
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'AVAX',
      name: 'Avalanche',
      decimals: 18,
    },
    {
      address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
    {
      address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
    },
  ],
};

// Helper functions
export function getNetwork(networkId: string): NetworkConfig | undefined {
  return NETWORKS[networkId];
}

export function getNetworkByChainId(chainId: number): NetworkConfig | undefined {
  return Object.values(NETWORKS).find((network) => network.chainId === chainId);
}

export function getTokenInfo(networkId: string, tokenAddress: string): TokenInfo | undefined {
  const tokens = NETWORK_TOKENS[networkId];
  if (!tokens) return undefined;

  const normalizedAddress = tokenAddress.toLowerCase();
  return tokens.find((token) => token.address.toLowerCase() === normalizedAddress);
}

export function isNativeToken(tokenAddress: string): boolean {
  return tokenAddress.toLowerCase() === '0x0000000000000000000000000000000000000000';
}

export function listAllNetworks() {
  return Object.values(NETWORKS).map((network) => ({
    id: network.id,
    name: network.name,
    chainId: network.chainId,
    currency: network.currencySymbol,
    isTestnet: network.isTestnet,
    explorer: network.explorerUrl,
  }));
}

export function listNetworkTokens(networkId: string): TokenInfo[] {
  return NETWORK_TOKENS[networkId] || [];
}

export const DEFAULT_NETWORK = 'polygon';
// Using a verified checksummed address - Ethereum Foundation donation address
export const DEFAULT_DEVELOPER_ADDRESS = '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe';
