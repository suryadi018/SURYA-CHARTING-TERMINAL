import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Globe, ImagePlus, Plus, Send, Sparkles, X } from 'lucide-react';
import { formatTimeInZone } from '../lib/analytics';
import { safeParseJson } from '../lib/safeJson';
import { useTerminal } from '../context/TerminalContext';

const PROMPT_PRESETS = [
  'Bagaimana kondisi fundamental Gold (XAUUSD) saat ini berdasarkan DXY & US10Y?',
  'Analisis prospek DXY dan pasangan utama EURUSD minggu ini.',
  'Jelaskan struktur pasar (Order Block, FVG, dan Liquidity) yang perlu diperhatikan pada Gold.',
  'Bagaimana potensi dampak rilis CPI & FOMC terhadap XAUUSD dan obligasi AS?',
];

function renderInlineTokens(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1 py-0.5 rounded bg-slate-800/90 text-amber-300 font-mono text-[12px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedAiContent(content: string): React.ReactNode {
  return content.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
      return (
        <div key={i} className="flex items-start gap-2 pl-2">
          <span className="text-amber-400 mt-0.5">•</span>
          <span>{renderInlineTokens(trimmed.slice(2))}</span>
        </div>
      );
    }
    return <div key={i}>{renderInlineTokens(line)}</div>;
  });
}

