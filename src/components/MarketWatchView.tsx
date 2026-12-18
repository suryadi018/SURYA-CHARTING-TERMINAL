import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, LineChart, Plus, Search, Trash2 } from 'lucide-react';
import { INSTRUMENTS, getInstrument } from '../lib/instruments';
import { formatTimeInZone } from '../lib/analytics';
import { computeIntradayVolatilityPct, getQuoteAgeSeconds, isQuoteStale } from '../lib/marketSession';
import { useTerminal } from '../context/TerminalContext';
import type { AssetClass } from '../types/terminal';

const ASSET_CLASSES: ('ALL' | AssetClass)[] = ['ALL', 'FOREX', 'CRYPTO', 'INDICES', 'COMMODITIES', 'STOCKS', 'BONDS'];

export function MarketWatchView() {
  const {
    quotes,
    quotesLoading,
    watchlists,
    saveWatchlists,
    openSymbolInChart,
    alerts,
    saveAlerts,
    pushNotification,
    timezone,
  } = useTerminal();

  const [activeWlId, setActiveWlId] = useState(watchlists[0]?.id || '');
  const [newWlName, setNewWlName] = useState('');
  const [assetFilter, setAssetFilter] = useState<'ALL' | AssetClass>('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'watchlist' | 'all'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  const activeWatchlist = watchlists.find((w) => w.id === activeWlId) || watchlists[0];

  const displayedInstruments = useMemo(() => {
    const base =
      viewMode === 'watchlist' && activeWatchlist
        ? activeWatchlist.symbols.map((s) => getInstrument(s))
        : INSTRUMENTS;

    return base.filter((inst) => {
      const matchClass = assetFilter === 'ALL' || inst.assetClass === assetFilter;
      const matchSearch =
        !search.trim() ||
        inst.symbol.toLowerCase().includes(search.toLowerCase()) ||
        inst.name.toLowerCase().includes(search.toLowerCase());
      return matchClass && matchSearch;
    });
  }, [viewMode, activeWatchlist, assetFilter, search]);

  const handleCreateWatchlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWlName.trim()) return;
    const next = [
      ...watchlists,
      { id: `wl_${Date.now()}`, name: newWlName.trim(), symbols: ['XAUUSD', 'DXY', 'BTCUSD'] },
    ];
    await saveWatchlists(next);
    setActiveWlId(next[next.length - 1].id);
    setNewWlName('');
  };

  const toggleSymbolInWatchlist = async (symbol: string) => {
    if (!activeWatchlist) return;
    const exists = activeWatchlist.symbols.includes(symbol);
    const updatedSymbols = exists
      ? activeWatchlist.symbols.filter((s) => s !== symbol)
      : [...activeWatchlist.symbols, symbol];
    await saveWatchlists(
      watchlists.map((w) => (w.id === activeWatchlist.id ? { ...w, symbols: updatedSymbols } : w))
    );
  };

  const moveSymbol = async (symbol: string, dir: -1 | 1) => {
    if (!activeWatchlist) return;
    const arr = [...activeWatchlist.symbols];
    const idx = arr.indexOf(symbol);
    if (idx === -1) return;
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    await saveWatchlists(
      watchlists.map((w) => (w.id === activeWatchlist.id ? { ...w, symbols: arr } : w))
    );
  };

  const handleSetQuickAlert = async (symbol: string, currentPrice: number) => {
    if (!currentPrice) return;
    const target = Number((currentPrice * 1.003).toFixed(getInstrument(symbol).decimals));
    await saveAlerts([
      {
        id: `alert_${Date.now()}`,
        type: 'PRICE',
        symbol,
        condition: 'ABOVE',
        targetValue: target,
        message: `${symbol} crossed above ${target}`,
        channels: ['web', 'browser'],
        active: true,
        triggered: false,
        createdAt: new Date().toISOString(),
      },
      ...alerts,
    ]);
    pushNotification({
      title: `Alert Armed: ${symbol}`,
      body: `Trigger set above ${target}`,
      severity: 'info',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Market Watch &amp; Multi-Asset Watchlists
          </h2>
          <p className="text-xs text-slate-400">
            Real-time Bid/Ask, Spread, 24h Range, Session Status, and Feed Provenance
          </p>
        </div>

        <form onSubmit={handleCreateWatchlist} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={newWlName}
            onChange={(e) => setNewWlName(e.target.value)}
            placeholder="New watchlist name..."
            className="min-w-0 flex-1 sm:w-44 bg-[#0D131F] border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Watchlist
          </button>
        </form>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-2.5 sm:px-3 py-1 text-xs rounded ${viewMode === 'all' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'}`}
            >
              All ({INSTRUMENTS.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('watchlist')}
              className={`px-2.5 sm:px-3 py-1 text-xs rounded ${viewMode === 'watchlist' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'}`}
            >
              Watchlist ({activeWatchlist?.symbols.length || 0})
            </button>
          </div>

          <select
            aria-label="Select active watchlist"
            value={activeWatchlist?.id || ''}
            onChange={(e) => setActiveWlId(e.target.value)}
            className="bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 min-w-0 max-w-full"
          >
            {watchlists.map((wl) => (
              <option key={wl.id} value={wl.id}>
                {wl.name} ({wl.symbols.length})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800 overflow-x-auto no-scrollbar max-w-full">
            {ASSET_CLASSES.map((ac) => (
              <button
                key={ac}
                type="button"
                onClick={() => setAssetFilter(ac)}
                className={`shrink-0 px-2 py-1 text-[11px] font-mono rounded ${
                  assetFilter === ac ? 'bg-slate-700 text-slate-100 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ac}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-56 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter symbol or asset..."
            className="w-full bg-[#131B2B] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Quotes Table & Mobile Cards */}
      <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg overflow-hidden">
        {/* Mobile Market Cards */}
        <div className="md:hidden divide-y divide-slate-800/70 font-mono tabular-nums">
          {displayedInstruments.map((inst) => {
            const q = quotes[inst.symbol];
            const inWl = activeWatchlist?.symbols.includes(inst.symbol);
            const up = (q?.changePercent ?? 0) >= 0;
            const volPct = computeIntradayVolatilityPct(q);
            const stale = q ? isQuoteStale(q.lastUpdated, nowMs, 5000) : false;
            const ageSec = q ? getQuoteAgeSeconds(q.lastUpdated, nowMs) : null;
            return (
              <div key={`m_${inst.symbol}`} className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-100">{inst.symbol}</span>
                      <span className="text-[10px] text-slate-500">· {inst.assetClass}</span>
                    </div>
                    <div className="font-sans text-[11px] text-slate-400 truncate">{inst.name}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-slate-100">
                      {q && q.price > 0 ? q.price.toFixed(inst.decimals) : quotesLoading ? '...' : 'N/A'}
                    </div>
                    <div className={`text-[11px] font-semibold ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {q && q.price > 0 ? `${up ? '+' : ''}${q.changePercent.toFixed(2)}%` : '--'}
                      {volPct !== null ? ` · Rng ${volPct.toFixed(2)}%` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 bg-[#090E18] border border-slate-800/80 rounded px-2.5 py-1.5">
                  <span>
                    B/A:{' '}
                    {q && q.price > 0 ? `${q.bid.toFixed(inst.decimals)} / ${q.ask.toFixed(inst.decimals)}` : '--'}
                  </span>
                  <span>
                    Spd: {q && q.price > 0 ? q.spread.toFixed(Math.min(inst.decimals, 4)) : '--'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 font-sans">
                  <div className={`text-[10px] font-mono truncate ${stale ? 'text-amber-400' : 'text-emerald-400/90'}`}>
                    {q ? `${q.marketOpen ? 'Open' : 'Closed'} · ${q.source}${stale && ageSec !== null ? ` · STALE (${ageSec}s)` : ''}` : 'Connecting'}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {viewMode === 'watchlist' && (
                      <>
                        <button
                          type="button"
                          aria-label={`Move ${inst.symbol} up mobile`}
                          onClick={() => moveSymbol(inst.symbol, -1)}
                          className="p-1.5 rounded bg-slate-800 text-slate-300"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${inst.symbol} down mobile`}
                          onClick={() => moveSymbol(inst.symbol, 1)}
                          className="p-1.5 rounded bg-slate-800 text-slate-300"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Open ${inst.symbol} chart mobile`}
                      onClick={() => openSymbolInChart(inst.symbol)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200"
                    >
                      <LineChart className="w-3.5 h-3.5" />
                      Chart
                    </button>
                    <button
                      type="button"
                      aria-label={`Alert for ${inst.symbol} mobile`}
                      onClick={() => handleSetQuickAlert(inst.symbol, q?.price || 0)}
                      className="p-1.5 rounded bg-slate-800 text-slate-200"
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${inWl ? 'Remove' : 'Add'} ${inst.symbol} watchlist mobile`}
                      onClick={() => toggleSymbolInWatchlist(inst.symbol)}
                      className={`p-1.5 rounded ${
                        inWl ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {inWl ? <Trash2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#090E18] text-slate-400 border-b border-slate-800 text-left">
                <th className="py-2.5 px-3 font-medium">Instrument</th>
                <th className="py-2.5 px-3 font-medium">Class</th>
                <th className="py-2.5 px-3 font-medium text-right">Last</th>
                <th className="py-2.5 px-3 font-medium text-right">Bid / Ask</th>
                <th className="py-2.5 px-3 font-medium text-right">Spread</th>
                <th className="py-2.5 px-3 font-medium text-right">Change %</th>
                <th className="py-2.5 px-3 font-medium text-right">Vol %</th>
                <th className="py-2.5 px-3 font-medium text-right">Day High / Low</th>
                <th className="py-2.5 px-3 font-medium text-right">Volume</th>
                <th className="py-2.5 px-3 font-medium">Status &amp; Source</th>
                <th className="py-2.5 px-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {displayedInstruments.map((inst) => {
                const q = quotes[inst.symbol];
                const inWl = activeWatchlist?.symbols.includes(inst.symbol);
                const up = (q?.changePercent ?? 0) >= 0;
                const volPct = computeIntradayVolatilityPct(q);
                const stale = q ? isQuoteStale(q.lastUpdated, nowMs, 5000) : false;
                const ageSec = q ? getQuoteAgeSeconds(q.lastUpdated, nowMs) : null;
                return (
                  <tr key={inst.symbol} className="hover:bg-[#131B2B]/60 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-100">{inst.symbol}</div>
                      <div className="font-sans text-[11px] text-slate-400">{inst.name}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{inst.assetClass}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-100">
                      {q && q.price > 0 ? q.price.toFixed(inst.decimals) : quotesLoading ? '...' : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {q && q.price > 0 ? `${q.bid.toFixed(inst.decimals)} / ${q.ask.toFixed(inst.decimals)}` : '--'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {q && q.price > 0 ? q.spread.toFixed(Math.min(inst.decimals, 4)) : '--'}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {q && q.price > 0 ? `${up ? '+' : ''}${q.changePercent.toFixed(2)}%` : '--'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300/90">
                      {volPct !== null ? `${volPct.toFixed(2)}%` : '--'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {q && q.price > 0 ? `${q.high24h.toFixed(inst.decimals)} / ${q.low24h.toFixed(inst.decimals)}` : '--'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {q && q.volume > 0 ? Math.round(q.volume).toLocaleString() : '--'}
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="text-slate-300">
                        {q ? `${q.marketOpen ? 'Open' : 'Closed'} · ${q.source}` : 'Connecting'}
                      </div>
                      <div className={`text-[10px] font-mono tabular-nums ${stale ? 'text-amber-400' : 'text-emerald-400/90'}`}>
                        {stale && ageSec !== null
                          ? `Stale (${ageSec}s)`
                          : q?.feedStatus === 'LIVE_WS'
                          ? 'Real-time 1s WS'
                          : q?.feedStatus === 'DELAYED_POLL'
                          ? 'Live 1s Feed'
                          : q?.feedStatus || 'Pending'}{' '}
                        {q?.lastUpdated ? `· ${formatTimeInZone(q.lastUpdated, timezone)}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {viewMode === 'watchlist' && (
                          <>
                            <button
                              type="button"
                              aria-label={`Move ${inst.symbol} up`}
                              onClick={() => moveSymbol(inst.symbol, -1)}
                              className="p-1 text-slate-400 hover:text-slate-100"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${inst.symbol} down`}
                              onClick={() => moveSymbol(inst.symbol, 1)}
                              className="p-1 text-slate-400 hover:text-slate-100"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          aria-label={`Open ${inst.symbol} chart`}
                          onClick={() => openSymbolInChart(inst.symbol)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 transition-colors"
                          title="Open Chart"
                        >
                          <LineChart className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Alert for ${inst.symbol}`}
                          onClick={() => handleSetQuickAlert(inst.symbol, q?.price || 0)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 transition-colors"
                          title="Set Alert"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${inWl ? 'Remove' : 'Add'} ${inst.symbol} watchlist`}
                          onClick={() => toggleSymbolInWatchlist(inst.symbol)}
                          className={`p-1.5 rounded transition-colors ${
                            inWl ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                          }`}
                          title={inWl ? 'Remove from Watchlist' : 'Add to Watchlist'}
                        >
                          {inWl ? <Trash2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
