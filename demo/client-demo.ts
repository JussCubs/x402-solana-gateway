/**
 * x402 Client Demo — Shows the full payment flow
 * 
 * Run: npm run client:demo
 * (Make sure the server is running: npm run server)
 */

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3402';

async function demo() {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🚀 x402 Client Demo — Solana Micropayments                ║
║                                                              ║
║   Demonstrating the HTTP 402 Payment Required flow           ║
║   AI agents pay with USDC on Solana                          ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);

  console.log(`📡 Server: ${SERVER_URL}\n`);

  // ─── 1. Server Info (Free) ────────────────────────────────────
  console.log('═══ 1. Server Info (Free Endpoint) ═══\n');
  try {
    const infoResp = await fetch(`${SERVER_URL}/`);
    const info = await infoResp.json();
    console.log('✅ Server info retrieved:');
    console.log(`   Name: ${info.name}`);
    console.log(`   Network: ${info.network}`);
    console.log(`   Paid endpoints: ${Object.keys(info.endpoints.paid).length}`);
    console.log(`   Free endpoints: ${Object.keys(info.endpoints.free).length}`);
  } catch (err) {
    console.error('❌ Cannot reach server. Make sure it\'s running: npm run server');
    process.exit(1);
  }

  // ─── 2. Weather API (402 Flow Demo) ──────────────────────────
  console.log('\n═══ 2. Weather API — 402 Payment Flow ═══\n');
  
  console.log('Step 1: Request weather data without payment...');
  const weatherResp = await fetch(`${SERVER_URL}/api/weather?city=tokyo`);
  console.log(`   Status: ${weatherResp.status} ${weatherResp.statusText}`);
  
  if (weatherResp.status === 402) {
    const paymentInfo = await weatherResp.json() as any;
    console.log('   ✅ Got 402 Payment Required (expected!)');
    console.log(`   Price: ${paymentInfo.payment.price} ${paymentInfo.payment.token}`);
    console.log(`   Pay to: ${paymentInfo.payment.payTo}`);
    console.log(`   Network: ${paymentInfo.payment.network}`);
    console.log(`   Token: ${paymentInfo.payment.tokenMint}`);
    
    // Check for X-PAYMENT-REQUIRED header
    const reqHeader = weatherResp.headers.get('X-PAYMENT-REQUIRED');
    if (reqHeader) {
      console.log('   📋 X-PAYMENT-REQUIRED header present ✓');
    }

    console.log('\n   Step 2: In production, client would:');
    console.log('     a) Parse payment requirements');
    console.log('     b) Create USDC transfer transaction on Solana');
    console.log('     c) Sign transaction with wallet private key');
    console.log('     d) Retry request with X-PAYMENT header');
    console.log('     e) Server verifies, submits tx, returns data');
  }

  // ─── 3. Jokes API ─────────────────────────────────────────────
  console.log('\n═══ 3. Jokes API — Payment Required ═══\n');
  const jokesResp = await fetch(`${SERVER_URL}/api/jokes?category=crypto`);
  if (jokesResp.status === 402) {
    const data = await jokesResp.json() as any;
    console.log('✅ 402 Payment Required:');
    console.log(`   Price: ${data.payment.price} USDC`);
    console.log(`   Description: ${data.payment.description}`);
  }

  // Show free joke categories endpoint
  const categoriesResp = await fetch(`${SERVER_URL}/api/jokes/categories`);
  if (categoriesResp.ok) {
    const cats = await categoriesResp.json() as any;
    console.log(`   📂 Available categories (free): ${cats.categories?.join(', ')}`);
  }

  // ─── 4. Crypto Prices API ────────────────────────────────────
  console.log('\n═══ 4. Crypto Prices API — Payment Required ═══\n');
  const cryptoResp = await fetch(`${SERVER_URL}/api/crypto?symbols=sol,btc`);
  if (cryptoResp.status === 402) {
    const data = await cryptoResp.json() as any;
    console.log('✅ 402 Payment Required:');
    console.log(`   Price: ${data.payment.price} USDC`);
    console.log(`   Description: ${data.payment.description}`);
  }

  // ─── 5. AI Generation API ────────────────────────────────────
  console.log('\n═══ 5. AI Generation API — Payment Required ═══\n');
  const aiResp = await fetch(`${SERVER_URL}/api/ai/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Write about x402 protocol', mode: 'poem' }),
  });
  if (aiResp.status === 402) {
    const data = await aiResp.json() as any;
    console.log('✅ 402 Payment Required:');
    console.log(`   Price: ${data.payment.price} USDC`);
    console.log(`   Description: ${data.payment.description}`);
  }

  // Show free AI models endpoint
  const modelsResp = await fetch(`${SERVER_URL}/api/ai/models`);
  if (modelsResp.ok) {
    const models = await modelsResp.json() as any;
    console.log(`   🤖 Available modes (free): ${models.modes?.map((m: any) => m.name).join(', ')}`);
  }

  // ─── 6. Dashboard Analytics ──────────────────────────────────
  console.log('\n═══ 6. Dashboard Analytics (Free) ═══\n');
  const analyticsResp = await fetch(`${SERVER_URL}/api/dashboard/analytics`);
  if (analyticsResp.ok) {
    const analytics = await analyticsResp.json() as any;
    const data = analytics.data;
    console.log('📊 Payment Gateway Analytics:');
    console.log(`   Total Revenue: $${data.totalRevenue} USDC`);
    console.log(`   Total Payments: ${data.totalPayments}`);
    console.log(`   Total Requests: ${data.totalRequests}`);
    console.log(`   Top Payers: ${data.topPayers?.length || 0}`);
    console.log(`   Revenue by Route:`);
    for (const [route, rev] of Object.entries(data.revenueByRoute || {})) {
      console.log(`     ${route}: $${rev} USDC`);
    }
  }

  // ─── Summary ──────────────────────────────────────────────────
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ✅ Demo Complete!                                          ║
║                                                              ║
║   What you saw:                                              ║
║   • Server correctly returns 402 for paid endpoints          ║
║   • Payment requirements include USDC amount, Solana addr    ║
║   • Free endpoints work without payment                      ║
║   • Dashboard analytics track all activity                   ║
║                                                              ║
║   To make REAL payments:                                     ║
║   1. Set SOLANA_RECIPIENT_ADDRESS in .env                    ║
║   2. Fund a client wallet with devnet USDC                   ║
║   3. Use the x402 client SDK with your private key           ║
║                                                              ║
║   Client code:                                               ║
║   const client = createX402Client({                          ║
║     privateKey: 'your-base58-key',                           ║
║     network: 'solana-devnet',                                ║
║   });                                                        ║
║   const data = await client.get(url + '/api/weather');       ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);
}

demo().catch(err => {
  console.error('Demo failed:', err);
  process.exit(1);
});
