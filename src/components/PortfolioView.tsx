import React, { useMemo, useState } from 'react';
import { Activity, CalendarCheck2, CheckCircle2, Cloud, History, Link2, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  calculateDailyPortfolioRecap,
  calculatePortfolioSummary,
  calculatePositionPnL,
  calculateRiskReward,
  computeDefaultOrderLevels,
  formatDateInZone,
  validateTradeOrder,
} from '../lib/analytics';
import { INSTRUMENTS, getInstrument } from '../lib/instruments';
import {
  formatLatencyMs,
  generateOrderRequestId,
  MT5_DELIVERY_TARGET_MS,
  summarizeMt5Latencies,
} from '../lib/executionMetrics';
import { computeAdvancedPortfolioStats } from '../lib/marketSession';
import { useTerminal } from '../context/TerminalContext';
import type { ActivityCategory, Mt5LivePosition, PortfolioPosition } from '../types/terminal';

function formatUsdSigned(val: number): string {
  const prefix = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${prefix}$${Math.abs(val).toLocaleString()}`;
}

function formatMt5Currency(val: number | undefined, currency = '$', signed = false): string {
  if (val === undefined || !Number.isFinite(val)) return '—';
  const formatted = Math.abs(val).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!signed) {
    return `${val < 0 ? '-' : ''}${currency} ${formatted}`;
  }
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${currency} ${formatted}`;
}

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
    mt5Config,
    mt5Telemetry,
    mt5Orders,
    dispatchMt5Order,
    setNav,
  } = useTerminal();

  const [activityFilter, setActivityFilter] = useState<'ALL' | ActivityCategory>('ALL');
  const [closingMt5Ticket, setClosingMt5Ticket] = useState<number | null>(null);

  const [symbol, setSymbol] = useState('XAUUSD');
  const [side, setSide] = useState<'LONG' | 'SHORT'>('LONG');
  const [entryPrice, setEntryPrice] = useState('2640');
  const [stopLoss, setStopLoss] = useState('2625');
  const [takeProfit, setTakeProfit] = useState('2685');
  const [lotSize, setLotSize] = useState('0.2');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const summary = useMemo(
    () => calculatePortfolioSummary(positions, quotes, 100000),
    [positions, quotes]
  );

  const dailyRecap = useMemo(
    () => calculateDailyPortfolioRecap(positions, quotes, timezone),
    [positions, quotes, timezone]
  );

  const advStats = useMemo(
    () => computeAdvancedPortfolioStats(positions, quotes),
    [positions, quotes]
  );

  const mt5LatencySummary = useMemo(() => summarizeMt5Latencies(mt5Orders), [mt5Orders]);

  const previewRR = calculateRiskReward(
    side,
    Number(entryPrice) || 0,
    Number(stopLoss) || 0,
    Number(takeProfit) || 0
  );

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    setFormError(null);
    const entry = Number(entryPrice);
    const sl = Number(stopLoss);
    const tp = Number(takeProfit);
    const lot = Number(lotSize);

    const validationErr = validateTradeOrder({
      side,
      entryPrice: entry,
      stopLoss: sl,
      takeProfit: tp,
      lotSize: lot,
    });
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    const newPos: PortfolioPosition = {
      id: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
    await savePositions([newPos, ...positions], { clientClickedAt, requestId });
    setNotes('');
  };

  const handleCloseMt5LivePosition = async (mt5Pos: Mt5LivePosition) => {
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    setClosingMt5Ticket(mt5Pos.ticket);
    try {
      const commentPosId =
        mt5Pos.comment && mt5Pos.comment.startsWith('SBT:')
          ? mt5Pos.comment.slice(4)
          : `mt5t_${mt5Pos.ticket}`;
      await dispatchMt5Order({
        positionId: commentPosId,
        action: 'CLOSE',
        symbol: mt5Pos.symbol,
        side: mt5Pos.side,
        lotSize: mt5Pos.volume,
        entryPrice: mt5Pos.currentPrice || mt5Pos.openPrice,
        stopLoss: mt5Pos.stopLoss,
        takeProfit: mt5Pos.takeProfit,
        mt5Ticket: mt5Pos.ticket,
        clientClickedAt,
        requestId,
      });
    } finally {
      setClosingMt5Ticket(null);
    }
  };

  const handleClosePosition = async (pos: PortfolioPosition) => {
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    const closePrice = quotes[pos.symbol]?.price || pos.entryPrice;
    const next = positions.map((p) =>
      p.id === pos.id
        ? { ...p, status: 'CLOSED' as const, closePrice, closedAt: new Date().toISOString() }
        : p
    );
    await savePositions(next, { clientClickedAt, requestId });
  };

  const handleStartEditSlTp = (pos: PortfolioPosition) => {
    const dec = getInstrument(pos.symbol).decimals;
    setEditingPosId(pos.id);
    setEditSl(pos.stopLoss.toFixed(dec));
    setEditTp(pos.takeProfit.toFixed(dec));
    setEditError(null);
  };

  const handleSaveInlineSlTp = async (pos: PortfolioPosition) => {
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    const sl = Number(editSl);
    const tp = Number(editTp);
    const validationErr = validateTradeOrder({
      side: pos.side,
      entryPrice: pos.entryPrice,
      stopLoss: sl,
      takeProfit: tp,
      lotSize: pos.lotSize,
    });
    if (validationErr) {
      setEditError(validationErr);
      return;
    }
    const dec = getInstrument(pos.symbol).decimals;
    const next = positions.map((p) =>
      p.id === pos.id
        ? {
            ...p,
            stopLoss: Number(sl.toFixed(dec)),
            takeProfit: Number(tp.toFixed(dec)),
          }
        : p
    );
    await savePositions(next, { clientClickedAt, requestId });
    setEditingPosId(null);
    setEditError(null);
  };

  const handleDelete = async (id: string) => {
    if (editingPosId === id) {
      setEditingPosId(null);
      setEditError(null);
    }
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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Portfolio &amp; Risk Management Ledger
          </h2>
          <p className="text-xs text-slate-400">
            Track open exposure, Stop Loss / Take Profit R:R ratios, Win Rate, and live Equity Curve
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNav('mt5')}
          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-mono border ${
            mt5Config.enabled && mt5Config.hasKey
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-[#131B2B] border-slate-700 text-slate-300 hover:text-white'
          }`}
        >
          <Link2 className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {mt5Config.enabled && mt5Config.hasKey
              ? `MT5 ${mt5Config.mt5Login} (${mt5Telemetry.connected ? 'Live' : 'Standby'})`
              : 'Hubungkan MT5 Auto-Sync'}
          </span>
            {mt5Telemetry.equity !== undefined && (mt5Telemetry.connected || mt5Config.hasKey) && (
            <span className="pl-2 border-l border-emerald-500/30 text-slate-100 font-semibold tabular-nums">
              Eq: {mt5Telemetry.currency || '$'} {mt5Telemetry.equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          )}
        </button>
      </div>

      {/* Live MetaTrader 5 Mirror: Real-time Equity & Open Positions */}
      {(mt5Config.enabled || mt5Telemetry.connected || mt5Telemetry.equity !== undefined) && (
        <section
          data-testid="mt5-live-mirror-panel"
          className="bg-[#0D131F] border border-emerald-500/30 rounded-lg p-3 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className={`w-4 h-4 ${mt5Telemetry.connected ? 'text-emerald-400' : 'text-amber-400'}`} />
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  MetaTrader 5 Live Account &amp; Open Positions
                </h3>
                <p className="text-[11px] text-slate-400">
                  Login {mt5Config.mt5Login || '—'} · {mt5Telemetry.brokerServer || 'Menunggu EA MT5'} ·{' '}
                  {mt5Telemetry.lastHeartbeatAt
                    ? `Sync ${formatDateInZone(mt5Telemetry.lastHeartbeatAt, timezone)}`
                    : 'Belum ada data live'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  mt5Telemetry.connected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    mt5Telemetry.connected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {mt5Telemetry.connected ? 'MT5 REALTIME LIVE' : 'MT5 STANDBY'}
              </span>
              <button
                type="button"
                onClick={() => setNav('mt5')}
                className="px-2.5 py-1 text-[11px] bg-[#131B2B] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded"
              >
                Bridge EA
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono tabular-nums">
            <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Balance MT5</div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">
                {formatMt5Currency(mt5Telemetry.balance, mt5Telemetry.currency)}
              </div>
            </div>
            <div className="bg-[#090E18] border border-emerald-500/30 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Equity MT5 (Live)</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-400">
                {formatMt5Currency(mt5Telemetry.equity, mt5Telemetry.currency)}
              </div>
            </div>
            <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Floating P/L</div>
              <div
                className={`mt-0.5 text-sm font-bold ${
                  (mt5Telemetry.floatingProfit ?? 0) > 0
                    ? 'text-emerald-400'
                    : (mt5Telemetry.floatingProfit ?? 0) < 0
                    ? 'text-rose-400'
                    : 'text-slate-200'
                }`}
              >
                {formatMt5Currency(mt5Telemetry.floatingProfit, mt5Telemetry.currency, true)}
              </div>
            </div>
            <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Free / Used Margin</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-200">
                {formatMt5Currency(mt5Telemetry.marginFree, mt5Telemetry.currency)}
              </div>
              <div className="font-sans text-[10px] text-slate-500">
                Used: {formatMt5Currency(mt5Telemetry.margin, mt5Telemetry.currency)}
              </div>
            </div>
            <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Margin Level / Open</div>
              <div className="mt-0.5 text-sm font-semibold text-amber-300">
                {mt5Telemetry.marginLevel && mt5Telemetry.marginLevel > 0
                  ? `${mt5Telemetry.marginLevel.toFixed(1)}%`
                  : '—'}{' '}
                · {mt5Telemetry.openPositionsCount ?? mt5Telemetry.positions?.length ?? 0} Pos
              </div>
            </div>
            <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-2.5">
              <div className="font-sans text-[10px] text-slate-400">Latensi Web→MT5</div>
              <div
                className={`mt-0.5 text-sm font-bold ${
                  mt5LatencySummary.medianToMt5Ms !== null && mt5LatencySummary.medianToMt5Ms > MT5_DELIVERY_TARGET_MS
                    ? 'text-rose-400'
                    : mt5LatencySummary.medianToMt5Ms !== null
                    ? 'text-emerald-400'
                    : 'text-slate-300'
                }`}
              >
                {formatLatencyMs(mt5LatencySummary.medianToMt5Ms)}
              </div>
              <div className="font-sans text-[10px] text-slate-500">
                {mt5LatencySummary.under3sPassRate !== null
                  ? `${mt5LatencySummary.under3sPassRate}% ≤ 3s · Fill ${formatLatencyMs(mt5LatencySummary.avgBrokerFillMs)}`
                  : 'Target ≤ 3.00s'}
              </div>
            </div>
          </div>

          {/* Live MT5 Open Positions Mirror Table */}
          {mt5Telemetry.positions && mt5Telemetry.positions.length > 0 ? (
            <div className="bg-[#090E18] border border-slate-800/90 rounded-lg overflow-hidden">
              <div className="md:hidden divide-y divide-slate-800/70 font-mono tabular-nums text-xs">
                {mt5Telemetry.positions.map((mp) => (
                  <div key={mp.ticket} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-100">{mp.symbol}</span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                              mp.side === 'LONG' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {mp.side === 'LONG' ? 'BUY' : 'SELL'}
                          </span>
                          <span className="text-[11px] text-slate-300">{mp.volume.toFixed(2)} lot</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          #{mp.ticket} {mp.openedAt ? `· ${mp.openedAt}` : ''}
                        </div>
                      </div>
                      <div className={`text-sm font-bold ${mp.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatMt5Currency(mp.profit, mt5Telemetry.currency, true)}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#0D131F] rounded p-2">
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">Open</div>
                        <div className="text-slate-200">{mp.openPrice}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">Live Price</div>
                        <div className="text-cyan-300">{mp.currentPrice}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">SL / TP</div>
                        <div className="text-slate-300 truncate">
                          {mp.stopLoss || '—'} / {mp.takeProfit || '—'}
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={closingMt5Ticket === mp.ticket}
                        onClick={() => void handleCloseMt5LivePosition(mp)}
                        className="px-2.5 py-1 text-[11px] font-sans bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 rounded disabled:opacity-50"
                      >
                        {closingMt5Ticket === mp.ticket ? 'Menutup...' : 'Close di MT5'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left bg-[#0B111D]">
                      <th className="py-2 px-3 font-medium">Ticket</th>
                      <th className="py-2 px-3 font-medium">Symbol</th>
                      <th className="py-2 px-3 font-medium">Type</th>
                      <th className="py-2 px-3 font-medium text-right">Volume</th>
                      <th className="py-2 px-3 font-medium text-right">Open Price</th>
                      <th className="py-2 px-3 font-medium text-right">S / L</th>
                      <th className="py-2 px-3 font-medium text-right">T / P</th>
                      <th className="py-2 px-3 font-medium text-right">Live Price</th>
                      <th className="py-2 px-3 font-medium text-right">Profit ({mt5Telemetry.currency || 'USD'})</th>
                      <th className="py-2 px-3 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {mt5Telemetry.positions.map((mp) => (
                      <tr key={mp.ticket} className="hover:bg-[#131B2B]/50">
                        <td className="py-2 px-3 text-amber-300">#{mp.ticket}</td>
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-100">{mp.symbol}</div>
                          {mp.openedAt && <div className="text-[10px] text-slate-500">{mp.openedAt}</div>}
                        </td>
                        <td
                          className={`py-2 px-3 font-semibold ${
                            mp.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {mp.side === 'LONG' ? 'BUY' : 'SELL'}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-200">{mp.volume.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-200">{mp.openPrice}</td>
                        <td className="py-2 px-3 text-right text-rose-300/90">{mp.stopLoss || '—'}</td>
                        <td className="py-2 px-3 text-right text-emerald-300/90">{mp.takeProfit || '—'}</td>
                        <td className="py-2 px-3 text-right text-cyan-300">{mp.currentPrice}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            mp.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatMt5Currency(mp.profit, mt5Telemetry.currency, true)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            disabled={closingMt5Ticket === mp.ticket}
                            onClick={() => void handleCloseMt5LivePosition(mp)}
                            className="px-2 py-1 text-[11px] font-sans bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 rounded disabled:opacity-50"
                          >
                            {closingMt5Ticket === mp.ticket ? 'Menutup...' : 'Close MT5'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-[#090E18] border border-slate-800/80 rounded px-3 py-2.5 text-xs text-slate-400">
              {mt5Telemetry.connected
                ? 'Belum ada posisi terbuka aktif di MetaTrader 5 saat ini. Buka posisi di Chart atau Portfolio untuk sync otomatis (≤ 3 detik target ke MT5).'
                : 'EA MT5 Bridge v1.05 akan menampilkan posisi terbuka, harga berjalan, dan profit/equity real-time tepat di sini.'}
            </div>
          )}
        </section>
      )}

      {/* Automatic Today's Profit / Loss Recap */}
      <section
        data-testid="daily-recap-card"
        className="bg-[#0D131F] border border-slate-800/90 rounded-lg p-3 sm:p-4 space-y-2.5 sm:space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Rekap Hari Ini (Otomatis)
              </h3>
              <p className="text-[11px] text-slate-400">
                {dailyRecap.dateLabel} · {timezone}
              </p>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-mono font-bold border ${
              dailyRecap.status === 'PROFIT'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : dailyRecap.status === 'LOSS'
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                : 'bg-slate-800/80 text-slate-300 border-slate-700'
            }`}
          >
            {dailyRecap.status === 'PROFIT'
              ? 'PROFIT HARI INI'
              : dailyRecap.status === 'LOSS'
              ? 'LOSS HARI INI'
              : 'IMPAS HARI INI'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 font-mono tabular-nums">
          <div className="col-span-2 sm:col-span-1 bg-[#090E18] border border-slate-800/90 rounded-lg p-2.5 sm:p-3">
            <div className="font-sans text-[11px] text-slate-400">Total Profit / Loss Hari Ini</div>
            <div
              data-testid="daily-recap-net"
              className={`mt-1 text-lg font-bold ${
                dailyRecap.todayNetPnL > 0
                  ? 'text-emerald-400'
                  : dailyRecap.todayNetPnL < 0
                  ? 'text-rose-400'
                  : 'text-slate-200'
              }`}
            >
              {formatUsdSigned(dailyRecap.todayNetPnL)}
            </div>
            <div className="font-sans text-[10px] text-slate-500 mt-0.5">
              Realized + Floating Open
            </div>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-3">
            <div className="font-sans text-[11px] text-slate-400">Realized Hari Ini</div>
            <div
              data-testid="daily-recap-realized"
              className={`mt-1 text-base font-bold ${
                dailyRecap.todayRealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {dailyRecap.todayRealizedPnL >= 0 ? '+' : '-'}$
              {Math.abs(dailyRecap.todayRealizedPnL).toLocaleString()}
            </div>
            <div className="font-sans text-[10px] text-slate-500 mt-0.5">
              {dailyRecap.todayClosedCount} posisi ditutup hari ini
            </div>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-3">
            <div className="font-sans text-[11px] text-slate-400">Total Profit (Win)</div>
            <div data-testid="daily-recap-profit" className="mt-1 text-base font-bold text-emerald-400">
              +${dailyRecap.todayGrossProfit.toLocaleString()}
            </div>
            <div className="font-sans text-[10px] text-slate-500 mt-0.5">
              {dailyRecap.todayWins} Win hari ini
            </div>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-3">
            <div className="font-sans text-[11px] text-slate-400">Total Loss</div>
            <div data-testid="daily-recap-loss" className="mt-1 text-base font-bold text-rose-400">
              -${Math.abs(dailyRecap.todayGrossLoss).toLocaleString()}
            </div>
            <div className="font-sans text-[10px] text-slate-500 mt-0.5">
              {dailyRecap.todayLosses} Loss · WR {dailyRecap.todayWinRate}%
            </div>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded-lg p-3">
            <div className="font-sans text-[11px] text-slate-400">Floating Open (MtM)</div>
            <div
              data-testid="daily-recap-floating"
              className={`mt-1 text-base font-bold ${
                dailyRecap.openFloatingPnL >= 0 ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {dailyRecap.openFloatingPnL >= 0 ? '+' : '-'}$
              {Math.abs(dailyRecap.openFloatingPnL).toLocaleString()}
            </div>
            <div className="font-sans text-[10px] text-slate-500 mt-0.5">
              {dailyRecap.todayOpenedCount} entry dibuka hari ini
            </div>
          </div>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 font-mono tabular-nums">
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Net PnL</div>
          <div className={`mt-1 text-base font-bold ${summary.netPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatUsdSigned(summary.netPnL)}
          </div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Unrealized MtM</div>
          <div className={`mt-1 text-base font-bold ${summary.totalUnrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatUsdSigned(summary.totalUnrealizedPnL)}
          </div>
        </div>
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Realized PnL</div>
          <div className={`mt-1 text-base font-bold ${summary.totalRealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatUsdSigned(summary.totalRealizedPnL)}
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

      {/* Institutional Trading Performance Statistics */}
      <div
        data-testid="portfolio-advanced-stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5 font-mono tabular-nums"
      >
        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Profit Factor</div>
          <div
            className={`mt-1 text-base font-bold ${
              advStats.profitFactor === null
                ? 'text-slate-400'
                : advStats.profitFactor >= 1.5
                ? 'text-emerald-400'
                : advStats.profitFactor >= 1
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {advStats.profitFactor !== null ? advStats.profitFactor.toFixed(2) : '—'}
          </div>
          <div className="font-sans text-[10px] text-slate-500 mt-0.5">
            {advStats.closedTradesCount} closed trades
          </div>
        </div>

        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Expectancy / Trade</div>
          <div
            className={`mt-1 text-base font-bold ${
              advStats.expectancyUsd === null
                ? 'text-slate-400'
                : advStats.expectancyUsd >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {advStats.expectancyUsd !== null ? formatUsdSigned(advStats.expectancyUsd) : '—'}
          </div>
          <div className="font-sans text-[10px] text-slate-500 mt-0.5">
            Avg Win {advStats.avgWinUsd !== null ? `+$${advStats.avgWinUsd}` : '—'} · Avg Loss{' '}
            {advStats.avgLossUsd !== null ? `-$${advStats.avgLossUsd}` : '—'}
          </div>
        </div>

        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Max Realized Drawdown</div>
          <div className="mt-1 text-base font-bold text-rose-400">
            -${advStats.maxDrawdownUsd.toLocaleString()}
          </div>
          <div className="font-sans text-[10px] text-slate-500 mt-0.5">Peak-to-trough realized</div>
        </div>

        <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3">
          <div className="font-sans text-[11px] text-slate-400">Gross Profit / Loss</div>
          <div className="mt-1 text-sm font-bold text-slate-100">
            <span className="text-emerald-400">+${advStats.grossProfit.toLocaleString()}</span>
            <span className="text-slate-500"> / </span>
            <span className="text-rose-400">-${advStats.grossLoss.toLocaleString()}</span>
          </div>
          <div className="font-sans text-[10px] text-slate-500 mt-0.5">Cumulative closed ledger</div>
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
                    const def = computeDefaultOrderLevels(sym, side, live);
                    setEntryPrice(live.toFixed(dec));
                    setStopLoss(def.stopLoss.toFixed(dec));
                    setTakeProfit(def.takeProfit.toFixed(dec));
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
                onChange={(e) => {
                  const nextSide = e.target.value as 'LONG' | 'SHORT';
                  setSide(nextSide);
                  const entry = Number(entryPrice) || quotes[symbol]?.price || 0;
                  if (entry > 0) {
                    const dec = getInstrument(symbol).decimals;
                    const def = computeDefaultOrderLevels(symbol, nextSide, entry);
                    setStopLoss(def.stopLoss.toFixed(dec));
                    setTakeProfit(def.takeProfit.toFixed(dec));
                  }
                }}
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
        {/* Mobile Position Cards */}
        <div className="md:hidden divide-y divide-slate-800/70 font-mono tabular-nums">
          {positions.length === 0 ? (
            <div className="py-8 text-center font-sans text-xs text-slate-400">
              No trading positions logged yet.
            </div>
          ) : (
            positions.map((pos) => {
              const inst = getInstrument(pos.symbol);
              const current = quotes[pos.symbol]?.price || pos.entryPrice;
              const pnl = calculatePositionPnL(pos, current);
              const rr = calculateRiskReward(pos.side, pos.entryPrice, pos.stopLoss, pos.takeProfit);
              const isEditingThis = editingPosId === pos.id;
              return (
                <div key={`m_${pos.id}`} className="p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-100">{pos.symbol}</span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                            pos.side === 'LONG'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {pos.side}
                        </span>
                        <span className="text-[11px] text-slate-400">{pos.lotSize} lot</span>
                      </div>
                      <div className="font-sans text-[10px] text-slate-500 mt-0.5">
                        {formatDateInZone(pos.openedAt, timezone)} ·{' '}
                        <span className={pos.status === 'OPEN' ? 'text-cyan-400 font-semibold' : 'text-slate-400'}>
                          {pos.status}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className={`text-sm font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatUsdSigned(pnl)}
                      </div>
                      <div className="text-[10px] text-amber-400">R:R 1:{rr}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-[#090E18] border border-slate-800/80 rounded p-2 text-[11px]">
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">Entry</div>
                      <div className="text-slate-200">{pos.entryPrice.toFixed(inst.decimals)}</div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">Mark / Exit</div>
                      <div className="text-slate-200">
                        {(pos.status === 'CLOSED' && pos.closePrice ? pos.closePrice : current).toFixed(inst.decimals)}
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">SL / TP</div>
                      <div className="text-slate-300 truncate">
                        {pos.stopLoss.toFixed(inst.decimals)} / {pos.takeProfit.toFixed(inst.decimals)}
                      </div>
                    </div>
                  </div>

                  {isEditingThis && pos.status === 'OPEN' && (
                    <div className="bg-[#090E18] border border-amber-500/30 rounded p-2 space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <label className="block">
                          <span className="font-sans text-[10px] text-rose-400">Stop Loss</span>
                          <input
                            type="number"
                            step="any"
                            value={editSl}
                            onChange={(e) => setEditSl(e.target.value)}
                            className="mt-0.5 w-full bg-[#131B2B] border border-rose-500/50 rounded px-2 py-1 text-rose-300"
                          />
                        </label>
                        <label className="block">
                          <span className="font-sans text-[10px] text-emerald-400">Take Profit</span>
                          <input
                            type="number"
                            step="any"
                            value={editTp}
                            onChange={(e) => setEditTp(e.target.value)}
                            className="mt-0.5 w-full bg-[#131B2B] border border-emerald-500/50 rounded px-2 py-1 text-emerald-300"
                          />
                        </label>
                      </div>
                      {editError && <div className="font-sans text-[11px] text-rose-400">{editError}</div>}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 font-sans">
                    {pos.status === 'OPEN' && isEditingThis && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveInlineSlTp(pos)}
                          className="px-3 py-1.5 text-xs bg-amber-500 text-slate-950 font-semibold rounded"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPosId(null);
                            setEditError(null);
                          }}
                          className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded"
                        >
                          Batal
                        </button>
                      </>
                    )}
                    {pos.status === 'OPEN' && !isEditingThis && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEditSlTp(pos)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-slate-800 text-slate-200 rounded"
                        >
                          <Pencil className="w-3 h-3" />
                          SL/TP
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClosePosition(pos)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-emerald-600/20 text-emerald-300 rounded"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Close
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete ${pos.symbol} position mobile`}
                      onClick={() => handleDelete(pos.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 bg-slate-800/60 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Position Table */}
        <div className="hidden md:block overflow-x-auto">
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
                  const isEditingThis = editingPosId === pos.id;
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
                        {isEditingThis ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                aria-label={`Edit SL ${pos.symbol}`}
                                value={editSl}
                                onChange={(e) => setEditSl(e.target.value)}
                                className="w-20 bg-[#131B2B] border border-rose-500/50 rounded px-1.5 py-0.5 text-right text-[11px] text-rose-300"
                              />
                              <span>/</span>
                              <input
                                type="number"
                                step="any"
                                aria-label={`Edit TP ${pos.symbol}`}
                                value={editTp}
                                onChange={(e) => setEditTp(e.target.value)}
                                className="w-20 bg-[#131B2B] border border-emerald-500/50 rounded px-1.5 py-0.5 text-right text-[11px] text-emerald-300"
                              />
                            </div>
                            {editError && (
                              <span className="font-sans text-[10px] text-rose-400 max-w-[220px] whitespace-normal text-right">
                                {editError}
                              </span>
                            )}
                          </div>
                        ) : (
                          `${pos.stopLoss.toFixed(inst.decimals)} / ${pos.takeProfit.toFixed(inst.decimals)}`
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-200">
                        {(pos.status === 'CLOSED' && pos.closePrice ? pos.closePrice : current).toFixed(inst.decimals)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-400">1:{rr}</td>
                      <td className={`py-2.5 px-3 text-right font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatUsdSigned(pnl)}
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        <span className={pos.status === 'OPEN' ? 'text-cyan-400 font-semibold' : 'text-slate-400'}>
                          {pos.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {pos.status === 'OPEN' && isEditingThis && (
                          <>
                            <button
                              type="button"
                              aria-label={`Save SL/TP ${pos.symbol}`}
                              onClick={() => handleSaveInlineSlTp(pos)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 rounded mr-1"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              aria-label={`Cancel SL/TP ${pos.symbol}`}
                              onClick={() => {
                                setEditingPosId(null);
                                setEditError(null);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-200 mr-1"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {pos.status === 'OPEN' && !isEditingThis && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit SL/TP ${pos.symbol}`}
                              onClick={() => handleStartEditSlTp(pos)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans bg-slate-800 text-slate-200 hover:bg-slate-700 rounded mr-1"
                            >
                              <Pencil className="w-3 h-3" />
                              SL/TP
                            </button>
                            <button
                              type="button"
                              aria-label={`Close ${pos.symbol} position`}
                              onClick={() => handleClosePosition(pos)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 rounded mr-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Close
                            </button>
                          </>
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
            <div className="flex items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800 overflow-x-auto no-scrollbar max-w-full">
              {(['ALL', 'ENTRY', 'DRAWING', 'CHART', 'ALERT', 'AI'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActivityFilter(cat)}
                  className={`shrink-0 px-2 py-0.5 text-[11px] rounded transition-colors ${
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
