import React, { useEffect, useState } from 'react';
import { Check, LogOut, ShieldCheck, User } from 'lucide-react';
import { safeParseJson } from '../lib/safeJson';
import { useTerminal } from '../context/TerminalContext';
import type { SubscriptionTier } from '../types/terminal';

const TIERS: {
  id: SubscriptionTier;
  title: string;
  subtitle: string;
  specs: string[];
}[] = [
  {
    id: 'FREE',
    title: 'FREE',
    subtitle: 'For entry-level market monitoring',
    specs: ['Up to 3 indicators per chart', '1 Watchlist · 3 Price Alerts', '15 Surya AI queries / day', 'Single-pane 1x1 chart'],
  },
  {
    id: 'PRO',
    title: 'PRO',
    subtitle: 'For active macro & intraday traders',
    specs: ['Unlimited indicators per chart', '10 Watchlists · 50 Alerts', '150 Surya AI queries / day', 'Split-screen 2x1 / 2x2 layouts'],
  },
  {
    id: 'INSTITUTIONAL',
    title: 'INSTITUTIONAL',
    subtitle: 'For desks & multi-asset analysts',
    specs: ['Unlimited indicators & templates', '50 Watchlists · 500 Alerts', '1,000 Surya AI queries / day', 'Extended 1,000-bar historical depth'],
  },
];

export function SettingsView() {
  const {
    user,
    isGuest,
    logout,
    setAuthModalOpen,
    updateProfile,
    timezone,
    notificationSettings,
    apiFetch,
  } = useTerminal();

  const [name, setName] = useState(user?.name || '');
  const [selectedTz, setSelectedTz] = useState(timezone);
  const [emailEnabled, setEmailEnabled] = useState(notificationSettings.emailEnabled);
  const [emailAddress, setEmailAddress] = useState(notificationSettings.emailAddress);
  const [telegramEnabled, setTelegramEnabled] = useState(notificationSettings.telegramEnabled);
  const [telegramChatId, setTelegramChatId] = useState(notificationSettings.telegramChatId);
  const [providers, setProviders] = useState<{ id: string; name: string; configured: boolean; status: string }[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.name || '');
    setSelectedTz(timezone);
    setEmailEnabled(notificationSettings.emailEnabled);
    setEmailAddress(notificationSettings.emailAddress);
    setTelegramEnabled(notificationSettings.telegramEnabled);
    setTelegramChatId(notificationSettings.telegramChatId);
  }, [user, timezone, notificationSettings]);

  useEffect(() => {
    apiFetch('/api/market/providers')
      .then((r) => safeParseJson(r))
      .then((d) => setProviders(d.providers || []))
      .catch(() => {});
  }, [apiFetch]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      name,
      timezone: selectedTz,
      notificationSettings: {
        emailEnabled,
        emailAddress,
        telegramEnabled,
        telegramChatId,
      },
    });
    setSavedMsg('Preferences saved.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleTierSwitch = async (tier: SubscriptionTier) => {
    await updateProfile({ tier });
    setSavedMsg(`Active plan updated to ${tier}.`);
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Account, Tier Quotas &amp; Feed Adapters
          </h2>
          <p className="text-xs text-slate-400">
            Manage authentication, backend-enforced subscription quotas, notification delivery, and data providers
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isGuest ? (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 text-slate-950 rounded hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#131B2B] border border-slate-700 text-rose-400 rounded hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out ({user?.email})
            </button>
          )}
        </div>
      </div>

      {savedMsg && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs px-3 py-2 rounded">
          {savedMsg}
        </div>
      )}

      {/* Profile & Notification Delivery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 space-y-3 text-xs"
        >
          <h3 className="font-display text-sm font-semibold text-slate-100">Profile &amp; Alert Channels</h3>

          <label className="block">
            <span className="text-slate-400">Display Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-slate-100"
            />
          </label>

          <label className="block">
            <span className="text-slate-400">Default Terminal Timezone</span>
            <select
              value={selectedTz}
              onChange={(e) => setSelectedTz(e.target.value)}
              className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-slate-100"
            >
              <option value="Asia/Jakarta">WIB — Asia/Jakarta (UTC+7)</option>
              <option value="UTC">UTC (GMT)</option>
              <option value="America/New_York">New York (ET)</option>
              <option value="Europe/London">London (GMT/BST)</option>
            </select>
          </label>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <label className="flex items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => setEmailEnabled(e.target.checked)}
                className="rounded border-slate-700"
              />
              <span>Email Alert Delivery</span>
            </label>
            {emailEnabled && (
              <input
                type="email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="alerts@yourdomain.com"
                className="w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-1.5 text-slate-100"
              />
            )}

            <label className="flex items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={telegramEnabled}
                onChange={(e) => setTelegramEnabled(e.target.checked)}
                className="rounded border-slate-700"
              />
              <span>Telegram Bot Alert Adapter</span>
            </label>
            {telegramEnabled && (
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="Telegram Chat ID (requires TELEGRAM_BOT_TOKEN in server env)"
                className="w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-1.5 text-slate-100 font-mono"
              />
            )}
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
          >
            Save Preferences
          </button>
        </form>

        {/* Market Data Provider Adapters */}
        <div className="lg:col-span-6 bg-[#0D131F] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Market Data Provider Adapters
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Commercial API credentials are configured exclusively via server environment variables and never exposed to the browser.
          </p>
          <div className="divide-y divide-slate-800/70">
            {providers.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium text-slate-100">{p.name}</div>
                  <div className="text-[11px] text-slate-400">{p.status}</div>
                </div>
                <span className={`font-mono text-[11px] ${p.configured ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {p.configured ? 'ACTIVE' : 'STANDBY'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Subscription Tier Enforcement Matrix */}
      <section className="space-y-2.5">
        <h3 className="font-display text-sm font-semibold text-slate-100">
          Subscription Plan &amp; Backend Quota Tier (Active: {user?.tier || 'INSTITUTIONAL'})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {TIERS.map((tier) => {
            const active = user?.tier === tier.id;
            return (
              <div
                key={tier.id}
                className={`p-4 rounded-lg border flex flex-col justify-between ${
                  active ? 'bg-[#131B2B] border-amber-500/70' : 'bg-[#0D131F] border-slate-800/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-amber-400">{tier.title}</span>
                    {active && <span className="text-[11px] font-mono text-emerald-400">Active Plan</span>}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">{tier.subtitle}</div>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                    {tier.specs.map((sp) => (
                      <li key={sp} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{sp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={active}
                  onClick={() => handleTierSwitch(tier.id)}
                  className={`mt-4 w-full py-2 text-xs font-semibold rounded transition-colors ${
                    active
                      ? 'bg-slate-800 text-slate-400 cursor-default'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {active ? 'Current Plan' : `Switch to ${tier.title}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
