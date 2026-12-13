import React, { useEffect, useMemo, useState } from 'react';
import { Bell, RefreshCw, Sparkles } from 'lucide-react';
import { formatDateInZone, formatTimeInZone, getCountdownText } from '../lib/analytics';
import { useTerminal } from '../context/TerminalContext';
import type { CalendarImpact, EconomicEvent } from '../types/terminal';

const TIMEZONES = [
  { label: 'WIB (UTC+7 Jakarta)', value: 'Asia/Jakarta' },
  { label: 'UTC (GMT)', value: 'UTC' },
  { label: 'New York (EST/EDT)', value: 'America/New_York' },
  { label: 'London (GMT/BST)', value: 'Europe/London' },
  { label: 'Tokyo (JST)', value: 'Asia/Tokyo' },
];

const KEY_MACRO_WATCH = ['FOMC', 'CPI', 'NFP', 'Non-Farm', 'PCE', 'Retail Sales', 'PMI', 'Unemployment Claims'];

export function CalendarView() {
  const {
    calendarEvents,
    calendarLoading,
    calendarLastUpdated,
    calendarSourceStatus,
    refreshCalendar,
    interpretCalendarEvent,
    timezone,
    setTimezone,
    alerts,
    saveAlerts,
    pushNotification,
  } = useTerminal();

  const [rangeFilter, setRangeFilter] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [currencyFilter, setCurrencyFilter] = useState('ALL');
  const [impactFilter, setImpactFilter] = useState<'ALL' | CalendarImpact>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [nowMs, setNowMs] = useState(Date.now());
  const [interpretingId, setInterpretingId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EconomicEvent | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currencies = useMemo(() => {
    return Array.from(new Set(['ALL', ...calendarEvents.map((e) => e.currency)]));
  }, [calendarEvents]);

  const keyCountdowns = useMemo(() => {
    return KEY_MACRO_WATCH.map((keyword) => {
      const match = calendarEvents.find(
        (e) =>
          e.title.toLowerCase().includes(keyword.toLowerCase()) &&
          new Date(e.dateIso).getTime() > nowMs
      );
      return { keyword, event: match };
    });
  }, [calendarEvents, nowMs]);

  const filteredEvents = useMemo(() => {
    const todayStr = formatDateInZone(new Date().toISOString(), timezone);
    return calendarEvents.filter((ev) => {
      if (currencyFilter !== 'ALL' && ev.currency !== currencyFilter) return false;
      if (impactFilter !== 'ALL' && ev.impact !== impactFilter) return false;
      if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
      if (rangeFilter === 'daily') {
        return formatDateInZone(ev.dateIso, timezone) === todayStr;
      }
      return true;
    });
  }, [calendarEvents, currencyFilter, impactFilter, categoryFilter, rangeFilter, timezone]);

  const handleInterpret = async (ev: EconomicEvent) => {
    setSelectedEvent(ev);
    setInterpretingId(ev.id);
    setAiError(null);
    try {
      const updated = await interpretCalendarEvent(ev.id);
      setSelectedEvent(updated);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI interpretation failed');
    } finally {
      setInterpretingId(null);
    }
  };

  const handleArmEventAlert = async (ev: EconomicEvent) => {
    await saveAlerts([
      {
        id: `alert_cal_${ev.id}`,
        type: 'ECONOMIC_NEWS',
        symbol: ev.currency,
        condition: 'HIGH_IMPACT_EVENT',
        message: `Upcoming ${ev.impact} Impact: ${ev.currency} ${ev.title} (${formatTimeInZone(ev.dateIso, timezone)} WIB)`,
        channels: ['web', 'browser'],
        active: true,
        triggered: false,
        createdAt: new Date().toISOString(),
      },
      ...alerts,
    ]);
    pushNotification({
      title: `Economic Alert Set: ${ev.currency}`,
      body: `${ev.title} scheduled for ${formatTimeInZone(ev.dateIso, timezone)} WIB`,
      severity: 'info',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Economic Calendar Pro
          </h2>
          <p className="text-xs text-slate-400">
            {calendarSourceStatus.source} · {calendarSourceStatus.ok ? 'Connected' : `Error: ${calendarSourceStatus.error}`} · Last Sync: {calendarLastUpdated ? `${formatTimeInZone(calendarLastUpdated, timezone)}` : '--'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Calendar timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="bg-[#0D131F] border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={calendarLoading}
            onClick={() => refreshCalendar(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${calendarLoading ? 'animate-spin' : ''}`} />
            Sync Calendar
          </button>
        </div>
      </div>

      {/* Key Macro Countdown Strip (FOMC, CPI, NFP, PCE, Retail Sales, PMI, Jobless Claims) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {keyCountdowns.map((item) => (
          <div key={item.keyword} className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-2.5">
            <div className="text-[11px] font-mono font-semibold text-amber-400">{item.keyword}</div>
            {item.event ? (
              <>
                <div className="mt-1 font-mono text-xs font-bold text-slate-100 tabular-nums">
                  {getCountdownText(item.event.dateIso, nowMs)}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.event.currency} · {formatDateInZone(item.event.dateIso, timezone)}</div>
              </>
            ) : (
              <div className="mt-1 text-[11px] text-slate-500">Not this cycle</div>
            )}
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 bg-[#0D131F] border border-slate-800/80 rounded-lg p-3">
        <div className="col-span-2 flex items-center gap-1 bg-[#131B2B] p-1 rounded border border-slate-800 w-full sm:w-auto justify-between sm:justify-start">
          {(['daily', 'weekly', 'monthly'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRangeFilter(r)}
              className={`flex-1 sm:flex-initial px-2.5 py-1 text-xs capitalize rounded ${
                rangeFilter === r ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter currency"
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          className="bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 min-w-0"
        >
          {currencies.map((c) => (
            <option key={c} value={c}>
              Currency: {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter impact level"
          value={impactFilter}
          onChange={(e) => setImpactFilter(e.target.value as any)}
          className="bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 min-w-0"
        >
          <option value="ALL">Impact: ALL</option>
          <option value="High">High Impact</option>
          <option value="Medium">Medium Impact</option>
          <option value="Low">Low Impact</option>
        </select>

        <select
          aria-label="Filter event category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="col-span-2 sm:col-span-1 bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 min-w-0"
        >
          <option value="ALL">Category: ALL</option>
          <option value="Inflation">Inflation</option>
          <option value="Central Bank">Central Bank</option>
          <option value="Employment">Employment</option>
          <option value="Growth & Activity">Growth &amp; Activity</option>
          <option value="Macro Release">Macro Release</option>
        </select>
      </div>

      {aiError && (
        <div className="bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs px-3 py-2 rounded">
          {aiError}
        </div>
      )}

      {/* Main Split: Calendar Table + AI Interpretation Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-[#0D131F] border border-slate-800/80 rounded-lg overflow-hidden">
          {/* Mobile Event Cards */}
          <div className="md:hidden divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto font-mono tabular-nums">
            {filteredEvents.length === 0 ? (
              <div className="py-10 text-center font-sans text-xs text-slate-400">
                {calendarLoading ? 'Loading economic calendar...' : 'No events match your active filters.'}
              </div>
            ) : (
              filteredEvents.map((ev) => {
                const isUsdHigh = ev.currency === 'USD' && ev.impact === 'High';
                return (
                  <div
                    key={`m_${ev.id}`}
                    className={`p-3 space-y-2 ${isUsdHigh ? 'bg-amber-500/5' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-slate-100">{ev.currency}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold ${
                              ev.impact === 'High'
                                ? 'bg-rose-500/15 text-rose-400'
                                : ev.impact === 'Medium'
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {ev.impact}
                          </span>
                          <span className="text-slate-400">
                            {formatDateInZone(ev.dateIso, timezone)} · {formatTimeInZone(ev.dateIso, timezone)}
                          </span>
                        </div>
                        <div className="font-sans text-xs font-medium text-slate-100 mt-1">
                          {ev.title}
                        </div>
                        <div className="font-sans text-[10px] text-slate-500">
                          {ev.country} · {ev.category}
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-300 shrink-0">
                        {getCountdownText(ev.dateIso, nowMs)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[#090E18] border border-slate-800/80 rounded p-2 text-[11px]">
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">Prev</div>
                        <div className="text-slate-400">{ev.previous}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">Forecast</div>
                        <div className="text-cyan-400">{ev.forecast}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-500">Actual</div>
                        <div className="text-slate-100 font-semibold">{ev.actual}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 font-sans">
                      <button
                        type="button"
                        aria-label={`Interpret ${ev.title} mobile`}
                        onClick={() => handleInterpret(ev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 rounded"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Interpret
                      </button>
                      <button
                        type="button"
                        aria-label={`Remind ${ev.title} mobile`}
                        onClick={() => handleArmEventAlert(ev)}
                        className="p-1.5 rounded bg-[#131B2B] text-slate-400 hover:text-cyan-400"
                        title="Add Release Alert"
                      >
                        <Bell className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#090E18] z-10 border-b border-slate-800 text-slate-400 text-left">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Date &amp; Time</th>
                  <th className="py-2.5 px-3 font-medium">CCY</th>
                  <th className="py-2.5 px-3 font-medium">Impact</th>
                  <th className="py-2.5 px-3 font-medium">Event</th>
                  <th className="py-2.5 px-3 font-medium text-right">Previous</th>
                  <th className="py-2.5 px-3 font-medium text-right">Forecast</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actual</th>
                  <th className="py-2.5 px-3 font-medium text-right">Countdown</th>
                  <th className="py-2.5 px-3 font-medium text-right">Tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center font-sans text-slate-400">
                      {calendarLoading ? 'Loading economic calendar...' : 'No events match your active filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((ev) => {
                    const isUsdHigh = ev.currency === 'USD' && ev.impact === 'High';
                    return (
                      <tr
                        key={ev.id}
                        className={`hover:bg-[#131B2B]/70 transition-colors ${
                          isUsdHigh ? 'bg-amber-500/5' : ''
                        }`}
                      >
                        <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                          {formatDateInZone(ev.dateIso, timezone)} · {formatTimeInZone(ev.dateIso, timezone)}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-100">{ev.currency}</td>
                        <td className="py-2 px-3">
                          <span
                            className={
                              ev.impact === 'High'
                                ? 'text-rose-400 font-semibold'
                                : ev.impact === 'Medium'
                                ? 'text-amber-400'
                                : 'text-slate-400'
                            }
                          >
                            {ev.impact}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-sans text-slate-100">
                          <div>{ev.title}</div>
                          <div className="text-[10px] text-slate-500">{ev.country} · {ev.category}</div>
                        </td>
                        <td className="py-2 px-3 text-right text-slate-400">{ev.previous}</td>
                        <td className="py-2 px-3 text-right text-cyan-400">{ev.forecast}</td>
                        <td className="py-2 px-3 text-right">
                          <div className="text-slate-100 font-semibold">{ev.actual}</div>
                          {ev.variance && <div className="text-[10px] text-amber-400">{ev.variance}</div>}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300 whitespace-nowrap">
                          {getCountdownText(ev.dateIso, nowMs)}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={`Interpret ${ev.title}`}
                            onClick={() => handleInterpret(ev)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 rounded mr-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            AI
                          </button>
                          <button
                            type="button"
                            aria-label={`Remind ${ev.title}`}
                            onClick={() => handleArmEventAlert(ev)}
                            className="p-1 text-slate-400 hover:text-cyan-400"
                            title="Add Release Alert"
                          >
                            <Bell className="w-3.5 h-3.5" />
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

        {/* AI News Interpretation Panel */}
        <div className="xl:col-span-4 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 h-fit">
          <h3 className="font-display text-sm font-semibold text-slate-100">
            AI News Interpretation
          </h3>
          {!selectedEvent ? (
            <p className="mt-3 text-xs text-slate-400">
              Select any released or upcoming economic event and click &ldquo;AI&rdquo; to evaluate Actual vs Forecast surprise, USD impact, and XAUUSD directional bias.
            </p>
          ) : (
            <div className="mt-3 space-y-3 text-xs">
              <div className="p-2.5 bg-[#090E18] border border-slate-800 rounded">
                <div className="font-mono text-amber-400">{selectedEvent.currency} · {selectedEvent.impact} Impact</div>
                <div className="font-semibold text-slate-100 mt-0.5">{selectedEvent.title}</div>
                <div className="font-mono text-[11px] text-slate-400 mt-1">
                  Prev: {selectedEvent.previous} · Fcst: {selectedEvent.forecast} · Act: {selectedEvent.actual}
                </div>
              </div>

              {interpretingId === selectedEvent.id ? (
                <div className="text-slate-400 py-6 text-center font-mono">Running Surya AI Macro Interpretation...</div>
              ) : selectedEvent.interpretation ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-2 bg-[#090E18] border border-slate-800 rounded font-mono">
                    <span className="text-slate-400">Expectation</span>
                    <span className="text-cyan-400 font-semibold">{selectedEvent.interpretation.expectationComparison}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-[#090E18] border border-slate-800 rounded font-mono">
                    <span className="text-slate-400">XAUUSD Bias</span>
                    <span className={selectedEvent.interpretation.xauBias === 'BULLISH' ? 'text-emerald-400 font-bold' : selectedEvent.interpretation.xauBias === 'BEARISH' ? 'text-rose-400 font-bold' : 'text-amber-400 font-bold'}>
                      {selectedEvent.interpretation.xauBias}
                    </span>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">USD Impact</div>
                    <p className="text-slate-200 mt-0.5">{selectedEvent.interpretation.usdImpact}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Gold (XAUUSD) Impact</div>
                    <p className="text-slate-200 mt-0.5">{selectedEvent.interpretation.goldImpact}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Market Reaction Playbook</div>
                    <p className="text-slate-200 mt-0.5">{selectedEvent.interpretation.marketReaction}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Other Fundamental Factors</div>
                    <p className="text-slate-200 mt-0.5">{selectedEvent.interpretation.fundamentalFactors}</p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleInterpret(selectedEvent)}
                  className="w-full py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded hover:bg-amber-400"
                >
                  Generate AI Interpretation
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
