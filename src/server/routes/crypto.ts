/**
 * Crypto Prices API — Paid endpoint returning crypto market data
 * Price: $0.002 USDC per request
 */

import { Router } from 'express';

const router = Router();

// Simulated crypto data with realistic-ish prices
function generateCryptoData() {
  const baseData: Record<string, { price: number; symbol: string; name: string }> = {
    sol: { price: 178.42, symbol: 'SOL', name: 'Solana' },
    btc: { price: 98450.00, symbol: 'BTC', name: 'Bitcoin' },
    eth: { price: 3842.15, symbol: 'ETH', name: 'Ethereum' },
    usdc: { price: 1.00, symbol: 'USDC', name: 'USD Coin' },
    bonk: { price: 0.0000285, symbol: 'BONK', name: 'Bonk' },
    jup: { price: 1.24, symbol: 'JUP', name: 'Jupiter' },
    ray: { price: 5.67, symbol: 'RAY', name: 'Raydium' },
    orca: { price: 4.12, symbol: 'ORCA', name: 'Orca' },
    pyth: { price: 0.48, symbol: 'PYTH', name: 'Pyth Network' },
    wif: { price: 2.85, symbol: 'WIF', name: 'dogwifhat' },
  };

  return Object.fromEntries(
    Object.entries(baseData).map(([key, data]) => {
      const variation = 1 + (Math.random() * 0.04 - 0.02); // ±2% variation
      const price = data.price * variation;
      const change24h = (Math.random() * 10 - 5); // ±5% daily change
      const volume24h = price * (1000000 + Math.random() * 50000000);

      return [key, {
        symbol: data.symbol,
        name: data.name,
        price: parseFloat(price.toFixed(price < 1 ? 8 : 2)),
        change24h: parseFloat(change24h.toFixed(2)),
        volume24h: parseFloat(volume24h.toFixed(0)),
        marketCap: parseFloat((price * (10000000 + Math.random() * 500000000)).toFixed(0)),
        high24h: parseFloat((price * 1.03).toFixed(price < 1 ? 8 : 2)),
        low24h: parseFloat((price * 0.97).toFixed(price < 1 ? 8 : 2)),
        lastUpdated: new Date().toISOString(),
      }];
    })
  );
}

router.get('/crypto', (req, res) => {
  const allData = generateCryptoData();
  const symbols = req.query.symbols as string;

  let data: any;
  if (symbols) {
    const requested = symbols.toLowerCase().split(',').map(s => s.trim());
    data = Object.fromEntries(
      Object.entries(allData).filter(([key]) => requested.includes(key))
    );
  } else {
    data = allData;
  }

  res.json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      source: 'x402-crypto-api',
      count: Object.keys(data).length,
      tip: 'Use ?symbols=sol,btc,eth to filter specific tokens',
    },
    payment: (req as any).x402Payment || null,
  });
});

router.get('/crypto/tokens', (req, res) => {
  res.json({
    success: true,
    tokens: ['sol', 'btc', 'eth', 'usdc', 'bonk', 'jup', 'ray', 'orca', 'pyth', 'wif'],
  });
});

export default router;
