/**
 * Solana Helpers — transaction verification, USDC transfer validation
 */

import {
  Connection,
  PublicKey,
  Transaction,
  VersionedTransaction,
} from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import { USDC_MINTS, SOLANA_RPC_URLS } from '../../shared/types.js';

export interface VerificationResult {
  valid: boolean;
  payer?: string;
  amount?: number;
  error?: string;
  signature?: string;
}

/**
 * Get Solana connection for a network
 */
export function getConnection(network: 'solana-devnet' | 'solana-mainnet', rpcUrl?: string): Connection {
  const url = rpcUrl || SOLANA_RPC_URLS[network];
  return new Connection(url, 'confirmed');
}

/**
 * Get USDC mint for a network
 */
export function getUsdcMint(network: 'solana-devnet' | 'solana-mainnet'): PublicKey {
  return new PublicKey(USDC_MINTS[network]);
}

/**
 * Verify and submit a USDC payment transaction
 */
export async function verifyAndSubmitPayment(
  serializedTx: string,
  recipientAddress: string,
  expectedAmount: number,
  network: 'solana-devnet' | 'solana-mainnet',
  rpcUrl?: string,
): Promise<VerificationResult> {
  const connection = getConnection(network, rpcUrl);
  const usdcMint = getUsdcMint(network);
  const recipientPubkey = new PublicKey(recipientAddress);

  try {
    // Derive expected recipient token account
    const recipientTokenAccount = await getAssociatedTokenAddress(
      usdcMint,
      recipientPubkey,
    );

    // Deserialize the transaction
    const txBuffer = Buffer.from(serializedTx, 'base64');
    let tx: Transaction;
    try {
      tx = Transaction.from(txBuffer);
    } catch {
      return { valid: false, error: 'Failed to deserialize transaction' };
    }

    // Extract payer from transaction
    const payer = tx.feePayer?.toBase58() || tx.signatures[0]?.publicKey?.toBase58() || 'unknown';

    // Step 1: Introspect — verify the transaction contains a valid USDC transfer
    let validTransfer = false;
    let transferAmount = 0;

    for (const ix of tx.instructions) {
      if (ix.programId.equals(TOKEN_PROGRAM_ID)) {
        // SPL Token Transfer: instruction type 3
        if (ix.data.length >= 9 && ix.data[0] === 3) {
          transferAmount = Number(ix.data.readBigUInt64LE(1));
          if (ix.keys.length >= 2) {
            const destAccount = ix.keys[1].pubkey;
            if (destAccount.equals(recipientTokenAccount) && transferAmount >= expectedAmount) {
              validTransfer = true;
              break;
            }
          }
        }
        // SPL Token TransferChecked: instruction type 12
        if (ix.data.length >= 10 && ix.data[0] === 12) {
          transferAmount = Number(ix.data.readBigUInt64LE(1));
          if (ix.keys.length >= 3) {
            const destAccount = ix.keys[2].pubkey;
            if (destAccount.equals(recipientTokenAccount) && transferAmount >= expectedAmount) {
              validTransfer = true;
              break;
            }
          }
        }
      }
    }

    if (!validTransfer) {
      return {
        valid: false,
        payer,
        amount: transferAmount,
        error: `Invalid transfer: expected ${expectedAmount} to ${recipientTokenAccount.toBase58()}, found ${transferAmount}`,
      };
    }

    // Step 2: Simulate the transaction
    try {
      const simulation = await connection.simulateTransaction(tx);
      if (simulation.value.err) {
        return {
          valid: false,
          payer,
          amount: transferAmount,
          error: `Simulation failed: ${JSON.stringify(simulation.value.err)}`,
        };
      }
    } catch (simError) {
      return {
        valid: false,
        payer,
        amount: transferAmount,
        error: `Simulation error: ${simError instanceof Error ? simError.message : 'unknown'}`,
      };
    }

    // Step 3: Submit the transaction
    const signature = await connection.sendRawTransaction(txBuffer, {
      skipPreflight: false,
      preflightCommitment: 'confirmed',
    });

    // Step 4: Confirm
    const confirmation = await connection.confirmTransaction(signature, 'confirmed');
    if (confirmation.value.err) {
      return {
        valid: false,
        payer,
        amount: transferAmount,
        error: `Transaction failed on-chain: ${JSON.stringify(confirmation.value.err)}`,
        signature,
      };
    }

    return {
      valid: true,
      payer,
      amount: transferAmount,
      signature,
    };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Unknown verification error',
    };
  }
}

/**
 * Parse a USD price string like "$0.01" into token amount
 */
export function parseUsdPrice(price: string | number, decimals = 6): number {
  if (typeof price === 'number') return price;
  const cleaned = price.replace(/[$,]/g, '').trim();
  const usdAmount = parseFloat(cleaned);
  if (isNaN(usdAmount)) throw new Error(`Invalid price: ${price}`);
  // USDC is 1:1 with USD
  return Math.ceil(usdAmount * Math.pow(10, decimals));
}

/**
 * Format token amount to USD string
 */
export function formatTokenToUsd(amount: number, decimals = 6): string {
  return (amount / Math.pow(10, decimals)).toFixed(decimals);
}
