import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { computeIntradayVolatilityPct, getActiveTradingSessions } from '../src/lib/marketSession';
import { sanitizeApiKeyValue } from '../src/lib/safeJson';
import type {
  CalendarInterpretation,
  EconomicEvent,
  MacroImpactAnalysis,
  MacroNewsItem,
  MarketQuote,
} from '../src/types/terminal';

function getGeminiClient(): GoogleGenAI {
  const apiKey = sanitizeApiKeyValue(process.env.GEMINI_API_KEY);
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      timeout: 32000,
    },
  });
}

function withAiTimeout<T>(promise: Promise<T>, ms = 35000, label = 'Surya AI'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timeout setelah ${Math.round(ms / 1000)} detik. Silakan coba kirim ulang.`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const GEMINI_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.7-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-argon',
] as const;

const NEWS_TRANSLATION_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
  'gemini-4-argon',
  'gemini-4-carbon',
] as const;

function normalizeGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Surya AI gagal merespons.');
  try {
    const parsed = JSON.parse(raw);
    const msg = parsed?.error?.message || parsed?.message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  } catch {
    // non-JSON error message
  }
  return raw;
}

function isRetryableModelError(err: unknown): boolean {
  const msg = normalizeGeminiErrorMessage(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('deadline') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('exceeded') ||
    msg.includes('limit') ||
    msg.includes('no longer available') ||
    msg.includes('deprecated') ||
    msg.includes('not found') ||
    msg.includes('404') ||
    msg.includes('timeout') ||
    msg.includes('aborted')
  );
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  buildParams: (model: string, supportsThinkingLevel: boolean) => Parameters<GoogleGenAI['models']['generateContent']>[0],
  timeoutMs: number,
  label: string,
  modelChain: readonly string[] = GEMINI_MODEL_CHAIN
) {
  let lastErr: unknown;
  for (let i = 0; i < modelChain.length; i++) {
    const model = modelChain[i];
    const supportsThinkingLevel = model.startsWith('gemini-3-flash') || model.startsWith('gemini-4');
    try {
      const response = await withAiTimeout(
        ai.models.generateContent(buildParams(model, supportsThinkingLevel)),
        timeoutMs,
        label
      );
      return { response, modelUsed: model };
    } catch (err) {
      lastErr = err;
      if (i < modelChain.length - 1 && isRetryableModelError(err)) {
        continue;
      }
      break;
    }
  }
  throw new Error(normalizeGeminiErrorMessage(lastErr));
}

export async function translateAndAnalyzeNews(
  item: MacroNewsItem
): Promise<{ indonesianTitle: string; indonesianSummary: string; impactAnalysis: MacroImpactAnalysis }> {
  const ai = getGeminiClient();

  const prompt = `Analyze this global macroeconomic/financial news item for institutional traders at Surya Baffet Terminal.
1) Translate the title and summary accurately into professional Indonesian financial terminology.
2) Provide a rigorous, objective Market Impact Analysis covering: what happened, why it matters, market impact, affected assets (specifically evaluating XAUUSD, DXY, EURUSD, GBPUSD, USDJPY, US10Y, US02Y, US Equities, Crypto), importance, horizon, and a clear disclaimer that AI analysis is probabilistic and not financial certainty.

