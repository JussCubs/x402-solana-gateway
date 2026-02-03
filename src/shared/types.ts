/**
 * x402 Protocol Types for Solana
 * 
 * Implements the HTTP 402 Payment Required protocol
 * for micropayments using USDC on Solana.
 */

// ─── Protocol Types ────────────────────────────────────────────

export interface PaymentRequirements {
  x402Version: number;
  accepts: PaymentAccept[];
  description?: string;
  mimeType?: string;
  maxDeadlineSeconds?: number;
}

export interface PaymentAccept {
  scheme: 'exact';
  network: string; // e.g., "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp" (CAIP-2)
  maxAmountRequired: string;
  resource: string;
  description?: string;
  payTo: string; // Recipient Solana address
  asset: PaymentAsset;
  extra?: Record<string, unknown>;
}

export interface PaymentAsset {
  address: string; // Token mint address (USDC)
  decimals: number;
  symbol: string;
}

export interface PaymentPayload {
  x402Version: number;
  scheme: 'exact';
  network: string;
  payload: {
    signature: string; // base64 serialized signed transaction
  };
}

export interface PaymentResponse {
  success: boolean;
  transaction?: string; // Solana transaction signature
  network?: string;
  payer?: string;
}

// ─── Middleware Config Types ────────────────────────────────────

export interface RoutePaymentConfig {
  /** Price in USD string like "$0.01" or raw lamports/token amount */
  price: string | number;
  /** Solana network: "solana-devnet" | "solana-mainnet" */
  network: 'solana-devnet' | 'solana-mainnet';
  /** Description of the endpoint */
  description?: string;
  /** Custom token mint (defaults to USDC) */
  tokenMint?: string;
  /** Custom token decimals (defaults to 6 for USDC) */
  tokenDecimals?: number;
  /** Custom token symbol */
  tokenSymbol?: string;
}

export interface X402MiddlewareConfig {
  /** Recipient Solana address for payments */
  payTo: string;
  /** Route-specific payment configurations */
  routes: Record<string, RoutePaymentConfig>;
  /** Facilitator URL (optional, defaults to self-verification) */
  facilitatorUrl?: string;
  /** Custom RPC endpoint */
  rpcUrl?: string;
  /** Enable detailed logging */
  debug?: boolean;
  /** Payment callback - called after successful payment */
  onPayment?: (payment: PaymentRecord) => void;
}

// ─── Storage Types ─────────────────────────────────────────────

export interface PaymentRecord {
  id: string;
  timestamp: number;
  route: string;
  method: string;
  amount: string;
  amountUsd: string;
  token: string;
  network: string;
  payer: string;
  recipient: string;
  txSignature: string;
  status: 'pending' | 'confirmed' | 'failed';
  responseTime?: number;
}

export interface ApiUsageRecord {
  route: string;
  method: string;
  timestamp: number;
  paid: boolean;
  amount?: string;
}

export interface DashboardAnalytics {
  totalRevenue: string;
  totalPayments: number;
  totalRequests: number;
  revenueByRoute: Record<string, string>;
  paymentsByRoute: Record<string, number>;
  recentPayments: PaymentRecord[];
  hourlyRevenue: { hour: string; amount: number }[];
  topPayers: { address: string; total: string; count: number }[];
  networkBreakdown: Record<string, number>;
}

// ─── Client SDK Types ──────────────────────────────────────────

export interface X402ClientConfig {
  /** Solana keypair (base58 encoded private key or Uint8Array) */
  privateKey: string | Uint8Array;
  /** Network to use */
  network: 'solana-devnet' | 'solana-mainnet';
  /** Custom RPC endpoint */
  rpcUrl?: string;
  /** Max amount willing to pay per request (USD) */
  maxPaymentUsd?: number;
  /** Enable auto-pay (default: true) */
  autoPay?: boolean;
  /** Debug logging */
  debug?: boolean;
  /** Callback before payment */
  onBeforePayment?: (requirements: PaymentRequirements) => Promise<boolean>;
  /** Callback after payment */
  onAfterPayment?: (payment: PaymentResponse) => void;
}

// ─── Constants ─────────────────────────────────────────────────

export const USDC_MINTS = {
  'solana-devnet': '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  'solana-mainnet': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
} as const;

export const SOLANA_RPC_URLS = {
  'solana-devnet': 'https://api.devnet.solana.com',
  'solana-mainnet': 'https://api.mainnet-beta.solana.com',
} as const;

export const CAIP2_NETWORKS = {
  'solana-devnet': 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
  'solana-mainnet': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
} as const;

export const X402_VERSION = 1;
