import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MT5_DELIVERY_TARGET_MS,
  computeOrderLatency,
  formatLatencyMs,
  generateOrderRequestId,
  summarizeMt5Latencies,
} from './executionMetrics';
import type { Mt5OrderCommand } from '../types/terminal';

test('generateOrderRequestId produces unique req_ identifiers', () => {
  const a = generateOrderRequestId();
  const b = generateOrderRequestId();
  assert.match(a, /^req_\d+_[a-z0-9]+$/);
  assert.match(b, /^req_\d+_[a-z0-9]+$/);
  assert.notEqual(a, b);
});

test('computeOrderLatency measures Web->MT5 delivery <= 3s separately from broker fill', () => {
  const base = Date.UTC(2026, 11, 18, 10, 0, 0, 0);
  const ts = {
    clientClickedAt: new Date(base).toISOString(),
    backendReceivedAt: new Date(base + 120).toISOString(),
    queuedAt: new Date(base + 150).toISOString(),
    mt5ReceivedAt: new Date(base + 650).toISOString(),
    brokerConfirmedAt: new Date(base + 4200).toISOString(),
  };
  const latency = computeOrderLatency(ts);
  assert.equal(latency.webToBackendMs, 120);
  assert.equal(latency.backendToMt5Ms, 530);
  assert.equal(latency.totalToMt5Ms, 650);
  assert.equal(latency.exceeds3sTarget, false);
  // Broker fill took 3550ms (> 3s), but Web->MT5 delivery passed (650ms <= 3000ms)
  assert.equal(latency.brokerFillMs, 3550);
});

test('computeOrderLatency flags delivery > 3000ms and falls back to backendToMt5Ms without clientClickedAt', () => {
  const base = Date.UTC(2026, 11, 18, 10, 0, 0, 0);
  const late = computeOrderLatency({
    clientClickedAt: new Date(base).toISOString(),
    backendReceivedAt: new Date(base + 400).toISOString(),
    mt5ReceivedAt: new Date(base + MT5_DELIVERY_TARGET_MS + 450).toISOString(),
  });
  assert.equal(late.totalToMt5Ms, 3450);
  assert.equal(late.exceeds3sTarget, true);

  const serverOnly = computeOrderLatency({
    backendReceivedAt: new Date(base).toISOString(),
    mt5ReceivedAt: new Date(base + 410).toISOString(),
  });
  assert.equal(serverOnly.webToBackendMs, undefined);
  assert.equal(serverOnly.backendToMt5Ms, 410);
  assert.equal(serverOnly.totalToMt5Ms, 410);
  assert.equal(serverOnly.exceeds3sTarget, false);
});

test('summarizeMt5Latencies and formatLatencyMs compute median, p95, pass rate, and formatting', () => {
  const mkOrder = (id: string, totalMs: number, fillMs: number): Mt5OrderCommand => ({
    id,
    positionId: `pos_${id}`,
    mt5Login: '88990011',
    action: 'OPEN',
    symbol: 'XAUUSD',
    side: 'LONG',
    lotSize: 0.1,
    entryPrice: 2650,
    stopLoss: 2640,
    takeProfit: 2670,
    status: 'EXECUTED',
    latency: {
      totalToMt5Ms: totalMs,
      brokerFillMs: fillMs,
      exceeds3sTarget: totalMs > MT5_DELIVERY_TARGET_MS,
    },
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:02.000Z',
  });

  const summary = summarizeMt5Latencies([
    mkOrder('1', 400, 120),
    mkOrder('2', 800, 200),
    mkOrder('3', 1200, 300),
    mkOrder('4', 3600, 500),
  ]);

  assert.equal(summary.measuredCount, 4);
  assert.equal(summary.under3sCount, 3);
  assert.equal(summary.under3sPassRate, 75);
  assert.equal(summary.avgToMt5Ms, 1500);
  assert.equal(summary.medianToMt5Ms, 800);
  assert.equal(summary.p95ToMt5Ms, 1200);
  assert.equal(summary.avgBrokerFillMs, 280);
  assert.equal(summary.latestOrder?.id, '1');

  assert.equal(formatLatencyMs(null), '—');
  assert.equal(formatLatencyMs(420), '420 ms');
  assert.equal(formatLatencyMs(1850), '1.85 s');
});
