import React, { useEffect, useMemo, useState } from 'react';
import { calculatePearsonCorrelation, computeMacroSentiment } from '../lib/analytics';
import { getInstrument } from '../lib/instruments';
import { safeParseJson } from '../lib/safeJson';
import { useTerminal } from '../context/TerminalContext';

const MACRO_ASSETS = [
  'DXY',
  'US02Y',
  'US10Y',
  'XAUUSD',
  'XAGUSD',
  'WTI',
  'BRENT',
  'SPX500',
  'NAS100',
  'US30',
  'BTCUSD',
  'VIX',
];

const CORR_SYMBOLS = ['XAUUSD', 'DXY', 'US10Y', 'US02Y'];

export function IntelligenceView() {
  const { quotes, apiFetch, openSymbolInChart } = useTerminal();
  const [corrMatrix, setCorrMatrix] = useState<number[][]>([]);
  const [corrLoading, setCorrLoading] = useState(true);

  const sentiment = useMemo(() => computeMacroSentiment(quotes), [quotes]);

  // Derived US Real Yield proxy (Nominal US10Y minus US inflation breakeven benchmark 2.35% when TIPS feed isn't attached)
  const us10y = quotes.US10Y?.price || 0;
  const usRealYieldEstimate = us10y > 0 ? Number((us10y - 2.32).toFixed(3)) : null;

  useEffect(() => {
    let cancelled = false;
    setCorrLoading(true);
    Promise.all(
      CORR_SYMBOLS.map((sym) =>
        apiFetch(`/api/market/history?symbol=${sym}&timeframe=1D&limit=90`)
          .then((r) => safeParseJson(r))
          .then((d) => (d.bars || []).map((b: any) => Number(b.close)))
          .catch(() => [])
      )
    )
      .then((seriesList) => {
        if (cancelled) return;
        const matrix: number[][] = CORR_SYMBOLS.map((_, i) =>
          CORR_SYMBOLS.map((__, j) => {
            if (i === j) return 1;
            return calculatePearsonCorrelation(seriesList[i], seriesList[j]);
          })
        );
        setCorrMatrix(matrix);
      })
      .finally(() => {
        if (!cancelled) setCorrLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-100">
          SURYA MARKET INTELLIGENCE
        </h2>
        <p className="text-xs text-slate-400">
          Global Cross-Asset Yields, Commodities, Equities, Risk Regime &amp; 90-Day Statistical Correlation Matrix
        </p>
      </div>

      {/* Market Sentiment Dashboard */}
      <section className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
        <h3 className="font-display text-sm font-semibold text-slate-100 mb-3">
          Global Market Sentiment Dashboard
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">Macro Regime</div>
            <div className={`mt-1 font-mono text-sm font-bold ${sentiment.regime === 'RISK ON' ? 'text-emerald-400' : sentiment.regime === 'RISK OFF' ? 'text-rose-400' : 'text-amber-400'}`}>
              {sentiment.regime}
            </div>
          </div>
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">USD Strength</div>
            <div className="mt-1 font-mono text-sm font-semibold text-cyan-400">{sentiment.usdStrength}</div>
          </div>
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">Gold Sentiment</div>
            <div className={`mt-1 font-mono text-sm font-semibold ${sentiment.goldSentiment === 'Bullish' ? 'text-emerald-400' : sentiment.goldSentiment === 'Bearish' ? 'text-rose-400' : 'text-slate-200'}`}>
              {sentiment.goldSentiment}
            </div>
          </div>
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">Bond Market</div>
            <div className="mt-1 font-mono text-sm font-semibold text-amber-400">{sentiment.bondSentiment}</div>
          </div>
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">Equity Market</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-100">{sentiment.equitySentiment}</div>
          </div>
          <div className="p-3 bg-[#090E18] border border-slate-800 rounded">
            <div className="text-[11px] text-slate-400">Volatility (VIX)</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-100">{sentiment.volatilityCondition}</div>
          </div>
        </div>
      </section>

      {/* Global Macro Benchmarks Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {MACRO_ASSETS.map((sym) => {
          const q = quotes[sym];
          const inst = getInstrument(sym);
          const up = (q?.changePercent ?? 0) >= 0;
          return (
            <button
              key={sym}
              type="button"
              onClick={() => openSymbolInChart(sym)}
              className="text-left bg-[#0D131F] hover:bg-[#131B2B] border border-slate-800/80 rounded-lg p-3.5 transition-colors"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-slate-100">{sym}</span>
                <span className="text-[10px] font-mono text-slate-400">{q?.source || inst.assetClass}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">{inst.name}</div>
              <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-base font-semibold text-slate-100">
                  {q && q.price > 0 ? `${q.price.toFixed(inst.decimals)}${inst.currency === '%' ? '%' : ''}` : 'N/A'}
                </span>
                <span className={`text-xs font-semibold ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {q && q.price > 0 ? `${up ? '+' : ''}${q.changePercent.toFixed(2)}%` : '--'}
                </span>
              </div>
            </button>
          );
        })}

        {/* US Real Yield & Fed Funds Reference Cards */}
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-amber-400">US REAL YIELD</span>
            <span className="text-[10px] font-mono text-slate-500">10Y - BEI</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">10Y Real Yield Estimate</div>
          <div className="mt-2 font-mono text-base font-semibold text-slate-100 tabular-nums">
            {usRealYieldEstimate !== null ? `${usRealYieldEstimate.toFixed(3)}%` : '--'}
          </div>
        </div>

        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-cyan-400">10Y - 2Y SPREAD</span>
            <span className="text-[10px] font-mono text-slate-500">CURVE</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Treasury Yield Curve Slope</div>
          <div className={`mt-2 font-mono text-base font-semibold tabular-nums ${sentiment.yieldCurveSpread >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {sentiment.yieldCurveSpread >= 0 ? '+' : ''}
            {sentiment.yieldCurveSpread.toFixed(3)}%
          </div>
        </div>
      </section>

      {/* Gold vs DXY vs US10Y vs US02Y Correlation Matrix */}
      <section className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              90-Day Cross-Asset Correlation Matrix (Gold · DXY · US10Y · US02Y)
            </h3>
            <p className="text-xs text-slate-400">
              Pearson correlation coefficient (-1.00 inverse to +1.00 positive) computed from daily closing prices
            </p>
          </div>
        </div>

        {corrLoading ? (
          <div className="py-8 text-center text-xs font-mono text-slate-400">Computing 90-day correlation matrix...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono tabular-nums border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3 text-left">Asset</th>
                  {CORR_SYMBOLS.map((s) => (
                    <th key={s} className="py-2 px-3 text-center">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {CORR_SYMBOLS.map((rowSym, i) => (
                  <tr key={rowSym}>
                    <td className="py-2.5 px-3 font-bold text-slate-100">{rowSym}</td>
                    {CORR_SYMBOLS.map((colSym, j) => {
                      const val = corrMatrix[i]?.[j] ?? 0;
                      const bg =
                        i === j
                          ? 'bg-slate-800/70 text-slate-200'
                          : val >= 0.4
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : val <= -0.4
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-[#090E18] text-slate-300';
                      return (
                        <td key={colSym} className={`py-2.5 px-3 text-center border border-slate-800/50 ${bg}`}>
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
