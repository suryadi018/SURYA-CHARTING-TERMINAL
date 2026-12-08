import React, { useState } from 'react';
import { Bell, BellRing, Check, Plus, Trash2 } from 'lucide-react';
import { formatTimeInZone } from '../lib/analytics';
import { INSTRUMENTS } from '../lib/instruments';
import { useTerminal } from '../context/TerminalContext';
import type { AlertType, TerminalAlert } from '../types/terminal';

export function AlertsView() {
  const {
    alerts,
    saveAlerts,
    notifications,
    markAllNotificationsRead,
    pushNotification,
    quotes,
    timezone,
  } = useTerminal();

  const [type, setType] = useState<AlertType>('PRICE');
  const [symbol, setSymbol] = useState('XAUUSD');
  const [condition, setCondition] = useState<TerminalAlert['condition']>('ABOVE');
  const [targetValue, setTargetValue] = useState('2700');
  const [message, setMessage] = useState('');
  const [browserPerm, setBrowserPerm] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const requestBrowserNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericTarget = Number(targetValue);
    const newAlert: TerminalAlert = {
      id: `alert_${Date.now()}`,
      type,
      symbol,
      condition,
      targetValue: type === 'PRICE' && !Number.isNaN(numericTarget) ? numericTarget : undefined,
      message: message.trim() || `${symbol} ${condition} ${targetValue}`,
      channels: ['web', 'browser'],
      active: true,
      triggered: false,
      createdAt: new Date().toISOString(),
    };
    await saveAlerts([newAlert, ...alerts]);
    pushNotification({
      title: `Alert Created: ${symbol}`,
      body: newAlert.message,
      severity: 'info',
    });
    setMessage('');
  };

  const handleDeleteAlert = async (id: string) => {
    await saveAlerts(alerts.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Price Alerts &amp; Notification Center
          </h2>
          <p className="text-xs text-slate-400">
            Real-time Price Triggers, Indicator Conditions, High-Impact Macro Alerts &amp; Delivery Channels
          </p>
        </div>

        <button
          type="button"
          onClick={requestBrowserNotif}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0D131F] border border-slate-700 text-cyan-400 hover:border-cyan-500 rounded"
        >
          <BellRing className="w-3.5 h-3.5" />
          Browser Alerts: {browserPerm}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Create Alert Form */}
        <form
          onSubmit={handleCreateAlert}
          className="lg:col-span-5 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 space-y-3 h-fit"
        >
          <h3 className="font-display text-sm font-semibold text-slate-100">Create Alert Rule</h3>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="block">
              <span className="text-slate-400">Alert Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as AlertType)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              >
                <option value="PRICE">Price Alert</option>
                <option value="INDICATOR">Indicator Alert</option>
                <option value="ECONOMIC_NEWS">Economic News Alert</option>
                <option value="BREAKING_NEWS">Breaking News Alert</option>
                <option value="AI_MARKET">AI Market Alert</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Instrument</span>
              <select
                value={symbol}
                onChange={(e) => {
                  const s = e.target.value;
                  setSymbol(s);
                  if (quotes[s]?.price) setTargetValue(String(quotes[s].price));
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
              <span className="text-slate-400">Condition</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as TerminalAlert['condition'])}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              >
                <option value="ABOVE">Price Crosses Above</option>
                <option value="BELOW">Price Crosses Below</option>
                <option value="RSI_OVERBOUGHT">RSI &gt; 70 (Overbought)</option>
                <option value="RSI_OVERSOLD">RSI &lt; 30 (Oversold)</option>
                <option value="HIGH_IMPACT_EVENT">High-Impact Event</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Target Value</span>
              <input
                type="number"
                step="any"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="text-slate-400">Alert Note</span>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional trigger message..."
              className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
          >
            <Plus className="w-4 h-4" />
            Arm Alert
          </button>
        </form>

        {/* Active Alerts + Notification Log */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
            <h3 className="font-display text-sm font-semibold text-slate-100 mb-3">
              Armed &amp; Triggered Alerts ({alerts.length})
            </h3>
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-400">No alerts configured.</p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {alerts.map((al) => (
                  <div key={al.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-slate-100">
                        {al.symbol || al.type} · {al.condition} {al.targetValue ?? ''}
                      </div>
                      <div className="text-slate-400 mt-0.5">{al.message}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-mono text-[11px] ${al.triggered ? 'text-amber-400 font-semibold' : al.active ? 'text-emerald-400' : 'text-slate-500'}`}>
                        {al.triggered ? 'TRIGGERED' : al.active ? 'ARMED' : 'PAUSED'}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete alert ${al.id}`}
                        onClick={() => handleDeleteAlert(al.id)}
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0D131F] border border-slate-800/80 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                Notification Inbox
              </h3>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline"
              >
                <Check className="w-3.5 h-3.5" />
                Mark all read
              </button>
            </div>
            <div className="divide-y divide-slate-800/70 max-h-72 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className={`py-2.5 text-xs ${n.read ? 'opacity-65' : ''}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">{n.title}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {formatTimeInZone(n.createdAt, timezone)} WIB
                    </span>
                  </div>
                  <p className="text-slate-300 mt-0.5">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
