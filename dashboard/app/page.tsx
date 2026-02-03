'use client';

import { useEffect, useState, useCallback } from 'react';

interface Analytics {
  totalRevenue: string;
  totalPayments: number;
  totalRequests: number;
  revenueByRoute: Record<string, string>;
  paymentsByRoute: Record<string, number>;
  recentPayments: Payment[];
  hourlyRevenue: { hour: string; amount: number }[];
  topPayers: { address: string; total: string; count: number }[];
  networkBreakdown: Record<string, number>;
}

interface Payment {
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
  status: string;
  responseTime?: number;
}

const API_URL = typeof window !== 'undefined' 
  ? (window.location.port === '3080' ? 'http://localhost:3402' : '')
  : 'http://localhost:3402';

export default function Dashboard() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'payments' | 'endpoints' | 'tryit'>('overview');
  const [tryItResult, setTryItResult] = useState<any>(null);
  const [tryItLoading, setTryItLoading] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    try {
      const resp = await fetch(`${API_URL}/api/dashboard/analytics`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      setAnalytics(data.data);
      setError(null);
    } catch (err) {
      setError('Cannot reach gateway server. Make sure it\'s running on port 3402.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 5000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  const tryEndpoint = async (path: string, method = 'GET', body?: any) => {
    setTryItLoading(true);
    try {
      const opts: RequestInit = { method };
      if (body) {
        opts.headers = { 'Content-Type': 'application/json' };
        opts.body = JSON.stringify(body);
      }
      const resp = await fetch(`${API_URL}${path}`, opts);
      const data = await resp.json();
      setTryItResult({
        status: resp.status,
        statusText: resp.statusText,
        headers: {
          'x-payment-required': resp.headers.get('x-payment-required') ? '(base64 encoded)' : null,
        },
        body: data,
      });
    } catch (err) {
      setTryItResult({ error: 'Request failed. Is the server running?' });
    } finally {
      setTryItLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.logo}>⚡</div>
          <div>
            <h1 style={styles.title}>x402 Payment Gateway</h1>
            <p style={styles.subtitle}>Solana Micropayments Dashboard</p>
          </div>
        </div>
        <div style={styles.headerRight}>
          <span style={styles.badge}>USDC on Solana</span>
          <span style={{ ...styles.badge, background: 'rgba(0, 255, 136, 0.15)', color: '#00ff88' }}>
            ● Live
          </span>
        </div>
      </header>

      {/* Tabs */}
      <nav style={styles.tabs}>
        {(['overview', 'payments', 'endpoints', 'tryit'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              ...styles.tab,
              ...(activeTab === tab ? styles.tabActive : {}),
            }}
          >
            {tab === 'overview' && '📊 Overview'}
            {tab === 'payments' && '💰 Payments'}
            {tab === 'endpoints' && '🔌 Endpoints'}
            {tab === 'tryit' && '🧪 Try It'}
          </button>
        ))}
      </nav>

      {loading ? (
        <div style={styles.loading}>
          <div style={styles.spinner} />
          <p>Connecting to gateway...</p>
        </div>
      ) : error ? (
        <div style={styles.error}>
          <p>⚠️ {error}</p>
          <code style={styles.code}>npm run server</code>
        </div>
      ) : (
        <main style={styles.main}>
          {activeTab === 'overview' && analytics && <OverviewTab analytics={analytics} />}
          {activeTab === 'payments' && analytics && <PaymentsTab payments={analytics.recentPayments} />}
          {activeTab === 'endpoints' && <EndpointsTab />}
          {activeTab === 'tryit' && (
            <TryItTab
              onTry={tryEndpoint}
              result={tryItResult}
              loading={tryItLoading}
            />
          )}
        </main>
      )}

      {/* Footer */}
      <footer style={styles.footer}>
        <span>Built with x402 Protocol</span>
        <span>•</span>
        <span>Solana Blockchain</span>
        <span>•</span>
        <span>USDC Micropayments</span>
        <span>•</span>
        <a href="https://x402.org" target="_blank" rel="noopener" style={styles.link}>x402.org</a>
      </footer>
    </div>
  );
}

// ─── Overview Tab ────────────────────────────────────────────────

