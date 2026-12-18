export type AssetClass = 'FOREX' | 'CRYPTO' | 'INDICES' | 'COMMODITIES' | 'STOCKS' | 'BONDS';

export type FeedStatus = 'LIVE_WS' | 'LIVE_POLL' | 'DELAYED_POLL' | 'CACHED' | 'DISCONNECTED';

export interface Instrument {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  decimals: number;
  pipSize: number;
  contractSize: number;
  swissquoteSymbol?: string;
  binanceSymbol?: string;
  yahooSymbol: string;
  twelveDataSymbol?: string;
  finnhubSymbol?: string;
  marketHours: string;
  currency: string;
}

export interface MarketQuote {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  price: number;
  bid: number;
  ask: number;
  spread: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  volume: number;
  marketOpen: boolean;
  source: string;
  feedStatus: FeedStatus;
  lastUpdated: string;
  decimals: number;
  error?: string;
}

export interface OHLCVBar {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type ChartType =
  | 'candlestick'
  | 'hollow'
  | 'heikin_ashi'
  | 'line'
  | 'area'
  | 'baseline'
  | 'bar'
  | 'renko'
  | 'point_figure';

export type Timeframe =
  | '1s'
  | '5s'
  | '15s'
  | '30s'
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '45m'
  | '1h'
  | '2h'
  | '4h'
  | '1D'
  | '1W'
  | '1M';

export type PriceSource = 'close' | 'open' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4';

export type IndicatorId =
  | 'SMA'
  | 'EMA'
  | 'WMA'
  | 'VWMA'
  | 'SUPERTREND'
  | 'ICHIMOKU'
  | 'PSAR'
  | 'ADX'
  | 'AROON'
  | 'RSI'
  | 'MACD'
  | 'STOCH'
  | 'STOCH_RSI'
  | 'CCI'
  | 'ROC'
  | 'WILLIAMS_R'
  | 'MOMENTUM'
  | 'BB'
  | 'ATR'
  | 'KELTNER'
  | 'DONCHIAN'
  | 'STDDEV'
  | 'VOLUME'
  | 'OBV'
  | 'VWAP'
  | 'ANCHORED_VWAP'
  | 'VOLUME_PROFILE'
  | 'MFI'
  | 'CMF'
  | 'FIB_RETRACEMENT'
  | 'FIB_EXTENSION'
  | 'PIVOTS'
  | 'SUPPORT_RESISTANCE'
  | 'SUPPLY_DEMAND'
  | 'MARKET_STRUCTURE'
  | 'ORDER_BLOCKS'
  | 'FVG'
  | 'LIQUIDITY_ZONES';

export interface IndicatorConfig {
  instanceId: string;
  id: IndicatorId;
  name: string;
  category: 'Trend' | 'Momentum' | 'Volatility' | 'Volume' | 'Structure & SMC';
  placement: 'overlay' | 'oscillator';
  visible: boolean;
  color: string;
  secondaryColor?: string;
  source?: PriceSource;
  lineWidth?: 1 | 2 | 3 | 4;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  params: Record<string, number>;
}

export interface ChartAppearance {
  presetId: 'pure_black_vivid' | 'sbt_slate' | 'midnight_cyan' | 'custom';
  background: string;
  gridColor: string;
  gridStyle: 'solid' | 'dashed' | 'dotted';
  upColor: string;
  downColor: string;
  wickUpColor: string;
  wickDownColor: string;
  borderUpColor: string;
  borderDownColor: string;
  textColor: string;
  crosshairColor: string;
  watermarkVisible: boolean;
}

export type DrawingToolType =
  | 'cursor'
  | 'dot'
  | 'arrow_cursor'
  | 'h_cursor'
  | 'v_cursor'
  | 'eraser'
  | 'trendline'
  | 'ray'
  | 'info_line'
  | 'extended_line'
  | 'trend_angle'
  | 'horizontal'
  | 'horizontal_ray'
  | 'vertical'
  | 'cross_line'
  | 'parallel_channel'
  | 'fibonacci'
  | 'fib_extension'
  | 'fib_timezone'
  | 'pitchfork'
  | 'xabcd'
  | 'elliott_impulse'
  | 'elliott_abc'
  | 'head_shoulders'
  | 'long_position'
  | 'short_position'
  | 'price_range'
  | 'date_range'
  | 'date_price_range'
  | 'brush'
  | 'highlighter'
  | 'rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'arrow'
  | 'path'
  | 'text'
  | 'callout'
  | 'price_label'
  | 'emoji'
  | 'measure';

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface DrawingVisibility {
  seconds: boolean;
  minutes: boolean;
  hours: boolean;
  days: boolean;
  weeks: boolean;
  months: boolean;
}

export interface FibLevelConfig {
  enabled: boolean;
  ratio: number;
  color: string;
}

export interface DrawingObject {
  id: string;
  symbol: string;
  type: DrawingToolType;
  points: DrawingPoint[];
  color: string;
  strokeWidth?: 1 | 2 | 3 | 4;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  fillColor?: string;
  fillOpacity?: number;
  extendLeft?: boolean;
  extendRight?: boolean;
  showMiddlePoint?: boolean;
  showPriceLabels?: boolean;
  showStats?: boolean;
  text?: string;
  textColor?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  riskAmount?: number;
  accountSize?: number;
  fibLevels?: number[];
  fibConfigs?: FibLevelConfig[];
  fibTrendLineVisible?: boolean;
  fibTrendLineColor?: string;
  fibTrendLineStyle?: 'solid' | 'dashed' | 'dotted';
  fibOneColor?: string | null;
  fibShowBackground?: boolean;
  fibBgOpacity?: number;
  visibility?: DrawingVisibility;
  locked?: boolean;
  visible?: boolean;
  createdAt: string;
}

export type MagnetMode = 'off' | 'weak' | 'strong';

export type LayoutGrid = '1x1' | '2x1' | '1x2' | '2x2';

export interface ChartPaneState {
  paneId: string;
  symbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  indicators: IndicatorConfig[];
  compareSymbol?: string | null;
}

export interface SavedChartLayout {
  id: string;
  name: string;
  grid: LayoutGrid;
  panes: ChartPaneState[];
  updatedAt: string;
}

export type MacroCategory =
  | 'Monetary Policy'
  | 'Inflation'
  | 'Employment'
  | 'Interest Rates'
  | 'Federal Reserve'
  | 'Geopolitics'
  | 'Recession'
  | 'Global Economy'
  | 'Commodities'
  | 'Gold Market'
  | 'US Dollar'
  | 'Cryptocurrency';

export type UrgencyLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface AssetImpactScore {
  asset: 'XAUUSD' | 'DXY' | 'EURUSD' | 'GBPUSD' | 'USDJPY' | 'US10Y' | 'US02Y' | 'US Equities' | 'Crypto';
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'MIXED';
  magnitude: 'High' | 'Moderate' | 'Low';
}

export interface MacroImpactAnalysis {
  whatHappened: string;
  whyItMatters: string;
  marketImpact: string;
  mostAffectedAssets: string[];
  assetImpacts: AssetImpactScore[];
  importance: 'Critical' | 'High' | 'Medium' | 'Low';
  horizon: 'Short-term' | 'Medium-term' | 'Long-term';
  disclaimer: string;
}

export interface MacroNewsItem {
  id: string;
  originalTitle: string;
  indonesianTitle: string;
  summary: string;
  indonesianSummary: string;
  source: string;
  publishedAt: string;
  url: string;
  category: MacroCategory;
  urgency: UrgencyLevel;
  impactAnalysis?: MacroImpactAnalysis;
}

export type CalendarImpact = 'High' | 'Medium' | 'Low';

export interface CalendarInterpretation {
  expectationComparison: 'Better than Expected' | 'Worse than Expected' | 'In-line with Forecast';
  usdImpact: string;
  goldImpact: string;
  xauBias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  marketReaction: string;
  fundamentalFactors: string;
}

export interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  dateIso: string; // UTC ISO string
  impact: CalendarImpact;
  category: string;
  previous: string;
  forecast: string;
  actual: string;
  variance?: string;
  source: string;
  interpretation?: CalendarInterpretation;
}

