import React, { useEffect, useMemo, useState } from 'react';
import { Link2, TrendingDown, TrendingUp, X } from 'lucide-react';
import {
  calculatePortfolioSummary,
  calculatePositionPnL,
  calculateRiskReward,
  computeDefaultOrderLevels,
  validateTradeOrder,
} from '../lib/analytics';
import { getInstrument } from '../lib/instruments';
import { generateOrderRequestId } from '../lib/executionMetrics';
import { useTerminal } from '../context/TerminalContext';
import type { PortfolioPosition } from '../types/terminal';

interface ChartTradeTicketProps {
  open: boolean;
  symbol: string;
  bidPrice: number;
  askPrice: number;
  initialSide?: 'LONG' | 'SHORT';
  initialEntryPrice?: number;
  initialStopLoss?: number;
  initialTakeProfit?: number;
  editingPosition?: PortfolioPosition | null;
  onClose: () => void;
  onSubmitNewOrder: (order: {
    symbol: string;
    side: 'LONG' | 'SHORT';
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    lotSize: number;
    notes?: string;
    clientClickedAt?: string;
    requestId?: string;
  }) => Promise<void>;
  onSaveEditPosition?: (
    positionId: string,
    patch: {
      stopLoss: number;
      takeProfit: number;
      lotSize: number;
      notes?: string;
      clientClickedAt?: string;
      requestId?: string;
    }
  ) => Promise<void>;
  onClosePositionNow?: (
    pos: PortfolioPosition,
    meta?: { clientClickedAt?: string; requestId?: string }
  ) => Promise<void>;
}