function OverviewTab({ analytics }: { analytics: Analytics }) {
  const maxRevenue = Math.max(...analytics.hourlyRevenue.map(h => h.amount), 0.001);

  return (
    <>
      {/* Stats Cards */}
      <div style={styles.statsGrid}>
        <StatCard
          label="Total Revenue"
          value={`$${parseFloat(analytics.totalRevenue).toFixed(4)}`}
          sub="USDC"
          icon="💰"
          color="#00ff88"
        />
        <StatCard
          label="Total Payments"
          value={analytics.totalPayments.toLocaleString()}
          sub="confirmed"
          icon="✅"
          color="#6366f1"
        />
        <StatCard
          label="API Requests"
          value={analytics.totalRequests.toLocaleString()}
          sub="total"
          icon="📡"
          color="#f59e0b"
        />
        <StatCard
          label="Unique Payers"
          value={analytics.topPayers.length.toString()}
          sub="wallets"
          icon="👛"
          color="#ec4899"
        />
      </div>

      {/* Revenue Chart */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>📈 Revenue (24h)</h3>
        <div style={styles.chart}>
          {analytics.hourlyRevenue.map((h, i) => (
            <div key={i} style={styles.chartBar}>
              <div
                style={{
                  ...styles.bar,
                  height: `${Math.max((h.amount / maxRevenue) * 100, 2)}%`,
                  background: h.amount > 0
                    ? `linear-gradient(180deg, #6366f1, #8b5cf6)`
                    : 'rgba(255,255,255,0.05)',
                }}
                title={`${h.hour}: $${h.amount.toFixed(6)}`}
              />
              {i % 4 === 0 && (
                <span style={styles.chartLabel}>{h.hour}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Revenue by Route + Top Payers */}
      <div style={styles.twoCol}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>🔌 Revenue by Endpoint</h3>
          <div style={styles.tableContainer}>
            {Object.entries(analytics.revenueByRoute).map(([route, rev]) => (
              <div key={route} style={styles.tableRow}>
                <code style={styles.routeCode}>{route}</code>
                <div style={styles.tableRight}>
                  <span style={styles.amount}>${parseFloat(rev).toFixed(4)}</span>
                  <span style={styles.count}>{analytics.paymentsByRoute[route] || 0} txns</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>👛 Top Payers</h3>
          <div style={styles.tableContainer}>
            {analytics.topPayers.map((payer, i) => (
              <div key={payer.address} style={styles.tableRow}>
                <div>
                  <span style={styles.rank}>#{i + 1}</span>
                  <code style={styles.address}>
                    {payer.address.slice(0, 8)}...{payer.address.slice(-4)}
                  </code>
                </div>
                <div style={styles.tableRight}>
                  <span style={styles.amount}>${parseFloat(payer.total).toFixed(4)}</span>
                  <span style={styles.count}>{payer.count} txns</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Payments Tab ────────────────────────────────────────────────

function PaymentsTab({ payments }: { payments: Payment[] }) {
  return (
    <div style={styles.card}>
      <h3 style={styles.cardTitle}>💰 Recent Payments</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Time</th>
              <th style={styles.th}>Route</th>
              <th style={styles.th}>Amount</th>
              <th style={styles.th}>Payer</th>
              <th style={styles.th}>Status</th>
              <th style={styles.th}>Speed</th>
            </tr>
          </thead>
          <tbody>
            {payments.map(p => (
              <tr key={p.id} style={styles.tr}>
                <td style={styles.td}>
                  {new Date(p.timestamp).toLocaleTimeString()}
                </td>
                <td style={styles.td}>
                  <code style={styles.routeCode}>{p.route}</code>
                </td>
                <td style={styles.td}>
                  <span style={styles.amount}>${p.amountUsd}</span>
                </td>
                <td style={styles.td}>
                  <code style={styles.address}>
                    {p.payer.slice(0, 8)}...{p.payer.slice(-4)}
                  </code>
                </td>
                <td style={styles.td}>
                  <span style={{
                    ...styles.statusBadge,
                    background: p.status === 'confirmed' ? 'rgba(0,255,136,0.15)' : 'rgba(255,100,100,0.15)',
                    color: p.status === 'confirmed' ? '#00ff88' : '#ff6464',
                  }}>
                    {p.status}
                  </span>
                </td>
                <td style={styles.td}>
                  {p.responseTime ? `${p.responseTime}ms` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Endpoints Tab ───────────────────────────────────────────────

function EndpointsTab() {
  const endpoints = [
    { method: 'GET', path: '/api/weather', price: '$0.001', desc: 'Weather data for any city', params: '?city=tokyo' },
    { method: 'GET', path: '/api/jokes', price: '$0.0005', desc: 'Premium curated jokes', params: '?category=crypto' },
    { method: 'GET', path: '/api/crypto', price: '$0.002', desc: 'Real-time crypto prices', params: '?symbols=sol,btc' },
    { method: 'POST', path: '/api/ai/generate', price: '$0.01', desc: 'AI text generation', params: 'body: { prompt, mode }' },
  ];

  return (
    <div style={styles.card}>
      <h3 style={styles.cardTitle}>🔌 API Endpoints & Pricing</h3>
      <div style={styles.endpointList}>
        {endpoints.map(ep => (
          <div key={ep.path} style={styles.endpoint}>
            <div style={styles.endpointHeader}>
              <span style={{
                ...styles.methodBadge,
                background: ep.method === 'GET' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                color: ep.method === 'GET' ? '#818cf8' : '#fbbf24',
              }}>
                {ep.method}
              </span>
              <code style={styles.endpointPath}>{ep.path}</code>
              <span style={styles.endpointPrice}>{ep.price} USDC</span>
            </div>
            <p style={styles.endpointDesc}>{ep.desc}</p>
            <code style={styles.endpointParams}>{ep.params}</code>
          </div>
        ))}
      </div>

      <div style={{ ...styles.card, marginTop: 24, background: 'rgba(99, 102, 241, 0.08)' }}>
        <h3 style={{ ...styles.cardTitle, fontSize: 16 }}>⚡ One-Line Integration</h3>
        <pre style={styles.codeBlock}>{`// Server: Make any Express API pay-per-use
app.use(paymentMiddleware("YourSolanaAddress", {
  "GET /your-endpoint": { price: "$0.01", network: "solana-devnet" },
}));

// Client: Auto-pay 402 responses
const client = createX402Client({
  privateKey: "your-base58-key",
  network: "solana-devnet",
});
const data = await client.get("http://api.example.com/your-endpoint");`}</pre>
      </div>
    </div>
  );
}

// ─── Try It Tab ──────────────────────────────────────────────────

function TryItTab({
  onTry,
  result,
  loading,
}: {
  onTry: (path: string, method?: string, body?: any) => void;
  result: any;
  loading: boolean;
}) {
  return (
    <div style={styles.card}>
      <h3 style={styles.cardTitle}>🧪 Try the API</h3>
      <p style={{ color: '#9ca3af', marginBottom: 16 }}>
        Click any endpoint to see the 402 payment flow in action:
      </p>
      <div style={styles.tryButtons}>
        <button style={styles.tryBtn} onClick={() => onTry('/api/weather?city=tokyo')}>
          🌤️ Weather (Tokyo)
        </button>
        <button style={styles.tryBtn} onClick={() => onTry('/api/jokes?category=ai')}>
          😂 Joke (AI)
        </button>
        <button style={styles.tryBtn} onClick={() => onTry('/api/crypto?symbols=sol,btc')}>
          📊 Crypto (SOL, BTC)
        </button>
        <button style={styles.tryBtn} onClick={() => onTry('/api/ai/generate', 'POST', { prompt: 'x402 protocol on Solana', mode: 'poem' })}>
          🤖 AI Generate (Poem)
        </button>
        <button style={{ ...styles.tryBtn, borderColor: '#00ff88' }} onClick={() => onTry('/')}>
          ℹ️ Server Info (Free)
        </button>
        <button style={{ ...styles.tryBtn, borderColor: '#00ff88' }} onClick={() => onTry('/api/dashboard/analytics')}>
          📈 Analytics (Free)
        </button>
      </div>

      {loading && <div style={styles.loading}><div style={styles.spinner} /></div>}

      {result && !loading && (
        <div style={{ marginTop: 20 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 12,
          }}>
            <span style={{
              ...styles.statusBadge,
              background: result.status === 402 ? 'rgba(245, 158, 11, 0.15)' : result.status === 200 ? 'rgba(0, 255, 136, 0.15)' : 'rgba(255, 100, 100, 0.15)',
              color: result.status === 402 ? '#fbbf24' : result.status === 200 ? '#00ff88' : '#ff6464',
              fontSize: 14,
              padding: '4px 12px',
            }}>
              {result.status} {result.statusText}
            </span>
            {result.status === 402 && (
              <span style={{ color: '#fbbf24', fontSize: 13 }}>💰 Payment Required — send USDC to access</span>
            )}
          </div>
          <pre style={styles.codeBlock}>
            {JSON.stringify(result.body, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─── Stat Card Component ─────────────────────────────────────────

function StatCard({ label, value, sub, icon, color }: {
  label: string; value: string; sub: string; icon: string; color: string;
}) {
  return (
    <div style={{
      ...styles.statCard,
      borderColor: `${color}22`,
    }}>
      <div style={styles.statIcon}>{icon}</div>
      <div style={{ ...styles.statValue, color }}>{value}</div>
      <div style={styles.statLabel}>{label}</div>
      <div style={styles.statSub}>{sub}</div>
    </div>
  );
}

// ─── Styles ──────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '0 20px',
    minHeight: '100vh',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '24px 0',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  headerRight: {
    display: 'flex',
    gap: 8,
  },
  logo: {
    fontSize: 36,
    width: 56,
    height: 56,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    borderRadius: 12,
  },
  title: {
    margin: 0,
    fontSize: 22,
    fontWeight: 700,
    background: 'linear-gradient(90deg, #fff, #a5b4fc)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    margin: 0,
    fontSize: 13,
    color: '#6b7280',
  },
  badge: {
    padding: '4px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(99, 102, 241, 0.15)',
    color: '#a5b4fc',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    padding: '16px 0',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  },
  tab: {
    padding: '8px 16px',
    border: 'none',
    background: 'transparent',
    color: '#6b7280',
    cursor: 'pointer',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 500,
    transition: 'all 0.2s',
    fontFamily: 'Inter, sans-serif',
  },
  tabActive: {
    background: 'rgba(99, 102, 241, 0.15)',
    color: '#a5b4fc',
  },
  main: {
    padding: '24px 0',
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 60,
    color: '#6b7280',
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(99, 102, 241, 0.2)',
    borderTopColor: '#6366f1',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  error: {
    textAlign: 'center',
    padding: 40,
    color: '#f87171',
  },
  code: {
    display: 'inline-block',
    marginTop: 8,
    padding: '6px 16px',
    background: 'rgba(255,255,255,0.05)',
    borderRadius: 6,
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 14,
    color: '#a5b4fc',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 20,
    textAlign: 'center',
  },
  statIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 800,
    letterSpacing: '-0.5px',
  },
  statLabel: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 4,
  },
  statSub: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  card: {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 24,
    marginBottom: 24,
  },
  cardTitle: {
    margin: '0 0 16px 0',
    fontSize: 18,
    fontWeight: 600,
  },
  chart: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 3,
    height: 160,
    padding: '0 4px',
  },
  chartBar: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: '4px 4px 0 0',
    transition: 'height 0.3s ease',
    minHeight: 2,
  },
  chartLabel: {
    fontSize: 10,
    color: '#6b7280',
    marginTop: 4,
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
    gap: 24,
  },
  tableContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  tableRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 12px',
    background: 'rgba(255,255,255,0.02)',
    borderRadius: 8,
  },
  tableRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 2,
  },
  routeCode: {
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 13,
    color: '#a5b4fc',
  },
  amount: {
    fontWeight: 600,
    color: '#00ff88',
    fontSize: 14,
  },
  count: {
    fontSize: 11,
    color: '#6b7280',
  },
  rank: {
    marginRight: 8,
    color: '#6b7280',
    fontSize: 12,
  },
  address: {
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 12,
    color: '#9ca3af',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    padding: '8px 12px',
    fontSize: 12,
    fontWeight: 600,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  },
  tr: {
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  td: {
    padding: '10px 12px',
    fontSize: 13,
  },
  statusBadge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: 12,
    fontSize: 11,
    fontWeight: 600,
  },
  endpointList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  endpoint: {
    padding: 16,
    background: 'rgba(255,255,255,0.02)',
    borderRadius: 10,
    border: '1px solid rgba(255,255,255,0.06)',
  },
  endpointHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  methodBadge: {
    padding: '2px 10px',
    borderRadius: 4,
    fontSize: 12,
    fontWeight: 700,
    fontFamily: 'JetBrains Mono, monospace',
  },
  endpointPath: {
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 14,
    color: '#e1e1e6',
    flex: 1,
  },
  endpointPrice: {
    fontWeight: 700,
    color: '#00ff88',
    fontSize: 14,
  },
  endpointDesc: {
    margin: '0 0 8px 0',
    color: '#9ca3af',
    fontSize: 13,
  },
  endpointParams: {
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 12,
    color: '#6b7280',
  },
  codeBlock: {
    background: 'rgba(0,0,0,0.4)',
    borderRadius: 8,
    padding: 16,
    overflow: 'auto',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 13,
    lineHeight: 1.6,
    color: '#e1e1e6',
    border: '1px solid rgba(255,255,255,0.06)',
    maxHeight: 400,
  },
  tryButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  tryBtn: {
    padding: '10px 20px',
    border: '1px solid rgba(99, 102, 241, 0.3)',
    background: 'rgba(99, 102, 241, 0.08)',
    color: '#a5b4fc',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    fontFamily: 'Inter, sans-serif',
    transition: 'all 0.2s',
  },
  footer: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
    padding: '24px 0',
    borderTop: '1px solid rgba(255,255,255,0.08)',
    color: '#4b5563',
    fontSize: 13,
  },
  link: {
    color: '#a5b4fc',
    textDecoration: 'none',
  },
};
