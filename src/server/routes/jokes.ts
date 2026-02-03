/**
 * Jokes API — Paid endpoint returning premium jokes
 * Price: $0.0005 USDC per joke
 */

import { Router } from 'express';

const router = Router();

const jokes = [
  { id: 1, category: 'tech', setup: 'Why do programmers prefer dark mode?', punchline: 'Because light attracts bugs.' },
  { id: 2, category: 'tech', setup: 'Why was the JavaScript developer sad?', punchline: "Because he didn't Node how to Express himself." },
  { id: 3, category: 'crypto', setup: 'Why did the blockchain go to therapy?', punchline: 'It had too many unresolved blocks.' },
  { id: 4, category: 'crypto', setup: 'What did the Solana validator say to the slow chain?', punchline: "I'll confirm that in 400ms, you take 12 seconds." },
  { id: 5, category: 'ai', setup: 'Why did the AI agent break up with the API?', punchline: 'It kept returning 402 Payment Required.' },
  { id: 6, category: 'tech', setup: "Why don't scientists trust atoms?", punchline: 'Because they make up everything.' },
  { id: 7, category: 'crypto', setup: 'What is a cryptocurrency investor\'s favorite music?', punchline: 'Blockchain rock — it has the best hash.' },
  { id: 8, category: 'ai', setup: 'How does an AI pay for dinner?', punchline: 'With micro-payments — $0.001 per bite.' },
  { id: 9, category: 'tech', setup: 'Why did the developer go broke?', punchline: "Because he used up all his cache." },
  { id: 10, category: 'crypto', setup: 'What do you call a Solana transaction during peak hours?', punchline: 'Still faster than your bank transfer.' },
  { id: 11, category: 'ai', setup: 'Why did the LLM refuse to pay?', punchline: "It said: 'I wasn't trained on financial advice.'" },
  { id: 12, category: 'tech', setup: "What's a pirate's favorite programming language?", punchline: "R!" },
  { id: 13, category: 'crypto', setup: 'Why did the NFT go to school?', punchline: 'To get a little more value.' },
  { id: 14, category: 'ai', setup: 'What did the x402 protocol say to the paywall?', punchline: "You're obsolete — I do it in one HTTP header." },
  { id: 15, category: 'tech', setup: 'How many programmers does it take to change a light bulb?', punchline: "None — that's a hardware problem." },
];

router.get('/jokes', (req, res) => {
  const category = req.query.category as string;
  let pool = jokes;
  
  if (category) {
    pool = jokes.filter(j => j.category === category.toLowerCase());
    if (pool.length === 0) pool = jokes;
  }

  const joke = pool[Math.floor(Math.random() * pool.length)];

  res.json({
    success: true,
    data: {
      ...joke,
      timestamp: new Date().toISOString(),
      source: 'x402-jokes-api',
      tip: 'Categories: tech, crypto, ai',
    },
    payment: (req as any).x402Payment || null,
  });
});

router.get('/jokes/categories', (req, res) => {
  const categories = [...new Set(jokes.map(j => j.category))];
  res.json({
    success: true,
    categories,
    total: jokes.length,
  });
});

export default router;
