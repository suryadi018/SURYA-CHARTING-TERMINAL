import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Power,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Unlink,
} from 'lucide-react';
import { formatDateInZone } from '../lib/analytics';
import {
  computeOrderLatency,
  formatLatencyMs,
  generateOrderRequestId,
  MT5_DELIVERY_TARGET_MS,
  summarizeMt5Latencies,
} from '../lib/executionMetrics';
import { getInstrument } from '../lib/instruments';
import { formatMt5BrokerError } from '../lib/mt5Messages';
import { safeParseJson } from '../lib/safeJson';
import { useTerminal } from '../context/TerminalContext';
import type { Mt5LivePosition, Mt5OrderCommand } from '../types/terminal';

function getOrderStatusStyle(status: Mt5OrderCommand['status']): string {
  switch (status) {
    case 'EXECUTED':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'SENT':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
    case 'FAILED':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
}

export function Mt5BridgeView() {
  const {
    mt5Config,
    mt5Telemetry,
    mt5Orders,
    saveMt5Config,
    disconnectMt5,
    dispatchMt5Order,
    refreshMt5Status,
    timezone,
    apiFetch,
  } = useTerminal();

  const [closingTicket, setClosingTicket] = useState<number | null>(null);

  const [mt5Login, setMt5Login] = useState(mt5Config.mt5Login || '');
  const [mt5Key, setMt5Key] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [enabled, setEnabled] = useState(mt5Config.enabled);
  const [symbolSuffix, setSymbolSuffix] = useState(mt5Config.symbolSuffix || '');
  const [magicNumber, setMagicNumber] = useState(String(mt5Config.magicNumber || 202605));
  const [slippagePoints, setSlippagePoints] = useState(String(mt5Config.slippagePoints || 30));
  const [executionMode, setExecutionMode] = useState<'BRIDGE_EA' | 'METAAPI_CLOUD'>(
    mt5Config.executionMode || 'BRIDGE_EA'
  );
  const [metaApiAccountId, setMetaApiAccountId] = useState(mt5Config.metaApiAccountId || '');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [refreshFeedback, setRefreshFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const defaultOrigin =
    typeof window !== 'undefined'
      ? window.location.origin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-')
      : '';
  const [eaCode, setEaCode] = useState('');
  const [originUrl, setOriginUrl] = useState(defaultOrigin);
  const [customBridgeUrl, setCustomBridgeUrl] = useState('');
  const [eaFilename, setEaFilename] = useState('SBT_MT5_AutoBridge.mq5');
  const [showEaCode, setShowEaCode] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'url' | 'ea' | null>(null);
  const isFormDirtyRef = useRef(false);
  const lastSyncedKeyRef = useRef('');

  useEffect(() => {
    const remoteSignature = JSON.stringify({
      mt5Login: mt5Config.mt5Login || '',
      enabled: Boolean(mt5Config.enabled),
      symbolSuffix: mt5Config.symbolSuffix || '',
      magicNumber: mt5Config.magicNumber || 202605,
      slippagePoints: mt5Config.slippagePoints || 30,
      executionMode: mt5Config.executionMode || 'BRIDGE_EA',
      metaApiAccountId: mt5Config.metaApiAccountId || '',
    });
    if (isFormDirtyRef.current || lastSyncedKeyRef.current === remoteSignature) return;
    lastSyncedKeyRef.current = remoteSignature;
    setMt5Login(mt5Config.mt5Login || '');
    setEnabled(mt5Config.enabled);
    setSymbolSuffix(mt5Config.symbolSuffix || '');
    setMagicNumber(String(mt5Config.magicNumber || 202605));
    setSlippagePoints(String(mt5Config.slippagePoints || 30));
    setExecutionMode(mt5Config.executionMode || 'BRIDGE_EA');
    setMetaApiAccountId(mt5Config.metaApiAccountId || '');
  }, [mt5Config]);

  const loadEaScript = useCallback(async () => {
    try {
      const targetOrigin = customBridgeUrl.trim() || defaultOrigin;
      const qs = targetOrigin ? `?origin=${encodeURIComponent(targetOrigin)}` : '';
      const res = await apiFetch(`/api/mt5/ea-script${qs}`);
      if (!res.ok) return;
      const data = await safeParseJson(res);
      if (data?.code) setEaCode(data.code);
      if (data?.originUrl) setOriginUrl(data.originUrl);
      if (data?.filename) setEaFilename(data.filename);
    } catch {
      // ignore script fetch failure
    }
  }, [apiFetch, customBridgeUrl, defaultOrigin]);

  useEffect(() => {
    void loadEaScript();
  }, [loadEaScript, mt5Config.mt5Login, mt5Config.symbolSuffix, mt5Config.magicNumber, mt5Config.slippagePoints]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const saved = await saveMt5Config({
        enabled,
        mt5Login: mt5Login.trim(),
        mt5Key: mt5Key.trim() || undefined,
        symbolSuffix: symbolSuffix.trim(),
        magicNumber: Number(magicNumber) || 202605,
        slippagePoints: Number(slippagePoints) || 30,
        executionMode,
        metaApiAccountId: metaApiAccountId.trim() || undefined,
      });
      isFormDirtyRef.current = false;
      lastSyncedKeyRef.current = JSON.stringify({
        mt5Login: saved.mt5Login || '',
        enabled: Boolean(saved.enabled),
        symbolSuffix: saved.symbolSuffix || '',
        magicNumber: saved.magicNumber || 202605,
        slippagePoints: saved.slippagePoints || 30,
        executionMode: saved.executionMode || 'BRIDGE_EA',
        metaApiAccountId: saved.metaApiAccountId || '',
      });
      setMt5Login(saved.mt5Login || '');
      setMt5Key('');
      setFeedback({
        type: 'ok',
        text: saved.enabled
          ? `Tersimpan & aktif untuk Kode Login MT5 ${saved.mt5Login}. Setiap entry web akan dikirim ke MT5.`
          : `Konfigurasi MT5 (${saved.mt5Login}) tersimpan dalam mode standby (nonaktif).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan MT5.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setFeedback(null);
    setDisconnecting(true);
    try {
      await disconnectMt5();
      isFormDirtyRef.current = false;
      lastSyncedKeyRef.current = '';
      setMt5Login('');
      setMt5Key('');
      setEnabled(false);
      setFeedback({
        type: 'ok',
        text: 'Koneksi MT5 Auto-Sync diputus dan kunci sinkronisasi telah dihapus.',
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleCopy = async (target: 'url' | 'ea', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      // fallback not required if clipboard blocked
    }
  };

  const handleDownloadEa = () => {
    if (!eaCode) return;
    const blob = new Blob([eaCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = eaFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCloseLivePosition = async (mp: Mt5LivePosition) => {
    const clientClickedAt = new Date().toISOString();
    const requestId = generateOrderRequestId();
    setClosingTicket(mp.ticket);
    try {
      const commentPosId =
        mp.comment && mp.comment.startsWith('SBT:') ? mp.comment.slice(4) : `mt5t_${mp.ticket}`;
      await dispatchMt5Order({
        positionId: commentPosId,
        action: 'CLOSE',
        symbol: mp.symbol,
        side: mp.side,
        lotSize: mp.volume,
        entryPrice: mp.currentPrice || mp.openPrice,
        stopLoss: mp.stopLoss,
        takeProfit: mp.takeProfit,
        mt5Ticket: mp.ticket,
        clientClickedAt,
        requestId,
      });
    } finally {
      setClosingTicket(null);
    }
  };

  const handleRefreshStatus = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshFeedback(null);
    try {
      const [result] = await Promise.all([refreshMt5Status({ force: true }), loadEaScript()]);
      const timeLabel = formatDateInZone(result.refreshedAt, timezone).split(' ').pop() || result.refreshedAt;
      if (!result.ok) {
        setRefreshFeedback({
          type: 'err',
          text: `Gagal menyegarkan status MT5 (${timeLabel}): ${result.error || 'Server tidak merespons.'}`,
        });
      } else if (result.connected) {
        setRefreshFeedback({
          type: 'ok',
          text: `Status MT5 disegarkan (${timeLabel}) — Terminal MT5 ONLINE${
            result.pendingCount > 0 ? ` · ${result.pendingCount} order menunggu` : ' · siap menerima entry'
          }.`,
        });
      } else if (!result.enabled || !result.hasKey) {
        setRefreshFeedback({
          type: 'warn',
          text: `Status MT5 disegarkan (${timeLabel}) — Auto-Sync belum aktif atau Kata Kunci MT5 belum tersimpan. Isi Login & Kunci lalu klik Simpan.`,
        });
      } else {
        setRefreshFeedback({
          type: 'warn',
          text: `Status MT5 disegarkan (${timeLabel}) — Menunggu heartbeat dari EA SBT_MT5_AutoBridge v1.06 di MT5 (pastikan Algo Trading ON & URL WebRequest benar).`,
        });
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleRetryOrder = async (ord: Mt5OrderCommand) => {
    if (retryingOrderId) return;
    setRetryingOrderId(ord.id);
    try {
      const clientClickedAt = new Date().toISOString();
      const requestId = generateOrderRequestId();
      const res = await dispatchMt5Order({
        positionId: ord.positionId,
        action: ord.action,
        symbol: ord.symbol,
        side: ord.side,
        lotSize: ord.lotSize,
        entryPrice: ord.entryPrice,
        stopLoss: ord.stopLoss,
        takeProfit: ord.takeProfit,
        mt5Ticket: ord.mt5Ticket,
        clientClickedAt,
        requestId,
      });
      if (res) {
        setRefreshFeedback({
          type: 'ok',
          text: `Order ulang ${ord.action} ${ord.symbol} (${ord.lotSize} lot) telah dikirim ke antrean MT5.`,
        });
      } else {
        setRefreshFeedback({
          type: 'err',
          text: `Gagal mengirim ulang ${ord.symbol}. Pastikan Auto-Sync aktif dan MT5 online.`,
        });
      }
    } finally {
      setRetryingOrderId(null);
    }
  };

  const isConfigured = Boolean(mt5Config.mt5Login && mt5Config.hasKey);
  const latencySummary = useMemo(() => summarizeMt5Latencies(mt5Orders), [mt5Orders]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            MT5 Auto-Sync Execution Bridge
          </h2>
          <p className="text-xs text-slate-400">
            Masukkan Kode Login MT5 &amp; Kata Kunci MT5 agar setiap Open BUY/SELL, ubah SL/TP, dan Close di web otomatis tereksekusi di MetaTrader 5 Anda.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void handleRefreshStatus()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#131B2B] hover:bg-slate-800 disabled:opacity-60 border border-slate-700 text-slate-200 rounded cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Menyegarkan...' : 'Segarkan Status MT5'}
        </button>
      </div>

      {refreshFeedback && (
        <div
          role="status"
          className={`px-3 py-2 rounded border text-xs flex items-center justify-between gap-2 ${
            refreshFeedback.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : refreshFeedback.type === 'warn'
              ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
          }`}
        >
          <span>{refreshFeedback.text}</span>
          <button
            type="button"
            onClick={() => setRefreshFeedback(null)}
            className="text-[11px] opacity-75 hover:opacity-100 shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Split: Credentials Form + Live Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-[#0D131F] border border-slate-800/90 rounded-lg p-4 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Hubungkan Akun MetaTrader 5
              </h3>
            </div>

            <span
              data-testid="mt5-config-badge"
              className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                mt5Config.enabled && isConfigured
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : isConfigured
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700'
              }`}
            >
              {mt5Config.enabled && isConfigured
                ? 'AUTO-SYNC AKTIF'
                : isConfigured
                ? 'TERSIMPAN · NONAKTIF'
                : 'BELUM DIHUBUNGKAN'}
            </span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`px-3 py-2 rounded border text-xs ${
                feedback.type === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="text-slate-300 font-medium">Kode Login MT5</span>
              <input
                type="text"
                inputMode="text"
                aria-label="Kode Login MT5"
                value={mt5Login}
                onChange={(e) => {
                  isFormDirtyRef.current = true;
                  setMt5Login(e.target.value);
                }}
                placeholder="Contoh: 88990011"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 focus:border-amber-400 focus:outline-none rounded px-3 py-2 font-mono text-slate-100"
              />
              <span className="mt-1 block text-[10px] text-slate-500">
                Nomor akun / login MT5 dari broker Anda (3-32 karakter).
              </span>
            </label>

            <label className="block">
              <span className="text-slate-300 font-medium">Kata Kunci MT5 (Sync Key)</span>
              <div className="relative mt-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  aria-label="Kata Kunci MT5"
                  value={mt5Key}
                  onChange={(e) => setMt5Key(e.target.value)}
                  placeholder={
                    mt5Config.hasKey
                      ? `Tersimpan (${mt5Config.keyHint || '••••'}) — isi untuk ganti`
                      : 'Minimal 4 karakter rahasia'
                  }
                  autoComplete="new-password"
                  className="w-full bg-[#131B2B] border border-slate-700 focus:border-amber-400 focus:outline-none rounded pl-3 pr-9 py-2 font-mono text-slate-100"
                />
                <button
                  type="button"
                  aria-label={showKey ? 'Sembunyikan kata kunci' : 'Lihat kata kunci'}
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-100"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <span className="mt-1 block text-[10px] text-slate-500">
                Dipakai juga di input EA MT5. Di-hash aman (scrypt) &amp; tidak disimpan plaintext.
              </span>
            </label>
          </div>

          <label className="flex items-center justify-between gap-3 bg-[#090E18] border border-slate-800/80 rounded-lg px-3 py-2.5 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Power className={`w-4 h-4 ${enabled ? 'text-emerald-400' : 'text-slate-500'}`} />
              <div>
                <div className="text-xs font-medium text-slate-100">
                  Aktifkan Auto-Entry MT5 Saat Entry di Web
                </div>
                <div className="text-[11px] text-slate-400">
                  Otomatis kirim sinyal BUY/SELL, ubah SL/TP, dan Close ke MT5 dari Advanced Chart &amp; Portfolio.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Aktifkan Auto-Entry MT5"
              checked={enabled}
              onChange={(e) => {
                isFormDirtyRef.current = true;
                setEnabled(e.target.checked);
              }}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>

          {/* Collapsible Advanced Options */}
          <div className="border border-slate-800/80 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full px-3 py-2 bg-[#090E18] flex items-center justify-between text-xs text-slate-300 hover:text-white"
            >
              <span>Pengaturan Broker &amp; Eksekusi Lanjutan (Opsional)</span>
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showAdvanced && (
              <div className="p-3 bg-[#090E18]/50 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs border-t border-slate-800/70">
                <label className="block">
                  <span className="text-slate-400">Suffix Simbol Broker</span>
                  <input
                    type="text"
                    value={symbolSuffix}
                    onChange={(e) => {
                      isFormDirtyRef.current = true;
                      setSymbolSuffix(e.target.value);
                    }}
                    placeholder="cth: m / .raw / c"
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-slate-400">Magic Number</span>
                  <input
                    type="number"
                    value={magicNumber}
                    onChange={(e) => {
                      isFormDirtyRef.current = true;
                      setMagicNumber(e.target.value);
                    }}
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-slate-400">Max Slippage (Points)</span>
                  <input
                    type="number"
                    value={slippagePoints}
                    onChange={(e) => {
                      isFormDirtyRef.current = true;
                      setSlippagePoints(e.target.value);
                    }}
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-slate-400">Mode Eksekusi</span>
                  <select
                    value={executionMode}
                    onChange={(e) => {
                      isFormDirtyRef.current = true;
                      setExecutionMode(e.target.value === 'METAAPI_CLOUD' ? 'METAAPI_CLOUD' : 'BRIDGE_EA');
                    }}
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
                  >
                    <option value="BRIDGE_EA">MT5 Bridge EA (Langsung di MT5 Desktop / VPS)</option>
                    <option value="METAAPI_CLOUD">
                      MetaApi Cloud REST {mt5Telemetry.metaApiConfigured ? '(Token Server Aktif)' : '(Butuh METAAPI_TOKEN Server)'}
                    </option>
                  </select>
                </label>

                {executionMode === 'METAAPI_CLOUD' && (
                  <label className="block">
                    <span className="text-slate-400">MetaApi Account ID</span>
                    <input
                      type="text"
                      value={metaApiAccountId}
                      onChange={(e) => {
                        isFormDirtyRef.current = true;
                        setMetaApiAccountId(e.target.value);
                      }}
                      placeholder="UUID MetaApi"
                      className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded disabled:opacity-60"
            >
              <Link2 className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan & Hubungkan MT5'}
            </button>

            {isConfigured && (
              <button
                type="button"
                disabled={disconnecting}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#131B2B] hover:bg-rose-950/50 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 rounded"
              >
                <Unlink className="w-3.5 h-3.5" />
                {disconnecting ? 'Memutuskan...' : 'Putuskan'}
              </button>
            )}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-[#090E18] border border-slate-800/70 rounded p-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Keamanan &amp; Persistensi: Kata Kunci MT5 di-hash satu arah (<span className="font-mono text-slate-300">scrypt</span>, tidak pernah disimpan polos) dan verifier terenkripsi disinkronkan ke akun Google Anda agar Auto-Sync tetap aktif otomatis saat keluar/masuk web kembali (selama EA di MT5 Windows berjalan).
            </span>
          </div>
        </form>

        {/* Live MT5 Terminal Telemetry */}
        <div className="lg:col-span-5 bg-[#0D131F] border border-slate-800/90 rounded-lg p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Status Terminal MT5 Live
                </h3>
              </div>
              <span
                data-testid="mt5-telemetry-status"
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono border ${
                  mt5Telemetry.connected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-800/80 text-slate-400 border-slate-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    mt5Telemetry.connected ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
                {mt5Telemetry.connected ? 'TERMINAL ONLINE' : 'MENUNGGU BRIDGE'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums text-xs">
              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="font-sans text-[10px] text-slate-400">Akun Login MT5</div>
                <div className="text-sm font-bold text-slate-100 mt-0.5">
                  {mt5Config.mt5Login || '—'}
                </div>
                <div className="font-sans text-[10px] text-slate-500 truncate mt-0.5">
                  {mt5Telemetry.accountName || 'Belum ada heartbeat'}
                </div>
              </div>

              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="font-sans text-[10px] text-slate-400">Broker Server</div>
                <div className="text-xs font-semibold text-cyan-300 mt-1 truncate">
                  {mt5Telemetry.brokerServer || 'Menunggu koneksi EA'}
                </div>
                <div className="font-sans text-[10px] text-slate-500 mt-0.5">
                  {mt5Telemetry.terminalVersion ? `Build ${mt5Telemetry.terminalVersion}` : 'MT5 Desktop / VPS'}
                </div>
              </div>

              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="font-sans text-[10px] text-slate-400">Balance MT5</div>
                <div className="text-sm font-bold text-slate-100 mt-0.5">
                  {mt5Telemetry.balance !== undefined
                    ? `${mt5Telemetry.currency || '$'} ${mt5Telemetry.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '—'}
                </div>
              </div>

              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="flex items-center justify-between gap-1 font-sans text-[10px] text-slate-400">
                  <span>Equity MT5</span>
                  {mt5Telemetry.connected && (
                    <span className="font-mono text-[9px] text-emerald-400">1s LIVE</span>
                  )}
                </div>
                <div className="text-sm font-bold text-emerald-400 mt-0.5">
                  {mt5Telemetry.equity !== undefined
                    ? `${mt5Telemetry.currency || '$'} ${mt5Telemetry.equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '—'}
                </div>
              </div>

              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="font-sans text-[10px] text-slate-400">Floating P/L</div>
                <div
                  className={`text-xs font-bold mt-0.5 ${
                    (mt5Telemetry.floatingProfit ?? 0) > 0
                      ? 'text-emerald-400'
                      : (mt5Telemetry.floatingProfit ?? 0) < 0
                      ? 'text-rose-400'
                      : 'text-slate-200'
                  }`}
                >
                  {mt5Telemetry.floatingProfit !== undefined
                    ? `${mt5Telemetry.floatingProfit > 0 ? '+' : mt5Telemetry.floatingProfit < 0 ? '-' : ''}${mt5Telemetry.currency || '$'} ${Math.abs(mt5Telemetry.floatingProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '—'}
                </div>
                <div className="font-sans text-[10px] text-slate-500 mt-0.5">
                  Margin Free:{' '}
                  {mt5Telemetry.marginFree !== undefined
                    ? `${mt5Telemetry.currency || '$'} ${mt5Telemetry.marginFree.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '—'}
                </div>
              </div>

              <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5">
                <div className="font-sans text-[10px] text-slate-400">Posisi &amp; Margin Level</div>
                <div className="text-xs font-semibold text-amber-400 mt-0.5">
                  {mt5Telemetry.openPositionsCount !== undefined
                    ? `${mt5Telemetry.openPositionsCount} Open`
                    : '—'}
                  {mt5Telemetry.marginLevel && mt5Telemetry.marginLevel > 0
                    ? ` · ${mt5Telemetry.marginLevel.toFixed(1)}%`
                    : ''}
                </div>
                <div className="font-sans text-[10px] text-slate-500 mt-0.5">
                  Margin Used:{' '}
                  {mt5Telemetry.margin !== undefined
                    ? `${mt5Telemetry.currency || '$'} ${mt5Telemetry.margin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '—'}
                </div>
              </div>
            </div>

            {/* Measured Delivery Latency Strip */}
            <div className="bg-[#090E18] border border-slate-800/80 rounded p-2.5 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Latensi Web → Terminal MT5 (Target ≤ 3.00s)</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    latencySummary.medianToMt5Ms !== null && latencySummary.medianToMt5Ms > MT5_DELIVERY_TARGET_MS
                      ? 'text-rose-400'
                      : latencySummary.medianToMt5Ms !== null
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {latencySummary.measuredCount > 0
                    ? `Median ${formatLatencyMs(latencySummary.medianToMt5Ms)} · ${latencySummary.under3sPassRate}% ≤ 3s`
                    : 'Belum ada sampel'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 font-mono tabular-nums">
                <span>
                  Avg Delivery: {formatLatencyMs(latencySummary.avgToMt5Ms)} · P95: {formatLatencyMs(latencySummary.p95ToMt5Ms)}
                </span>
                <span>Broker Fill: {formatLatencyMs(latencySummary.avgBrokerFillMs)}</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2.5 flex items-center justify-between">
            <span>Heartbeat Terakhir:</span>
            <span className="font-mono text-slate-200">
              {mt5Telemetry.lastHeartbeatAt
                ? formatDateInZone(mt5Telemetry.lastHeartbeatAt, timezone)
                : 'Belum terhubung'}
            </span>
          </div>
        </div>
      </div>

      {/* Live MT5 Open Positions Mirror */}
      <section className="bg-[#0D131F] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-[#090E18] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Posisi Terbuka MT5 Live ({mt5Telemetry.positions?.length || 0})
            </h3>
            <p className="text-[11px] text-slate-400">
              Cerminan langsung posisi aktif, harga live, dan floating profit dari MetaTrader 5 Anda.
            </p>
          </div>
        </div>
        {mt5Telemetry.positions && mt5Telemetry.positions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#090E18] text-slate-400 border-b border-slate-800 text-left">
                  <th className="py-2 px-3 font-medium">Ticket</th>
                  <th className="py-2 px-3 font-medium">Symbol</th>
                  <th className="py-2 px-3 font-medium">Side</th>
                  <th className="py-2 px-3 font-medium text-right">Lots</th>
                  <th className="py-2 px-3 font-medium text-right">Open</th>
                  <th className="py-2 px-3 font-medium text-right">Live Price</th>
                  <th className="py-2 px-3 font-medium text-right">SL / TP</th>
                  <th className="py-2 px-3 font-medium text-right">Profit</th>
                  <th className="py-2 px-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {mt5Telemetry.positions.map((mp) => (
                  <tr key={mp.ticket} className="hover:bg-[#131B2B]/50">
                    <td className="py-2 px-3 text-amber-300">#{mp.ticket}</td>
                    <td className="py-2 px-3 font-bold text-slate-100">{mp.symbol}</td>
                    <td className={`py-2 px-3 font-semibold ${mp.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {mp.side === 'LONG' ? 'BUY' : 'SELL'}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-200">{mp.volume.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right text-slate-200">{mp.openPrice}</td>
                    <td className="py-2 px-3 text-right text-cyan-300">{mp.currentPrice}</td>
                    <td className="py-2 px-3 text-right text-slate-400">
                      {mp.stopLoss || '—'} / {mp.takeProfit || '—'}
                    </td>
                    <td className={`py-2 px-3 text-right font-bold ${mp.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {mp.profit > 0 ? '+' : mp.profit < 0 ? '-' : ''}
                      {mt5Telemetry.currency || '$'} {Math.abs(mp.profit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={closingTicket === mp.ticket}
                        onClick={() => void handleCloseLivePosition(mp)}
                        className="px-2 py-1 text-[11px] font-sans bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 rounded disabled:opacity-50"
                      >
                        {closingTicket === mp.ticket ? 'Menutup...' : 'Close MT5'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              {mt5Telemetry.connected
                ? 'Tidak ada posisi aktif di MetaTrader 5 saat ini.'
                : 'Menunggu data posisi live dari EA MT5 v1.05.'}
            </div>
          )}
      </section>

      {/* 3-Step MT5 EA Setup Guide */}
      <section className="bg-[#0D131F] border border-slate-800/90 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-amber-400" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Pasang Auto-Bridge v1.05 di MetaTrader 5 (250ms Ultra-Cepat)
              </h3>
              <p className="text-[11px] text-slate-400">
                EA v1.05 mem-poll setiap 250ms untuk mencapai target penerimaan perintah ke terminal MT5 ≤ 3 detik (terukur), dengan auto-sesuaikan SL/TP &amp; sinkronisasi live posisi + equity 1 detik. Durasi konfirmasi akhir broker tetap mengikuti latensi VPS, likuiditas, dan server broker.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadEa}
              disabled={!eaCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Download {eaFilename}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy('ea', eaCode)}
              disabled={!eaCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#131B2B] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded disabled:opacity-50"
            >
              {copiedTarget === 'ea' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedTarget === 'ea' ? 'Kode Disalin' : 'Salin Kode MQL5'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-[#090E18] border border-slate-800/80 rounded p-3 space-y-1.5">
            <div className="font-mono text-[11px] font-bold text-amber-400">LANGKAH 1 · ALLOW WEBREQUEST</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Di MT5 buka <span className="font-mono text-slate-100">Tools → Options → Expert Advisors</span>, centang{' '}
              <span className="text-slate-100 font-medium">Allow WebRequest for listed URL</span>, lalu tambahkan URL ini:
            </p>
            <div className="flex items-center gap-1.5 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
              <span className="font-mono text-[10px] text-cyan-300 truncate flex-1">{originUrl}</span>
              <button
                type="button"
                aria-label="Salin URL WebRequest"
                onClick={() => void handleCopy('url', originUrl)}
                className="text-slate-300 hover:text-white shrink-0"
              >
                {copiedTarget === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="pt-1 flex items-center gap-1.5">
              <input
                type="url"
                aria-label="Ganti target URL server EA"
                value={customBridgeUrl}
                onChange={(e) => setCustomBridgeUrl(e.target.value)}
                placeholder="Opsional: ganti target URL EA (mis. Vercel)"
                className="w-full bg-[#131B2B] border border-slate-800 focus:border-amber-400 focus:outline-none rounded px-2 py-1 font-mono text-[10px] text-slate-200"
              />
              {customBridgeUrl && (
                <button
                  type="button"
                  onClick={() => setCustomBridgeUrl('')}
                  className="px-2 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-500">
              URL WebRequest MT5 &amp; <span className="font-mono text-slate-400">InpBridgeBaseUrl</span> harus sama dengan alamat web yang Anda buka.
            </p>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded p-3 space-y-1.5">
            <div className="font-mono text-[11px] font-bold text-amber-400">LANGKAH 2 · COMPILE EA</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Download <span className="font-mono text-slate-100">{eaFilename}</span> lalu simpan ke folder{' '}
              <span className="font-mono text-slate-100">MQL5/Experts/</span>, buka di MetaEditor dan tekan{' '}
              <span className="font-mono text-emerald-300">Compile (F7)</span>.
            </p>
          </div>

          <div className="bg-[#090E18] border border-slate-800/80 rounded p-3 space-y-1.5">
            <div className="font-mono text-[11px] font-bold text-amber-400">LANGKAH 3 · PASANG &amp; ENTRY</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Drag EA ke 1 chart di MT5, isi <span className="font-mono text-slate-100">InpMt5Key</span> sesuai Kata Kunci MT5 Anda, aktifkan{' '}
              <span className="font-medium text-emerald-300">Algo Trading</span>. Setiap entry di web langsung masuk MT5!
            </p>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowEaCode((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-100"
          >
            {showEaCode ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showEaCode ? 'Sembunyikan Preview Kode MQL5' : 'Lihat Preview Kode MQL5 (SBT_MT5_AutoBridge.mq5)'}
          </button>

          {showEaCode && (
            <pre className="mt-2 max-h-64 overflow-auto bg-[#070B12] border border-slate-800 rounded p-3 text-[11px] font-mono text-slate-300">
              {eaCode || 'Memuat kode MQL5...'}
            </pre>
          )}
        </div>
      </section>

      {/* MT5 Execution Queue & Receipts */}
      <section className="bg-[#0D131F] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-[#090E18] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Antrean &amp; Log Eksekusi MT5 ({mt5Orders.length})
            </h3>
            <p className="text-[11px] text-slate-400">
              Status sinkronisasi order + metrik latensi terukur Web → Terminal MT5 (target ≤ 3 detik) dan durasi konfirmasi broker secara terpisah.
            </p>
          </div>
          {latencySummary.measuredCount > 0 && (
            <div className="text-[11px] font-mono tabular-nums text-slate-300">
              <span className={latencySummary.medianToMt5Ms !== null && latencySummary.medianToMt5Ms <= MT5_DELIVERY_TARGET_MS ? 'text-emerald-400' : 'text-rose-400'}>
                Web→MT5 Median: {formatLatencyMs(latencySummary.medianToMt5Ms)}
              </span>
              <span className="text-slate-500"> · </span>
              <span className="text-cyan-300">Pass ≤3s: {latencySummary.under3sPassRate}% ({latencySummary.under3sCount}/{latencySummary.measuredCount})</span>
            </div>
          )}
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-800/70 font-mono tabular-nums text-xs">
          {mt5Orders.length === 0 ? (
            <div className="py-8 text-center font-sans text-slate-400">
              Belum ada perintah order MT5. Buka posisi di Advanced Chart atau Portfolio setelah Auto-Sync diaktifkan.
            </div>
          ) : (
            mt5Orders.map((ord) => {
              const dec = getInstrument(ord.symbol).decimals;
              const lat = ord.latency?.totalToMt5Ms !== undefined ? ord.latency : computeOrderLatency(ord.timestamps);
              return (
                <div key={`m_${ord.id}`} className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-100">{ord.symbol}</span>
                        <span className="text-[10px] text-slate-300">· {ord.action}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            ord.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          · {ord.side}
                        </span>
                      </div>
                      <div className="font-sans text-[10px] text-slate-500 mt-0.5">
                        {formatDateInZone(ord.createdAt, timezone)} · Login {ord.mt5Login}
                        {ord.requestId ? ` · ${ord.requestId.slice(-8)}` : ''}
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 text-[10px] rounded border ${getOrderStatusStyle(ord.status)}`}>
                      {ord.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 bg-[#090E18] border border-slate-800/80 rounded p-2 text-[11px]">
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">Lot</div>
                      <div className="text-slate-200">{ord.lotSize}</div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">SL / TP</div>
                      <div className="text-slate-300 truncate">
                        {ord.stopLoss.toFixed(dec)} / {ord.takeProfit.toFixed(dec)}
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">Web→MT5</div>
                      <div className={lat.exceeds3sTarget ? 'text-rose-400' : 'text-emerald-400'}>
                        {formatLatencyMs(lat.totalToMt5Ms)}
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-500">Ticket MT5</div>
                      <div className="text-amber-300">{ord.mt5Ticket ? `#${ord.mt5Ticket}` : '—'}</div>
                    </div>
                  </div>

                  {ord.brokerMessage && (
                    <div className={`font-sans text-[11px] ${ord.status === 'FAILED' ? 'text-rose-300' : 'text-slate-400'}`}>
                      {ord.status === 'FAILED' ? formatMt5BrokerError(ord.brokerMessage) : ord.brokerMessage}
                      {lat.brokerFillMs !== undefined ? ` · Broker fill ${formatLatencyMs(lat.brokerFillMs)}` : ''}
                    </div>
                  )}
                  {ord.status === 'FAILED' && (
                    <button
                      type="button"
                      disabled={retryingOrderId === ord.id}
                      onClick={() => void handleRetryOrder(ord)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-sans font-medium bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${retryingOrderId === ord.id ? 'animate-spin' : ''}`} />
                      {retryingOrderId === ord.id ? 'Mengirim ulang...' : 'Kirim Ulang Order'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#090E18] text-slate-400 border-b border-slate-800 text-left">
                <th className="py-2.5 px-3 font-medium">Waktu</th>
                <th className="py-2.5 px-3 font-medium">Aksi</th>
                <th className="py-2.5 px-3 font-medium">Symbol</th>
                <th className="py-2.5 px-3 font-medium">Side</th>
                <th className="py-2.5 px-3 font-medium text-right">Lots</th>
                <th className="py-2.5 px-3 font-medium text-right">SL / TP</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Web→MT5</th>
                <th className="py-2.5 px-3 font-medium text-right">Broker Fill</th>
                <th className="py-2.5 px-3 font-medium text-right">MT5 Ticket</th>
                <th className="py-2.5 px-3 font-medium">Pesan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {mt5Orders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center font-sans text-slate-400">
                    Belum ada perintah order MT5. Buka posisi di Advanced Chart atau Portfolio setelah Auto-Sync diaktifkan.
                  </td>
                </tr>
              ) : (
                mt5Orders.map((ord) => {
                  const dec = getInstrument(ord.symbol).decimals;
                  const lat = ord.latency?.totalToMt5Ms !== undefined ? ord.latency : computeOrderLatency(ord.timestamps);
                  return (
                    <tr key={ord.id} className="hover:bg-[#131B2B]/50">
                      <td className="py-2.5 px-3 font-sans text-[11px] text-slate-400 whitespace-nowrap">
                        <div>{formatDateInZone(ord.createdAt, timezone)}</div>
                        {ord.requestId && (
                          <div className="font-mono text-[10px] text-slate-500">{ord.requestId.slice(-10)}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">{ord.action}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-100">{ord.symbol}</td>
                      <td className={`py-2.5 px-3 font-semibold ${ord.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {ord.side}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-200">{ord.lotSize}</td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {ord.stopLoss.toFixed(dec)} / {ord.takeProfit.toFixed(dec)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 text-[10px] rounded border ${getOrderStatusStyle(ord.status)}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-semibold ${
                          lat.totalToMt5Ms === undefined
                            ? 'text-slate-500'
                            : lat.exceeds3sTarget
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                        }`}
                        title={
                          lat.webToBackendMs !== undefined || lat.backendToMt5Ms !== undefined
                            ? `Web→BE: ${formatLatencyMs(lat.webToBackendMs)} | BE→MT5: ${formatLatencyMs(lat.backendToMt5Ms)}`
                            : undefined
                        }
                      >
                        {formatLatencyMs(lat.totalToMt5Ms)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-cyan-300">
                        {formatLatencyMs(lat.brokerFillMs)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-300">
                        {ord.mt5Ticket ? `#${ord.mt5Ticket}` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-sans text-[11px] max-w-[300px] ${
                          ord.status === 'FAILED' ? 'text-rose-300' : 'text-slate-400 truncate'
                        }`}
                        title={ord.status === 'FAILED' ? formatMt5BrokerError(ord.brokerMessage) : ord.brokerMessage}
                      >
                        <div className="flex flex-col gap-1 items-start">
                          <span>
                            {ord.brokerMessage
                              ? ord.status === 'FAILED'
                                ? formatMt5BrokerError(ord.brokerMessage)
                                : ord.brokerMessage
                              : '—'}
                          </span>
                          {ord.status === 'FAILED' && (
                            <button
                              type="button"
                              disabled={retryingOrderId === ord.id}
                              onClick={() => void handleRetryOrder(ord)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw className={`w-2.5 h-2.5 ${retryingOrderId === ord.id ? 'animate-spin' : ''}`} />
                              {retryingOrderId === ord.id ? 'Mengirim...' : 'Kirim Ulang'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
