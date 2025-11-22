// Utility functions for the invoice system

export function generateIntentId(): string {
  return `intent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function shortenAddress(address: string, chars = 4): string {
  return `${address.substring(0, chars + 2)}...${address.substring(42 - chars)}`;
}

export function formatCurrency(amount: number, decimals: number = 4): string {
  return amount.toFixed(decimals);
}

// Networks that have been tested and confirmed working
export const TESTED_NETWORKS = [
  'polygon-amoy',
  'sepolia',
  'polygon',
  'ethereum',
  'bsc',
  'bsc-testnet',
  'arbitrum',
  'optimism',
  'avalanche',
  'AVES'
];

// Networks with known deployment issues
export const PROBLEMATIC_NETWORKS = [
];

export function isNetworkTested(networkId: string): boolean {
  return TESTED_NETWORKS.includes(networkId);
}

export function isNetworkProblematic(networkId: string): boolean {
  return PROBLEMATIC_NETWORKS.includes(networkId);
}
