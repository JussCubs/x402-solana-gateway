/**
 * Payment Store - In-memory storage for payment records and analytics
 * 
 * In production, replace with PostgreSQL/Redis.
 * For hackathon demo, in-memory is perfect.
 */

import type { PaymentRecord, ApiUsageRecord, DashboardAnalytics } from '../../shared/types.js';

class PaymentStore {
  private payments: PaymentRecord[] = [];
  private apiUsage: ApiUsageRecord[] = [];
  private maxRecords = 10000;

  addPayment(payment: PaymentRecord): void {
    this.payments.unshift(payment);
    if (this.payments.length > this.maxRecords) {
      this.payments = this.payments.slice(0, this.maxRecords);
    }
  }

  addApiUsage(usage: ApiUsageRecord): void {
    this.apiUsage.unshift(usage);
    if (this.apiUsage.length > this.maxRecords) {
      this.apiUsage = this.apiUsage.slice(0, this.maxRecords);
    }
  }

  updatePaymentStatus(id: string, status: PaymentRecord['status'], txSignature?: string): void {
    const payment = this.payments.find(p => p.id === id);
    if (payment) {
      payment.status = status;
      if (txSignature) payment.txSignature = txSignature;
    }
  }

  getRecentPayments(limit = 50): PaymentRecord[] {
    return this.payments.slice(0, limit);
  }

  getPaymentsByRoute(route: string): PaymentRecord[] {
    return this.payments.filter(p => p.route === route);
  }

  getAnalytics(): DashboardAnalytics {
    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const confirmedPayments = this.payments.filter(p => p.status === 'confirmed');

    // Total revenue
    const totalRevenue = confirmedPayments.reduce(
      (sum, p) => sum + parseFloat(p.amountUsd || '0'), 0
    );

    // Revenue by route
    const revenueByRoute: Record<string, string> = {};
    const paymentsByRoute: Record<string, number> = {};
    for (const p of confirmedPayments) {
      const key = p.route;
      revenueByRoute[key] = (parseFloat(revenueByRoute[key] || '0') + parseFloat(p.amountUsd || '0')).toFixed(6);
      paymentsByRoute[key] = (paymentsByRoute[key] || 0) + 1;
    }

    // Hourly revenue (last 24h)
    const hourlyRevenue: { hour: string; amount: number }[] = [];
    for (let i = 23; i >= 0; i--) {
      const hourStart = now - (i + 1) * 3600000;
      const hourEnd = now - i * 3600000;
      const hourPayments = confirmedPayments.filter(
        p => p.timestamp >= hourStart && p.timestamp < hourEnd
      );
      const amount = hourPayments.reduce((sum, p) => sum + parseFloat(p.amountUsd || '0'), 0);
      const hour = new Date(hourEnd).toISOString().slice(11, 16);
      hourlyRevenue.push({ hour, amount });
    }

    // Top payers
    const payerMap = new Map<string, { total: number; count: number }>();
    for (const p of confirmedPayments) {
      const existing = payerMap.get(p.payer) || { total: 0, count: 0 };
      existing.total += parseFloat(p.amountUsd || '0');
      existing.count += 1;
      payerMap.set(p.payer, existing);
    }
    const topPayers = Array.from(payerMap.entries())
      .map(([address, data]) => ({
        address,
        total: data.total.toFixed(6),
        count: data.count,
      }))
      .sort((a, b) => parseFloat(b.total) - parseFloat(a.total))
      .slice(0, 10);

    // Network breakdown
    const networkBreakdown: Record<string, number> = {};
    for (const p of confirmedPayments) {
      networkBreakdown[p.network] = (networkBreakdown[p.network] || 0) + 1;
    }

    return {
      totalRevenue: totalRevenue.toFixed(6),
      totalPayments: confirmedPayments.length,
      totalRequests: this.apiUsage.length,
      revenueByRoute,
      paymentsByRoute,
      recentPayments: confirmedPayments.slice(0, 20),
      hourlyRevenue,
      topPayers,
      networkBreakdown,
    };
  }

  // For demo: generate some fake data
  seedDemoData(): void {
    const routes = ['/api/weather', '/api/jokes', '/api/crypto', '/api/ai/generate'];
    const payers = [
      'DemoAgent1111111111111111111111111111111111',
      'AiBot22222222222222222222222222222222222222',
      'DataCrawler333333333333333333333333333333333',
      'TradingBot44444444444444444444444444444444444',
      'ResearchAI555555555555555555555555555555555555',
    ];
    const prices: Record<string, number> = {
      '/api/weather': 0.001,
      '/api/jokes': 0.0005,
      '/api/crypto': 0.002,
      '/api/ai/generate': 0.01,
    };

    const now = Date.now();
    for (let i = 0; i < 150; i++) {
      const route = routes[Math.floor(Math.random() * routes.length)];
      const payer = payers[Math.floor(Math.random() * payers.length)];
      const price = prices[route] || 0.001;
      const timestamp = now - Math.random() * 24 * 60 * 60 * 1000;
      const amount = (price * 1000000).toString(); // in token smallest units

      this.addPayment({
        id: `demo-${i}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp,
        route,
        method: 'GET',
        amount,
        amountUsd: price.toFixed(6),
        token: 'USDC',
        network: 'solana-devnet',
        payer,
        recipient: 'GatewayRecipient11111111111111111111111111',
        txSignature: `demo_tx_${Math.random().toString(36).slice(2, 12)}`,
        status: 'confirmed',
        responseTime: 50 + Math.floor(Math.random() * 200),
      });

      this.addApiUsage({
        route,
        method: 'GET',
        timestamp,
        paid: true,
        amount: price.toFixed(6),
      });
    }
  }
}

// Singleton
export const paymentStore = new PaymentStore();
