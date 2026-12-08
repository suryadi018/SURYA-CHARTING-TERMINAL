import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Languages, Radio, RefreshCw, Sparkles } from 'lucide-react';
import { formatDateInZone, formatTimeInZone, formatTimeWithSecondsInZone } from '../lib/analytics';
import { useTerminal } from '../context/TerminalContext';
import type { MacroCategory, MacroNewsItem, UrgencyLevel } from '../types/terminal';

const CATEGORIES: { value: 'ALL' | MacroCategory; label: string }[] = [
  { value: 'ALL', label: 'Semua Kategori' },
  { value: 'Federal Reserve', label: 'Bank Sentral AS (The Fed)' },
  { value: 'Monetary Policy', label: 'Kebijakan Moneter' },
  { value: 'Inflation', label: 'Inflasi' },
  { value: 'Employment', label: 'Tenaga Kerja' },
  { value: 'Interest Rates', label: 'Suku Bunga' },
  { value: 'Gold Market', label: 'Pasar Emas (XAU)' },
  { value: 'US Dollar', label: 'Dolar AS (DXY)' },
  { value: 'Geopolitics', label: 'Geopolitik' },
  { value: 'Recession', label: 'Resesi' },
  { value: 'Global Economy', label: 'Ekonomi Global' },
  { value: 'Commodities', label: 'Komoditas' },
  { value: 'Cryptocurrency', label: 'Kriptokurensi' },
];

const CATEGORY_ID_MAP: Record<MacroCategory, string> = {
  'Federal Reserve': 'Bank Sentral AS (The Fed)',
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
  Cryptocurrency: 'Kriptokurensi',
};

const URGENCY_LABELS: { value: 'ALL' | UrgencyLevel; label: string }[] = [
  { value: 'ALL', label: 'SEMUA' },
  { value: 'CRITICAL', label: 'KRITIS' },
  { value: 'HIGH', label: 'TINGGI' },
  { value: 'MEDIUM', label: 'SEDANG' },
  { value: 'LOW', label: 'RENDAH' },
];

function formatRelativeIndonesian(isoDate: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 5) return 'Baru saja (Live)';
  if (diffSec < 60) return `${diffSec} detik lalu`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  return `${days} hari lalu`;
}