export function SuryaAiView() {
  const {
    apiFetch,
    timezone,
    limits,
    chatThreads: threads,
    saveChatThread,
    setChatThreadsState,
    isGuest,
    logActivity,
    activeSymbol,
    activeLayout,
  } = useTerminal();

  const activeTimeframe = activeLayout.panes[0]?.timeframe || '1h';

  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [usage, setUsage] = useState<{ date: string; count: number }>({ date: '', count: 0 });
  const [input, setInput] = useState('');
  const [useSearch, setUseSearch] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/png');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileThreadsOpen, setMobileThreadsOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch('/api/ai/threads')
      .then((r) => safeParseJson(r))
      .then((d) => {
        if (isGuest && Array.isArray(d.threads)) {
          setChatThreadsState(d.threads);
          if (d.threads[0]) setActiveThreadId(d.threads[0].id);
        }
        if (d.usage) setUsage(d.usage);
      })
      .catch(() => {});
  }, [apiFetch, isGuest, setChatThreadsState]);

  useEffect(() => {
    if (!activeThreadId && threads.length > 0) {
      setActiveThreadId(threads[0].id);
    }
  }, [activeThreadId, threads]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length]);

  const handleNewThread = async () => {
    try {
      const res = await apiFetch('/api/ai/threads', {
        method: 'POST',
        body: JSON.stringify({ title: 'Sesi Analisis Baru' }),
      });
      const data = await safeParseJson(res);
      if (res.ok && data.thread) {
        await saveChatThread(data.thread);
        setActiveThreadId(data.thread.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat sesi baru');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMimeType(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);

    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          threadId: activeThread?.id,
          threadTitle: activeThread?.title,
          history: activeThread?.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
          })),
          message: text,
          imageBase64,
          imageMimeType,
          useSearch,
          activeSymbol,
          activeTimeframe,
        }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) throw new Error(data.error || 'Permintaan SURYA AI gagal diproses');

      if (data.thread) {
        await saveChatThread(data.thread);
        setActiveThreadId(data.thread.id);
      }
      logActivity({
        category: 'AI',
        action: 'Konsultasi Surya AI',
        detail: text.slice(0, 140),
      });
      if (data.usage) setUsage(data.usage);
      if (!customText) setInput('');
      setImageBase64(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Surya AI');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-4 h-[calc(100dvh-134px)] lg:h-[calc(100vh-130px)] min-h-[480px]">
      {/* Conversation Memory Sidebar */}
      <aside className="lg:col-span-3 bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5 sm:p-3 flex flex-col shrink-0">
        <div className="flex items-center justify-between gap-2 lg:mb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-100">SURYA AI</h2>
              <span className="lg:hidden text-[10px] font-mono text-slate-400">
                {usage.count}/{limits.maxAiPerDay}
              </span>
            </div>
            <p className="hidden lg:block text-[11px] font-mono text-slate-400">
              Quota: {usage.count} / {limits.maxAiPerDay} today
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileThreadsOpen((o) => !o)}
              className="lg:hidden inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#131B2B] border border-slate-700 text-slate-300 rounded max-w-[140px]"
            >
              <span className="truncate">{activeThread?.title || 'Threads'}</span>
              {mobileThreadsOpen ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
            </button>
            <button
              type="button"
              onClick={handleNewThread}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-amber-500 text-slate-950 rounded hover:bg-amber-400"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        <div
          className={`${
            mobileThreadsOpen ? 'mt-2 max-h-40 flex' : 'hidden'
          } lg:flex flex-col flex-1 overflow-y-auto space-y-1`}
        >
          {threads.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveThreadId(t.id);
                setMobileThreadsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                activeThread?.id === t.id
                  ? 'bg-[#131B2B] text-amber-400 border border-amber-500/40'
                  : 'text-slate-300 hover:bg-[#131B2B]/60'
              }`}
            >
              <div className="font-medium truncate">{t.title}</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                {t.messages.length} msgs · {formatTimeInZone(t.updatedAt, timezone)}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Chat Viewport */}
      <div className="flex-1 min-h-0 lg:col-span-9 bg-[#0D131F] border border-slate-800/80 rounded-lg flex flex-col overflow-hidden">
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#090E18]">
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
              Institutional Macro, Technical &amp; Chart Intelligence
            </div>
            <div className="hidden sm:block text-[11px] text-slate-400">
              Grounded in live {activeSymbol} ({activeTimeframe}) technicals, SMC, Macro Radar, Calendar &amp; Account Telemetry
            </div>
          </div>

          <button
            type="button"
            onClick={() => setUseSearch((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] sm:text-xs rounded border transition-colors shrink-0 ${
              useSearch
                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                : 'bg-[#131B2B] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Web: {useSearch ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
          {(!activeThread || activeThread.messages.length === 0) && (
            <div className="py-8 max-w-2xl mx-auto space-y-4">
              <div className="text-center">
                <Sparkles className="w-7 h-7 text-amber-400 mx-auto mb-2" />
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Ask SURYA AI About Any Market, Chart, or Macro Catalyst
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Upload a chart screenshot for technical structure &amp; order block interpretation, or ask about Gold, DXY, Yields, and Central Bank policy.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSend(preset)}
                    className="text-left p-3 text-xs text-slate-200 bg-[#090E18] hover:bg-[#131B2B] border border-slate-800 rounded-lg transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeThread?.messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-3xl break-words rounded-lg px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-amber-500/15 border border-amber-500/40 text-slate-100'
                    : 'bg-[#090E18] border border-slate-800 text-slate-200'
                }`}
              >
                {m.imagePreview && (
                  <img
                    src={m.imagePreview}
                    alt="Uploaded chart screenshot"
                    className="max-h-60 rounded border border-slate-700 mb-2 object-contain"
                  />
                )}
                <div className="space-y-1">{renderFormattedAiContent(m.content)}</div>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-800 text-[11px] space-y-1">
                    <div className="text-slate-400 font-mono">Grounding Sources:</div>
                    {m.sources.map((s, idx) => (
                      <a
                        key={idx}
                        href={s.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-cyan-400 hover:underline truncate"
                      >
                        {s.title}
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <span className="mt-1 text-[10px] font-mono text-slate-500">
                {m.role === 'user' ? 'Trader' : 'SURYA AI'} · {formatTimeInZone(m.createdAt, timezone)} WIB
              </span>
            </div>
          ))}

          {sending && (
            <div className="text-xs font-mono text-amber-400">
              SURYA AI is querying live market context and generating analysis...
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs px-3 py-2 rounded">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-2.5 sm:p-3 border-t border-slate-800 bg-[#090E18] space-y-2"
        >
          {imageBase64 && (
            <div className="inline-flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200">
              <span>Chart screenshot attached</span>
              <button type="button" onClick={() => setImageBase64(null)} className="text-slate-400 hover:text-rose-400">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              aria-label="Upload chart screenshot"
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 p-2 sm:p-2.5 rounded bg-[#131B2B] border border-slate-700 text-slate-300 hover:text-amber-400 transition-colors"
              title="Upload Chart Screenshot for AI Vision Analysis"
            >
              <ImagePlus className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask SURYA AI (XAUUSD, DXY, Chart)..."
              className="min-w-0 flex-1 bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
            />

            <button
              type="submit"
              aria-label="Analyze prompt"
              disabled={sending || !input.trim()}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Analyze</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
