import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Briefcase,
  Calendar,
  CandlestickChart,
  ChevronLeft,
  ChevronRight,
  Globe,
  LayoutDashboard,
  Link2,
  Maximize2,
  Menu,
  Minimize2,
  Newspaper,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { TerminalProvider, useTerminal } from './context/TerminalContext';
import type { NavSection } from './types/terminal';
import { SbtLogo } from './components/SbtLogo';
import { OverviewView } from './components/OverviewView';
import { ChartTerminal } from './components/ChartTerminal';
import { MarketWatchView } from './components/MarketWatchView';
import { MacroRadarView } from './components/MacroRadarView';
import { CalendarView } from './components/CalendarView';
import { IntelligenceView } from './components/IntelligenceView';
import { SuryaAiView } from './components/SuryaAiView';
import { PortfolioView } from './components/PortfolioView';
import { Mt5BridgeView } from './components/Mt5BridgeView';
import { AlertsView } from './components/AlertsView';
import { SettingsView } from './components/SettingsView';
import { AuthModal } from './components/AuthModal';
import { BottomFeatureDock } from './components/BottomFeatureDock';
import { ErrorBoundary } from './components/ErrorBoundary';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'chart', label: 'Advanced Chart', icon: <CandlestickChart className="w-4 h-4" /> },
  { id: 'market_watch', label: 'Market Watch', icon: <Activity className="w-4 h-4" /> },
  { id: 'macro_radar', label: 'Macro Radar', icon: <Newspaper className="w-4 h-4" /> },
  { id: 'calendar', label: 'Economic Calendar', icon: <Calendar className="w-4 h-4" /> },
  { id: 'intelligence', label: 'Market Intelligence', icon: <Globe className="w-4 h-4" /> },
  { id: 'ai_assistant', label: 'AI Assistant', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'portfolio', label: 'Portfolio', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'mt5', label: 'MT5 Auto-Sync', icon: <Link2 className="w-4 h-4" /> },
  { id: 'alerts', label: 'Alerts', icon: <Bell className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

export function safeRequestFullscreen() {
  try {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      void Promise.resolve(el.requestFullscreen()).catch(() => {});
    }
  } catch {
    // Ignore when embedded inside sandboxed iframe without fullscreen permission
  }
}

export function safeExitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      void Promise.resolve(document.exitFullscreen()).catch(() => {});
    }
  } catch {
    // Ignore if unavailable
  }
}