export function MacroRadarView() {
  const {
    news,
    newsLoading,
    newsLastUpdated,
    newsFeedStatus,
    wsConnected,
    lastMarketSync,
    refreshNews,
    translateNewsBatch,
    analyzeNewsItem,
    timezone,
  } = useTerminal();

  const [category, setCategory] = useState<'ALL' | MacroCategory>('ALL');
  const [urgency, setUrgency] = useState<'ALL' | UrgencyLevel>('ALL');
  const [selectedItem, setSelectedItem] = useState<MacroNewsItem | null>(null);
  const [translatingAll, setTranslatingAll] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showOriginalText, setShowOriginalText] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Live 1-second real-time ticker for timestamps & sync clock
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(() => {
    return news.filter((item) => {
      const catOk = category === 'ALL' || item.category === category;
      const urgOk = urgency === 'ALL' || item.urgency === urgency;
      return catOk && urgOk;
    });
  }, [news, category, urgency]);

  const activeItem = useMemo(() => {
    if (!selectedItem) return filtered[0] || null;
    return news.find((n) => n.id === selectedItem.id) || selectedItem;
  }, [selectedItem, news, filtered]);

  const handleBatchTranslate = async () => {
    setTranslatingAll(true);
    setAiError(null);
    try {
      await translateNewsBatch();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menerjemahkan berita ke Bahasa Indonesia');
    } finally {
      setTranslatingAll(false);
    }
  };

  const handleAnalyze = async (item: MacroNewsItem) => {
    setSelectedItem(item);
    setAnalyzingId(item.id);
    setAiError(null);
    try {
      const updated = await analyzeNewsItem(item.id);
      setSelectedItem(updated);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menjalankan analisis dampak pasar AI');
    } finally {
      setAnalyzingId(null);
    }
  };

  const urgencyText = (u: UrgencyLevel) =>
    u === 'CRITICAL' ? 'KRITIS' : u === 'HIGH' ? 'TINGGI' : u === 'MEDIUM' ? 'SEDANG' : 'RENDAH';

  const liveClockStr = formatTimeWithSecondsInZone(new Date(nowMs).toISOString(), timezone);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              SURYA MACRO RADAR (BAHASA INDONESIA)
            </h2>
            <span
              data-testid="macro-live-1s-badge"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-400 text-[11px] font-mono tabular-nums"
            >
              <Radio className="w-3 h-3 animate-pulse" />
              LIVE PER 1 DETIK · {liveClockStr} WIB
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Berita Ekonomi &amp; Pasar Global Real-Time (Stream 1 Detik) · Terjemahan Otomatis Bahasa Indonesia · Analisis Dampak AI
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={translatingAll}
            onClick={handleBatchTranslate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#131B2B] hover:bg-slate-800 border border-slate-700 text-cyan-400 rounded disabled:opacity-50"
          >
            <Languages className="w-3.5 h-3.5" />
            {translatingAll ? 'Menerjemahkan...' : 'Sempurnakan Terjemahan AI (ID)'}
          </button>
          <button
            type="button"
            disabled={newsLoading}
            onClick={() => refreshNews(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 rounded font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
            Segarkan Berita
          </button>
        </div>
      </div>

      {/* Feed Health & Filters */}
      <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            {newsFeedStatus.map((fs) => (
              <span key={fs.source} className={fs.ok ? 'text-emerald-400' : 'text-rose-400'}>
                {fs.source}: {fs.ok ? 'AKTIF' : 'Gangguan'}
              </span>
            ))}
          </div>
          <span className="tabular-nums text-cyan-300">
            Siaran: {wsConnected ? 'WebSocket 1 Detik' : 'Sinkronisasi 1 Detik'} · Pembaruan Berita:{' '}
            {newsLastUpdated ? `${formatTimeWithSecondsInZone(newsLastUpdated, timezone)} WIB` : 'Menunggu'}{' '}
            ({lastMarketSync ? `Detik ${formatTimeWithSecondsInZone(lastMarketSync, timezone)}` : 'Live'})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter kategori berita"
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                Kategori: {c.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800">
            {URGENCY_LABELS.map((u) => (
              <button
                key={u.value}
                type="button"
                onClick={() => setUrgency(u.value)}
                className={`px-2.5 py-1 text-xs font-mono rounded ${
                  urgency === u.value ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {aiError && (
        <div className="bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs px-3 py-2 rounded">
          {aiError}
        </div>
      )}

      {/* Dual Pane: Left Indonesian Wire List + Right Impact Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#0D131F] border border-slate-800/80 rounded-lg divide-y divide-slate-800/70 max-h-[680px] overflow-y-auto">
          {newsLoading && filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">Menyinkronkan berita ekonomi global real-time...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">Tidak ada berita yang cocok dengan filter saat ini.</div>
          ) : (
            filtered.map((item) => {
              const isSelected = activeItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-3.5 transition-colors ${isSelected ? 'bg-[#131B2B]' : 'hover:bg-[#131B2B]/50'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          item.urgency === 'CRITICAL'
                            ? 'text-rose-400 font-bold'
                            : item.urgency === 'HIGH'
                            ? 'text-amber-400 font-semibold'
                            : 'text-cyan-400'
                        }
                      >
                        {urgencyText(item.urgency)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-300">{item.source}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_ID_MAP[item.category] || item.category}</span>
                    </div>
                    <span className="tabular-nums text-slate-300">
                      {formatRelativeIndonesian(item.publishedAt, nowMs)} · {formatTimeInZone(item.publishedAt, timezone)} WIB
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="mt-1.5 text-left block w-full"
                  >
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {item.indonesianTitle}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-300 line-clamp-2">
                      {item.indonesianSummary}
                    </p>
                  </button>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={analyzingId === item.id}
                      onClick={() => handleAnalyze(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      {analyzingId === item.id
                        ? 'Menganalisis...'
                        : item.impactAnalysis
                        ? 'Lihat Analisis Dampak'
                        : 'Analisis Dampak Pasar'}
                    </button>

                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400"
                    >
                      Sumber Asli <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail & AI Market Impact Analysis */}
        <div className="lg:col-span-5 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 h-fit">
          {!activeItem ? (
            <div className="text-xs text-slate-400 py-12 text-center">
              Pilih berita Macro Radar di sebelah kiri untuk membaca terjemahan Bahasa Indonesia dan analisis dampak pasar AI.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-[11px] font-mono text-amber-400">
                  {activeItem.source} · {CATEGORY_ID_MAP[activeItem.category] || activeItem.category} · {urgencyText(activeItem.urgency)}
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                  {formatDateInZone(activeItem.publishedAt, timezone)} {formatTimeInZone(activeItem.publishedAt, timezone)} WIB ({formatRelativeIndonesian(activeItem.publishedAt, nowMs)})
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-100">
                  {activeItem.indonesianTitle}
                </h3>
                <p className="mt-2.5 text-xs text-slate-200 leading-relaxed">
                  {activeItem.indonesianSummary}
                </p>
                {activeItem.indonesianTitle !== activeItem.originalTitle && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => setShowOriginalText((v) => !v)}
                      className="text-[11px] font-mono text-slate-400 hover:text-cyan-400 underline underline-offset-2"
                    >
                      {showOriginalText ? 'Sembunyikan Teks Asli' : 'Lihat Teks Asli Sumber'}
                    </button>
                    {showOriginalText && (
                      <div className="mt-1.5 text-[11px] text-slate-500 italic">
                        Judul Asli: {activeItem.originalTitle}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-display text-sm font-semibold text-slate-100">
                    Analisis Dampak Pasar (AI)
                  </h4>
                  <button
                    type="button"
                    disabled={analyzingId === activeItem.id}
                    onClick={() => handleAnalyze(activeItem)}
                    className="px-2.5 py-1 text-xs font-medium bg-amber-500 text-slate-950 rounded hover:bg-amber-400 disabled:opacity-50"
                  >
                    {analyzingId === activeItem.id ? 'Memproses AI...' : activeItem.impactAnalysis ? 'Analisis Ulang' : 'Jalankan Analisis AI'}
                  </button>
                </div>

                {activeItem.impactAnalysis ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-2.5 bg-[#090E18] border border-slate-800 rounded space-y-1.5">
                      <div>
                        <span className="text-slate-400">Apa yang terjadi: </span>
                        <span className="text-slate-200">{activeItem.impactAnalysis.whatHappened}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Mengapa penting: </span>
                        <span className="text-slate-200">{activeItem.impactAnalysis.whyItMatters}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Dampak pasar: </span>
                        <span className="text-slate-200">{activeItem.impactAnalysis.marketImpact}</span>
                      </div>
                      <div className="font-mono text-[11px] text-cyan-400 pt-1">
                        Tingkat Dampak: {activeItem.impactAnalysis.importance} · Horizon: {activeItem.impactAnalysis.horizon}
                      </div>
                    </div>

                    {activeItem.impactAnalysis.assetImpacts?.length > 0 && (
                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">Matriks Dampak Aset</div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono">
                          {activeItem.impactAnalysis.assetImpacts.map((ai, i) => (
                            <div key={i} className="p-2 bg-[#090E18] border border-slate-800 rounded">
                              <div className="text-slate-200 font-semibold">{ai.asset}</div>
                              <div
                                className={
                                  ai.bias === 'BULLISH'
                                    ? 'text-emerald-400'
                                    : ai.bias === 'BEARISH'
                                    ? 'text-rose-400'
                                    : 'text-amber-400'
                                }
                              >
                                {ai.bias} ({ai.magnitude})
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-slate-500 italic">
                      {activeItem.impactAnalysis.disclaimer}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Klik &ldquo;Jalankan Analisis AI&rdquo; untuk mengevaluasi dampak arah pergerakan pada XAUUSD, DXY, US10Y, US02Y, Forex, Saham, dan Kripto secara otomatis.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
