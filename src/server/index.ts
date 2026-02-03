/**
 * x402 Solana Payment Gateway — Main Server
 * 
 * Turn any API into a paid API with ONE LINE of code.
 * AI agents pay with USDC on Solana via the x402 protocol.
 * 
 * Usage:
 *   npm run server        — Start the payment gateway
 *   npm run server:dev    — Start with hot reload
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { paymentMiddleware } from './middleware/x402.js';
import { paymentStore } from './services/payment-store.js';
import weatherRoutes from './routes/weather.js';
import jokesRoutes from './routes/jokes.js';
import cryptoRoutes from './routes/crypto.js';
import aiRoutes from './routes/ai.js';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '3402', 10);
const HOST = process.env.HOST || '0.0.0.0';

// ─── Config ────────────────────────────────────────────────────

const RECIPIENT_ADDRESS = process.env.SOLANA_RECIPIENT_ADDRESS 
  || process.env.PAY_TO 
  || 'x402DemoRecipient11111111111111111111111111'; // Demo address

const NETWORK = (process.env.SOLANA_NETWORK || 'solana-devnet') as 'solana-devnet' | 'solana-mainnet';
const RPC_URL = process.env.SOLANA_RPC_URL;
const DEBUG = process.env.DEBUG === 'true';
const SEED_DEMO = process.env.SEED_DEMO !== 'false'; // Seed by default

// ─── Middleware ─────────────────────────────────────────────────

app.use(cors({
  origin: '*',
  exposedHeaders: ['X-PAYMENT-REQUIRED', 'X-PAYMENT-RESPONSE'],
}));
app.use(express.json());

// ─── x402 Payment Middleware — THE ONE LINE ─────────────────────
// This single middleware call makes all matched routes pay-per-use

app.use('/api', paymentMiddleware(
  RECIPIENT_ADDRESS,
  {
    'GET /api/weather':       { price: '$0.001',  network: NETWORK, description: 'Weather data for any city' },
    'GET /api/jokes':         { price: '$0.0005', network: NETWORK, description: 'Premium curated jokes' },
    'GET /api/crypto':        { price: '$0.002',  network: NETWORK, description: 'Real-time crypto prices' },
    'POST /api/ai/generate':  { price: '$0.01',   network: NETWORK, description: 'AI text generation' },
  },
  {
    debug: DEBUG,
    rpcUrl: RPC_URL,
    onPayment: (payment) => {
      console.log(`💰 Payment received: ${payment.amountUsd} USDC from ${payment.payer.slice(0, 8)}... for ${payment.route}`);
    },
  }
));

// ─── Routes ─────────────────────────────────────────────────────

// Paid API endpoints
app.use('/api', weatherRoutes);
app.use('/api', jokesRoutes);
app.use('/api', cryptoRoutes);
app.use('/api', aiRoutes);

// Free endpoints
app.get('/api/ai/models', (req, res, next) => next()); // Pass through

// ─── Dashboard API ──────────────────────────────────────────────

app.get('/api/dashboard/analytics', (req, res) => {
  const analytics = paymentStore.getAnalytics();
  res.json({ success: true, data: analytics });
});

app.get('/api/dashboard/payments', (req, res) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const payments = paymentStore.getRecentPayments(limit);
  res.json({ success: true, data: payments });
});

// ─── Info / Health ──────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({
    name: 'x402 Solana Payment Gateway',
    version: '1.0.0',
    description: 'Turn any API into a paid API with one line of code. AI agents pay with USDC on Solana.',
    protocol: 'x402 (HTTP 402 Payment Required)',
    network: NETWORK,
    recipient: RECIPIENT_ADDRESS,
    endpoints: {
      paid: {
        'GET /api/weather?city=new-york':  '$0.001 USDC — Weather data',
        'GET /api/jokes?category=crypto':  '$0.0005 USDC — Premium jokes',
        'GET /api/crypto?symbols=sol,btc': '$0.002 USDC — Crypto prices',
        'POST /api/ai/generate':           '$0.01 USDC — AI text generation',
      },
      free: {
        'GET /':                           'This info page',
        'GET /api/weather/cities':         'List available cities',
        'GET /api/jokes/categories':       'List joke categories',
        'GET /api/crypto/tokens':          'List available tokens',
        'GET /api/ai/models':              'List AI models & modes',
        'GET /api/dashboard/analytics':    'Payment analytics',
        'GET /api/dashboard/payments':     'Recent payments',
        'GET /health':                     'Health check',
      },
    },
    howItWorks: [
      '1. Client makes HTTP request to a paid endpoint',
      '2. Server returns 402 Payment Required + payment details',
      '3. Client creates USDC transfer on Solana, signs it',
      '4. Client retries request with X-PAYMENT header containing signed tx',
      '5. Server verifies & submits transaction, returns requested data',
    ],
    quickStart: {
      server: 'app.use(paymentMiddleware("YourAddress", { "GET /data": { price: "$0.01", network: "solana-devnet" } }))',
      client: 'const response = await x402Fetch("http://api.example.com/data", { privateKey: "..." })',
    },
    dashboard: `http://localhost:3080`,
    links: {
      x402Protocol: 'https://x402.org',
      solana: 'https://solana.com',
      github: 'https://github.com/coinbase/x402',
    },
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    network: NETWORK,
  });
});

// ─── Seed Demo Data ─────────────────────────────────────────────

if (SEED_DEMO) {
  paymentStore.seedDemoData();
  console.log('📊 Seeded demo payment data for dashboard');
}

// ─── Start Server ───────────────────────────────────────────────

app.listen(PORT, HOST, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ⚡ x402 Solana Payment Gateway                             ║
║                                                              ║
║   Turn any API into a paid API with one line of code.        ║
║   AI agents pay with USDC on Solana.                         ║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║   🌐 Server:    http://localhost:${PORT}                       ║
║   📊 Dashboard: http://localhost:3080                        ║
║   💰 Recipient: ${RECIPIENT_ADDRESS.slice(0, 20)}...                 ║
║   🔗 Network:   ${NETWORK.padEnd(40)}║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║   Paid Endpoints:                                            ║
║   GET  /api/weather       $0.001 USDC                        ║
║   GET  /api/jokes         $0.0005 USDC                       ║
║   GET  /api/crypto        $0.002 USDC                        ║
║   POST /api/ai/generate   $0.01 USDC                         ║
║                                                              ║
║   Free Endpoints:                                            ║
║   GET  /                  Info & docs                        ║
║   GET  /health            Health check                       ║
║   GET  /api/dashboard/*   Analytics                          ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);
});

export default app;