function TerminalShell() {
  const {
    nav,
    setNav,
    wsConnected,
    user,
    isGuest,
    setAuthModalOpen,
    notifications,
    mt5Config,
    mt5Telemetry,
    errorBanner,
    clearErrorBanner,
  } = useTerminal();

  const hasMt5Equity = mt5Telemetry.equity !== undefined && Number.isFinite(mt5Telemetry.equity);
  const headerEquityValue = hasMt5Equity ? (mt5Telemetry.equity as number) : null;
  const headerEquityFloat = mt5Telemetry.floatingProfit;
  const headerEquityCurrency = mt5Telemetry.currency || '$';

  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1280 : false
  );
  const manualCollapseRef = useRef(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [appExpanded, setAppExpanded] = useState(false);

  // Auto-adapt sidebar for tablet / iPad (768px-1279px) vs wide desktop (>=1280px)
  useEffect(() => {
    const onResize = () => {
      if (!manualCollapseRef.current) {
        setCollapsed(window.innerWidth < 1280);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Sync browser native fullscreen state with React state + Esc exit
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setAppExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && appExpanded && nav !== 'chart') {
        setAppExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [appExpanded, nav]);

  const toggleAppFullscreen = () => {
    if (appExpanded) {
      setAppExpanded(false);
      safeExitFullscreen();
    } else {
      setAppExpanded(true);
      safeRequestFullscreen();
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const mt5Active = Boolean(mt5Config.enabled && mt5Config.hasKey);
  const currentNavLabel = NAV_ITEMS.find((n) => n.id === nav)?.label || 'Overview';
  const isChartView = nav === 'chart';

  return (
    <div className="min-h-[100dvh] h-[100dvh] bg-[#070B12] text-slate-100 flex overflow-hidden">
      {/* Desktop & iPad Collapsible Sidebar (hidden when appExpanded) */}
      {!appExpanded && (
        <aside
          aria-label="Primary terminal navigation"
          className={`hidden md:flex flex-col border-r border-slate-800/80 bg-[#0A0F1A] transition-all duration-200 shrink-0 ${
            collapsed ? 'w-14' : 'w-60'
          }`}
        >
          <div className="h-12 sm:h-14 px-3 border-b border-slate-800/80 flex items-center justify-between">
            <SbtLogo compact={collapsed} />
            <button
              type="button"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => {
                manualCollapseRef.current = true;
                setCollapsed((c) => !c);
              }}
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 p-2 space-y-1 overflow-y-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNav(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#131B2B]'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.id === 'alerts' && unreadCount > 0 && (
                    <span className="ml-auto font-mono text-[10px] text-amber-400">{unreadCount}</span>
                  )}
                  {!collapsed && item.id === 'mt5' && mt5Active && (
                    <span
                      className={`ml-auto w-2 h-2 rounded-full ${
                        mt5Telemetry.connected ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {!collapsed && (
            <div className="p-3 border-t border-slate-800/80 text-[11px] text-slate-400">
              <div className="font-mono text-slate-200 truncate">{user?.name || 'Institutional Desk'}</div>
              <div className="font-mono text-[10px] text-amber-400 mt-0.5">{user?.tier || 'INSTITUTIONAL'} TIER</div>
            </div>
          )}
        </aside>
      )}

      {/* Mobile & Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="w-68 max-w-[82vw] bg-[#0A0F1A] border-r border-slate-800 p-3 flex flex-col safe-pt safe-pb">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <SbtLogo />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-3 space-y-1 flex-1 overflow-y-auto touch-scroll">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-xs font-medium min-h-[42px] ${
                    nav === item.id ? 'bg-amber-500/15 text-amber-400' : 'text-slate-300'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.id === 'alerts' && unreadCount > 0 && (
                    <span className="ml-auto font-mono text-[10px] text-amber-400">{unreadCount}</span>
                  )}
                  {item.id === 'mt5' && mt5Active && (
                    <span
                      className={`ml-auto w-2 h-2 rounded-full ${
                        mt5Telemetry.connected ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  )}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex-1 bg-black/65" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Clean 3-Zone Institutional Header */}
        <header
          className={`safe-pt px-2.5 sm:px-3.5 border-b border-slate-800/80 bg-[#0A0F1A] shrink-0 ${
            appExpanded
              ? isChartView
                ? 'min-h-[2.35rem] py-0.5 flex items-center justify-between sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 sm:gap-3'
                : 'min-h-[2.75rem] py-1 flex items-center justify-between sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 sm:gap-4'
              : 'h-11 sm:h-12 flex items-center justify-between gap-2 sm:gap-3'
          }`}
        >
          <div className={appExpanded ? 'hidden sm:flex items-center gap-2 min-w-0' : 'flex items-center gap-2 min-w-0'}>
            {!appExpanded && (
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-1.5 rounded bg-[#131B2B] text-slate-300 min-h-[34px] min-w-[34px] flex items-center justify-center"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            <h1 className="font-display text-xs sm:text-sm font-semibold text-slate-100 whitespace-nowrap truncate">
              SBT / {currentNavLabel}
            </h1>
          </div>

          {appExpanded && (
            <div
              data-testid="fullscreen-center-brand"
              className="sm:justify-self-center flex items-center justify-start sm:justify-center min-w-0"
            >
              <SbtLogo centered compact={isChartView} />
            </div>
          )}

          <div className={`flex items-center gap-1.5 sm:gap-2 text-xs shrink-0 ${appExpanded ? 'sm:justify-self-end' : ''}`}>
            <button
              type="button"
              onClick={() => setNav(hasMt5Equity || mt5Active ? 'portfolio' : 'mt5')}
              title={
                hasMt5Equity
                  ? mt5Telemetry.connected
                    ? 'Equity real-time langsung dari MT5'
                    : 'Menunggu heartbeat MT5 terbaru (menampilkan equity MT5 terakhir)'
                  : 'Hubungkan MT5 Auto-Sync untuk menampilkan equity real-time'
              }
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md border text-[11px] sm:text-xs font-mono font-semibold tabular-nums whitespace-nowrap transition-colors ${
                mt5Telemetry.connected && hasMt5Equity
                  ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-[#131B2B] border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  mt5Telemetry.connected && hasMt5Equity
                    ? 'bg-emerald-400 animate-pulse'
                    : hasMt5Equity
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                MT5 Eq
              </span>
              <span className={hasMt5Equity ? 'text-slate-100' : 'text-slate-400'}>
                {headerEquityValue !== null
                  ? `${headerEquityCurrency} ${headerEquityValue.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`
                  : 'Offline'}
              </span>
              {hasMt5Equity && headerEquityFloat !== undefined && (
                <span className={`hidden md:inline text-[11px] ${headerEquityFloat >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ({headerEquityFloat >= 0 ? '+' : '-'}
                  {Math.abs(headerEquityFloat).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  )
                </span>
              )}
            </button>

            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] whitespace-nowrap ${
                wsConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
              title="Real-time WebSocket Market Feed Connection"
            >
              <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <span className="hidden sm:inline">{wsConnected ? 'Market WS Live' : 'Polling Mode'}</span>
              <span className="sm:hidden">{wsConnected ? 'WS' : 'Poll'}</span>
            </span>

            <button
              type="button"
              aria-label={appExpanded ? 'Exit full screen workspace' : 'Full screen workspace'}
              onClick={toggleAppFullscreen}
              title={appExpanded ? 'Keluar Layar Penuh (Esc)' : 'Perbesar Layar Penuh'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                appExpanded
                  ? 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400'
                  : 'bg-[#131B2B] hover:bg-slate-800 border-slate-700 text-amber-400'
              }`}
            >
              {appExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{appExpanded ? 'Keluar Penuh' : 'Layar Penuh'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium bg-[#131B2B] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded whitespace-nowrap shrink-0"
            >
              {isGuest ? (
                <>
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Sign in with Google</span>
                  <span className="sm:hidden">Google</span>
                </>
              ) : (
                <>
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-amber-700 text-white text-[10px] font-bold flex items-center justify-center">
                      {(user?.name || 'S').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="truncate max-w-[84px] sm:max-w-[140px]">{user?.name}</span>
                </>
              )}
            </button>
          </div>
        </header>

        {errorBanner && (
          <div className="mx-2.5 sm:mx-4 mt-2 flex items-center justify-between bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs px-3 py-2 rounded shrink-0">
            <span>{errorBanner}</span>
            <button type="button" onClick={clearErrorBanner} className="text-rose-300 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main
          className={
            isChartView
              ? `flex-1 min-h-0 flex flex-col overflow-hidden ${
                  appExpanded ? 'p-0' : 'p-1 sm:p-1.5 safe-pb-nav md:pb-1.5'
                }`
              : `flex-1 min-h-0 overflow-y-auto touch-scroll ${
                  appExpanded ? 'p-2.5 sm:p-4' : 'p-2.5 sm:p-4 safe-pb-nav md:pb-4'
                }`
          }
        >
          {nav === 'overview' && <OverviewView />}
          {nav === 'chart' && (
            <ChartTerminal
              appExpanded={appExpanded}
              onSwitchFeatureFromExpand={() => setAppExpanded(true)}
            />
          )}
          {nav === 'market_watch' && <MarketWatchView />}
          {nav === 'macro_radar' && <MacroRadarView />}
          {nav === 'calendar' && <CalendarView />}
          {nav === 'intelligence' && <IntelligenceView />}
          {nav === 'ai_assistant' && <SuryaAiView />}
          {nav === 'portfolio' && <PortfolioView />}
          {nav === 'mt5' && <Mt5BridgeView />}
          {nav === 'alerts' && <AlertsView />}
          {nav === 'settings' && <SettingsView />}
        </main>

        {/* Bottom Feature Menu Dock visible whenever user enlarges screen (Layar Penuh) */}
        {appExpanded && <BottomFeatureDock compact={isChartView} />}
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (Thumb-Zone Ergonomics, hidden in appExpanded) */}
      {!appExpanded && (
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 safe-pb min-h-[3.5rem] bg-[#0A0F1A]/95 backdrop-blur-md border-t border-slate-800/90 grid grid-cols-5 items-center"
        >
          {(
            [
              { id: 'overview' as const, label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
              { id: 'chart' as const, label: 'Chart', icon: <CandlestickChart className="w-4 h-4" /> },
              { id: 'portfolio' as const, label: 'Portfolio', icon: <Briefcase className="w-4 h-4" /> },
              { id: 'ai_assistant' as const, label: 'AI', icon: <Sparkles className="w-4 h-4" /> },
            ] as const
          ).map((tab) => {
            const isActive = nav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNav(tab.id)}
                className={`flex flex-col items-center justify-center h-14 gap-0.5 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center h-14 gap-0.5 text-[10px] font-medium transition-colors ${
              ['market_watch', 'macro_radar', 'calendar', 'intelligence', 'mt5', 'alerts', 'settings'].includes(nav)
                ? 'text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </nav>
      )}

      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TerminalProvider>
        <TerminalShell />
      </TerminalProvider>
    </ErrorBoundary>
  );
}
