// Core types for the invoice system

export interface NetworkConfig {
  id: string;
  name: string;
  chainId: number;
  rpcUrl: string;
  currencySymbol: string;
  explorerUrl: string;
  isTestnet: boolean;
}

export interface TokenInfo {
  symbol: string;
  address: string;
  decimals: number;
  name: string;
}

export interface PaymentIntent {
  intentId: string;
  amount: number;
  network: string;
  chainId: number;
  currency: string;
  tokenAddress?: string;
  isErc20: boolean;
  contractAddress: string;
  transactionHash: string;
  merchantAddress: string;
  developerAddress: string;
  merchantId?: string;
  metadata?: Record<string, any>;
  createdAt: number;
  expiresAt: number;
  status: 'pending' | 'completed' | 'expired' | 'cancelled';
  notified: boolean;
}

export interface InvoiceStatus {
  status: 'PENDING' | 'UNDERPAID' | 'PAID' | 'OVERPAID' | 'DISTRIBUTED' | 'CANCELLED';
  isPaid: boolean;
  amountReceived: number;
  amountRemaining: number;
  contractBalance?: number;
  currency: string;
  chainId: number;
  needsDistribution?: boolean;
}

export interface MerchantCredentials {
  merchantAddress: string;
  posPrivateKey: string;
  developerAddress?: string;
}

export interface CreateIntentParams {
  amount: number;
  network: string;
  tokenAddress?: string;
  merchantId?: string;
  metadata?: Record<string, any>;
}

export interface ContractDeploymentResult {
  contractAddress: string;
  transactionHash: string;
  explorerUrl?: string;
  developerAddress: string;
}