Title: ${item.originalTitle}
Source: ${item.source}
Category: ${item.category}
Summary: ${item.summary}`;

  const { response } = await generateContentWithFallback(
    ai,
    (model, supportsThinkingLevel) => ({
      model,
      contents: prompt,
      config: {
        ...(supportsThinkingLevel ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            indonesianTitle: { type: Type.STRING },
            indonesianSummary: { type: Type.STRING },
            impactAnalysis: {
              type: Type.OBJECT,
              properties: {
                whatHappened: { type: Type.STRING },
                whyItMatters: { type: Type.STRING },
                marketImpact: { type: Type.STRING },
                mostAffectedAssets: { type: Type.ARRAY, items: { type: Type.STRING } },
                assetImpacts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      asset: { type: Type.STRING },
                      bias: { type: Type.STRING },
                      magnitude: { type: Type.STRING },
                    },
                  },
                },
                importance: { type: Type.STRING },
                horizon: { type: Type.STRING },
                disclaimer: { type: Type.STRING },
              },
            },
          },
        },
      },
    }),
    28000,
    'Analisis Dampak Berita'
  );

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    indonesianTitle: parsed.indonesianTitle || item.originalTitle,
    indonesianSummary: parsed.indonesianSummary || item.summary,
    impactAnalysis: {
      whatHappened: parsed.impactAnalysis?.whatHappened || item.summary,
      whyItMatters: parsed.impactAnalysis?.whyItMatters || 'Relevan terhadap likuiditas global dan pergerakan USD.',
      marketImpact: parsed.impactAnalysis?.marketImpact || 'Pantau reaksi imbal hasil Treasury AS dan indeks DXY.',
      mostAffectedAssets: parsed.impactAnalysis?.mostAffectedAssets || ['XAUUSD', 'DXY', 'US10Y'],
      assetImpacts: parsed.impactAnalysis?.assetImpacts || [],
      importance: parsed.impactAnalysis?.importance || 'Medium',
      horizon: parsed.impactAnalysis?.horizon || 'Short-term',
      disclaimer:
        parsed.impactAnalysis?.disclaimer ||
        'Analisis bersifat probabilistik berdasarkan kondisi fundamental saat ini dan bukan kepastian harga.',
    },
  };
}

export async function translateNewsBatch(
  items: MacroNewsItem[]
): Promise<Record<string, { indonesianTitle: string; indonesianSummary: string }>> {
  if (items.length === 0) return {};
  const ai = getGeminiClient();

  const payload = items.slice(0, 8).map((n) => ({
    id: n.id,
    title: n.originalTitle,
    summary: (n.summary || n.originalTitle).slice(0, 160),
  }));

  const { response } = await generateContentWithFallback(
    ai,
    (model) => ({
      model,
      contents: `Terjemahkan seluruh judul (title) dan ringkasan (summary) berita ekonomi & pasar finansial berikut ke dalam Bahasa Indonesia yang lengkap, alami, dan profesional. Dilarang menyisakan kalimat berbahasa Inggris; istilah singkat seperti The Fed, CPI, ETF, BTC, atau XAUUSD boleh dipakai. Kembalikan JSON array valid [{id, indonesianTitle, indonesianSummary}]:\n${JSON.stringify(payload)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              indonesianTitle: { type: Type.STRING },
              indonesianSummary: { type: Type.STRING },
            },
            required: ['id', 'indonesianTitle', 'indonesianSummary'],
          },
        },
      },
    }),
    14000,
    'Terjemahan Batch Berita',
    NEWS_TRANSLATION_MODEL_CHAIN
  );

  const rawText = (response.text ?? '[]').trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  const arr = JSON.parse(rawText);
  const out: Record<string, { indonesianTitle: string; indonesianSummary: string }> = {};
  const hasCorruptJsonBleed = (s: string) => /"\s*:/.test(s) || /uriany/i.test(s) || /urianSummary/i.test(s);
  if (Array.isArray(arr)) {
    for (const row of arr) {
      if (row.id && row.indonesianTitle) {
        const cleanTitle = String(row.indonesianTitle).trim();
        const cleanSummary = String(row.indonesianSummary || row.indonesianTitle).trim();
        if (hasCorruptJsonBleed(cleanTitle) || hasCorruptJsonBleed(cleanSummary)) {
          continue;
        }
        out[row.id] = {
          indonesianTitle: cleanTitle,
          indonesianSummary: cleanSummary,
        };
      }
    }
  }
  return out;
}

export async function interpretEconomicEvent(event: EconomicEvent): Promise<CalendarInterpretation> {
  const ai = getGeminiClient();

  const prompt = `Interpret this economic calendar release for macro, USD, and XAUUSD (Gold) traders in clear Indonesian institutional prose:
Event: ${event.title}
Country/Currency: ${event.country} (${event.currency})
Impact: ${event.impact}
Previous: ${event.previous}
Forecast: ${event.forecast}
Actual: ${event.actual}
Variance: ${event.variance || 'N/A'}`;

  const { response } = await generateContentWithFallback(
    ai,
    (model, supportsThinkingLevel) => ({
      model,
      contents: prompt,
      config: {
        ...(supportsThinkingLevel ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            expectationComparison: { type: Type.STRING },
            usdImpact: { type: Type.STRING },
            goldImpact: { type: Type.STRING },
            xauBias: { type: Type.STRING },
            marketReaction: { type: Type.STRING },
            fundamentalFactors: { type: Type.STRING },
          },
        },
      },
    }),
    28000,
    'Interpretasi Kalender'
  );

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const rawBias = String(parsed.xauBias || 'NEUTRAL').toUpperCase();
  const xauBias: CalendarInterpretation['xauBias'] =
    rawBias.includes('BULL') ? 'BULLISH' : rawBias.includes('BEAR') ? 'BEARISH' : 'NEUTRAL';

  return {
    expectationComparison: parsed.expectationComparison || 'In-line with Forecast',
    usdImpact: parsed.usdImpact || 'Reaksi USD diperkirakan netral.',
    goldImpact: parsed.goldImpact || 'Pantau respons US10Y & DXY.',
    xauBias,
    marketReaction: parsed.marketReaction || 'Tunggu konfirmasi likuiditas awal setelah rilis.',
    fundamentalFactors: parsed.fundamentalFactors || 'Pantau ekspektasi suku bunga The Fed & real yield.',
  };
}

