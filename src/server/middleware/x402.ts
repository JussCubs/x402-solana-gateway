/**
 * x402 Payment Middleware for Express.js
 * 
 * ONE LINE to make any API endpoint pay-per-use:
 * 
 *   app.use(paymentMiddleware("YourSolanaAddress", {
 *     "GET /api/weather": { price: "$0.001", network: "solana-devnet" },
 *   }));
 * 
 * How it works:
 * 1. Client hits endpoint → middleware returns 402 + payment requirements
 * 2. Client creates USDC transfer, signs it, sends in X-PAYMENT header
 * 3. Middleware verifies transaction, submits to Solana, grants access
 */

import type { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import type {
  RoutePaymentConfig,
  PaymentRequirements,
  PaymentPayload,
  PaymentRecord,
} from '../../shared/types.js';
import {
  X402_VERSION,
  USDC_MINTS,
  CAIP2_NETWORKS,
} from '../../shared/types.js';
import {
  verifyAndSubmitPayment,
  parseUsdPrice,
  formatTokenToUsd,
} from '../services/solana.js';
import { paymentStore } from '../services/payment-store.js';

export interface PaymentMiddlewareOptions {
  /** Facilitator URL (optional — defaults to self-verification) */
  facilitatorUrl?: string;
  /** Custom RPC URL */
  rpcUrl?: string;
  /** Debug mode */
  debug?: boolean;
  /** Payment callback */
  onPayment?: (payment: PaymentRecord) => void;
}

/**
 * Create x402 payment middleware
 * 
 * @param payTo - Solana address to receive payments
 * @param routes - Route payment configurations: { "METHOD /path": { price, network } }
 * @param options - Optional configuration
 */
export function paymentMiddleware(
  payTo: string,
  routes: Record<string, RoutePaymentConfig>,
  options: PaymentMiddlewareOptions = {},
) {
  const { debug = false, rpcUrl, onPayment } = options;

  // Pre-compute route matchers
  const routeConfigs = Object.entries(routes).map(([key, config]) => {
    const parts = key.trim().split(/\s+/);
    let method = 'GET';
    let path: string;
    
    if (parts.length >= 2) {
      method = parts[0].toUpperCase();
      path = parts[1];
    } else {
      path = parts[0];
    }

    // Handle wildcard paths
    const isWildcard = path.endsWith('/*') || path.endsWith('/**');
    const basePath = isWildcard ? path.replace(/\/\*+$/, '') : path;
    
    const tokenMint = config.tokenMint || USDC_MINTS[config.network];
    const tokenDecimals = config.tokenDecimals || 6;
    const tokenSymbol = config.tokenSymbol || 'USDC';
    const amount = parseUsdPrice(config.price, tokenDecimals);

    return {
      method,
      path: basePath,
      isWildcard,
      config,
      tokenMint,
      tokenDecimals,
      tokenSymbol,
      amount,
    };
  });

  return async (req: Request, res: Response, next: NextFunction) => {
    // Find matching route config
    const match = routeConfigs.find(rc => {
      const methodMatch = rc.method === '*' || rc.method === req.method.toUpperCase();
      const pathMatch = rc.isWildcard
        ? req.path.startsWith(rc.path)
        : req.path === rc.path;
      return methodMatch && pathMatch;
    });

    // No payment required for this route
    if (!match) {
      return next();
    }

    const { config, amount, tokenMint, tokenDecimals, tokenSymbol } = match;
    
    // Log request
    if (debug) {
      console.log(`[x402] ${req.method} ${req.path} — payment required: ${config.price}`);
    }

    // Track API usage
    paymentStore.addApiUsage({
      route: req.path,
      method: req.method,
      timestamp: Date.now(),
      paid: false,
    });

    // Check for X-PAYMENT header (or X-Payment, case-insensitive)
    const paymentHeader = req.header('X-PAYMENT') || req.header('X-Payment') || req.header('x-payment');

    if (!paymentHeader) {
      // No payment provided — return 402 with payment requirements
      const network = CAIP2_NETWORKS[config.network] || config.network;
      const requirements: PaymentRequirements = {
        x402Version: X402_VERSION,
        accepts: [
          {
            scheme: 'exact',
            network,
            maxAmountRequired: amount.toString(),
            resource: `${req.method} ${req.path}`,
            description: config.description || `Payment required: ${config.price} USDC`,
            payTo,
            asset: {
              address: tokenMint,
              decimals: tokenDecimals,
              symbol: tokenSymbol,
            },
          },
        ],
        description: config.description || `Pay ${config.price} USDC to access this endpoint`,
        maxDeadlineSeconds: 60,
      };

      // Encode as base64 for the header
      const requirementsB64 = Buffer.from(JSON.stringify(requirements)).toString('base64');
      
      res.status(402)
        .set('X-PAYMENT-REQUIRED', requirementsB64)
        .set('Content-Type', 'application/json')
        .json({
          error: 'Payment Required',
          x402: requirements,
          // Also include human-readable payment info
          payment: {
            price: config.price,
            token: tokenSymbol,
            network: config.network,
            payTo,
            tokenMint,
            amount: amount.toString(),
            description: config.description || `Pay ${config.price} USDC to access ${req.path}`,
          },
        });
      return;
    }

    // Payment header present — verify and process
    const startTime = Date.now();
    const paymentId = uuidv4();

    try {
      // Decode the payment payload
      let paymentData: PaymentPayload;
      try {
        const decoded = Buffer.from(paymentHeader, 'base64').toString('utf-8');
        paymentData = JSON.parse(decoded);
      } catch {
        res.status(400).json({ error: 'Invalid X-PAYMENT header: could not decode' });
        return;
      }

      if (debug) {
        console.log(`[x402] Payment received for ${req.path}, verifying...`);
      }

      // Create initial payment record
      const paymentRecord: PaymentRecord = {
        id: paymentId,
        timestamp: Date.now(),
        route: req.path,
        method: req.method,
        amount: amount.toString(),
        amountUsd: formatTokenToUsd(amount, tokenDecimals),
        token: tokenSymbol,
        network: config.network,
        payer: 'unknown',
        recipient: payTo,
        txSignature: '',
        status: 'pending',
      };
      paymentStore.addPayment(paymentRecord);

      // Verify and submit the payment
      const serializedTx = paymentData.payload?.signature || paymentData.payload?.serializedTransaction;
      if (!serializedTx) {
        res.status(400).json({ error: 'Missing transaction in payment payload' });
        return;
      }

      const result = await verifyAndSubmitPayment(
        serializedTx as string,
        payTo,
        amount,
        config.network,
        rpcUrl,
      );

      if (!result.valid) {
        paymentStore.updatePaymentStatus(paymentId, 'failed');
        res.status(402).json({
          error: 'Payment verification failed',
          details: result.error,
        });
        return;
      }

      // Payment verified! Update records
      const responseTime = Date.now() - startTime;
      paymentRecord.payer = result.payer || 'unknown';
      paymentRecord.txSignature = result.signature || '';
      paymentRecord.status = 'confirmed';
      paymentRecord.responseTime = responseTime;
      paymentStore.updatePaymentStatus(paymentId, 'confirmed', result.signature);

      // Track paid API usage
      paymentStore.addApiUsage({
        route: req.path,
        method: req.method,
        timestamp: Date.now(),
        paid: true,
        amount: formatTokenToUsd(amount, tokenDecimals),
      });

      // Callback
      if (onPayment) onPayment(paymentRecord);

      if (debug) {
        console.log(`[x402] ✅ Payment confirmed: ${result.signature} (${responseTime}ms)`);
      }

      // Set payment response header
      const paymentResponse = {
        success: true,
        transaction: result.signature,
        network: config.network,
        payer: result.payer,
      };
      const responseB64 = Buffer.from(JSON.stringify(paymentResponse)).toString('base64');
      res.set('X-PAYMENT-RESPONSE', responseB64);

      // Attach payment info to request for downstream use
      (req as any).x402Payment = {
        paymentId,
        payer: result.payer,
        amount: formatTokenToUsd(amount, tokenDecimals),
        signature: result.signature,
      };

      // Continue to the actual route handler
      next();
    } catch (error) {
      paymentStore.updatePaymentStatus(paymentId, 'failed');
      console.error('[x402] Payment processing error:', error);
      res.status(500).json({
        error: 'Payment processing failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };
}

/**
 * Simple helper: protect a single route
 * 
 *   app.get('/api/data', requirePayment("$0.01", "solana-devnet"), handler);
 */
export function requirePayment(
  payTo: string,
  price: string,
  network: 'solana-devnet' | 'solana-mainnet' = 'solana-devnet',
) {
  return paymentMiddleware(payTo, {
    '*': { price, network },
  });
}
