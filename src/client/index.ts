/**
 * x402 Client SDK for Solana
 * 
 * Auto-detects 402 responses and pays with USDC on Solana.
 * 
 * Usage:
 *   import { createX402Client } from './client';
 * 
 *   const client = createX402Client({
 *     privateKey: 'base58-encoded-private-key',
 *     network: 'solana-devnet',
 *   });
 * 
 *   // Automatically pays when server returns 402
 *   const data = await client.get('http://api.example.com/api/weather');
 */

import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
} from '@solana/web3.js';
import {
  createTransferInstruction,
  getAssociatedTokenAddress,
  getAccount,
  createAssociatedTokenAccountInstruction,
} from '@solana/spl-token';
import bs58 from 'bs58';
import type {
  X402ClientConfig,
  PaymentRequirements,
  PaymentResponse,
} from '../shared/types.js';
import { SOLANA_RPC_URLS, X402_VERSION } from '../shared/types.js';

export interface X402FetchOptions extends RequestInit {
  /** Max retries after payment */
  maxRetries?: number;
}

/**
 * Create an x402-enabled HTTP client
 */
export function createX402Client(config: X402ClientConfig) {
  const {
    network,
    maxPaymentUsd = 1.0,
    autoPay = true,
    debug = false,
    onBeforePayment,
    onAfterPayment,
  } = config;

  // Parse keypair
  let keypair: Keypair;
  if (typeof config.privateKey === 'string') {
    const decoded = bs58.decode(config.privateKey);
    keypair = Keypair.fromSecretKey(decoded);
  } else {
    keypair = Keypair.fromSecretKey(config.privateKey);
  }

  const rpcUrl = config.rpcUrl || SOLANA_RPC_URLS[network];
  const connection = new Connection(rpcUrl, 'confirmed');

  const log = debug ? console.log.bind(console, '[x402-client]') : () => {};

  /**
   * x402-enabled fetch — auto-pays 402 responses
   */
  async function x402Fetch(url: string, options: X402FetchOptions = {}): Promise<Response> {
    const { maxRetries = 1, ...fetchOptions } = options;

    log(`Requesting: ${url}`);

    // Initial request
    let response = await fetch(url, fetchOptions);

    // Not a 402 — return as-is
    if (response.status !== 402) {
      return response;
    }

    if (!autoPay) {
      log('Got 402 but autoPay is disabled');
      return response;
    }

    log('Got 402 Payment Required — preparing payment...');

    // Parse payment requirements
    const body = await response.json() as any;
    const requirements: PaymentRequirements = body.x402 || body;

    if (!requirements.accepts || requirements.accepts.length === 0) {
      throw new Error('Server returned 402 but no payment requirements');
    }

    // Find a payment option we can fulfill (Solana-based)
    const accept = requirements.accepts.find(a => 
      a.network.includes('solana') || a.network.startsWith('solana:')
    );

    if (!accept) {
      throw new Error('No Solana payment option available');
    }

    // Check max payment limit
    const amount = parseInt(accept.maxAmountRequired);
    const decimals = accept.asset?.decimals || 6;
    const usdAmount = amount / Math.pow(10, decimals);

    if (usdAmount > maxPaymentUsd) {
      throw new Error(`Payment of $${usdAmount} exceeds max limit of $${maxPaymentUsd}`);
    }

    log(`Payment: ${usdAmount} ${accept.asset?.symbol || 'USDC'} to ${accept.payTo}`);

    // Callback before payment
    if (onBeforePayment) {
      const proceed = await onBeforePayment(requirements);
      if (!proceed) {
        throw new Error('Payment cancelled by onBeforePayment callback');
      }
    }

    // Create the payment transaction
    const paymentPayload = await createPayment(
      connection,
      keypair,
      accept.payTo,
      accept.asset?.address || '',
      amount,
      decimals,
    );

    log('Transaction signed, retrying request with payment...');

    // Retry the request with the payment header
    const paymentB64 = Buffer.from(JSON.stringify({
      x402Version: X402_VERSION,
      scheme: 'exact',
      network: accept.network,
      payload: {
        signature: paymentPayload,
        serializedTransaction: paymentPayload,
      },
    })).toString('base64');

    const retryResponse = await fetch(url, {
      ...fetchOptions,
      headers: {
        ...fetchOptions.headers,
        'X-PAYMENT': paymentB64,
      },
    });

    // Parse payment response
    const paymentResponseHeader = retryResponse.headers.get('X-PAYMENT-RESPONSE');
    if (paymentResponseHeader && onAfterPayment) {
      try {
        const paymentResponse: PaymentResponse = JSON.parse(
          Buffer.from(paymentResponseHeader, 'base64').toString('utf-8')
        );
        onAfterPayment(paymentResponse);
      } catch {}
    }

    return retryResponse;
  }

  /**
   * Convenience methods
   */
  return {
    fetch: x402Fetch,

    async get(url: string, options?: X402FetchOptions) {
      const resp = await x402Fetch(url, { ...options, method: 'GET' });
      return resp.json();
    },

    async post(url: string, body: any, options?: X402FetchOptions) {
      const resp = await x402Fetch(url, {
        ...options,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
        body: JSON.stringify(body),
      });
      return resp.json();
    },

    /** Get the wallet public key */
    get publicKey() {
      return keypair.publicKey.toBase58();
    },

    /** Get wallet balance (USDC) */
    async getBalance() {
      try {
        const tokenAccount = await getAssociatedTokenAddress(
          new PublicKey(config.network === 'solana-devnet' 
            ? '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
            : 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'),
          keypair.publicKey,
        );
        const balance = await connection.getTokenAccountBalance(tokenAccount);
        return {
          amount: balance.value.amount,
          uiAmount: balance.value.uiAmountString,
          decimals: balance.value.decimals,
        };
      } catch {
        return { amount: '0', uiAmount: '0', decimals: 6 };
      }
    },
  };
}

/**
 * Create a signed USDC transfer transaction (without submitting)
 */
async function createPayment(
  connection: Connection,
  keypair: Keypair,
  recipientAddress: string,
  mintAddress: string,
  amount: number,
  decimals: number,
): Promise<string> {
  const recipient = new PublicKey(recipientAddress);
  const mint = new PublicKey(mintAddress);

  // Get associated token accounts
  const senderTokenAccount = await getAssociatedTokenAddress(mint, keypair.publicKey);
  const recipientTokenAccount = await getAssociatedTokenAddress(mint, recipient);

  // Build transaction
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  const tx = new Transaction({
    feePayer: keypair.publicKey,
    blockhash,
    lastValidBlockHeight,
  });

  // Check if recipient token account exists
  try {
    await getAccount(connection, recipientTokenAccount);
  } catch {
    // Create it if it doesn't exist
    tx.add(
      createAssociatedTokenAccountInstruction(
        keypair.publicKey,
        recipientTokenAccount,
        recipient,
        mint,
      )
    );
  }

  // Add transfer instruction
  tx.add(
    createTransferInstruction(
      senderTokenAccount,
      recipientTokenAccount,
      keypair.publicKey,
      amount,
    )
  );

  // Sign (don't submit — server does that)
  tx.sign(keypair);

  // Return base64 serialized transaction
  return tx.serialize().toString('base64');
}

/**
 * Simple one-shot x402 fetch (no client needed)
 */
export async function x402Fetch(
  url: string,
  privateKey: string,
  network: 'solana-devnet' | 'solana-mainnet' = 'solana-devnet',
  options?: X402FetchOptions,
): Promise<any> {
  const client = createX402Client({ privateKey, network });
  const resp = await client.fetch(url, options);
  return resp.json();
}