export async function runSuryaAiChat(params: {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  imageBase64?: string;
  imageMimeType?: string;
  quotes: Record<string, MarketQuote>;
  recentNews: MacroNewsItem[];
  upcomingEvents: EconomicEvent[];
  useSearch?: boolean;
  activeSymbol?: string;
  activeTimeframe?: string;
  technicalContext?: string;
  portfolioContext?: string;
}): Promise<{ reply: string; modelUsed: string; sources: { title: string; uri: string }[] }> {
  const ai = getGeminiClient();

  const focusSym = params.activeSymbol?.trim().toUpperCase() || 'XAUUSD';
  const focusTf = params.activeTimeframe?.trim() || '1h';
  const keySymbols = Array.from(
    new Set([focusSym, 'XAUUSD', 'DXY', 'US10Y', 'US02Y', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'ETHUSD', 'SPX500', 'VIX', 'WTI'])
  );

  const marketSnapshot = keySymbols
    .map((sym) => {
      const q = params.quotes[sym];
      if (!q || !q.price) return `${sym}: DATA_TIDAK_TERSEDIA`;
      const volPct = computeIntradayVolatilityPct(q);
      const rangeStr = volPct !== null ? ` | 24h Range ${q.low24h}-${q.high24h} (${volPct}%)` : '';
      return `${sym}: Last ${q.price} | Bid ${q.bid} / Ask ${q.ask} | Spd ${q.spread} (${q.changePercent >= 0 ? '+' : ''}${q.changePercent}%${rangeStr}) [${q.source} · ${q.feedStatus}]`;
    })
    .join('\n');

  const sessionSnap = getActiveTradingSessions();
  const sessionSummary =
    sessionSnap.liquidityRegime === 'WEEKEND_CLOSED'
      ? 'FX/Spot Market Closed (Weekend)'
      : `Active: ${sessionSnap.activeNames.join(', ') || 'Off-hours'} | Overlap: ${sessionSnap.overlap || 'None'} | Liquidity Regime: ${sessionSnap.liquidityRegime}`;

  const newsContext = params.recentNews
    .slice(0, 6)
    .map((n) => `- [${n.urgency} · ${n.source}] ${n.indonesianTitle || n.originalTitle}`)
    .join('\n');

  const calContext = params.upcomingEvents
    .filter((e) => e.impact === 'High')
    .slice(0, 6)
    .map((e) => `- ${e.currency} ${e.title} (${e.dateIso}) Prev: ${e.previous}, Fcst: ${e.forecast}, Act: ${e.actual}`)
    .join('\n');

  const systemInstruction = `You are SURYA AI, the institutional quantitative, technical, Smart Money Concepts (SMC), and macroeconomic intelligence engine inside SURYA BAFFET TERMINAL (SBT).
- Respond in the user's language (Indonesian by default unless user writes in English) with decisive, structured, multi-step analytical precision.
- Synthesize across: Market Structure (BOS/CHoCH), Liquidity, Supply & Demand, Order Blocks, Fair Value Gaps (FVG), Support/Resistance, Volume Profile POC, EMA/RSI/MACD/ATR, DXY, US10Y/US02Y Treasury yields, Economic Calendar, Macro News, and active Account/Risk Exposure.
- STRICT GROUNDING RULE: ONLY cite prices, Bid/Ask, spreads, indicators, news headlines, and account values present in the verified telemetry sections below or uploaded screenshots.
- If a requested symbol, price, indicator, or news event shows DATA_TIDAK_TERSEDIA or is absent below, explicitly state that the data is not available ("Data tidak tersedia di feed terminal saat ini") — NEVER invent or estimate prices or events.
- Frame scenarios probabilistically with clear invalidation/risk context; never present forecasts as guaranteed outcomes.

ACTIVE TRADING SESSION:
${sessionSummary}

LIVE TERMINAL TELEMETRY (ACTIVE FOCUS: ${focusSym} · ${focusTf}):
${marketSnapshot}

COMPUTED TECHNICAL & SMC METRICS (${focusSym} · ${focusTf}):
${params.technicalContext || 'DATA_TIDAK_TERSEDIA — riwayat candle belum dimuat.'}

USER PORTFOLIO & MT5 ACCOUNT TELEMETRY:
${params.portfolioContext || 'Tidak ada posisi aktif.'}

LATEST MACRO RADAR:
${newsContext || 'DATA_TIDAK_TERSEDIA — belum ada berita termuat.'}

UPCOMING HIGH-IMPACT CALENDAR:
${calContext || 'DATA_TIDAK_TERSEDIA — belum ada jadwal event.'}`;

  const contents: any[] = [];
  for (const h of params.history.slice(-8)) {
    contents.push({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content.slice(0, 1800) }],
    });
  }

  const userParts: any[] = [];
  if (params.imageBase64 && params.imageMimeType) {
    const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, '');
    userParts.push({
      inlineData: {
        mimeType: params.imageMimeType,
        data: cleanBase64,
      },
    });
  }
  userParts.push({ text: params.message });
  contents.push({ role: 'user', parts: userParts });

  const { response, modelUsed } = await generateContentWithFallback(
    ai,
    (model, supportsThinkingLevel) => {
      const config: any = {
        systemInstruction,
      };
      if (supportsThinkingLevel) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      if (params.useSearch) {
        config.tools = [{ googleSearch: {} }];
      }
      return {
        model,
        contents,
        config,
      };
    },
    26000,
    'Surya AI'
  );

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: { title: string; uri: string }[] = [];
  for (const c of chunks) {
    if (c?.web?.uri) {
      sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
    }
  }

  return {
    reply: response.text || 'Tidak dapat menghasilkan respons analisis.',
    modelUsed,
    sources,
  };
}