export interface Watchlist {
  id: string;
  name: string;
  symbols: string[];
}

export interface PortfolioPosition {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  lotSize: number;
  status: 'OPEN' | 'CLOSED';
  closePrice?: number;
  openedAt: string;
  closedAt?: string;
  notes?: string;
}

export type AlertType = 'PRICE' | 'INDICATOR' | 'ECONOMIC_NEWS' | 'BREAKING_NEWS' | 'AI_MARKET';

export interface TerminalAlert {
  id: string;
  type: AlertType;
  symbol?: string;
  condition: 'ABOVE' | 'BELOW' | 'CROSS' | 'RSI_OVERBOUGHT' | 'RSI_OVERSOLD' | 'HIGH_IMPACT_EVENT';
  targetValue?: number;
  message: string;
  channels: ('web' | 'browser' | 'email' | 'telegram')[];
  active: boolean;
  triggered: boolean;
  triggeredAt?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  createdAt: string;
  read: boolean;
}

export type SubscriptionTier = 'FREE' | 'PRO' | 'INSTITUTIONAL';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  tier: SubscriptionTier;
  timezone: string;
  avatarUrl?: string;
  provider?: 'google' | 'guest';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imagePreview?: string;
  modelUsed?: string;
  sources?: { title: string; uri: string }[];
  createdAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface DrawingToolbarPrefs {
  favoriteTools: DrawingToolType[];
  magnetMode: MagnetMode;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  showFavoritesBar: boolean;
}

