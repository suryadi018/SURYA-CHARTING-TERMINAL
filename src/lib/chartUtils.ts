import type { ChartAppearance, OHLCVBar, Timeframe } from '../types/terminal';

export const DEFAULT_CHART_APPEARANCE: ChartAppearance = {
  presetId: 'pure_black_vivid',
  background: '#000000',
  gridColor: '#1E2430',
  gridStyle: 'dashed',
  upColor: '#00FF00',
  downColor: '#FF0000',
  wickUpColor: '#00FF00',
  wickDownColor: '#FF0000',
  borderUpColor: '#00FF00',
  borderDownColor: '#FF0000',
  textColor: '#2962FF',
  crosshairColor: '#787B86',
  watermarkVisible: true,
};

export const CHART_APPEARANCE_PRESETS: Record<
  Exclude<ChartAppearance['presetId'], 'custom'>,
  { label: string; config: ChartAppearance }
> = {
  pure_black_vivid: {
    label: 'Pure Black Vivid (Screenshot)',
    config: DEFAULT_CHART_APPEARANCE,
  },
  sbt_slate: {
    label: 'SBT Institutional Slate',
    config: {
      presetId: 'sbt_slate',
      background: '#090E18',
      gridColor: '#131C2E',
      gridStyle: 'dashed',
      upColor: '#10B981',
      downColor: '#EF4444',
      wickUpColor: '#10B981',
      wickDownColor: '#EF4444',
      borderUpColor: '#10B981',
      borderDownColor: '#EF4444',
      textColor: '#94A3B8',
      crosshairColor: '#475569',
      watermarkVisible: true,
    },
  },
  midnight_cyan: {
    label: 'Midnight Quant Blue',
    config: {
      presetId: 'midnight_cyan',
      background: '#050814',
      gridColor: '#141B33',
      gridStyle: 'dotted',
      upColor: '#00E676',
      downColor: '#FF3D57',
      wickUpColor: '#00E676',
      wickDownColor: '#FF3D57',
      borderUpColor: '#00E676',
      borderDownColor: '#FF3D57',
      textColor: '#3B82F6',
      crosshairColor: '#64748B',
      watermarkVisible: true,
    },
  },
};

export function timeframeToSeconds(tf: Timeframe): number {
  switch (tf) {
    case '1s':
      return 1;
    case '5s':
      return 5;
    case '15s':
      return 15;
    case '30s':
      return 30;
    case '1m':
      return 60;
    case '3m':
      return 180;
    case '5m':
      return 300;
    case '15m':
      return 900;
    case '30m':
      return 1800;
    case '45m':
      return 2700;
    case '1h':
      return 3600;
    case '2h':
      return 7200;
    case '4h':
      return 14400;
    case '1D':
      return 86400;
    case '1W':
      return 604800;
    case '1M':
      return 2592000;
  }
}

export function getBarBucketTime(unixSec: number, tf: Timeframe): number {
  const step = timeframeToSeconds(tf);
  return Math.floor(unixSec / step) * step;
}

export function formatBarCountdown(tf: Timeframe, nowMs = Date.now()): string {
  const step = timeframeToSeconds(tf);
  const nowSec = Math.floor(nowMs / 1000);
  const rem = Math.max(0, step - (nowSec % step));
  const hours = Math.floor(rem / 3600);
  const mins = Math.floor((rem % 3600) / 60);
  const secs = rem % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = String(hours % 24).padStart(2, '0');
    return `${days}d ${remH}:${mm}`;
  }
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function snapPriceToBar(price: number, bar: OHLCVBar | null): number {
  if (!bar) return price;
  const candidates = [bar.open, bar.high, bar.low, bar.close];
  let best = candidates[0];
  let bestDist = Math.abs(price - best);
  for (let i = 1; i < candidates.length; i++) {
    const dist = Math.abs(price - candidates[i]);
    if (dist < bestDist) {
      best = candidates[i];
      bestDist = dist;
    }
  }
  return best;
}

export function rebaseBarsToSpotPrice(bars: OHLCVBar[], liveSpotPrice?: number): OHLCVBar[] {
  if (!liveSpotPrice || bars.length === 0) return bars;
  const lastClose = bars[bars.length - 1].close;
  if (!lastClose || !Number.isFinite(lastClose)) return bars;
  const delta = liveSpotPrice - lastClose;
  if (Math.abs(delta) < 1e-6) return bars;
  return bars.map((b) => ({
    ...b,
    open: b.open + delta,
    high: b.high + delta,
    low: b.low + delta,
    close: b.close + delta,
  }));
}