export function ChartTradeTicket({
  open,
  symbol,
  bidPrice,
  askPrice,
  initialSide = 'LONG',
  initialEntryPrice,
  initialStopLoss,
  initialTakeProfit,
  editingPosition = null,
  onClose,
  onSubmitNewOrder,
  onSaveEditPosition,
  onClosePositionNow,
}: ChartTradeTicketProps) {
  const { mt5Config, mt5Telemetry, positions, quotes, setNav } = useTerminal();
  const mt5Active = Boolean(mt5Config.enabled && mt5Config.hasKey);
  const portfolioSummary = useMemo(
    () => calculatePortfolioSummary(positions, quotes, 100000),
    [positions, quotes]
  );
  const inst = getInstrument(symbol);
  const marketForSide = (s: 'LONG' | 'SHORT') =>
    s === 'LONG' ? askPrice || bidPrice : bidPrice || askPrice;

  const [side, setSide] = useState<'LONG' | 'SHORT'>(initialSide);
  const [useMarketPrice, setUseMarketPrice] = useState<boolean>(!initialEntryPrice);
  const [entryInput, setEntryInput] = useState<string>('');
  const [slInput, setSlInput] = useState<string>('');
  const [tpInput, setTpInput] = useState<string>('');
  const [lotInput, setLotInput] = useState<string>('0.1');
  const [notesInput, setNotesInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize fields when ticket opens or switches target
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingPosition) {
      setSide(editingPosition.side);
      setUseMarketPrice(false);
      setEntryInput(editingPosition.entryPrice.toFixed(inst.decimals));
      setSlInput(editingPosition.stopLoss.toFixed(inst.decimals));
      setTpInput(editingPosition.takeProfit.toFixed(inst.decimals));
      setLotInput(String(editingPosition.lotSize));
      setNotesInput(editingPosition.notes || '');
      return;
    }

    const startSide = initialSide;
    const baseEntry =
      initialEntryPrice && initialEntryPrice > 0 ? initialEntryPrice : marketForSide(startSide);
    setSide(startSide);
    setUseMarketPrice(!initialEntryPrice);
    setEntryInput(baseEntry > 0 ? baseEntry.toFixed(inst.decimals) : '');
    if (initialStopLoss && initialTakeProfit) {
      setSlInput(initialStopLoss.toFixed(inst.decimals));
      setTpInput(initialTakeProfit.toFixed(inst.decimals));
    } else if (baseEntry > 0) {
      const def = computeDefaultOrderLevels(symbol, startSide, baseEntry);
      setSlInput(def.stopLoss.toFixed(inst.decimals));
      setTpInput(def.takeProfit.toFixed(inst.decimals));
    } else {
      setSlInput('');
      setTpInput('');
    }
    setLotInput('0.1');
    setNotesInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, symbol, initialSide, initialEntryPrice, initialStopLoss, initialTakeProfit, editingPosition?.id]);

  // Keep market entry synced if user keeps Market Price checked
  const activeEntry = useMemo(() => {
    if (editingPosition) return editingPosition.entryPrice;
    if (useMarketPrice) {
      const mkt = marketForSide(side);
      return mkt > 0 ? Number(mkt.toFixed(inst.decimals)) : Number(entryInput) || 0;
    }
    return Number(entryInput) || 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingPosition, useMarketPrice, side, bidPrice, askPrice, entryInput, inst.decimals]);

  const slNum = Number(slInput) || 0;
  const tpNum = Number(tpInput) || 0;
  const lotNum = Number(lotInput) || 0;

  const rr = calculateRiskReward(side, activeEntry, slNum, tpNum);

  const potentialRiskUsd = useMemo(() => {
    if (!activeEntry || !slNum || lotNum <= 0) return 0;
    return calculatePositionPnL(
      {
        id: 'preview_sl',
        symbol,
        side,
        entryPrice: activeEntry,
        stopLoss: slNum,
        takeProfit: tpNum,
        lotSize: lotNum,
        status: 'OPEN',
        openedAt: '',
      },
      slNum
    );
  }, [activeEntry, slNum, tpNum, lotNum, symbol, side]);

  const potentialRewardUsd = useMemo(() => {
    if (!activeEntry || !tpNum || lotNum <= 0) return 0;
    return calculatePositionPnL(
      {
        id: 'preview_tp',
        symbol,
        side,
        entryPrice: activeEntry,
        stopLoss: slNum,
        takeProfit: tpNum,
        lotSize: lotNum,
        status: 'OPEN',
        openedAt: '',
      },
      tpNum
    );
  }, [activeEntry, slNum, tpNum, lotNum, symbol, side]);

  if (!open) return null;

  const handleSwitchSide = (nextSide: 'LONG' | 'SHORT') => {
    if (editingPosition) return;
    setSide(nextSide);
    setError(null);
    const nextEntry = useMarketPrice
      ? marketForSide(nextSide)
      : Number(entryInput) || marketForSide(nextSide);
    if (nextEntry > 0) {
      setEntryInput(nextEntry.toFixed(inst.decimals));
      const def = computeDefaultOrderLevels(symbol, nextSide, nextEntry);
      setSlInput(def.stopLoss.toFixed(inst.decimals));
      setTpInput(def.takeProfit.toFixed(inst.decimals));
    }
  };

  const applyRRPreset = (ratio: number) => {
    if (!activeEntry || !slNum) return;
    const dist = Math.abs(activeEntry - slNum);
    if (dist <= 0) return;
    const targetTp = side === 'LONG' ? activeEntry + dist * ratio : Math.max(inst.pipSize, activeEntry - dist * ratio);
    setTpInput(targetTp.toFixed(inst.decimals));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    setError(null);
    const err = validateTradeOrder({
      side,
      entryPrice: activeEntry,
      stopLoss: slNum,
      takeProfit: tpNum,
      lotSize: lotNum,
    });
    if (err) {
      setError(err);
      return;
    }

    setSubmitting(true);
    try {
      if (editingPosition && onSaveEditPosition) {
        await onSaveEditPosition(editingPosition.id, {
          stopLoss: Number(slNum.toFixed(inst.decimals)),
          takeProfit: Number(tpNum.toFixed(inst.decimals)),
          lotSize: lotNum,
          notes: notesInput.trim() || undefined,
          clientClickedAt,
          requestId,
        });
      } else {
        await onSubmitNewOrder({
          symbol,
          side,
          entryPrice: Number(activeEntry.toFixed(inst.decimals)),
          stopLoss: Number(slNum.toFixed(inst.decimals)),
          takeProfit: Number(tpNum.toFixed(inst.decimals)),
          lotSize: lotNum,
          notes: notesInput.trim() || undefined,
          clientClickedAt,
          requestId,
        });
      }
      onClose();
    } catch (submitErr) {
      setError(submitErr instanceof Error ? submitErr.message : 'Gagal menyimpan order posisi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={editingPosition ? `Edit SL/TP ${symbol}` : `Order Entry ${symbol}`}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-x-3 bottom-16 sm:bottom-auto sm:inset-x-auto sm:absolute sm:top-14 sm:right-3 z-50 sm:w-[360px] max-h-[80vh] overflow-y-auto bg-[#131722]/98 border border-slate-600 rounded-xl shadow-2xl p-4 text-xs sm:text-sm space-y-3"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div>
          <div className="font-mono font-bold text-slate-100 text-sm sm:text-base">
            {editingPosition ? `Atur SL / TP · ${symbol}` : `Order Entry · ${symbol}`}
          </div>
          <div className="text-[11px] text-slate-400">
            Otomatis tercatat di Portfolio &amp; Rekap Hari Ini
          </div>
        </div>
        <button
          type="button"
          aria-label="Tutup panel order"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1.5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live MT5 / Equity Status Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0D131F] border border-slate-700/90 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              mt5Active
                ? mt5Telemetry.connected
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-amber-400'
                : 'bg-slate-600'
            }`}
          />
          <span className="truncate text-slate-200 font-mono font-semibold tabular-nums">
            {mt5Active && mt5Telemetry.connected && mt5Telemetry.equity !== undefined
              ? `MT5 Eq ${mt5Telemetry.currency || '$'} ${mt5Telemetry.equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${
                  mt5Telemetry.floatingProfit !== undefined
                    ? ` (${mt5Telemetry.floatingProfit >= 0 ? '+' : '-'}${Math.abs(mt5Telemetry.floatingProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
                    : ''
                }`
              : `Equity $ ${(100000 + portfolioSummary.netPnL).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${portfolioSummary.totalUnrealizedPnL >= 0 ? '+' : '-'}$${Math.abs(portfolioSummary.totalUnrealizedPnL).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose();
            setNav('mt5');
          }}
          className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium shrink-0"
        >
          <Link2 className="w-3 h-3" />
          {mt5Active ? 'Status' : 'Atur'}
        </button>
      </div>

      {/* Direction Selector */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={Boolean(editingPosition)}
          onClick={() => handleSwitchSide('LONG')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg font-mono text-xs sm:text-sm font-bold border-2 transition-colors ${
            side === 'LONG'
              ? 'bg-emerald-600/30 border-emerald-500 text-emerald-200 shadow-sm'
              : 'bg-[#0D131F] border-slate-700 text-slate-400 hover:text-slate-200'
          } ${editingPosition ? 'opacity-75 cursor-default' : ''}`}
        >
          <TrendingUp className="w-4 h-4" />
          BUY / LONG
        </button>
        <button
          type="button"
          disabled={Boolean(editingPosition)}
          onClick={() => handleSwitchSide('SHORT')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg font-mono text-xs sm:text-sm font-bold border-2 transition-colors ${
            side === 'SHORT'
              ? 'bg-rose-600/30 border-rose-500 text-rose-200 shadow-sm'
              : 'bg-[#0D131F] border-slate-700 text-slate-400 hover:text-slate-200'
          } ${editingPosition ? 'opacity-75 cursor-default' : ''}`}
        >
          <TrendingDown className="w-4 h-4" />
          SELL / SHORT
        </button>
      </div>

      {error && (
        <div className="bg-rose-950/60 border border-rose-500/50 text-rose-300 text-[11px] px-2.5 py-1.5 rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5">
        {/* Entry Price */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Harga Entry</span>
            {!editingPosition && (
              <button
                type="button"
                onClick={() => {
                  const next = !useMarketPrice;
                  setUseMarketPrice(next);
                  const mkt = marketForSide(side);
                  if (next && mkt > 0) {
                    setEntryInput(mkt.toFixed(inst.decimals));
                  }
                }}
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                  useMarketPrice
                    ? 'border-blue-500/50 text-blue-300 bg-blue-950/40'
                    : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {useMarketPrice ? 'Market Live' : 'Set Harga Manual'}
              </button>
            )}
          </div>
          <input
            type="number"
            step="any"
            aria-label="Harga Entry"
            disabled={Boolean(editingPosition) || useMarketPrice}
            value={useMarketPrice && activeEntry > 0 ? activeEntry.toFixed(inst.decimals) : entryInput}
            onChange={(e) => {
              setUseMarketPrice(false);
              setEntryInput(e.target.value);
            }}
            className="w-full bg-[#0D131F] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100 disabled:opacity-75"
          />
        </div>

        {/* Lot Size */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Lot Size</span>
            <div className="flex items-center gap-1">
              {['0.01', '0.1', '0.5', '1'].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLotInput(l)}
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                    lotInput === l ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-[#0D131F] text-slate-400 hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <input
            type="number"
            step="0.01"
            aria-label="Lot Size"
            value={lotInput}
            onChange={(e) => setLotInput(e.target.value)}
            className="w-full bg-[#0D131F] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
          />
        </div>

        {/* Stop Loss & Take Profit */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-rose-400 font-medium">Stop Loss (SL)</span>
              <span className="font-mono text-[10px] text-rose-400">
                {potentialRiskUsd < 0 ? `-$${Math.abs(potentialRiskUsd).toFixed(0)}` : `$${potentialRiskUsd.toFixed(0)}`}
              </span>
            </div>
            <input
              type="number"
              step="any"
              aria-label="Stop Loss"
              value={slInput}
              onChange={(e) => setSlInput(e.target.value)}
              className="w-full bg-[#0D131F] border border-rose-500/40 rounded px-2 py-1.5 font-mono text-rose-300 focus:outline-none focus:border-rose-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-emerald-400 font-medium">Take Profit (TP)</span>
              <span className="font-mono text-[10px] text-emerald-400">
                {potentialRewardUsd >= 0 ? `+$${potentialRewardUsd.toFixed(0)}` : `-$${Math.abs(potentialRewardUsd).toFixed(0)}`}
              </span>
            </div>
            <input
              type="number"
              step="any"
              aria-label="Take Profit"
              value={tpInput}
              onChange={(e) => setTpInput(e.target.value)}
              className="w-full bg-[#0D131F] border border-emerald-500/40 rounded px-2 py-1.5 font-mono text-emerald-300 focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        {/* Quick R:R Presets */}
        <div className="flex items-center justify-between text-[11px] bg-[#0D131F] border border-slate-800 rounded px-2.5 py-1.5">
          <span className="font-mono text-amber-400 font-semibold">R:R 1 : {rr}</span>
          <div className="flex items-center gap-1">
            <span className="text-slate-500 text-[10px]">Set TP:</span>
            {[1, 2, 3].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => applyRRPreset(r)}
                className="px-1.5 py-0.5 rounded bg-[#1E222D] hover:bg-slate-700 text-slate-200 font-mono text-[10px]"
              >
                1:{r}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          aria-label="Catatan entry"
          value={notesInput}
          onChange={(e) => setNotesInput(e.target.value)}
          placeholder="Catatan setup (opsional, cth: Breakout M15)"
          className="w-full bg-[#0D131F] border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-200"
        />

        <div className="flex flex-col gap-1.5 pt-0.5">
          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-2.5 rounded-lg font-bold text-xs sm:text-sm transition-colors shadow-md ${
              editingPosition
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : side === 'LONG'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            {submitting
              ? 'Menyimpan...'
              : editingPosition
              ? 'Simpan Perubahan SL / TP'
              : side === 'LONG'
              ? 'Open BUY (LONG) · Catat ke Portfolio'
              : 'Open SELL (SHORT) · Catat ke Portfolio'}
          </button>

          {editingPosition && onClosePositionNow && (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                if (submitting) return;
                const clientClickedAt = new Date().toISOString();
                const requestId = generateOrderRequestId();
                setSubmitting(true);
                try {
                  await onClosePositionNow(editingPosition, { clientClickedAt, requestId });
                  onClose();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="w-full py-1.5 rounded font-medium text-[11px] bg-[#1E222D] hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Tutup Posisi di Harga Market Sekarang
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
