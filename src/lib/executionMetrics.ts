import type { Mt5OrderCommand, Mt5OrderLatency, Mt5OrderTimestamps } from '../types/terminal';

export const MT5_DELIVERY_TARGET_MS = 3000;

export function generateOrderRequestId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `req_${Date.now()}_${rand}`;
}

function safeDurationMs(startIso?: string, endIso?: string): number | undefined {
  if (!startIso || !endIso) return undefined;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined;
  return Math.max(0, Math.round(end - start));
}

/**
 * Computes exact measured execution latency across the 6 lifecycle stages.
 * Keeps Web -> MT5 receipt target (<= 3000 ms) strictly separate from broker fill duration.
 */
export function computeOrderLatency(timestamps?: Mt5OrderTimestamps): Mt5OrderLatency {
  if (!timestamps) return {};
  const webToBackendMs = safeDurationMs(timestamps.clientClickedAt, timestamps.backendReceivedAt);
  const backendToMt5Ms = safeDurationMs(timestamps.backendReceivedAt, timestamps.mt5ReceivedAt);
  const totalToMt5Ms =
    safeDurationMs(timestamps.clientClickedAt, timestamps.mt5ReceivedAt) ??
    backendToMt5Ms;
  const brokerFillMs = safeDurationMs(timestamps.mt5ReceivedAt, timestamps.brokerConfirmedAt);

  return {
    ...(webToBackendMs !== undefined ? { webToBackendMs } : {}),
    ...(backendToMt5Ms !== undefined ? { backendToMt5Ms } : {}),
    ...(totalToMt5Ms !== undefined
      ? {
          totalToMt5Ms,
          exceeds3sTarget: totalToMt5Ms > MT5_DELIVERY_TARGET_MS,
        }
      : {}),
    ...(brokerFillMs !== undefined ? { brokerFillMs } : {}),
  };
}

export interface Mt5LatencySummary {
  measuredCount: number;
  under3sCount: number;
  under3sPassRate: number | null;
  avgToMt5Ms: number | null;
  medianToMt5Ms: number | null;
  p95ToMt5Ms: number | null;
  avgBrokerFillMs: number | null;
  latestOrder: Mt5OrderCommand | null;
}

export function summarizeMt5Latencies(orders: Mt5OrderCommand[]): Mt5LatencySummary {
  const deliverySamples: number[] = [];
  const brokerFillSamples: number[] = [];

  for (const ord of orders) {
    const computed = ord.latency?.totalToMt5Ms !== undefined ? ord.latency : computeOrderLatency(ord.timestamps);
    if (typeof computed.totalToMt5Ms === 'number' && Number.isFinite(computed.totalToMt5Ms)) {
      deliverySamples.push(computed.totalToMt5Ms);
    }
    if (typeof computed.brokerFillMs === 'number' && Number.isFinite(computed.brokerFillMs)) {
      brokerFillSamples.push(computed.brokerFillMs);
    }
  }

  const sortedDelivery = [...deliverySamples].sort((a, b) => a - b);
  const measuredCount = sortedDelivery.length;
  const under3sCount = sortedDelivery.filter((ms) => ms <= MT5_DELIVERY_TARGET_MS).length;
  const avgToMt5Ms =
    measuredCount > 0
      ? Math.round(sortedDelivery.reduce((acc, v) => acc + v, 0) / measuredCount)
      : null;
  const medianToMt5Ms =
    measuredCount > 0 ? sortedDelivery[Math.floor((measuredCount - 1) * 0.5)] : null;
  const p95ToMt5Ms =
    measuredCount > 0 ? sortedDelivery[Math.floor((measuredCount - 1) * 0.95)] : null;
  const avgBrokerFillMs =
    brokerFillSamples.length > 0
      ? Math.round(brokerFillSamples.reduce((acc, v) => acc + v, 0) / brokerFillSamples.length)
      : null;

  return {
    measuredCount,
    under3sCount,
    under3sPassRate:
      measuredCount > 0 ? Math.round((under3sCount / measuredCount) * 100) : null,
    avgToMt5Ms,
    medianToMt5Ms,
    p95ToMt5Ms,
    avgBrokerFillMs,
    latestOrder: orders[0] || null,
  };
}

export function formatLatencyMs(ms: number | undefined | null): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}
