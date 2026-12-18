import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Radio, RefreshCw } from 'lucide-react';
import { computeMacroSentiment, formatTimeInZone, formatTimeWithSecondsInZone } from '../lib/analytics';
import { createIndicatorInstance } from '../lib/indicators';
import { getInstrument } from '../lib/instruments';
import { computeIntradayVolatilityPct, getActiveTradingSessions, isQuoteStale } from '../lib/marketSession';
import { useTerminal } from '../context/TerminalContext';
import type { ChartPaneState, MacroCategory, UrgencyLevel } from '../types/terminal';
import { ChartPane } from './ChartPane';

const HERO_SYMBOLS = ['XAUUSD', 'DXY', 'US10Y', 'US02Y', 'EURUSD', 'BTCUSD'];

const CATEGORY_ID_MAP: Record<MacroCategory, string> = {
  'Federal Reserve': 'The Fed',
  'Monetary Policy': 'Kebijakan Moneter',
  Inflation: 'Inflasi',
  Employment: 'Tenaga Kerja',
  'Interest Rates': 'Suku Bunga',
  'Gold Market': 'Pasar Emas (XAU)',
  'US Dollar': 'Dolar AS (DXY)',
  Geopolitics: 'Geopolitik',
  Recession: 'Resesi',
  'Global Economy': 'Ekonomi Global',
  Commodities: 'Komoditas',
  Cryptocurrency: 'Kripto',
};

function urgencyIdLabel(u: UrgencyLevel): string {
  return u === 'CRITICAL' ? 'KRITIS' : u === 'HIGH' ? 'TINGGI' : u === 'MEDIUM' ? 'SEDANG' : 'RENDAH';
}