export type ActivityCategory = 'DRAWING' | 'ENTRY' | 'CHART' | 'ALERT' | 'AI';

export interface TerminalActivityEntry {
  id: string;
  category: ActivityCategory;
  action: string;
  detail: string;
  symbol?: string;
  timeframe?: string;
  deviceLabel?: string;
  createdAt: string;
}

export interface CloudSyncStatus {
  status: 'guest' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  errorMessage?: string;
}

export interface Mt5CloudVerifier {
  keyHash: string;
  keySalt: string;
  keyHint?: string;
}

export interface Mt5BridgeConfig {
  enabled: boolean;
  mt5Login: string;
  hasKey: boolean;
  keyHint?: string;
  symbolSuffix: string;
  magicNumber: number;
  slippagePoints: number;
  executionMode: 'BRIDGE_EA' | 'METAAPI_CLOUD';
  metaApiAccountId?: string;
}

export interface Mt5LivePosition {
  ticket: number;
  symbol: string;
  side: 'LONG' | 'SHORT';
  volume: number;
  openPrice: number;
  currentPrice: number;
  stopLoss: number;
  takeProfit: number;
  profit: number;
  swap?: number;
  openedAt?: string;
  comment?: string;
}

export interface Mt5AccountTelemetry {
  connected: boolean;
  lastHeartbeatAt: string | null;
  brokerServer?: string;
  accountName?: string;
  currency?: string;
  balance?: number;
  equity?: number;
  floatingProfit?: number;
  margin?: number;
  marginFree?: number;
  marginLevel?: number;
  openPositionsCount?: number;
  positions?: Mt5LivePosition[];
  terminalVersion?: string;
  metaApiConfigured?: boolean;
}

export type Mt5OrderAction = 'OPEN' | 'MODIFY_SLTP' | 'CLOSE';
export type Mt5OrderStatus = 'PENDING' | 'SENT' | 'EXECUTED' | 'FAILED';

export interface Mt5OrderTimestamps {
  clientClickedAt?: string;
  backendReceivedAt?: string;
  queuedAt?: string;
  mt5ReceivedAt?: string;
  brokerConfirmedAt?: string;
  webUpdatedAt?: string;
}

export interface Mt5OrderLatency {
  webToBackendMs?: number;
  backendToMt5Ms?: number;
  totalToMt5Ms?: number;
  brokerFillMs?: number;
  exceeds3sTarget?: boolean;
}

export interface Mt5OrderCommand {
  id: string;
  requestId?: string;
  positionId: string;
  mt5Login: string;
  action: Mt5OrderAction;
  symbol: string;
  side: 'LONG' | 'SHORT';
  lotSize: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  status: Mt5OrderStatus;
  mt5Ticket?: number;
  executedPrice?: number;
  brokerMessage?: string;
  timestamps?: Mt5OrderTimestamps;
  latency?: Mt5OrderLatency;
  createdAt: string;
  updatedAt: string;
}

export type NavSection =
  | 'overview'
  | 'chart'
  | 'market_watch'
  | 'macro_radar'
  | 'calendar'
  | 'intelligence'
  | 'ai_assistant'
  | 'portfolio'
  | 'mt5'
  | 'alerts'
  | 'settings';

