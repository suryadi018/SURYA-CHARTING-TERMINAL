import React, { useMemo, useState } from 'react';
import { CheckCircle2, Cloud, History, Plus, Trash2 } from 'lucide-react';
import {
  calculatePortfolioSummary,
  calculatePositionPnL,
  calculateRiskReward,
  formatDateInZone,
} from '../lib/analytics';
import { INSTRUMENTS, getInstrument } from '../lib/instruments';
import { useTerminal } from '../context/TerminalContext';
import type { ActivityCategory, PortfolioPosition } from '../types/terminal';

export function PortfolioView() {
  const {
    positions,
    savePositions,
    quotes,
    timezone,
    activityHistory,
    deleteActivityEntry,
    isGuest,
    setAuthModalOpen,
  } = useTerminal();

  const [activityFilter, setActivityFilter] = useState<'ALL' | ActivityCategory>('ALL');

  const [symbol, setSymbol] = useState('XAUUSD');
  const [side, setSide] = useState<'LONG' | 'SHORT'>('LONG');
  const [entryPrice, setEntryPrice] = useState('2640');
  const [stopLoss, setStopLoss] = useState('2625');
  const [takeProfit, setTakeProfit] = useState('2685');
  const [lotSize, setLotSize] = useState('0.2');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const summary = useMemo(
    () => calculatePortfolioSummary(positions, quotes, 100000),
    [positions, quotes]
  );

  const previewRR = calculateRiskReward(
    side,
    Number(entryPrice) || 0,
    Number(stopLoss) || 0,
    Number(takeProfit) || 0
  );

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const entry = Number(entryPrice);
    const sl = Number(stopLoss);
    const tp = Number(takeProfit);
    const lot = Number(lotSize);

    if (!entry || !sl || !tp || !lot || lot <= 0) {
      setFormError('Entry, Stop Loss, Take Profit, and positive Lot Size are required.');
      return;
    }

    const newPos: PortfolioPosition = {
      id: `pos_${Date.now()}`,
      symbol,
      side,
      entryPrice: entry,
      stopLoss: sl,
      takeProfit: tp,
      lotSize: lot,
      status: 'OPEN',
      openedAt: new Date().toISOString(),
      notes: notes.trim() || undefined,
    };
    await savePositions([newPos, ...positions]);
    setNotes('');
  };

  const handleClosePosition = async (pos: PortfolioPosition) => {
    const closePrice = quotes[pos.symbol]?.price || pos.entryPrice;
    const next = positions.map((p) =>
      p.id === pos.id
        ? { ...p, status: 'CLOSED' as const, closePrice, closedAt: new Date().toISOString() }
        : p
    );
    await savePositions(next);
  };

  const handleDelete = async (id: string) => {
    await savePositions(positions.filter((p) => p.id !== id));
  };

  // Equity curve SVG geometry
  const eqPoints = summary.equityCurve;
  const minEq = Math.min(...eqPoints.map((p) => p.equity), 99000);
  const maxEq = Math.max(...eqPoints.map((p) => p.equity), 101000);
  const rangeEq = Math.max(1, maxEq - minEq);
  const svgWidth = 640;
  const svgHeight = 140;
  const polyPoints = eqPoints
    .map((pt, idx) => {
      const x = eqPoints.length === 1 ? svgWidth / 2 : (idx / (eqPoints.length - 1)) * (svgWidth - 20) + 10;
      const y = svgHeight - 15 - ((pt.equity - minEq) / rangeEq) * (svgHeight - 30);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-100">
          Portfolio &amp; Risk Management Ledger
        </h2>
        <p className="text-xs text-slate-400">
          Track open exposure, Stop Loss / Take Profit R:R ratios, Win Rate, and live Equity Curve
        </p>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono tabular-nums">
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Net PnL</div>
          <div className={`mt-1 text-base font-bold ${summary.netPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {summary.netPnL >= 0 ? '+' : ''}${summary.netPnL.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Unrealized MtM</div>
          <div className={`mt-1 text-base font-bold ${summary.totalUnrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {summary.totalUnrealizedPnL >= 0 ? '+' : ''}${summary.totalUnrealizedPnL.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Realized PnL</div>
          <div className={`mt-1 text-base font-bold ${summary.totalRealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {summary.totalRealizedPnL >= 0 ? '+' : ''}${summary.totalRealizedPnL.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Win Rate</div>
          <div className="mt-1 text-base font-bold text-amber-400">{summary.winRate}%</div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Avg Risk / Reward</div>
          <div className="mt-1 text-base font-bold text-cyan-400">1 : {summary.avgRiskReward}</div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
          <div className="font-sans text-[11px] text-slate-400">Positions</div>
          <div className="mt-1 text-base font-bold text-slate-100">
            {summary.openTrades} Open · {summary.closedTrades} Closed
          </div>
        </div>
      </div>

      {/* Add Position + Equity Curve Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleAddPosition}
          className="lg:col-span-5 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-100">Log Trade Position</h3>
            <span className="font-mono text-xs text-amber-400">R:R 1 : {previewRR}</span>
          </div>

          {formError && (
            <div className="bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs px-3 py-2 rounded">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="block">
              <span className="text-slate-400">Symbol</span>
              <select
                value={symbol}
                onChange={(e) => {
                  const sym = e.target.value;
                  setSymbol(sym);
                  const live = quotes[sym]?.price;
                  if (live) {
                    const dec = getInstrument(sym).decimals;
                    setEntryPrice(live.toFixed(dec));
                    setStopLoss((live * 0.994).toFixed(dec));
                    setTakeProfit((live * 1.012).toFixed(dec));
                  }
                }}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
              >
                {INSTRUMENTS.map((i) => (
                  <option key={i.symbol} value={i.symbol}>
                    {i.symbol}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Direction</span>
              <select
                value={side}
                onChange={(e) => setSide(e.target.value as 'LONG' | 'SHORT')}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
              >
                <option value="LONG">LONG (Buy)</option>
                <option value="SHORT">SHORT (Sell)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Entry Price</span>
              <input
                type="number"
                step="any"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-slate-400">Lot Size</span>
              <input
                type="number"
                step="0.01"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-slate-400">Stop Loss</span>
              <input
                type="number"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-rose-300"
              />
            </label>

            <label className="block">
              <span className="text-slate-400">Take Profit</span>
              <input
                type="number"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-emerald-300"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="text-slate-400">Thesis / Notes</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. FOMC liquidity sweep + 4H bullish OB"
              className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
          >
            <Plus className="w-4 h-4" />
            Add Position
          </button>
        </form>

        {/* Equity Curve */}
        <div className="lg:col-span-7 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">Account Equity Curve</h3>
              <p className="text-xs text-slate-400">Base Capital: $100,000 · Realized + Live MtM</p>
            </div>
            <span className="font-mono text-sm font-bold text-slate-100 tabular-nums">
              ${(100000 + summary.netPnL).toLocaleString()}
            </span>
          </div>

          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-40 bg-[#090E18] border border-slate-800/70 rounded">
            <polyline
              fill="none"
              stroke={summary.netPnL >= 0 ? '#10B981' : '#EF4444'}
              strokeWidth="2.5"
              points={polyPoints}
            />
            {eqPoints.map((pt, idx) => {
              const x = eqPoints.length === 1 ? svgWidth / 2 : (idx / (eqPoints.length - 1)) * (svgWidth - 20) + 10;
              const y = svgHeight - 15 - ((pt.equity - minEq) / rangeEq) * (svgHeight - 30);
              return <circle key={idx} cx={x} cy={y} r="3.5" fill="#D4AF37" />;
            })}
          </svg>
        </div>
      </div>

      {/* Positions & History Ledger */}
      <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#090E18] text-slate-400 border-b border-slate-800 text-left">
                <th className="py-2.5 px-3 font-medium">Symbol</th>
                <th className="py-2.5 px-3 font-medium">Side</th>
                <th className="py-2.5 px-3 font-medium text-right">Lots</th>
                <th className="py-2.5 px-3 font-medium text-right">Entry</th>
                <th className="py-2.5 px-3 font-medium text-right">SL / TP</th>
                <th className="py-2.5 px-3 font-medium text-right">Mark / Exit</th>
                <th className="py-2.5 px-3 font-medium text-right">R:R</th>
                <th className="py-2.5 px-3 font-medium text-right">PnL (USD)</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {positions.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center font-sans text-slate-400">
                    No trading positions logged yet.
                  </td>
                </tr>
              ) : (
                positions.map((pos) => {
                  const inst = getInstrument(pos.symbol);
                  const current = quotes[pos.symbol]?.price || pos.entryPrice;
                  const pnl = calculatePositionPnL(pos, current);
                  const rr = calculateRiskReward(pos.side, pos.entryPrice, pos.stopLoss, pos.takeProfit);
                  return (
                    <tr key={pos.id} className="hover:bg-[#131B2B]/50">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-100">{pos.symbol}</div>
                        <div className="font-sans text-[10px] text-slate-500">{formatDateInZone(pos.openedAt, timezone)}</div>
                      </td>
                      <td className={`py-2.5 px-3 font-semibold ${pos.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {pos.side}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-200">{pos.lotSize}</td>
                      <td className="py-2.5 px-3 text-right text-slate-200">{pos.entryPrice.toFixed(inst.decimals)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">
                        {pos.stopLoss.toFixed(inst.decimals)} / {pos.takeProfit.toFixed(inst.decimals)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-200">
                        {(pos.status === 'CLOSED' && pos.closePrice ? pos.closePrice : current).toFixed(inst.decimals)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-400">1:{rr}</td>
                      <td className={`py-2.5 px-3 text-right font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {pnl >= 0 ? '+' : ''}${pnl.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        <span className={pos.status === 'OPEN' ? 'text-cyan-400 font-semibold' : 'text-slate-400'}>
                          {pos.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {pos.status === 'OPEN' && (
                          <button
                            type="button"
                            aria-label={`Close ${pos.symbol} position`}
                            onClick={() => handleClosePosition(pos)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 rounded mr-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Close
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete ${pos.symbol} position`}
                          onClick={() => handleDelete(pos.id)}
                          className="p-1 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Terminal Activity & Entry History Ledger */}
      <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#090E18]">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-amber-400" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Riwayat Aktivitas &amp; Entri Terminal
              </h3>
              <p className="text-[11px] text-slate-400">
                Rekam jejak entry posisi, drawing tools, template chart, alert, dan konsultasi AI lintas perangkat
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isGuest && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-amber-500/15 border border-amber-500/40 text-amber-300 rounded hover:bg-amber-500/25"
              >
                <Cloud className="w-3 h-3" />
                Simpan ke Google
              </button>
            )}
            <div className="flex flex-wrap items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800">
              {(['ALL', 'ENTRY', 'DRAWING', 'CHART', 'ALERT', 'AI'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActivityFilter(cat)}
                  className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
                    activityFilter === cat
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-800/60 max-h-80 overflow-y-auto">
          {activityHistory
            .filter((item) => activityFilter === 'ALL' || item.category === activityFilter)
            .slice(0, 60)
            .map((item) => {
              const catClass =
                item.category === 'ENTRY'
                  ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                  : item.category === 'DRAWING'
                  ? 'text-amber-300 bg-amber-500/10 border-amber-500/30'
                  : item.category === 'CHART'
                  ? 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30'
                  : item.category === 'ALERT'
                  ? 'text-orange-300 bg-orange-500/10 border-orange-500/30'
                  : 'text-violet-300 bg-violet-500/10 border-violet-500/30';

              return (
                <div
                  key={item.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#131B2B]/50 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${catClass}`}>
                        {item.category}
                      </span>
                      <span className="font-medium text-slate-100 truncate">{item.action}</span>
                      {item.symbol && (
                        <span className="font-mono text-[11px] text-amber-400">{item.symbol}</span>
                      )}
                    </div>
                    {item.detail && <div className="text-[11px] text-slate-400 truncate">{item.detail}</div>}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono text-[10px] text-slate-500">
                      <div>{formatDateInZone(item.createdAt, timezone)}</div>
                      <div>{item.deviceLabel}</div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete activity ${item.action}`}
                      onClick={() => void deleteActivityEntry(item.id)}
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

          {activityHistory.filter((item) => activityFilter === 'ALL' || item.category === activityFilter).length === 0 && (
            <div className="py-8 text-center text-xs text-slate-400">
              Belum ada riwayat aktivitas tercatat. Tambahkan drawing di chart, entry posisi, atau tanya SURYA AI.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