function formatRelId(isoDate: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 5) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} jam lalu`;
}

export function OverviewView() {
  const {
    quotes,
    quotesLoading,
    refreshMarketQuotes,
    openSymbolInChart,
    watchlists,
    news,
    newsLoading,
    calendarEvents,
    timezone,
    setNav,
    alerts,
    saveAlerts,
    pushNotification,
  } = useTerminal();

  const [overviewPane, setOverviewPane] = useState<ChartPaneState>({
    paneId: 'overview_main',
    symbol: 'XAUUSD',
    timeframe: '1h',
    chartType: 'candlestick',
    indicators: [createIndicatorInstance('EMA')],
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const sentiment = useMemo(() => computeMacroSentiment(quotes), [quotes]);
  const primaryWatchlist = watchlists[0]?.symbols || HERO_SYMBOLS;
  const sessionSnapshot = useMemo(
    () => getActiveTradingSessions(new Date(Math.floor(nowMs / 30000) * 30000)),
    [Math.floor(nowMs / 30000)]
  );

  const upcomingHighEvents = useMemo(
    () =>
      calendarEvents
        .filter((e) => e.impact === 'High' || e.currency === 'USD')
        .slice(0, 6),
    [calendarEvents]
  );

  return (
    <div className="space-y-4 sbt-view-enter">
      {/* Top Macro Benchmark Strip */}
      <section aria-label="Primary macro benchmarks">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Global Market Overview
            </h2>
            <p className="text-xs text-slate-400">
              Where Intelligence Meets the Market · Live benchmarks &amp; macro liquidity pulse
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              data-testid="trading-session-strip"
              className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-400"
            >
              {sessionSnapshot.sessions.map((s, idx) => (
                <React.Fragment key={s.id}>
                  {idx > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                  <span className={s.open ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                    {s.label} {s.open ? 'ON' : 'OFF'}
                  </span>
                </React.Fragment>
              ))}
              {sessionSnapshot.overlap && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-amber-400 font-semibold">{sessionSnapshot.overlap} Overlap</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => refreshMarketQuotes()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0D131F] hover:bg-[#131B2B] border border-slate-800 text-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${quotesLoading ? 'animate-spin' : ''}`} />
              Sync Quotes
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {HERO_SYMBOLS.map((sym) => {
            const q = quotes[sym];
            const inst = getInstrument(sym);
            const up = (q?.changePercent ?? 0) >= 0;
            const isActive = overviewPane.symbol === sym;
            const stale = q ? isQuoteStale(q.lastUpdated, nowMs, 5000) : false;
            const volPct = computeIntradayVolatilityPct(q);
            return (
              <button
                key={sym}
                type="button"
                onClick={() => setOverviewPane((p) => ({ ...p, symbol: sym }))}
                className={`sbt-card-interactive text-left p-3 rounded-lg border ${
                  isActive
                    ? 'bg-[#131B2B] border-amber-500/60'
                    : 'bg-[#0D131F] border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-slate-100">{sym}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      stale ? 'text-amber-400' : q?.feedStatus === 'LIVE_WS' ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {stale ? 'STALE' : q?.feedStatus === 'LIVE_WS' ? 'WS' : q?.feedStatus === 'DISCONNECTED' ? 'OFF' : '1s'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                  {q && q.price > 0 ? q.price.toFixed(inst.decimals) : quotesLoading ? '---' : 'N/A'}
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className={up ? 'text-emerald-400' : 'text-rose-400'}>
                    {q && q.price > 0 ? `${up ? '+' : ''}${q.changePercent.toFixed(2)}%` : '--'}
                  </span>
                  <span className="text-slate-500">
                    {volPct !== null ? `Rng ${volPct.toFixed(2)}%` : q?.source || inst.assetClass}
                  </span>
                </div>
                {q && q.price > 0 && (
                  <div className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-500 truncate">
                    B {q.bid.toFixed(inst.decimals)} · A {q.ask.toFixed(inst.decimals)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Chart + Watchlist Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 min-w-0">
          <ChartPane
            pane={overviewPane}
            activeTool="cursor"
            onToolComplete={() => {}}
            onUpdatePane={(patch) => setOverviewPane((p) => ({ ...p, ...patch }))}
            onOpenIndicators={() => openSymbolInChart(overviewPane.symbol)}
            onEditIndicator={() => openSymbolInChart(overviewPane.symbol)}
            onRemoveIndicator={(id) =>
              setOverviewPane((p) => ({
                ...p,
                indicators: p.indicators.filter((i) => i.instanceId !== id),
              }))
            }
            onQuickAlert={async (symbol, price) => {
              const target = Number((price * 1.002).toFixed(2));
              await saveAlerts([
                {
                  id: `alert_${Date.now()}`,
                  type: 'PRICE',
                  symbol,
                  condition: 'ABOVE',
                  targetValue: target,
                  message: `${symbol} crossed ${target}`,
                  channels: ['web', 'browser'],
                  active: true,
                  triggered: false,
                  createdAt: new Date().toISOString(),
                },
                ...alerts,
              ]);
              pushNotification({
                title: `Alert Set: ${symbol}`,
                body: `Target ${target}`,
                severity: 'info',
              });
            }}
            height={510}
          />
        </div>

        {/* Watchlist + Macro Sentiment Panel */}
        <div className="xl:col-span-4 flex flex-col gap-3">
          <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display text-sm font-semibold text-slate-100">Macro Sentiment</h3>
              <button
                type="button"
                onClick={() => setNav('intelligence')}
                className="text-xs text-amber-400 hover:underline inline-flex items-center gap-0.5"
              >
                Intelligence <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 bg-[#090E18] border border-slate-800/80 rounded">
                <div className="text-slate-400">Regime</div>
                <div className={`font-mono font-semibold mt-0.5 ${sentiment.regime === 'RISK ON' ? 'text-emerald-400' : sentiment.regime === 'RISK OFF' ? 'text-rose-400' : 'text-amber-400'}`}>
                  {sentiment.regime}
                </div>
              </div>
              <div className="p-2 bg-[#090E18] border border-slate-800/80 rounded">
                <div className="text-slate-400">Gold Bias</div>
                <div className={`font-mono font-semibold mt-0.5 ${sentiment.goldSentiment === 'Bullish' ? 'text-emerald-400' : sentiment.goldSentiment === 'Bearish' ? 'text-rose-400' : 'text-slate-200'}`}>
                  {sentiment.goldSentiment}
                </div>
              </div>
              <div className="p-2 bg-[#090E18] border border-slate-800/80 rounded">
                <div className="text-slate-400">USD Strength</div>
                <div className="font-mono font-semibold mt-0.5 text-cyan-400">{sentiment.usdStrength}</div>
              </div>
              <div className="p-2 bg-[#090E18] border border-slate-800/80 rounded">
                <div className="text-slate-400">10Y-2Y Spread</div>
                <div className="font-mono font-semibold mt-0.5 text-slate-200 tabular-nums">
                  {sentiment.yieldCurveSpread >= 0 ? '+' : ''}
                  {sentiment.yieldCurveSpread.toFixed(3)}%
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3.5 flex-1">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display text-sm font-semibold text-slate-100">Active Watchlist</h3>
              <button
                type="button"
                onClick={() => setNav('market_watch')}
                className="text-xs text-amber-400 hover:underline inline-flex items-center gap-0.5"
              >
                Manage <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-slate-800/70">
              {primaryWatchlist.slice(0, 8).map((sym) => {
                const q = quotes[sym];
                const inst = getInstrument(sym);
                const up = (q?.changePercent ?? 0) >= 0;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setOverviewPane((p) => ({ ...p, symbol: sym }))}
                    className="w-full flex items-center justify-between py-2 text-xs hover:bg-[#131B2B]/60 px-1.5 rounded transition-colors"
                  >
                    <div className="text-left">
                      <div className="font-mono font-semibold text-slate-100">{sym}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[120px]">{inst.name}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-slate-100">{q && q.price > 0 ? q.price.toFixed(inst.decimals) : '--'}</div>
                      <div className={up ? 'text-emerald-400' : 'text-rose-400'}>
                        {q && q.price > 0 ? `${up ? '+' : ''}${q.changePercent.toFixed(2)}%` : '--'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Breaking News + Upcoming High-Impact Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Radar Makro Terbaru (Bahasa Indonesia + Real-Time 1 Detik) */}
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3 gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-100">Radar Makro Terbaru (ID)</h3>
              <span className="inline-flex items-center gap-1 text-emerald-400 text-[10px] font-mono tabular-nums">
                <Radio className="w-2.5 h-2.5" />
                LIVE 1s · {formatTimeWithSecondsInZone(new Date(nowMs).toISOString(), timezone)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNav('macro_radar')}
              className="text-xs text-amber-400 hover:underline inline-flex items-center gap-0.5 shrink-0"
            >
              Buka Radar <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          {newsLoading && news.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">Menyinkronkan berita ekonomi global real-time...</div>
          ) : news.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">Belum ada berita terbaru saat ini.</div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {news.slice(0, 5).map((item) => (
                <div key={item.id} className="py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                    <span className={item.urgency === 'CRITICAL' ? 'text-rose-400 font-semibold' : item.urgency === 'HIGH' ? 'text-amber-400' : 'text-cyan-400'}>
                      {urgencyIdLabel(item.urgency)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_ID_MAP[item.category] || item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">{formatRelId(item.publishedAt, nowMs)} ({formatTimeInZone(item.publishedAt, timezone)} WIB)</span>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block text-sm font-medium text-slate-100 hover:text-amber-400 transition-colors"
                  >
                    {item.indonesianTitle}
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Economic Events */}
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-100">Upcoming Economic Events (WIB)</h3>
            <button
              type="button"
              onClick={() => setNav('calendar')}
              className="text-xs text-amber-400 hover:underline inline-flex items-center gap-0.5"
            >
              Full Calendar <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          {upcomingHighEvents.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">No scheduled economic events loaded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-800">
                    <th className="pb-2 font-medium">Time</th>
                    <th className="pb-2 font-medium">CCY</th>
                    <th className="pb-2 font-medium">Event</th>
                    <th className="pb-2 font-medium text-right">Prev</th>
                    <th className="pb-2 font-medium text-right">Fcst</th>
                    <th className="pb-2 font-medium text-right">Act</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {upcomingHighEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#131B2B]/50">
                      <td className="py-2 text-slate-300">{formatTimeInZone(ev.dateIso, timezone)}</td>
                      <td className="py-2 font-semibold text-amber-400">{ev.currency}</td>
                      <td className="py-2 font-sans text-slate-200 max-w-[180px] truncate">{ev.title}</td>
                      <td className="py-2 text-right text-slate-400">{ev.previous}</td>
                      <td className="py-2 text-right text-cyan-400">{ev.forecast}</td>
                      <td className="py-2 text-right text-slate-100 font-semibold">{ev.actual}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
