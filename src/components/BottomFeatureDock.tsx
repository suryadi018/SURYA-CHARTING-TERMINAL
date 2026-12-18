import React from 'react';
import {
  Activity,
  Bell,
  Briefcase,
  Calendar,
  CandlestickChart,
  Globe,
  LayoutDashboard,
  Link2,
  Newspaper,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext';
import type { NavSection } from '../types/terminal';

export const TERMINAL_NAV_ITEMS: { id: NavSection; shortLabel: string; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', shortLabel: 'Overview', label: 'Overview', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'chart', shortLabel: 'Chart', label: 'Advanced Chart', icon: <CandlestickChart className="w-3.5 h-3.5" /> },
  { id: 'market_watch', shortLabel: 'Market', label: 'Market Watch', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'macro_radar', shortLabel: 'Radar', label: 'Macro Radar', icon: <Newspaper className="w-3.5 h-3.5" /> },
  { id: 'calendar', shortLabel: 'Calendar', label: 'Economic Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: 'intelligence', shortLabel: 'Intel', label: 'Market Intelligence', icon: <Globe className="w-3.5 h-3.5" /> },
  { id: 'ai_assistant', shortLabel: 'AI', label: 'AI Assistant', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'portfolio', shortLabel: 'Portfolio', label: 'Portfolio', icon: <Briefcase className="w-3.5 h-3.5" /> },
  { id: 'mt5', shortLabel: 'MT5 Sync', label: 'MT5 Auto-Sync', icon: <Link2 className="w-3.5 h-3.5" /> },
  { id: 'alerts', shortLabel: 'Alerts', label: 'Alerts', icon: <Bell className="w-3.5 h-3.5" /> },
  { id: 'settings', shortLabel: 'Settings', label: 'Settings', icon: <Settings className="w-3.5 h-3.5" /> },
];

interface BottomFeatureDockProps {
  onSelectFeature?: (id: NavSection) => void;
  compact?: boolean;
}

export function BottomFeatureDock({ onSelectFeature, compact = false }: BottomFeatureDockProps) {
  const { nav, setNav, notifications, mt5Config, mt5Telemetry } = useTerminal();
  const unreadCount = notifications.filter((n) => !n.read).length;
  const mt5Active = Boolean(mt5Config.enabled && mt5Config.hasKey);

  return (
    <nav
      aria-label="Fullscreen bottom feature navigation"
      data-testid="bottom-feature-dock"
      className="shrink-0 w-full bg-[#0A0F1A]/95 backdrop-blur-md border-t border-slate-800/90 safe-pb z-40"
    >
      <div
        className={`flex items-center justify-start xl:justify-center gap-1 px-2 sm:px-3 overflow-x-auto no-scrollbar touch-scroll ${
          compact ? 'py-0.5' : 'py-1.5'
        }`}
      >
        {TERMINAL_NAV_ITEMS.map((item) => {
          const active = nav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setNav(item.id);
                onSelectFeature?.(item.id);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compact
                  ? 'px-2 py-1 text-[11px] min-h-[28px]'
                  : 'px-2.5 py-1.5 text-[11px] sm:text-xs min-h-[36px]'
              } ${
                active
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-[#131B2B] border border-transparent'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="hidden md:inline">{item.label}</span>
              <span className="md:hidden">{item.shortLabel}</span>
              {item.id === 'alerts' && unreadCount > 0 && (
                <span className="font-mono text-[10px] text-amber-400">{unreadCount}</span>
              )}
              {item.id === 'mt5' && mt5Active && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    mt5Telemetry.connected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
