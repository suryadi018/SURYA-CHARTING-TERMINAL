import type { IndicatorConfig, IndicatorId, OHLCVBar, PriceSource } from '../types/terminal';

export interface LinePoint {
  time: number;
  value: number;
}

export interface HistogramPoint {
  time: number;
  value: number;
  color?: string;
}

export interface StructureMarker {
  time: number;
  position: 'aboveBar' | 'belowBar';
  color: string;
  shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
  text: string;
}

export interface PriceZone {
  id: string;
  label: string;
  top: number;
  bottom: number;
  startTime: number;
  endTime: number;
  color: string;
  kind: 'OB_BULL' | 'OB_BEAR' | 'FVG_BULL' | 'FVG_BEAR' | 'SUPPLY' | 'DEMAND' | 'LIQUIDITY' | 'SR';
}

export interface IndicatorCatalogItem {
  id: IndicatorId;
  name: string;
  category: IndicatorConfig['category'];
  placement: IndicatorConfig['placement'];
  defaultColor: string;
  secondaryColor?: string;
  defaultParams: Record<string, number>;
  description: string;
}

export const INDICATOR_CATALOG: IndicatorCatalogItem[] = [
  // Trend
  { id: 'EMA', name: 'Exponential Moving Average (EMA)', category: 'Trend', placement: 'overlay', defaultColor: '#F59E0B', defaultParams: { period: 20 }, description: 'Weighted moving average prioritizing recent price action.' },
  { id: 'SMA', name: 'Simple Moving Average (SMA)', category: 'Trend', placement: 'overlay', defaultColor: '#06B6D4', defaultParams: { period: 50 }, description: 'Arithmetic mean of closing prices over N bars.' },
  { id: 'WMA', name: 'Weighted Moving Average (WMA)', category: 'Trend', placement: 'overlay', defaultColor: '#A855F7', defaultParams: { period: 20 }, description: 'Linearly weighted moving average.' },
  { id: 'VWMA', name: 'Volume Weighted MA (VWMA)', category: 'Trend', placement: 'overlay', defaultColor: '#3B82F6', defaultParams: { period: 20 }, description: 'Moving average weighted by bar volume.' },
  { id: 'SUPERTREND', name: 'Supertrend', category: 'Trend', placement: 'overlay', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { period: 10, multiplier: 3 }, description: 'ATR-based trend trailing overlay.' },
  { id: 'ICHIMOKU', name: 'Ichimoku Cloud', category: 'Trend', placement: 'overlay', defaultColor: '#06B6D4', secondaryColor: '#F59E0B', defaultParams: { tenkan: 9, kijun: 26, senkou: 52 }, description: 'Tenkan-sen, Kijun-sen, and Senkou Span A/B equilibrium.' },
  { id: 'PSAR', name: 'Parabolic SAR', category: 'Trend', placement: 'overlay', defaultColor: '#FBBF24', defaultParams: { step: 0.02, max: 0.2 }, description: 'Stop-and-reverse trend tracking dots.' },
  { id: 'ADX', name: 'Average Directional Index (ADX)', category: 'Trend', placement: 'oscillator', defaultColor: '#F59E0B', secondaryColor: '#10B981', defaultParams: { period: 14 }, description: 'Trend strength with +DI and -DI components.' },
  { id: 'AROON', name: 'Aroon Up / Down', category: 'Trend', placement: 'oscillator', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { period: 14 }, description: 'Measures bars since recent high and low.' },

  // Momentum
  { id: 'RSI', name: 'Relative Strength Index (RSI)', category: 'Momentum', placement: 'oscillator', defaultColor: '#06B6D4', defaultParams: { period: 14 }, description: 'Momentum oscillator measuring speed and change of price.' },
  { id: 'MACD', name: 'MACD (12, 26, 9)', category: 'Momentum', placement: 'oscillator', defaultColor: '#06B6D4', secondaryColor: '#F59E0B', defaultParams: { fast: 12, slow: 26, signal: 9 }, description: 'Moving Average Convergence Divergence.' },
  { id: 'STOCH', name: 'Stochastic Oscillator', category: 'Momentum', placement: 'oscillator', defaultColor: '#3B82F6', secondaryColor: '#F59E0B', defaultParams: { k: 14, d: 3 }, description: 'Compares closing price to price range over N bars.' },
  { id: 'STOCH_RSI', name: 'Stochastic RSI', category: 'Momentum', placement: 'oscillator', defaultColor: '#A855F7', secondaryColor: '#06B6D4', defaultParams: { period: 14 }, description: 'Stochastic applied to RSI values.' },
  { id: 'CCI', name: 'Commodity Channel Index (CCI)', category: 'Momentum', placement: 'oscillator', defaultColor: '#F59E0B', defaultParams: { period: 20 }, description: 'Measures variation from statistical mean.' },
  { id: 'ROC', name: 'Rate of Change (ROC)', category: 'Momentum', placement: 'oscillator', defaultColor: '#10B981', defaultParams: { period: 12 }, description: 'Percentage price velocity over N bars.' },
  { id: 'WILLIAMS_R', name: 'Williams %R', category: 'Momentum', placement: 'oscillator', defaultColor: '#EC4899', defaultParams: { period: 14 }, description: 'Momentum indicator bounded between 0 and -100.' },
  { id: 'MOMENTUM', name: 'Momentum (MOM)', category: 'Momentum', placement: 'oscillator', defaultColor: '#38BDF8', defaultParams: { period: 10 }, description: 'Absolute price difference over N periods.' },

  // Volatility
  { id: 'BB', name: 'Bollinger Bands', category: 'Volatility', placement: 'overlay', defaultColor: '#06B6D4', defaultParams: { period: 20, stdDev: 2 }, description: 'SMA basis with upper/lower standard deviation bands.' },
  { id: 'ATR', name: 'Average True Range (ATR)', category: 'Volatility', placement: 'oscillator', defaultColor: '#F59E0B', defaultParams: { period: 14 }, description: 'Measures market volatility in price units.' },
  { id: 'KELTNER', name: 'Keltner Channels', category: 'Volatility', placement: 'overlay', defaultColor: '#3B82F6', defaultParams: { period: 20, multiplier: 2 }, description: 'EMA center line with ATR-based envelope.' },
  { id: 'DONCHIAN', name: 'Donchian Channels', category: 'Volatility', placement: 'overlay', defaultColor: '#10B981', defaultParams: { period: 20 }, description: 'Highest high and lowest low channel.' },
  { id: 'STDDEV', name: 'Standard Deviation', category: 'Volatility', placement: 'oscillator', defaultColor: '#94A3B8', defaultParams: { period: 20 }, description: 'Rolling price dispersion.' },

  // Volume
  { id: 'VOLUME', name: 'Volume Histogram', category: 'Volume', placement: 'oscillator', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { maPeriod: 20 }, description: 'Per-bar trading volume colored by candle direction.' },
  { id: 'OBV', name: 'On-Balance Volume (OBV)', category: 'Volume', placement: 'oscillator', defaultColor: '#06B6D4', defaultParams: { smooth: 1 }, description: 'Cumulative volume flow indicator.' },
  { id: 'VWAP', name: 'VWAP (Session)', category: 'Volume', placement: 'overlay', defaultColor: '#F59E0B', defaultParams: { anchorBars: 0 }, description: 'Volume Weighted Average Price.' },
  { id: 'ANCHORED_VWAP', name: 'Anchored VWAP', category: 'Volume', placement: 'overlay', defaultColor: '#EAB308', defaultParams: { anchorOffset: 30 }, description: 'VWAP anchored N bars back from latest bar.' },
  { id: 'VOLUME_PROFILE', name: 'Volume Profile (Visible Range)', category: 'Volume', placement: 'overlay', defaultColor: '#06B6D4', defaultParams: { bins: 24 }, description: 'Horizontal volume histogram by price level (POC & Value Area).' },
  { id: 'MFI', name: 'Money Flow Index (MFI)', category: 'Volume', placement: 'oscillator', defaultColor: '#10B981', defaultParams: { period: 14 }, description: 'Volume-weighted RSI.' },
  { id: 'CMF', name: 'Chaikin Money Flow (CMF)', category: 'Volume', placement: 'oscillator', defaultColor: '#3B82F6', defaultParams: { period: 20 }, description: 'Accumulation/distribution volume oscillator.' },

  // Structure & SMC
  { id: 'FIB_RETRACEMENT', name: 'Auto Fibonacci Retracement', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#F59E0B', defaultParams: { lookback: 60 }, description: 'Key 0.236, 0.382, 0.5, 0.618, 0.786 retracements from swing.' },
  { id: 'FIB_EXTENSION', name: 'Auto Fibonacci Extension', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#D4AF37', defaultParams: { lookback: 60 }, description: '1.272 and 1.618 projection targets.' },
  { id: 'PIVOTS', name: 'Pivot Points (Standard)', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#94A3B8', defaultParams: { lookback: 24 }, description: 'Floor trader P, R1/R2, S1/S2 levels.' },
  { id: 'SUPPORT_RESISTANCE', name: 'Support & Resistance Levels', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#06B6D4', defaultParams: { lookback: 80 }, description: 'Automated swing cluster S/R zones.' },
  { id: 'SUPPLY_DEMAND', name: 'Supply & Demand Zones', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { lookback: 80 }, description: 'Impulsive departure base zones.' },
  { id: 'MARKET_STRUCTURE', name: 'Market Structure (BOS / CHoCH)', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { pivotLen: 5 }, description: 'Detects Break of Structure and Change of Character.' },
  { id: 'ORDER_BLOCKS', name: 'Smart Money Order Blocks', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#10B981', secondaryColor: '#EF4444', defaultParams: { pivotLen: 5 }, description: 'Last opposing candle before structural break.' },
  { id: 'FVG', name: 'Fair Value Gaps (FVG)', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#06B6D4', defaultParams: { maxGaps: 6 }, description: '3-candle price imbalance zones.' },
  { id: 'LIQUIDITY_ZONES', name: 'Liquidity Zones (EQH / EQL)', category: 'Structure & SMC', placement: 'overlay', defaultColor: '#F59E0B', defaultParams: { toleranceBps: 15 }, description: 'Equal Highs and Equal Lows stop-run pools.' },
];

export function createIndicatorInstance(id: IndicatorId): IndicatorConfig {
  const meta = INDICATOR_CATALOG.find((item) => item.id === id) ?? INDICATOR_CATALOG[0];
  return {
    instanceId: `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    id: meta.id,
    name: meta.name,
    category: meta.category,
    placement: meta.placement,
    visible: true,
    color: meta.defaultColor,
    secondaryColor: meta.secondaryColor,
    source: 'close',
    lineWidth: 2,
    lineStyle: 'solid',
    opacity: 1,
    params: { ...meta.defaultParams },
  };
}

export function getBarSourcePrice(bar: OHLCVBar, source: PriceSource = 'close'): number {
  switch (source) {
    case 'open':
      return bar.open;
    case 'high':
      return bar.high;
    case 'low':
      return bar.low;
    case 'hl2':
      return (bar.high + bar.low) / 2;
    case 'hlc3':
      return (bar.high + bar.low + bar.close) / 3;
    case 'ohlc4':
      return (bar.open + bar.high + bar.low + bar.close) / 4;
    case 'close':
    default:
      return bar.close;
  }
}

// ==========================================
// CHART TYPE TRANSFORMATIONS
// ==========================================

export function toHeikinAshi(bars: OHLCVBar[]): OHLCVBar[] {
  if (bars.length === 0) return [];
  const result: OHLCVBar[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const haClose = (b.open + b.high + b.low + b.close) / 4;
    const haOpen = i === 0 ? (b.open + b.close) / 2 : (result[i - 1].open + result[i - 1].close) / 2;
    const haHigh = Math.max(b.high, haOpen, haClose);
    const haLow = Math.min(b.low, haOpen, haClose);
    result.push({
      time: b.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: b.volume,
    });
  }
  return result;
}

export function toRenko(bars: OHLCVBar[], explicitBrickSize?: number): OHLCVBar[] {
  if (bars.length < 2) return bars;
  const atr = calcATR(bars, 14);
  const avgAtr = atr.length > 0 ? atr[atr.length - 1].value : (bars[bars.length - 1].high - bars[bars.length - 1].low);
  const brickSize = explicitBrickSize && explicitBrickSize > 0 ? explicitBrickSize : Math.max(avgAtr * 0.75, bars[0].close * 0.0015);

  const bricks: OHLCVBar[] = [];
  let lastClose = bars[0].close;
  let lastTime = bars[0].time;

  for (let i = 1; i < bars.length; i++) {
    const b = bars[i];
    let diff = b.close - lastClose;
    while (Math.abs(diff) >= brickSize) {
      const dir = diff > 0 ? 1 : -1;
      const open = lastClose;
      const close = lastClose + dir * brickSize;
      // Ensure strictly increasing timestamps for lightweight-charts
      const nextTime = Math.max(b.time, lastTime + 1);
      bricks.push({
        time: nextTime,
        open,
        high: Math.max(open, close),
        low: Math.min(open, close),
        close,
        volume: b.volume,
      });
      lastClose = close;
      lastTime = nextTime;
      diff = b.close - lastClose;
    }
  }
  return bricks.length > 0 ? bricks : bars;
}

// ==========================================
// TREND INDICATORS
// ==========================================

export function calcSMA(bars: OHLCVBar[], period: number, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += getBarSourcePrice(bars[i], source);
    if (i >= p) sum -= getBarSourcePrice(bars[i - p], source);
    if (i >= p - 1) {
      out.push({ time: bars[i].time, value: sum / p });
    }
  }
  return out;
}

export function calcEMA(bars: OHLCVBar[], period: number, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  if (bars.length < p) return [];
  const k = 2 / (p + 1);
  let ema = 0;
  for (let i = 0; i < p; i++) ema += getBarSourcePrice(bars[i], source);
  ema /= p;
  const out: LinePoint[] = [{ time: bars[p - 1].time, value: ema }];
  for (let i = p; i < bars.length; i++) {
    ema = getBarSourcePrice(bars[i], source) * k + ema * (1 - k);
    out.push({ time: bars[i].time, value: ema });
  }
  return out;
}

export function calcWMA(bars: OHLCVBar[], period: number, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const denom = (p * (p + 1)) / 2;
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let weightedSum = 0;
    for (let j = 0; j < p; j++) {
      weightedSum += getBarSourcePrice(bars[i - (p - 1 - j)], source) * (j + 1);
    }
    out.push({ time: bars[i].time, value: weightedSum / denom });
  }
  return out;
}

export function calcVWMA(bars: OHLCVBar[], period: number, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let pv = 0;
    let vol = 0;
    for (let j = i - p + 1; j <= i; j++) {
      const v = Math.max(1, bars[j].volume);
      pv += getBarSourcePrice(bars[j], source) * v;
      vol += v;
    }
    out.push({ time: bars[i].time, value: pv / vol });
  }
  return out;
}

export function calcATR(bars: OHLCVBar[], period = 14): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  if (bars.length < 2) return [];
  const trs: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    if (i === 0) {
      trs.push(bars[i].high - bars[i].low);
    } else {
      const hl = bars[i].high - bars[i].low;
      const hc = Math.abs(bars[i].high - bars[i - 1].close);
      const lc = Math.abs(bars[i].low - bars[i - 1].close);
      trs.push(Math.max(hl, hc, lc));
    }
  }
  if (trs.length < p) return [];
  let atr = trs.slice(0, p).reduce((a, b) => a + b, 0) / p;
  const out: LinePoint[] = [{ time: bars[p - 1].time, value: atr }];
  for (let i = p; i < bars.length; i++) {
    atr = (atr * (p - 1) + trs[i]) / p;
    out.push({ time: bars[i].time, value: atr });
  }
  return out;
}

export function calcSupertrend(bars: OHLCVBar[], period = 10, multiplier = 3): { line: LinePoint[]; bull: LinePoint[]; bear: LinePoint[] } {
  const atrList = calcATR(bars, period);
  const atrMap = new Map(atrList.map((a) => [a.time, a.value]));
  const bull: LinePoint[] = [];
  const bear: LinePoint[] = [];
  const line: LinePoint[] = [];

  let prevUpper = 0;
  let prevLower = 0;
  let trend = 1;

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const atr = atrMap.get(b.time);
    if (atr === undefined) continue;
    const hl2 = (b.high + b.low) / 2;
    let upper = hl2 + multiplier * atr;
    let lower = hl2 - multiplier * atr;

    if (prevUpper > 0 && bars[i - 1]) {
      lower = lower > prevLower || bars[i - 1].close < prevLower ? lower : prevLower;
      upper = upper < prevUpper || bars[i - 1].close > prevUpper ? upper : prevUpper;
    }

    if (trend === 1 && b.close < lower) trend = -1;
    else if (trend === -1 && b.close > upper) trend = 1;

    const val = trend === 1 ? lower : upper;
    line.push({ time: b.time, value: val });
    if (trend === 1) bull.push({ time: b.time, value: val });
    else bear.push({ time: b.time, value: val });

    prevUpper = upper;
    prevLower = lower;
  }
  return { line, bull, bear };
}

export function calcIchimoku(bars: OHLCVBar[], tenkanP = 9, kijunP = 26, senkouP = 52) {
  const midPoint = (start: number, end: number) => {
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = start; i <= end; i++) {
      if (bars[i].high > hi) hi = bars[i].high;
      if (bars[i].low < lo) lo = bars[i].low;
    }
    return (hi + lo) / 2;
  };
  const tenkan: LinePoint[] = [];
  const kijun: LinePoint[] = [];
  const senkouA: LinePoint[] = [];
  const senkouB: LinePoint[] = [];

  for (let i = 0; i < bars.length; i++) {
    const tVal = i >= tenkanP - 1 ? midPoint(i - tenkanP + 1, i) : undefined;
    const kVal = i >= kijunP - 1 ? midPoint(i - kijunP + 1, i) : undefined;
    if (tVal !== undefined) tenkan.push({ time: bars[i].time, value: tVal });
    if (kVal !== undefined) kijun.push({ time: bars[i].time, value: kVal });
    if (tVal !== undefined && kVal !== undefined) {
      senkouA.push({ time: bars[i].time, value: (tVal + kVal) / 2 });
    }
    if (i >= senkouP - 1) {
      senkouB.push({ time: bars[i].time, value: midPoint(i - senkouP + 1, i) });
    }
  }
  return { tenkan, kijun, senkouA, senkouB };
}

export function calcParabolicSAR(bars: OHLCVBar[], step = 0.02, maxAf = 0.2): LinePoint[] {
  if (bars.length < 3) return [];
  const out: LinePoint[] = [];
  let isUp = bars[1].close >= bars[0].close;
  let sar = isUp ? bars[0].low : bars[0].high;
  let ep = isUp ? bars[1].high : bars[1].low;
  let af = step;

  for (let i = 1; i < bars.length; i++) {
    const b = bars[i];
    out.push({ time: b.time, value: sar });
    sar = sar + af * (ep - sar);
    if (isUp) {
      if (b.low < sar) {
        isUp = false;
        sar = ep;
        ep = b.low;
        af = step;
      } else {
        if (b.high > ep) {
          ep = b.high;
          af = Math.min(maxAf, af + step);
        }
      }
    } else {
      if (b.high > sar) {
        isUp = true;
        sar = ep;
        ep = b.high;
        af = step;
      } else {
        if (b.low < ep) {
          ep = b.low;
          af = Math.min(maxAf, af + step);
        }
      }
    }
  }
  return out;
}

export function calcADX(bars: OHLCVBar[], period = 14) {
  const p = Math.max(2, Math.floor(period));
  if (bars.length < p * 2) return { adx: [] as LinePoint[], plusDI: [] as LinePoint[], minusDI: [] as LinePoint[] };
  const tr: number[] = [0];
  const pdm: number[] = [0];
  const mdm: number[] = [0];

  for (let i = 1; i < bars.length; i++) {
    const up = bars[i].high - bars[i - 1].high;
    const down = bars[i - 1].low - bars[i].low;
    pdm.push(up > down && up > 0 ? up : 0);
    mdm.push(down > up && down > 0 ? down : 0);
    tr.push(Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - bars[i - 1].close), Math.abs(bars[i].low - bars[i - 1].close)));
  }

  let sTr = tr.slice(1, p + 1).reduce((a, b) => a + b, 0);
  let sPdm = pdm.slice(1, p + 1).reduce((a, b) => a + b, 0);
  let sMdm = mdm.slice(1, p + 1).reduce((a, b) => a + b, 0);

  const plusDI: LinePoint[] = [];
  const minusDI: LinePoint[] = [];
  const dxList: { time: number; dx: number }[] = [];

  for (let i = p; i < bars.length; i++) {
    if (i > p) {
      sTr = sTr - sTr / p + tr[i];
      sPdm = sPdm - sPdm / p + pdm[i];
      sMdm = sMdm - sMdm / p + mdm[i];
    }
    const pdi = sTr > 0 ? (100 * sPdm) / sTr : 0;
    const mdi = sTr > 0 ? (100 * sMdm) / sTr : 0;
    const dx = pdi + mdi > 0 ? (100 * Math.abs(pdi - mdi)) / (pdi + mdi) : 0;
    plusDI.push({ time: bars[i].time, value: pdi });
    minusDI.push({ time: bars[i].time, value: mdi });
    dxList.push({ time: bars[i].time, dx });
  }

  const adx: LinePoint[] = [];
  if (dxList.length >= p) {
    let avgDx = dxList.slice(0, p).reduce((a, b) => a + b.dx, 0) / p;
    adx.push({ time: dxList[p - 1].time, value: avgDx });
    for (let i = p; i < dxList.length; i++) {
      avgDx = (avgDx * (p - 1) + dxList[i].dx) / p;
      adx.push({ time: dxList[i].time, value: avgDx });
    }
  }
  return { adx, plusDI, minusDI };
}

export function calcAroon(bars: OHLCVBar[], period = 14) {
  const p = Math.max(1, Math.floor(period));
  const up: LinePoint[] = [];
  const down: LinePoint[] = [];
  for (let i = p; i < bars.length; i++) {
    let hiIdx = i - p;
    let loIdx = i - p;
    for (let j = i - p; j <= i; j++) {
      if (bars[j].high >= bars[hiIdx].high) hiIdx = j;
      if (bars[j].low <= bars[loIdx].low) loIdx = j;
    }
    up.push({ time: bars[i].time, value: ((p - (i - hiIdx)) / p) * 100 });
    down.push({ time: bars[i].time, value: ((p - (i - loIdx)) / p) * 100 });
  }
  return { up, down };
}

// ==========================================
// MOMENTUM INDICATORS
// ==========================================

export function calcRSI(bars: OHLCVBar[], period = 14, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  if (bars.length <= p) return [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= p; i++) {
    const diff = getBarSourcePrice(bars[i], source) - getBarSourcePrice(bars[i - 1], source);
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / p;
  let avgLoss = losses / p;
  const out: LinePoint[] = [];
  const rs0 = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  out.push({ time: bars[p].time, value: rs0 });

  for (let i = p + 1; i < bars.length; i++) {
    const diff = getBarSourcePrice(bars[i], source) - getBarSourcePrice(bars[i - 1], source);
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (p - 1) + gain) / p;
    avgLoss = (avgLoss * (p - 1) + loss) / p;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: bars[i].time, value: rsi });
  }
  return out;
}

export function calcMACD(bars: OHLCVBar[], fast = 12, slow = 26, signal = 9, source: PriceSource = 'close') {
  const fastEma = calcEMA(bars, fast, source);
  const slowEma = calcEMA(bars, slow, source);
  const fastMap = new Map(fastEma.map((p) => [p.time, p.value]));
  const macdLine: LinePoint[] = [];

  for (const s of slowEma) {
    const f = fastMap.get(s.time);
    if (f !== undefined) {
      macdLine.push({ time: s.time, value: f - s.value });
    }
  }

  const sigP = Math.max(1, Math.floor(signal));
  const signalLine: LinePoint[] = [];
  const histogram: HistogramPoint[] = [];
  if (macdLine.length >= sigP) {
    const k = 2 / (sigP + 1);
    let ema = macdLine.slice(0, sigP).reduce((a, b) => a + b.value, 0) / sigP;
    signalLine.push({ time: macdLine[sigP - 1].time, value: ema });
    const h0 = macdLine[sigP - 1].value - ema;
    histogram.push({ time: macdLine[sigP - 1].time, value: h0, color: h0 >= 0 ? '#10B981' : '#EF4444' });

    for (let i = sigP; i < macdLine.length; i++) {
      ema = macdLine[i].value * k + ema * (1 - k);
      signalLine.push({ time: macdLine[i].time, value: ema });
      const h = macdLine[i].value - ema;
      histogram.push({ time: macdLine[i].time, value: h, color: h >= 0 ? '#10B981' : '#EF4444' });
    }
  }
  return { macdLine, signalLine, histogram };
}

export function calcStochastic(bars: OHLCVBar[], kPeriod = 14, dPeriod = 3) {
  const kp = Math.max(1, Math.floor(kPeriod));
  const dp = Math.max(1, Math.floor(dPeriod));
  const kLine: LinePoint[] = [];
  for (let i = kp - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kp + 1; j <= i; j++) {
      if (bars[j].high > hi) hi = bars[j].high;
      if (bars[j].low < lo) lo = bars[j].low;
    }
    const val = hi === lo ? 50 : ((bars[i].close - lo) / (hi - lo)) * 100;
    kLine.push({ time: bars[i].time, value: val });
  }
  const dLine: LinePoint[] = [];
  for (let i = dp - 1; i < kLine.length; i++) {
    let sum = 0;
    for (let j = i - dp + 1; j <= i; j++) sum += kLine[j].value;
    dLine.push({ time: kLine[i].time, value: sum / dp });
  }
  return { kLine, dLine };
}

export function calcStochRSI(bars: OHLCVBar[], period = 14) {
  const rsi = calcRSI(bars, period);
  const p = Math.max(2, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p - 1; i < rsi.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      if (rsi[j].value > hi) hi = rsi[j].value;
      if (rsi[j].value < lo) lo = rsi[j].value;
    }
    out.push({
      time: rsi[i].time,
      value: hi === lo ? 50 : ((rsi[i].value - lo) / (hi - lo)) * 100,
    });
  }
  return out;
}

export function calcCCI(bars: OHLCVBar[], period = 20): LinePoint[] {
  const p = Math.max(2, Math.floor(period));
  const tps = bars.map((b) => (b.high + b.low + b.close) / 3);
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    const slice = tps.slice(i - p + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / p;
    const meanDev = slice.reduce((a, b) => a + Math.abs(b - mean), 0) / p;
    out.push({ time: bars[i].time, value: meanDev === 0 ? 0 : (tps[i] - mean) / (0.015 * meanDev) });
  }
  return out;
}

export function calcROC(bars: OHLCVBar[], period = 12, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p; i < bars.length; i++) {
    const prev = getBarSourcePrice(bars[i - p], source);
    out.push({ time: bars[i].time, value: prev === 0 ? 0 : ((getBarSourcePrice(bars[i], source) - prev) / prev) * 100 });
  }
  return out;
}

export function calcWilliamsR(bars: OHLCVBar[], period = 14): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      if (bars[j].high > hi) hi = bars[j].high;
      if (bars[j].low < lo) lo = bars[j].low;
    }
    out.push({ time: bars[i].time, value: hi === lo ? -50 : ((hi - bars[i].close) / (hi - lo)) * -100 });
  }
  return out;
}

export function calcMomentum(bars: OHLCVBar[], period = 10, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p; i < bars.length; i++) {
    out.push({ time: bars[i].time, value: getBarSourcePrice(bars[i], source) - getBarSourcePrice(bars[i - p], source) });
  }
  return out;
}

// ==========================================
// VOLATILITY INDICATORS
// ==========================================

export function calcBollingerBands(bars: OHLCVBar[], period = 20, stdDevMult = 2, source: PriceSource = 'close') {
  const p = Math.max(2, Math.floor(period));
  const upper: LinePoint[] = [];
  const basis: LinePoint[] = [];
  const lower: LinePoint[] = [];

  for (let i = p - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = i - p + 1; j <= i; j++) sum += getBarSourcePrice(bars[j], source);
    const mean = sum / p;
    let sq = 0;
    for (let j = i - p + 1; j <= i; j++) sq += (getBarSourcePrice(bars[j], source) - mean) ** 2;
    const sd = Math.sqrt(sq / p);
    basis.push({ time: bars[i].time, value: mean });
    upper.push({ time: bars[i].time, value: mean + stdDevMult * sd });
    lower.push({ time: bars[i].time, value: mean - stdDevMult * sd });
  }
  return { upper, basis, lower };
}

export function calcKeltnerChannels(bars: OHLCVBar[], period = 20, mult = 2, source: PriceSource = 'close') {
  const ema = calcEMA(bars, period, source);
  const atr = calcATR(bars, period);
  const atrMap = new Map(atr.map((a) => [a.time, a.value]));
  const upper: LinePoint[] = [];
  const basis: LinePoint[] = [];
  const lower: LinePoint[] = [];

  for (const e of ema) {
    const a = atrMap.get(e.time);
    if (a !== undefined) {
      basis.push(e);
      upper.push({ time: e.time, value: e.value + mult * a });
      lower.push({ time: e.time, value: e.value - mult * a });
    }
  }
  return { upper, basis, lower };
}

export function calcDonchianChannels(bars: OHLCVBar[], period = 20) {
  const p = Math.max(1, Math.floor(period));
  const upper: LinePoint[] = [];
  const basis: LinePoint[] = [];
  const lower: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      if (bars[j].high > hi) hi = bars[j].high;
      if (bars[j].low < lo) lo = bars[j].low;
    }
    upper.push({ time: bars[i].time, value: hi });
    lower.push({ time: bars[i].time, value: lo });
    basis.push({ time: bars[i].time, value: (hi + lo) / 2 });
  }
  return { upper, basis, lower };
}

export function calcStdDev(bars: OHLCVBar[], period = 20, source: PriceSource = 'close'): LinePoint[] {
  const p = Math.max(2, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = i - p + 1; j <= i; j++) sum += getBarSourcePrice(bars[j], source);
    const mean = sum / p;
    let sq = 0;
    for (let j = i - p + 1; j <= i; j++) sq += (getBarSourcePrice(bars[j], source) - mean) ** 2;
    out.push({ time: bars[i].time, value: Math.sqrt(sq / p) });
  }
  return out;
}

// ==========================================
// VOLUME INDICATORS
// ==========================================

export function calcOBV(bars: OHLCVBar[]): LinePoint[] {
  if (bars.length === 0) return [];
  let obv = 0;
  const out: LinePoint[] = [{ time: bars[0].time, value: 0 }];
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].close > bars[i - 1].close) obv += bars[i].volume;
    else if (bars[i].close < bars[i - 1].close) obv -= bars[i].volume;
    out.push({ time: bars[i].time, value: obv });
  }
  return out;
}

export function calcVWAP(bars: OHLCVBar[], anchorIndex = 0): LinePoint[] {
  const start = Math.max(0, Math.min(bars.length - 1, anchorIndex));
  let cumPV = 0;
  let cumVol = 0;
  const out: LinePoint[] = [];
  for (let i = start; i < bars.length; i++) {
    const tp = (bars[i].high + bars[i].low + bars[i].close) / 3;
    const vol = Math.max(1, bars[i].volume);
    cumPV += tp * vol;
    cumVol += vol;
    out.push({ time: bars[i].time, value: cumPV / cumVol });
  }
  return out;
}

export function calcMFI(bars: OHLCVBar[], period = 14): LinePoint[] {
  const p = Math.max(2, Math.floor(period));
  if (bars.length <= p) return [];
  const tps = bars.map((b) => (b.high + b.low + b.close) / 3);
  const out: LinePoint[] = [];
  for (let i = p; i < bars.length; i++) {
    let pos = 0;
    let neg = 0;
    for (let j = i - p + 1; j <= i; j++) {
      const flow = tps[j] * Math.max(1, bars[j].volume);
      if (tps[j] > tps[j - 1]) pos += flow;
      else if (tps[j] < tps[j - 1]) neg += flow;
    }
    const mfi = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
    out.push({ time: bars[i].time, value: mfi });
  }
  return out;
}

export function calcCMF(bars: OHLCVBar[], period = 20): LinePoint[] {
  const p = Math.max(1, Math.floor(period));
  const out: LinePoint[] = [];
  for (let i = p - 1; i < bars.length; i++) {
    let mfv = 0;
    let vol = 0;
    for (let j = i - p + 1; j <= i; j++) {
      const b = bars[j];
      const range = b.high - b.low;
      const mult = range === 0 ? 0 : ((b.close - b.low) - (b.high - b.close)) / range;
      const v = Math.max(1, b.volume);
      mfv += mult * v;
      vol += v;
    }
    out.push({ time: bars[i].time, value: vol === 0 ? 0 : mfv / vol });
  }
  return out;
}

export interface VolumeProfileBucket {
  priceLow: number;
  priceHigh: number;
  priceMid: number;
  volume: number;
  isPOC: boolean;
}

export function calcVolumeProfile(bars: OHLCVBar[], bins = 24): VolumeProfileBucket[] {
  if (bars.length === 0) return [];
  let minP = Infinity;
  let maxP = -Infinity;
  for (const b of bars) {
    if (b.low < minP) minP = b.low;
    if (b.high > maxP) maxP = b.high;
  }
  if (maxP <= minP) return [];
  const n = Math.max(6, Math.min(48, Math.floor(bins)));
  const step = (maxP - minP) / n;
  const vols = new Array<number>(n).fill(0);

  for (const b of bars) {
    const idx = Math.min(n - 1, Math.max(0, Math.floor((b.close - minP) / step)));
    vols[idx] += Math.max(1, b.volume);
  }
  const maxVol = Math.max(...vols);
  return vols.map((volume, idx) => ({
    priceLow: minP + idx * step,
    priceHigh: minP + (idx + 1) * step,
    priceMid: minP + (idx + 0.5) * step,
    volume,
    isPOC: volume === maxVol && maxVol > 0,
  }));
}

// ==========================================
// STRUCTURE, FIBONACCI, PIVOTS & SMC
// ==========================================

export function calcPivotPoints(bars: OHLCVBar[], lookback = 24) {
  if (bars.length === 0) return null;
  const slice = bars.slice(-Math.max(2, Math.min(bars.length, lookback)));
  const high = Math.max(...slice.map((b) => b.high));
  const low = Math.min(...slice.map((b) => b.low));
  const close = slice[slice.length - 1].close;
  const P = (high + low + close) / 3;
  return {
    P,
    R1: 2 * P - low,
    R2: P + (high - low),
    S1: 2 * P - high,
    S2: P - (high - low),
  };
}

export function calcFibonacciLevels(bars: OHLCVBar[], lookback = 60) {
  if (bars.length < 2) return null;
  const slice = bars.slice(-Math.max(5, Math.min(bars.length, lookback)));
  let hiIdx = 0;
  let loIdx = 0;
  for (let i = 1; i < slice.length; i++) {
    if (slice[i].high > slice[hiIdx].high) hiIdx = i;
    if (slice[i].low < slice[loIdx].low) loIdx = i;
  }
  const high = slice[hiIdx].high;
  const low = slice[loIdx].low;
  const diff = high - low;
  const bullishSwing = loIdx < hiIdx;
  const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const extRatios = [1.272, 1.618];
  return {
    high,
    low,
    bullishSwing,
    retracements: ratios.map((r) => ({
      ratio: r,
      price: bullishSwing ? high - diff * r : low + diff * r,
    })),
    extensions: extRatios.map((r) => ({
      ratio: r,
      price: bullishSwing ? low + diff * r : high - diff * r,
    })),
  };
}

export function detectMarketStructure(bars: OHLCVBar[], pivotLen = 5) {
  const markers: StructureMarker[] = [];
  const zones: PriceZone[] = [];
  if (bars.length < pivotLen * 2 + 2) return { markers, zones };

  let lastSwingHigh: { idx: number; price: number } | null = null;
  let lastSwingLow: { idx: number; price: number } | null = null;
  let trend: 'BULL' | 'BEAR' | null = null;

  for (let i = pivotLen; i < bars.length - pivotLen; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - pivotLen; j <= i + pivotLen; j++) {
      if (j === i) continue;
      if (bars[j].high >= bars[i].high) isHigh = false;
      if (bars[j].low <= bars[i].low) isLow = false;
    }

    if (isHigh) {
      if (lastSwingHigh && bars[i].high > lastSwingHigh.price) {
        const isChoch = trend === 'BEAR';
        markers.push({
          time: bars[i].time,
          position: 'aboveBar',
          color: isChoch ? '#F59E0B' : '#10B981',
          shape: 'arrowUp',
          text: isChoch ? 'CHoCH' : 'BOS',
        });
        trend = 'BULL';
        // Bullish Order Block: last bearish candle before the leg up
        for (let k = i - 1; k >= Math.max(0, lastSwingHigh.idx); k--) {
          if (bars[k].close < bars[k].open) {
            zones.push({
              id: `ob_bull_${bars[k].time}`,
              label: 'Bull OB',
              top: bars[k].high,
              bottom: bars[k].low,
              startTime: bars[k].time,
              endTime: bars[bars.length - 1].time,
              color: 'rgba(16, 185, 129, 0.16)',
              kind: 'OB_BULL',
            });
            break;
          }
        }
      }
      lastSwingHigh = { idx: i, price: bars[i].high };
    }

    if (isLow) {
      if (lastSwingLow && bars[i].low < lastSwingLow.price) {
        const isChoch = trend === 'BULL';
        markers.push({
          time: bars[i].time,
          position: 'belowBar',
          color: isChoch ? '#F59E0B' : '#EF4444',
          shape: 'arrowDown',
          text: isChoch ? 'CHoCH' : 'BOS',
        });
        trend = 'BEAR';
        // Bearish Order Block: last bullish candle before the leg down
        for (let k = i - 1; k >= Math.max(0, lastSwingLow.idx); k--) {
          if (bars[k].close > bars[k].open) {
            zones.push({
              id: `ob_bear_${bars[k].time}`,
              label: 'Bear OB',
              top: bars[k].high,
              bottom: bars[k].low,
              startTime: bars[k].time,
              endTime: bars[bars.length - 1].time,
              color: 'rgba(239, 68, 68, 0.16)',
              kind: 'OB_BEAR',
            });
            break;
          }
        }
      }
      lastSwingLow = { idx: i, price: bars[i].low };
    }
  }

  // Fair Value Gaps (3-candle imbalances)
  const endTime = bars[bars.length - 1].time;
  for (let i = Math.max(2, bars.length - 60); i < bars.length; i++) {
    const b0 = bars[i - 2];
    const b2 = bars[i];
    if (b2.low > b0.high) {
      zones.push({
        id: `fvg_bull_${b2.time}`,
        label: 'Bull FVG',
        top: b2.low,
        bottom: b0.high,
        startTime: b0.time,
        endTime,
        color: 'rgba(6, 182, 212, 0.14)',
        kind: 'FVG_BULL',
      });
    } else if (b2.high < b0.low) {
      zones.push({
        id: `fvg_bear_${b2.time}`,
        label: 'Bear FVG',
        top: b0.low,
        bottom: b2.high,
        startTime: b0.time,
        endTime,
        color: 'rgba(245, 158, 11, 0.14)',
        kind: 'FVG_BEAR',
      });
    }
  }

  return { markers, zones: zones.slice(-10) };
}

export function detectSupportResistance(bars: OHLCVBar[], lookback = 80): number[] {
  const slice = bars.slice(-Math.min(bars.length, lookback));
  if (slice.length < 10) return [];
  const swings: number[] = [];
  for (let i = 3; i < slice.length - 3; i++) {
    const isH = slice[i].high >= slice[i - 1].high && slice[i].high >= slice[i + 1].high && slice[i].high >= slice[i - 2].high && slice[i].high >= slice[i + 2].high;
    const isL = slice[i].low <= slice[i - 1].low && slice[i].low <= slice[i + 1].low && slice[i].low <= slice[i - 2].low && slice[i].low <= slice[i + 2].low;
    if (isH) swings.push(slice[i].high);
    if (isL) swings.push(slice[i].low);
  }
  const lastClose = slice[slice.length - 1].close;
  const threshold = lastClose * 0.004;
  const levels: number[] = [];
  for (const s of swings) {
    if (!levels.some((l) => Math.abs(l - s) < threshold)) {
      levels.push(s);
    }
  }
  return levels.slice(-6);
}
