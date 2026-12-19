var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/vercelHandler.ts
var vercelHandler_exports = {};
__export(vercelHandler_exports, {
  default: () => handler
});
module.exports = __toCommonJS(vercelHandler_exports);

// server/app.ts
var import_config = require("dotenv/config");
var import_express = __toESM(require("express"), 1);
var import_node_path3 = __toESM(require("node:path"), 1);
var import_node_fs3 = __toESM(require("node:fs"), 1);

// server/marketData.ts
var import_ws = require("ws");

// src/lib/instruments.ts
var INSTRUMENTS = [
  // COMMODITIES & PRECIOUS METALS
  {
    symbol: "XAUUSD",
    name: "Gold Spot / US Dollar",
    assetClass: "COMMODITIES",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 100,
    swissquoteSymbol: "XAU/USD",
    yahooSymbol: "GC=F",
    twelveDataSymbol: "XAU/USD",
    finnhubSymbol: "OANDA:XAU_USD",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  {
    symbol: "XAGUSD",
    name: "Silver Spot / US Dollar",
    assetClass: "COMMODITIES",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 5e3,
    swissquoteSymbol: "XAG/USD",
    yahooSymbol: "SI=F",
    twelveDataSymbol: "XAG/USD",
    finnhubSymbol: "OANDA:XAG_USD",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  {
    symbol: "WTI",
    name: "WTI Crude Oil",
    assetClass: "COMMODITIES",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1e3,
    yahooSymbol: "CL=F",
    twelveDataSymbol: "WTI/USD",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  {
    symbol: "BRENT",
    name: "Brent Crude Oil",
    assetClass: "COMMODITIES",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1e3,
    yahooSymbol: "BZ=F",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  {
    symbol: "NATGAS",
    name: "Henry Hub Natural Gas",
    assetClass: "COMMODITIES",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1e4,
    yahooSymbol: "NG=F",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  {
    symbol: "COPPER",
    name: "High Grade Copper",
    assetClass: "COMMODITIES",
    decimals: 4,
    pipSize: 5e-4,
    contractSize: 25e3,
    yahooSymbol: "HG=F",
    marketHours: "Sun 23:00 - Fri 22:00 UTC",
    currency: "USD"
  },
  // FOREX
  {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "EUR/USD",
    yahooSymbol: "EURUSD=X",
    twelveDataSymbol: "EUR/USD",
    finnhubSymbol: "OANDA:EUR_USD",
    marketHours: "24/5 FX Session",
    currency: "USD"
  },
  {
    symbol: "GBPUSD",
    name: "British Pound / US Dollar",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "GBP/USD",
    yahooSymbol: "GBPUSD=X",
    twelveDataSymbol: "GBP/USD",
    finnhubSymbol: "OANDA:GBP_USD",
    marketHours: "24/5 FX Session",
    currency: "USD"
  },
  {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    assetClass: "FOREX",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 1e5,
    swissquoteSymbol: "USD/JPY",
    yahooSymbol: "USDJPY=X",
    twelveDataSymbol: "USD/JPY",
    finnhubSymbol: "OANDA:USD_JPY",
    marketHours: "24/5 FX Session",
    currency: "JPY"
  },
  {
    symbol: "AUDUSD",
    name: "Australian Dollar / US Dollar",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "AUD/USD",
    yahooSymbol: "AUDUSD=X",
    twelveDataSymbol: "AUD/USD",
    finnhubSymbol: "OANDA:AUD_USD",
    marketHours: "24/5 FX Session",
    currency: "USD"
  },
  {
    symbol: "NZDUSD",
    name: "New Zealand Dollar / US Dollar",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "NZD/USD",
    yahooSymbol: "NZDUSD=X",
    twelveDataSymbol: "NZD/USD",
    marketHours: "24/5 FX Session",
    currency: "USD"
  },
  {
    symbol: "USDCAD",
    name: "US Dollar / Canadian Dollar",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "USD/CAD",
    yahooSymbol: "USDCAD=X",
    twelveDataSymbol: "USD/CAD",
    marketHours: "24/5 FX Session",
    currency: "CAD"
  },
  {
    symbol: "USDCHF",
    name: "US Dollar / Swiss Franc",
    assetClass: "FOREX",
    decimals: 5,
    pipSize: 1e-4,
    contractSize: 1e5,
    swissquoteSymbol: "USD/CHF",
    yahooSymbol: "USDCHF=X",
    twelveDataSymbol: "USD/CHF",
    marketHours: "24/5 FX Session",
    currency: "CHF"
  },
  // CRYPTO (Live Binance Spot WebSocket + REST)
  {
    symbol: "BTCUSD",
    name: "Bitcoin / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 1,
    contractSize: 1,
    binanceSymbol: "BTCUSDT",
    yahooSymbol: "BTC-USD",
    twelveDataSymbol: "BTC/USD",
    finnhubSymbol: "BINANCE:BTCUSDT",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "ETHUSD",
    name: "Ethereum / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 1,
    binanceSymbol: "ETHUSDT",
    yahooSymbol: "ETH-USD",
    twelveDataSymbol: "ETH/USD",
    finnhubSymbol: "BINANCE:ETHUSDT",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "SOLUSD",
    name: "Solana / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    binanceSymbol: "SOLUSDT",
    yahooSymbol: "SOL-USD",
    twelveDataSymbol: "SOL/USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "BNBUSD",
    name: "BNB / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 1,
    binanceSymbol: "BNBUSDT",
    yahooSymbol: "BNB-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "XRPUSD",
    name: "XRP / US Dollar",
    assetClass: "CRYPTO",
    decimals: 4,
    pipSize: 1e-4,
    contractSize: 1,
    binanceSymbol: "XRPUSDT",
    yahooSymbol: "XRP-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "AVAXUSD",
    name: "Avalanche / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    binanceSymbol: "AVAXUSDT",
    yahooSymbol: "AVAX-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "ADAUSD",
    name: "Cardano / US Dollar",
    assetClass: "CRYPTO",
    decimals: 4,
    pipSize: 1e-4,
    contractSize: 1,
    binanceSymbol: "ADAUSDT",
    yahooSymbol: "ADA-USD",
    twelveDataSymbol: "ADA/USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "DOGEUSD",
    name: "Dogecoin / US Dollar",
    assetClass: "CRYPTO",
    decimals: 5,
    pipSize: 1e-5,
    contractSize: 1,
    binanceSymbol: "DOGEUSDT",
    yahooSymbol: "DOGE-USD",
    twelveDataSymbol: "DOGE/USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "LINKUSD",
    name: "Chainlink / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "LINKUSDT",
    yahooSymbol: "LINK-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "DOTUSD",
    name: "Polkadot / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "DOTUSDT",
    yahooSymbol: "DOT-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "TONUSD",
    name: "Toncoin / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "TONUSDT",
    yahooSymbol: "TON11419-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "SUIUSD",
    name: "Sui / US Dollar",
    assetClass: "CRYPTO",
    decimals: 4,
    pipSize: 1e-4,
    contractSize: 1,
    binanceSymbol: "SUIUSDT",
    yahooSymbol: "SUI20947-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "LTCUSD",
    name: "Litecoin / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    binanceSymbol: "LTCUSDT",
    yahooSymbol: "LTC-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "NEARUSD",
    name: "NEAR Protocol / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "NEARUSDT",
    yahooSymbol: "NEAR-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "TRXUSD",
    name: "TRON / US Dollar",
    assetClass: "CRYPTO",
    decimals: 4,
    pipSize: 1e-4,
    contractSize: 1,
    binanceSymbol: "TRXUSDT",
    yahooSymbol: "TRX-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "UNIUSD",
    name: "Uniswap / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "UNIUSDT",
    yahooSymbol: "UNI7083-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "PEPEUSD",
    name: "Pepe / US Dollar",
    assetClass: "CRYPTO",
    decimals: 8,
    pipSize: 1e-8,
    contractSize: 1,
    binanceSymbol: "PEPEUSDT",
    yahooSymbol: "PEPE24478-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "SHIBUSD",
    name: "Shiba Inu / US Dollar",
    assetClass: "CRYPTO",
    decimals: 8,
    pipSize: 1e-8,
    contractSize: 1,
    binanceSymbol: "SHIBUSDT",
    yahooSymbol: "SHIB-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "BCHUSD",
    name: "Bitcoin Cash / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 1,
    binanceSymbol: "BCHUSDT",
    yahooSymbol: "BCH-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "ARBUSD",
    name: "Arbitrum / US Dollar",
    assetClass: "CRYPTO",
    decimals: 4,
    pipSize: 1e-4,
    contractSize: 1,
    binanceSymbol: "ARBUSDT",
    yahooSymbol: "ARB11841-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "OPUSD",
    name: "Optimism / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "OPUSDT",
    yahooSymbol: "OP-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "APTUSD",
    name: "Aptos / US Dollar",
    assetClass: "CRYPTO",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1,
    binanceSymbol: "APTUSDT",
    yahooSymbol: "APT21794-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "AAVEUSD",
    name: "Aave / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    binanceSymbol: "AAVEUSDT",
    yahooSymbol: "AAVE-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  {
    symbol: "INJUSD",
    name: "Injective / US Dollar",
    assetClass: "CRYPTO",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    binanceSymbol: "INJUSDT",
    yahooSymbol: "INJ-USD",
    marketHours: "24/7 Continuous",
    currency: "USD"
  },
  // INDICES & VOLATILITY
  {
    symbol: "DXY",
    name: "US Dollar Index",
    assetClass: "INDICES",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1e3,
    yahooSymbol: "DX-Y.NYB",
    twelveDataSymbol: "DXY",
    marketHours: "ICE Futures Hours",
    currency: "USD"
  },
  {
    symbol: "SPX500",
    name: "S&P 500 Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 50,
    yahooSymbol: "^GSPC",
    twelveDataSymbol: "SPX",
    marketHours: "NYSE 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "NAS100",
    name: "Nasdaq 100 Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 20,
    yahooSymbol: "^NDX",
    twelveDataSymbol: "NDX",
    marketHours: "NASDAQ 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "US30",
    name: "Dow Jones Industrial Average",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 1,
    contractSize: 5,
    yahooSymbol: "^DJI",
    twelveDataSymbol: "DJI",
    marketHours: "NYSE 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "GER40",
    name: "DAX Performance Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 0.5,
    contractSize: 25,
    yahooSymbol: "^GDAXI",
    marketHours: "XETRA 09:00 - 17:30 CET",
    currency: "EUR"
  },
  {
    symbol: "UK100",
    name: "FTSE 100 Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 0.5,
    contractSize: 10,
    yahooSymbol: "^FTSE",
    marketHours: "LSE 08:00 - 16:30 GMT",
    currency: "GBP"
  },
  {
    symbol: "JP225",
    name: "Nikkei 225 Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 1,
    contractSize: 1e3,
    yahooSymbol: "^N225",
    marketHours: "TSE 09:00 - 15:00 JST",
    currency: "JPY"
  },
  {
    symbol: "VIX",
    name: "CBOE Volatility Index",
    assetClass: "INDICES",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1e3,
    yahooSymbol: "^VIX",
    marketHours: "CBOE Hours",
    currency: "USD"
  },
  // BONDS & YIELDS
  {
    symbol: "US10Y",
    name: "US 10-Year Treasury Yield",
    assetClass: "BONDS",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1e3,
    yahooSymbol: "^TNX",
    marketHours: "US Bond Market Hours",
    currency: "%"
  },
  {
    symbol: "US02Y",
    name: "US 2-Year Treasury Yield Proxy",
    assetClass: "BONDS",
    decimals: 3,
    pipSize: 1e-3,
    contractSize: 1e3,
    yahooSymbol: "2YY=F",
    marketHours: "CME Rates Hours",
    currency: "%"
  },
  // GLOBAL & INDONESIAN STOCKS
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    assetClass: "STOCKS",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    yahooSymbol: "AAPL",
    twelveDataSymbol: "AAPL",
    finnhubSymbol: "AAPL",
    marketHours: "NASDAQ 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "NVDA",
    name: "NVIDIA Corporation",
    assetClass: "STOCKS",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    yahooSymbol: "NVDA",
    twelveDataSymbol: "NVDA",
    finnhubSymbol: "NVDA",
    marketHours: "NASDAQ 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corporation",
    assetClass: "STOCKS",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    yahooSymbol: "MSFT",
    twelveDataSymbol: "MSFT",
    finnhubSymbol: "MSFT",
    marketHours: "NASDAQ 09:30 - 16:00 ET",
    currency: "USD"
  },
  {
    symbol: "BBCA.JK",
    name: "Bank Central Asia Tbk",
    assetClass: "STOCKS",
    decimals: 0,
    pipSize: 25,
    contractSize: 100,
    yahooSymbol: "BBCA.JK",
    marketHours: "IDX 09:00 - 16:00 WIB",
    currency: "IDR"
  },
  {
    symbol: "BBRI.JK",
    name: "Bank Rakyat Indonesia Tbk",
    assetClass: "STOCKS",
    decimals: 0,
    pipSize: 10,
    contractSize: 100,
    yahooSymbol: "BBRI.JK",
    marketHours: "IDX 09:00 - 16:00 WIB",
    currency: "IDR"
  },
  {
    symbol: "TLKM.JK",
    name: "Telkom Indonesia Tbk",
    assetClass: "STOCKS",
    decimals: 0,
    pipSize: 10,
    contractSize: 100,
    yahooSymbol: "TLKM.JK",
    marketHours: "IDX 09:00 - 16:00 WIB",
    currency: "IDR"
  }
];
var INSTRUMENT_MAP = Object.fromEntries(
  INSTRUMENTS.map((inst) => [inst.symbol, inst])
);
function getInstrument(symbol) {
  return INSTRUMENT_MAP[symbol] ?? {
    symbol,
    name: symbol,
    assetClass: "FOREX",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    yahooSymbol: symbol,
    marketHours: "Market Hours",
    currency: "USD"
  };
}

// src/lib/chartUtils.ts
var DEFAULT_CHART_APPEARANCE = {
  presetId: "pure_black_vivid",
  background: "#000000",
  gridColor: "#1E2430",
  gridStyle: "dashed",
  upColor: "#00FF00",
  downColor: "#FF0000",
  wickUpColor: "#00FF00",
  wickDownColor: "#FF0000",
  borderUpColor: "#00FF00",
  borderDownColor: "#FF0000",
  textColor: "#2962FF",
  crosshairColor: "#787B86",
  watermarkVisible: true
};
function timeframeToSeconds(tf) {
  switch (tf) {
    case "1s":
      return 1;
    case "5s":
      return 5;
    case "15s":
      return 15;
    case "30s":
      return 30;
    case "1m":
      return 60;
    case "3m":
      return 180;
    case "5m":
      return 300;
    case "15m":
      return 900;
    case "30m":
      return 1800;
    case "45m":
      return 2700;
    case "1h":
      return 3600;
    case "2h":
      return 7200;
    case "4h":
      return 14400;
    case "1D":
      return 86400;
    case "1W":
      return 604800;
    case "1M":
      return 2592e3;
  }
}
function getBarBucketTime(unixSec, tf) {
  const step = timeframeToSeconds(tf);
  return Math.floor(unixSec / step) * step;
}

// server/newsAndCalendar.ts
var import_rss_parser = __toESM(require("rss-parser"), 1);
var import_node_crypto = __toESM(require("node:crypto"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);

// src/lib/newsTranslation.ts
var NATIVE_INDONESIAN_SOURCES = [
  "CNBC Indonesia",
  "CNN Indonesia",
  "Detik Finance",
  "Antara Ekonomi",
  "Investing.com ID"
];
var INDONESIAN_STRONG_WORDS = /* @__PURE__ */ new Set([
  "yang",
  "dan",
  "di",
  "ke",
  "dari",
  "untuk",
  "pada",
  "dengan",
  "akan",
  "telah",
  "sudah",
  "karena",
  "seiring",
  "setelah",
  "sebelum",
  "menjelang",
  "menguat",
  "melemah",
  "melonjak",
  "merosot",
  "turun",
  "naik",
  "harga",
  "saham",
  "pasar",
  "ekonomi",
  "suku",
  "bunga",
  "inflasi",
  "dolar",
  "emas",
  "minyak",
  "bank",
  "sentral",
  "kenaikan",
  "penurunan",
  "pemangkasan",
  "pelaku",
  "laporan",
  "terhadap",
  "dalam",
  "tidak",
  "atau",
  "oleh",
  "sebagai",
  "namun",
  "meski",
  "secara",
  "atas",
  "jika",
  "baru",
  "masih",
  "terus",
  "mulai",
  "memicu",
  "mendorong",
  "menekan",
  "sementara",
  "saat",
  "ini",
  "hari",
  "tahun",
  "bulan",
  "pekan",
  "dunia",
  "global",
  "amerika",
  "serikat",
  "rupiah",
  "ihsg",
  "kripto",
  "perdagangan",
  "investor",
  "imbal",
  "hasil",
  "obligasi",
  "resesi",
  "kebijakan",
  "moneter",
  "keputusan",
  "peringatan",
  "ancaman",
  "tarif",
  "perusahaan",
  "pemerintah",
  "menurut",
  "bahwa",
  "dapat",
  "bisa",
  "lebih",
  "tinggi",
  "rendah",
  "tengah"
]);
var ENGLISH_STRONG_WORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "is",
  "are",
  "was",
  "were",
  "will",
  "with",
  "for",
  "from",
  "that",
  "this",
  "amid",
  "ahead",
  "after",
  "before",
  "over",
  "under",
  "into",
  "onto",
  "stocks",
  "shares",
  "says",
  "said",
  "reports",
  "reported",
  "according",
  "prices",
  "surges",
  "falls",
  "drops",
  "gains",
  "jumps",
  "slides",
  "climbs",
  "rises",
  "expects",
  "expected",
  "weighs",
  "amidst",
  "while",
  "despite",
  "beyond",
  "about",
  "between",
  "through",
  "during",
  "because",
  "what",
  "why",
  "how",
  "here",
  "there",
  "their",
  "they",
  "these",
  "those",
  "could",
  "would",
  "should",
  "has",
  "have",
  "had"
]);
function isNativeIndonesianFeed(source) {
  const s = source.toLowerCase();
  return NATIVE_INDONESIAN_SOURCES.some((name) => s.includes(name.toLowerCase()));
}
function isLikelyIndonesianText(text) {
  const clean = text.trim();
  if (!clean) return false;
  const words = clean.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  let idHits = 0;
  let enHits = 0;
  for (const w of words) {
    if (INDONESIAN_STRONG_WORDS.has(w)) idHits++;
    if (ENGLISH_STRONG_WORDS.has(w)) enHits++;
  }
  if (idHits >= 2 && enHits <= 1) return true;
  if (idHits >= 3 && idHits > enHits) return true;
  if (words.length <= 4 && idHits >= 1 && enHits === 0) return true;
  return false;
}
function mergeAndSortRealtimeNews(items, limit = 60) {
  const byKey = /* @__PURE__ */ new Map();
  for (const item of items) {
    const normTitle = item.originalTitle.trim().toLowerCase();
    const existing = byKey.get(item.id) || Array.from(byKey.values()).find((x) => x.originalTitle.trim().toLowerCase() === normTitle);
    if (!existing) {
      byKey.set(item.id, item);
    } else if (new Date(item.publishedAt).getTime() > new Date(existing.publishedAt).getTime()) {
      byKey.set(existing.id, item);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()).slice(0, limit);
}

// server/ai.ts
var import_genai = require("@google/genai");

// src/lib/marketSession.ts
function isUtcHourInWindow(hourUtc, startUtc, endUtc) {
  if (startUtc < endUtc) {
    return hourUtc >= startUtc && hourUtc < endUtc;
  }
  return hourUtc >= startUtc || hourUtc < endUtc;
}
function getActiveTradingSessions(now = /* @__PURE__ */ new Date()) {
  const day = now.getUTCDay();
  const hourUtc = now.getUTCHours() + now.getUTCMinutes() / 60;
  const weekendClosed = day === 6 || day === 5 && hourUtc >= 22 || day === 0 && hourUtc < 22;
  if (weekendClosed) {
    return {
      sessions: [
        { id: "SYDNEY", label: "Sydney", open: false, windowUtc: "22:00\u201307:00 UTC" },
        { id: "TOKYO", label: "Tokyo", open: false, windowUtc: "00:00\u201309:00 UTC" },
        { id: "LONDON", label: "London", open: false, windowUtc: "08:00\u201317:00 UTC" },
        { id: "NEW_YORK", label: "New York", open: false, windowUtc: "13:00\u201322:00 UTC" }
      ],
      activeNames: [],
      overlap: null,
      liquidityRegime: "WEEKEND_CLOSED"
    };
  }
  const sydneyOpen = isUtcHourInWindow(hourUtc, 22, 7);
  const tokyoOpen = isUtcHourInWindow(hourUtc, 0, 9);
  const londonOpen = isUtcHourInWindow(hourUtc, 8, 17);
  const nyOpen = isUtcHourInWindow(hourUtc, 13, 22);
  const sessions = [
    { id: "SYDNEY", label: "Sydney", open: sydneyOpen, windowUtc: "22:00\u201307:00 UTC" },
    { id: "TOKYO", label: "Tokyo", open: tokyoOpen, windowUtc: "00:00\u201309:00 UTC" },
    { id: "LONDON", label: "London", open: londonOpen, windowUtc: "08:00\u201317:00 UTC" },
    { id: "NEW_YORK", label: "New York", open: nyOpen, windowUtc: "13:00\u201322:00 UTC" }
  ];
  const activeNames = sessions.filter((s) => s.open).map((s) => s.label);
  let overlap = null;
  if (londonOpen && nyOpen) {
    overlap = "London + New York";
  } else if (tokyoOpen && londonOpen) {
    overlap = "Tokyo + London";
  } else if (sydneyOpen && tokyoOpen) {
    overlap = "Sydney + Tokyo";
  }
  const liquidityRegime = londonOpen && nyOpen ? "HIGH" : londonOpen || nyOpen ? "MODERATE" : "LOW";
  return {
    sessions,
    activeNames,
    overlap,
    liquidityRegime
  };
}
function computeIntradayVolatilityPct(quote) {
  if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) return null;
  if (!Number.isFinite(quote.high24h) || !Number.isFinite(quote.low24h)) return null;
  if (quote.high24h <= 0 || quote.low24h <= 0 || quote.high24h < quote.low24h) return null;
  return Number(((quote.high24h - quote.low24h) / quote.price * 100).toFixed(2));
}

// src/lib/safeJson.ts
function sanitizeApiKeyValue(raw) {
  if (!raw) return "";
  const cleaned = raw.replace(/[\r\n\t]+/g, " ").replace(/^["'`]+|["'`]+$/g, "").trim();
  if (!cleaned) return "";
  const tokens = cleaned.split(/[\s,;]+/).map((t) => t.replace(/^["'`]+|["'`]+$/g, "").replace(/[^\x21-\x7E]/g, "")).filter(Boolean);
  if (tokens.length === 0) return "";
  const preferred = tokens.find((t) => /^(AIza|AQ\.)/.test(t));
  return preferred || tokens[0];
}

// server/ai.ts
function getGeminiClient() {
  const apiKey = sanitizeApiKeyValue(process.env.GEMINI_API_KEY);
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      },
      timeout: 32e3
    }
  });
}
function withAiTimeout(promise, ms = 35e3, label = "Surya AI") {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timeout setelah ${Math.round(ms / 1e3)} detik. Silakan coba kirim ulang.`));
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
var GEMINI_MODEL_CHAIN = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.1-flash-lite",
  "gemini-4-argon"
];
var NEWS_TRANSLATION_MODEL_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-4-argon",
  "gemini-4-carbon"
];
function normalizeGeminiErrorMessage(err) {
  const raw = err instanceof Error ? err.message : String(err || "Surya AI gagal merespons.");
  try {
    const parsed = JSON.parse(raw);
    const msg = parsed?.error?.message || parsed?.message;
    if (typeof msg === "string" && msg.trim()) {
      return msg.trim();
    }
  } catch {
  }
  return raw;
}
function isRetryableModelError(err) {
  const msg = normalizeGeminiErrorMessage(err).toLowerCase();
  return msg.includes("503") || msg.includes("504") || msg.includes("deadline") || msg.includes("unavailable") || msg.includes("high demand") || msg.includes("overloaded") || msg.includes("429") || msg.includes("resource_exhausted") || msg.includes("quota") || msg.includes("exceeded") || msg.includes("limit") || msg.includes("no longer available") || msg.includes("deprecated") || msg.includes("not found") || msg.includes("404") || msg.includes("timeout") || msg.includes("aborted");
}
async function generateContentWithFallback(ai, buildParams, timeoutMs, label, modelChain = GEMINI_MODEL_CHAIN) {
  let lastErr;
  for (let i = 0; i < modelChain.length; i++) {
    const model = modelChain[i];
    const supportsThinkingLevel = model.startsWith("gemini-3-flash") || model.startsWith("gemini-4");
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
async function translateAndAnalyzeNews(item) {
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
        ...supportsThinkingLevel ? { thinkingConfig: { thinkingLevel: import_genai.ThinkingLevel.LOW } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            indonesianTitle: { type: import_genai.Type.STRING },
            indonesianSummary: { type: import_genai.Type.STRING },
            impactAnalysis: {
              type: import_genai.Type.OBJECT,
              properties: {
                whatHappened: { type: import_genai.Type.STRING },
                whyItMatters: { type: import_genai.Type.STRING },
                marketImpact: { type: import_genai.Type.STRING },
                mostAffectedAssets: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
                assetImpacts: {
                  type: import_genai.Type.ARRAY,
                  items: {
                    type: import_genai.Type.OBJECT,
                    properties: {
                      asset: { type: import_genai.Type.STRING },
                      bias: { type: import_genai.Type.STRING },
                      magnitude: { type: import_genai.Type.STRING }
                    }
                  }
                },
                importance: { type: import_genai.Type.STRING },
                horizon: { type: import_genai.Type.STRING },
                disclaimer: { type: import_genai.Type.STRING }
              }
            }
          }
        }
      }
    }),
    28e3,
    "Analisis Dampak Berita"
  );
  const parsed = JSON.parse((response.text ?? "{}").trim());
  return {
    indonesianTitle: parsed.indonesianTitle || item.originalTitle,
    indonesianSummary: parsed.indonesianSummary || item.summary,
    impactAnalysis: {
      whatHappened: parsed.impactAnalysis?.whatHappened || item.summary,
      whyItMatters: parsed.impactAnalysis?.whyItMatters || "Relevan terhadap likuiditas global dan pergerakan USD.",
      marketImpact: parsed.impactAnalysis?.marketImpact || "Pantau reaksi imbal hasil Treasury AS dan indeks DXY.",
      mostAffectedAssets: parsed.impactAnalysis?.mostAffectedAssets || ["XAUUSD", "DXY", "US10Y"],
      assetImpacts: parsed.impactAnalysis?.assetImpacts || [],
      importance: parsed.impactAnalysis?.importance || "Medium",
      horizon: parsed.impactAnalysis?.horizon || "Short-term",
      disclaimer: parsed.impactAnalysis?.disclaimer || "Analisis bersifat probabilistik berdasarkan kondisi fundamental saat ini dan bukan kepastian harga."
    }
  };
}
async function translateNewsBatch(items) {
  if (items.length === 0) return {};
  const ai = getGeminiClient();
  const payload = items.slice(0, 8).map((n) => ({
    id: n.id,
    title: n.originalTitle,
    summary: (n.summary || n.originalTitle).slice(0, 160)
  }));
  const { response } = await generateContentWithFallback(
    ai,
    (model) => ({
      model,
      contents: `Terjemahkan seluruh judul (title) dan ringkasan (summary) berita ekonomi & pasar finansial berikut ke dalam Bahasa Indonesia yang lengkap, alami, dan profesional. Dilarang menyisakan kalimat berbahasa Inggris; istilah singkat seperti The Fed, CPI, ETF, BTC, atau XAUUSD boleh dipakai. Kembalikan JSON array valid [{id, indonesianTitle, indonesianSummary}]:
${JSON.stringify(payload)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.ARRAY,
          items: {
            type: import_genai.Type.OBJECT,
            properties: {
              id: { type: import_genai.Type.STRING },
              indonesianTitle: { type: import_genai.Type.STRING },
              indonesianSummary: { type: import_genai.Type.STRING }
            },
            required: ["id", "indonesianTitle", "indonesianSummary"]
          }
        }
      }
    }),
    14e3,
    "Terjemahan Batch Berita",
    NEWS_TRANSLATION_MODEL_CHAIN
  );
  const rawText = (response.text ?? "[]").trim().replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  const arr = JSON.parse(rawText);
  const out = {};
  const hasCorruptJsonBleed2 = (s) => /"\s*:/.test(s) || /uriany/i.test(s) || /urianSummary/i.test(s);
  if (Array.isArray(arr)) {
    for (const row of arr) {
      if (row.id && row.indonesianTitle) {
        const cleanTitle = String(row.indonesianTitle).trim();
        const cleanSummary = String(row.indonesianSummary || row.indonesianTitle).trim();
        if (hasCorruptJsonBleed2(cleanTitle) || hasCorruptJsonBleed2(cleanSummary)) {
          continue;
        }
        out[row.id] = {
          indonesianTitle: cleanTitle,
          indonesianSummary: cleanSummary
        };
      }
    }
  }
  return out;
}
async function interpretEconomicEvent(event) {
  const ai = getGeminiClient();
  const prompt = `Interpret this economic calendar release for macro, USD, and XAUUSD (Gold) traders in clear Indonesian institutional prose:
Event: ${event.title}
Country/Currency: ${event.country} (${event.currency})
Impact: ${event.impact}
Previous: ${event.previous}
Forecast: ${event.forecast}
Actual: ${event.actual}
Variance: ${event.variance || "N/A"}`;
  const { response } = await generateContentWithFallback(
    ai,
    (model, supportsThinkingLevel) => ({
      model,
      contents: prompt,
      config: {
        ...supportsThinkingLevel ? { thinkingConfig: { thinkingLevel: import_genai.ThinkingLevel.LOW } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            expectationComparison: { type: import_genai.Type.STRING },
            usdImpact: { type: import_genai.Type.STRING },
            goldImpact: { type: import_genai.Type.STRING },
            xauBias: { type: import_genai.Type.STRING },
            marketReaction: { type: import_genai.Type.STRING },
            fundamentalFactors: { type: import_genai.Type.STRING }
          }
        }
      }
    }),
    28e3,
    "Interpretasi Kalender"
  );
  const parsed = JSON.parse((response.text ?? "{}").trim());
  const rawBias = String(parsed.xauBias || "NEUTRAL").toUpperCase();
  const xauBias = rawBias.includes("BULL") ? "BULLISH" : rawBias.includes("BEAR") ? "BEARISH" : "NEUTRAL";
  return {
    expectationComparison: parsed.expectationComparison || "In-line with Forecast",
    usdImpact: parsed.usdImpact || "Reaksi USD diperkirakan netral.",
    goldImpact: parsed.goldImpact || "Pantau respons US10Y & DXY.",
    xauBias,
    marketReaction: parsed.marketReaction || "Tunggu konfirmasi likuiditas awal setelah rilis.",
    fundamentalFactors: parsed.fundamentalFactors || "Pantau ekspektasi suku bunga The Fed & real yield."
  };
}
async function runSuryaAiChat(params) {
  const ai = getGeminiClient();
  const focusSym = params.activeSymbol?.trim().toUpperCase() || "XAUUSD";
  const focusTf = params.activeTimeframe?.trim() || "1h";
  const keySymbols = Array.from(
    /* @__PURE__ */ new Set([focusSym, "XAUUSD", "DXY", "US10Y", "US02Y", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "ETHUSD", "SPX500", "VIX", "WTI"])
  );
  const marketSnapshot = keySymbols.map((sym) => {
    const q = params.quotes[sym];
    if (!q || !q.price) return `${sym}: DATA_TIDAK_TERSEDIA`;
    const volPct = computeIntradayVolatilityPct(q);
    const rangeStr = volPct !== null ? ` | 24h Range ${q.low24h}-${q.high24h} (${volPct}%)` : "";
    return `${sym}: Last ${q.price} | Bid ${q.bid} / Ask ${q.ask} | Spd ${q.spread} (${q.changePercent >= 0 ? "+" : ""}${q.changePercent}%${rangeStr}) [${q.source} \xB7 ${q.feedStatus}]`;
  }).join("\n");
  const sessionSnap = getActiveTradingSessions();
  const sessionSummary = sessionSnap.liquidityRegime === "WEEKEND_CLOSED" ? "FX/Spot Market Closed (Weekend)" : `Active: ${sessionSnap.activeNames.join(", ") || "Off-hours"} | Overlap: ${sessionSnap.overlap || "None"} | Liquidity Regime: ${sessionSnap.liquidityRegime}`;
  const newsContext = params.recentNews.slice(0, 6).map((n) => `- [${n.urgency} \xB7 ${n.source}] ${n.indonesianTitle || n.originalTitle}`).join("\n");
  const calContext = params.upcomingEvents.filter((e) => e.impact === "High").slice(0, 6).map((e) => `- ${e.currency} ${e.title} (${e.dateIso}) Prev: ${e.previous}, Fcst: ${e.forecast}, Act: ${e.actual}`).join("\n");
  const systemInstruction = `You are SURYA AI, the institutional quantitative, technical, Smart Money Concepts (SMC), and macroeconomic intelligence engine inside SURYA BAFFET TERMINAL (SBT).
- Respond in the user's language (Indonesian by default unless user writes in English) with decisive, structured, multi-step analytical precision.
- Synthesize across: Market Structure (BOS/CHoCH), Liquidity, Supply & Demand, Order Blocks, Fair Value Gaps (FVG), Support/Resistance, Volume Profile POC, EMA/RSI/MACD/ATR, DXY, US10Y/US02Y Treasury yields, Economic Calendar, Macro News, and active Account/Risk Exposure.
- STRICT GROUNDING RULE: ONLY cite prices, Bid/Ask, spreads, indicators, news headlines, and account values present in the verified telemetry sections below or uploaded screenshots.
- If a requested symbol, price, indicator, or news event shows DATA_TIDAK_TERSEDIA or is absent below, explicitly state that the data is not available ("Data tidak tersedia di feed terminal saat ini") \u2014 NEVER invent or estimate prices or events.
- Frame scenarios probabilistically with clear invalidation/risk context; never present forecasts as guaranteed outcomes.

ACTIVE TRADING SESSION:
${sessionSummary}

LIVE TERMINAL TELEMETRY (ACTIVE FOCUS: ${focusSym} \xB7 ${focusTf}):
${marketSnapshot}

COMPUTED TECHNICAL & SMC METRICS (${focusSym} \xB7 ${focusTf}):
${params.technicalContext || "DATA_TIDAK_TERSEDIA \u2014 riwayat candle belum dimuat."}

USER PORTFOLIO & MT5 ACCOUNT TELEMETRY:
${params.portfolioContext || "Tidak ada posisi aktif."}

LATEST MACRO RADAR:
${newsContext || "DATA_TIDAK_TERSEDIA \u2014 belum ada berita termuat."}

UPCOMING HIGH-IMPACT CALENDAR:
${calContext || "DATA_TIDAK_TERSEDIA \u2014 belum ada jadwal event."}`;
  const contents = [];
  for (const h of params.history.slice(-8)) {
    contents.push({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content.slice(0, 1800) }]
    });
  }
  const userParts = [];
  if (params.imageBase64 && params.imageMimeType) {
    const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, "");
    userParts.push({
      inlineData: {
        mimeType: params.imageMimeType,
        data: cleanBase64
      }
    });
  }
  userParts.push({ text: params.message });
  contents.push({ role: "user", parts: userParts });
  const { response, modelUsed } = await generateContentWithFallback(
    ai,
    (model, supportsThinkingLevel) => {
      const config = {
        systemInstruction
      };
      if (supportsThinkingLevel) {
        config.thinkingConfig = { thinkingLevel: import_genai.ThinkingLevel.LOW };
      }
      if (params.useSearch) {
        config.tools = [{ googleSearch: {} }];
      }
      return {
        model,
        contents,
        config
      };
    },
    26e3,
    "Surya AI"
  );
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = [];
  for (const c of chunks) {
    if (c?.web?.uri) {
      sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
    }
  }
  return {
    reply: response.text || "Tidak dapat menghasilkan respons analisis.",
    modelUsed,
    sources
  };
}

// server/newsAndCalendar.ts
var fastParser = new import_rss_parser.default({
  timeout: 2600,
  headers: {
    "User-Agent": "Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)"
  }
});
var secondaryParser = new import_rss_parser.default({
  timeout: 2800,
  headers: {
    "User-Agent": "Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)"
  }
});
var FAST_REALTIME_FEEDS = [
  {
    name: "MarketWatch Real-Time",
    url: "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
    defaultCategory: "Global Economy"
  },
  {
    name: "Investing.com ID News",
    url: "https://id.investing.com/rss/news.rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "Investing.com ID Forex",
    url: "https://id.investing.com/rss/news_1.rss",
    defaultCategory: "US Dollar"
  },
  {
    name: "Investing.com ID Komoditas",
    url: "https://id.investing.com/rss/news_14.rss",
    defaultCategory: "Commodities"
  },
  {
    name: "Investing.com ID Kripto",
    url: "https://id.investing.com/rss/news_301.rss",
    defaultCategory: "Cryptocurrency"
  },
  {
    name: "CoinTelegraph",
    url: "https://cointelegraph.com/rss",
    defaultCategory: "Cryptocurrency"
  },
  {
    name: "CNBC Indonesia Market",
    url: "https://www.cnbcindonesia.com/market/rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "CNBC Indonesia News",
    url: "https://www.cnbcindonesia.com/news/rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "CNN Indonesia Ekonomi",
    url: "https://www.cnnindonesia.com/ekonomi/rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "Detik Finance",
    url: "https://finance.detik.com/rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "Antara Ekonomi",
    url: "https://www.antaranews.com/rss/ekonomi.xml",
    defaultCategory: "Global Economy"
  }
];
var SECONDARY_FEEDS = [
  {
    name: "Investing.com News",
    url: "https://www.investing.com/rss/news.rss",
    defaultCategory: "Global Economy"
  },
  {
    name: "Investing.com Forex",
    url: "https://www.investing.com/rss/news_1.rss",
    defaultCategory: "US Dollar"
  },
  {
    name: "Investing.com Commodities",
    url: "https://www.investing.com/rss/news_14.rss",
    defaultCategory: "Commodities"
  },
  {
    name: "Investing.com Crypto",
    url: "https://www.investing.com/rss/news_301.rss",
    defaultCategory: "Cryptocurrency"
  },
  {
    name: "CNBC Markets",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
    defaultCategory: "Global Economy"
  },
  {
    name: "CNBC World Economy",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
    defaultCategory: "Global Economy"
  },
  {
    name: "BBC Business",
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    defaultCategory: "Global Economy"
  },
  {
    name: "Federal Reserve",
    url: "https://www.federalreserve.gov/feeds/press_all.xml",
    defaultCategory: "Federal Reserve"
  },
  {
    name: "European Central Bank",
    url: "https://www.ecb.europa.eu/rss/press.html",
    defaultCategory: "Monetary Policy"
  }
];
var TRANSLATION_DISK_CACHE_PATH = import_node_path.default.join("/tmp", "sbt-news-translations-id.json");
var translationCache = /* @__PURE__ */ new Map();
var rawPoolById = /* @__PURE__ */ new Map();
var feedStatusBySource = /* @__PURE__ */ new Map();
var retryCooldownById = /* @__PURE__ */ new Map();
var newsCache = [];
var newsLastUpdated = "";
var lastNewsFetchMs = 0;
var lastSecondaryFetchMs = 0;
var newsFetchInFlight = null;
var translationWorkerRunning = false;
var translationWorkerNextAllowedMs = 0;
var diskSaveTimer = null;
var onNewsTranslatedCallback = null;
var calendarCache = [];
var calendarLastUpdated = "";
var calendarSourceStatus = { source: "Forex Factory / FairEconomy Feed", ok: true, error: "" };
var lastCalendarFetchMs = 0;
function hasCorruptJsonBleed(s) {
  return /"\s*:/.test(s) || /uriany/i.test(s) || /urianSummary/i.test(s);
}
function loadTranslationDiskCache() {
  try {
    if (!import_node_fs.default.existsSync(TRANSLATION_DISK_CACHE_PATH)) return;
    const raw = import_node_fs.default.readFileSync(TRANSLATION_DISK_CACHE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      for (const [id, entry] of Object.entries(parsed)) {
        if (entry?.indonesianTitle && typeof entry.indonesianTitle === "string" && !hasCorruptJsonBleed(entry.indonesianTitle) && !hasCorruptJsonBleed(entry.indonesianSummary || "")) {
          translationCache.set(id, {
            indonesianTitle: entry.indonesianTitle,
            indonesianSummary: entry.indonesianSummary || entry.indonesianTitle,
            updatedAt: Number(entry.updatedAt || Date.now())
          });
        }
      }
    }
  } catch {
  }
}
function scheduleSaveTranslationDiskCache() {
  if (diskSaveTimer) return;
  diskSaveTimer = setTimeout(() => {
    diskSaveTimer = null;
    try {
      const sorted = Array.from(translationCache.entries()).sort((a, b) => b[1].updatedAt - a[1].updatedAt).slice(0, 600);
      const obj = {};
      for (const [k, v] of sorted) obj[k] = v;
      import_node_fs.default.writeFileSync(TRANSLATION_DISK_CACHE_PATH, JSON.stringify(obj), "utf8");
    } catch {
    }
  }, 600);
}
loadTranslationDiskCache();
function decodeHtmlEntities(text) {
  return text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function classifyCategory(title, summary, fallback) {
  const text = `${title} ${summary}`.toLowerCase();
  if (/gold|xau|bullion|precious metal|emas|antam|logam mulia/.test(text)) return "Gold Market";
  if (/bitcoin|btc|crypto|ethereum|solana|xrp|etf.*crypto|kripto|aset digital/.test(text)) return "Cryptocurrency";
  if (/federal reserve|\bfed\b|powell|fomc|the fed/.test(text)) return "Federal Reserve";
  if (/inflation|cpi|pce|ppi|consumer price|inflasi|harga konsumen/.test(text)) return "Inflation";
  if (/payroll|nfp|unemployment|jobless|labor|employment|tenaga kerja|pengangguran/.test(text)) return "Employment";
  if (/interest rate|rate cut|rate hike|bps|basis point|suku bunga|bi rate/.test(text)) return "Interest Rates";
  if (/monetary policy|central bank|ecb|boj|boe|lagarde|ueda|bank indonesia|kebijakan moneter|bank sentral/.test(text))
    return "Monetary Policy";
  if (/recession|contraction|hard landing|slowdown|resesi|perlambatan/.test(text)) return "Recession";
  if (/war|tariff|sanction|geopolit|middle east|ukraine|taiwan|conflict|perang|tarif|geopolitik/.test(text))
    return "Geopolitics";
  if (/oil|crude|opec|silver|copper|commodit|minyak|perak|komoditas|nikel|batu bara/.test(text)) return "Commodities";
  if (/dollar|dxy|greenback|usd|treasury|rupiah|dolar/.test(text)) return "US Dollar";
  return fallback;
}
function classifyUrgency(title, summary) {
  const text = `${title} ${summary}`.toLowerCase();
  if (/emergency|surprise|fomc|rate decision|cpi|nfp|war|attack|crisis|crash|surge|breaking|darurat|krisis|anjlok|melonjak|perang/.test(text)) {
    return "CRITICAL";
  }
  if (/fed|powell|inflation|treasury|yield|gold|bitcoin|recession|tariff|ecb|boj|inflasi|suku bunga|emas|rupiah|dolar|bank indonesia/.test(text)) {
    return "HIGH";
  }
  if (/stock|market|oil|dollar|euro|yen|gdp|saham|ihsg|pasar|minyak|ekonomi/.test(text)) {
    return "MEDIUM";
  }
  return "LOW";
}
function isTranslationVerifiedIndonesian(item) {
  if (isNativeIndonesianFeed(item.source)) return true;
  const cached = translationCache.get(item.id);
  if (!cached) return false;
  if (cached.indonesianTitle.trim().toLowerCase() === item.originalTitle.trim().toLowerCase()) {
    return false;
  }
  return isLikelyIndonesianText(cached.indonesianTitle) || isLikelyIndonesianText(`${cached.indonesianTitle} ${cached.indonesianSummary}`);
}
function rebuildIndonesianNewsCache() {
  const ready = [];
  for (const raw of rawPoolById.values()) {
    if (isNativeIndonesianFeed(raw.source)) {
      ready.push({
        ...raw,
        indonesianTitle: raw.originalTitle,
        indonesianSummary: raw.summary || raw.originalTitle
      });
      continue;
    }
    const cached = translationCache.get(raw.id);
    if (cached && isTranslationVerifiedIndonesian(raw)) {
      ready.push({
        ...raw,
        indonesianTitle: cached.indonesianTitle,
        indonesianSummary: cached.indonesianSummary
      });
    }
  }
  newsCache = mergeAndSortRealtimeNews(ready, 60);
  newsLastUpdated = (/* @__PURE__ */ new Date()).toISOString();
}
function getUntranslatedRawItems(limit = 25) {
  const now = Date.now();
  const candidates = Array.from(rawPoolById.values()).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()).slice(0, 80);
  const pending = [];
  for (const item of candidates) {
    if (isNativeIndonesianFeed(item.source)) continue;
    if (isTranslationVerifiedIndonesian(item)) continue;
    const cooldownUntil = retryCooldownById.get(item.id) || 0;
    if (cooldownUntil > now) continue;
    pending.push(item);
    if (pending.length >= limit) break;
  }
  return pending;
}
function triggerBackgroundTranslationWorker() {
  if (translationWorkerRunning) return;
  if (Date.now() < translationWorkerNextAllowedMs) return;
  const pending = getUntranslatedRawItems(8);
  if (pending.length === 0) return;
  translationWorkerRunning = true;
  void (async () => {
    try {
      const translatedMap = await translateNewsBatch(pending);
      let applied = 0;
      const now = Date.now();
      for (const item of pending) {
        const res = translatedMap[item.id];
        if (res?.indonesianTitle && !hasCorruptJsonBleed(res.indonesianTitle) && !hasCorruptJsonBleed(res.indonesianSummary || "") && res.indonesianTitle.trim().toLowerCase() !== item.originalTitle.trim().toLowerCase() && (isLikelyIndonesianText(res.indonesianTitle) || isLikelyIndonesianText(`${res.indonesianTitle} ${res.indonesianSummary}`))) {
          translationCache.set(item.id, {
            indonesianTitle: res.indonesianTitle.trim(),
            indonesianSummary: (res.indonesianSummary || res.indonesianTitle).trim(),
            updatedAt: now
          });
          retryCooldownById.delete(item.id);
          applied++;
        } else {
          retryCooldownById.set(item.id, now + 8e3);
        }
      }
      if (applied > 0) {
        scheduleSaveTranslationDiskCache();
        rebuildIndonesianNewsCache();
        onNewsTranslatedCallback?.(getNewsSnapshot());
      }
      translationWorkerNextAllowedMs = Date.now() + 800;
    } catch (err) {
      console.error("[MacroNews] Background Gemini translation error:", err instanceof Error ? err.message : err);
      translationWorkerNextAllowedMs = Date.now() + 5e3;
    } finally {
      translationWorkerRunning = false;
      if (getUntranslatedRawItems(1).length > 0 && Date.now() >= translationWorkerNextAllowedMs) {
        setTimeout(triggerBackgroundTranslationWorker, 900);
      }
    }
  })();
}
async function translateRemainingPoolItems(limit = 8) {
  const candidates = Array.from(rawPoolById.values()).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()).filter((item) => !isNativeIndonesianFeed(item.source) && !isTranslationVerifiedIndonesian(item)).slice(0, limit);
  if (candidates.length > 0) {
    const translatedMap = await translateNewsBatch(candidates);
    const now = Date.now();
    for (const [id, val] of Object.entries(translatedMap)) {
      const orig = rawPoolById.get(id);
      if (val.indonesianTitle && (!orig || val.indonesianTitle.trim().toLowerCase() !== orig.originalTitle.trim().toLowerCase()) && (isLikelyIndonesianText(val.indonesianTitle) || isLikelyIndonesianText(`${val.indonesianTitle} ${val.indonesianSummary}`))) {
        translationCache.set(id, {
          indonesianTitle: val.indonesianTitle.trim(),
          indonesianSummary: (val.indonesianSummary || val.indonesianTitle).trim(),
          updatedAt: now
        });
        retryCooldownById.delete(id);
      }
    }
    scheduleSaveTranslationDiskCache();
    rebuildIndonesianNewsCache();
    onNewsTranslatedCallback?.(getNewsSnapshot());
  }
  return getNewsSnapshot();
}
function getNewsSnapshot() {
  const orderedFeeds = [...FAST_REALTIME_FEEDS, ...SECONDARY_FEEDS];
  const feedStatus = orderedFeeds.map((f) => feedStatusBySource.get(f.name)).filter((s) => Boolean(s));
  return {
    items: newsCache,
    lastUpdated: newsLastUpdated || (/* @__PURE__ */ new Date()).toISOString(),
    feedStatus
  };
}
function getCalendarSnapshot() {
  return {
    events: calendarCache,
    lastUpdated: calendarLastUpdated || (/* @__PURE__ */ new Date()).toISOString(),
    sourceStatus: calendarSourceStatus
  };
}
async function pullFeedList(feeds, rssClient) {
  await Promise.all(
    feeds.map(async (feed) => {
      try {
        const parsed = await rssClient.parseURL(feed.url);
        feedStatusBySource.set(feed.name, { source: feed.name, ok: true });
        for (const entry of (parsed.items || []).slice(0, 8)) {
          const originalTitle = decodeHtmlEntities(entry.title || "");
          if (!originalTitle) continue;
          const url = (entry.link || "").trim();
          const id = import_node_crypto.default.createHash("sha1").update(`${feed.name}:${originalTitle}:${url}`).digest("hex").slice(0, 16);
          const prev = rawPoolById.get(id) || newsCache.find((n) => n.id === id);
          const rawSummary = decodeHtmlEntities(
            (entry.contentSnippet || entry.content || entry.summary || "").replace(/<[^>]+>/g, " ")
          ).slice(0, 360);
          const publishedAtRaw = entry.isoDate || entry.pubDate || (/* @__PURE__ */ new Date()).toISOString();
          const parsedDate = new Date(publishedAtRaw);
          const safePublishedIso = Number.isNaN(parsedDate.getTime()) ? (/* @__PURE__ */ new Date()).toISOString() : parsedDate.toISOString();
          const cachedTrans = translationCache.get(id);
          const nativeId = isNativeIndonesianFeed(feed.name);
          const item = {
            id,
            originalTitle,
            indonesianTitle: nativeId ? originalTitle : cachedTrans?.indonesianTitle || prev?.indonesianTitle || originalTitle,
            summary: rawSummary || originalTitle,
            indonesianSummary: nativeId ? rawSummary || originalTitle : cachedTrans?.indonesianSummary || prev?.indonesianSummary || rawSummary || originalTitle,
            source: feed.name,
            publishedAt: safePublishedIso,
            url,
            category: classifyCategory(originalTitle, rawSummary, feed.defaultCategory),
            urgency: classifyUrgency(originalTitle, rawSummary),
            impactAnalysis: prev?.impactAnalysis
          };
          rawPoolById.set(id, item);
          if (nativeId && !cachedTrans) {
            translationCache.set(id, {
              indonesianTitle: originalTitle,
              indonesianSummary: rawSummary || originalTitle,
              updatedAt: Date.now()
            });
          }
        }
      } catch (err) {
        feedStatusBySource.set(feed.name, {
          source: feed.name,
          ok: false,
          error: err instanceof Error ? err.message : "Feed timeout"
        });
      }
    })
  );
}
async function fetchMacroNews(force = false) {
  if (!force && newsCache.length > 0 && Date.now() - lastNewsFetchMs < 850) {
    return getNewsSnapshot();
  }
  if (newsFetchInFlight) {
    return newsFetchInFlight;
  }
  newsFetchInFlight = (async () => {
    const now = Date.now();
    const shouldFetchSecondary = now - lastSecondaryFetchMs >= 12e3 || rawPoolById.size === 0;
    if (shouldFetchSecondary) {
      lastSecondaryFetchMs = now;
      await Promise.all([
        pullFeedList(FAST_REALTIME_FEEDS, fastParser),
        pullFeedList(SECONDARY_FEEDS, secondaryParser)
      ]);
    } else {
      await pullFeedList(FAST_REALTIME_FEEDS, fastParser);
    }
    if (rawPoolById.size > 160) {
      const sorted = Array.from(rawPoolById.values()).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()).slice(0, 140);
      rawPoolById.clear();
      for (const item of sorted) rawPoolById.set(item.id, item);
    }
    lastNewsFetchMs = Date.now();
    rebuildIndonesianNewsCache();
    triggerBackgroundTranslationWorker();
    return getNewsSnapshot();
  })();
  try {
    return await newsFetchInFlight;
  } finally {
    newsFetchInFlight = null;
  }
}
function updateNewsItemAnalysis(id, patch) {
  const raw = rawPoolById.get(id);
  if (raw) {
    rawPoolById.set(id, { ...raw, ...patch });
  }
  const idx = newsCache.findIndex((n) => n.id === id);
  if (idx !== -1) {
    newsCache[idx] = { ...newsCache[idx], ...patch };
  }
  if (patch.indonesianTitle || patch.indonesianSummary) {
    const target = raw || newsCache[idx];
    if (target) {
      translationCache.set(id, {
        indonesianTitle: patch.indonesianTitle || target.indonesianTitle,
        indonesianSummary: patch.indonesianSummary || target.indonesianSummary,
        updatedAt: Date.now()
      });
      scheduleSaveTranslationDiskCache();
      rebuildIndonesianNewsCache();
    }
  }
}
function getNewsItemById(id) {
  return newsCache.find((n) => n.id === id) || rawPoolById.get(id);
}
var CURRENCY_TO_COUNTRY = {
  USD: "United States",
  EUR: "Eurozone",
  GBP: "United Kingdom",
  JPY: "Japan",
  AUD: "Australia",
  CAD: "Canada",
  CHF: "Switzerland",
  NZD: "New Zealand",
  CNY: "China",
  IDR: "Indonesia"
};
function computeVariance(actual, forecast) {
  const a = parseFloat(actual.replace(/[^0-9.-]/g, ""));
  const f = parseFloat(forecast.replace(/[^0-9.-]/g, ""));
  if (Number.isNaN(a) || Number.isNaN(f)) return void 0;
  const diff = a - f;
  if (Math.abs(diff) < 1e-6) return "0.0 (In-line)";
  const sign = diff > 0 ? "+" : "";
  return `${sign}${diff.toFixed(2)}`;
}
async function fetchEconomicCalendar(force = false) {
  if (!force && calendarCache.length > 0 && Date.now() - lastCalendarFetchMs < 3e5) {
    return { events: calendarCache, lastUpdated: calendarLastUpdated, sourceStatus: calendarSourceStatus };
  }
  const existingInterpretations = new Map(
    calendarCache.filter((e) => e.interpretation).map((e) => [e.id, e.interpretation])
  );
  const urls = [
    "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    "https://nfs.faireconomy.media/ff_calendar_nextweek.json"
  ];
  const collected = [];
  let anyOk = false;
  let lastError = "";
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8e3);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "SuryaBaffetTerminal/1.0" }
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        anyOk = true;
        for (const item of data) {
          const title = String(item.title || "").trim();
          const currency = String(item.country || "USD").toUpperCase();
          const dateIso = item.date ? new Date(item.date).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
          const id = import_node_crypto.default.createHash("sha1").update(`${title}:${currency}:${dateIso}`).digest("hex").slice(0, 14);
          const impactRaw = String(item.impact || "Low");
          const impact = impactRaw === "High" ? "High" : impactRaw === "Medium" ? "Medium" : "Low";
          const actual = String(item.actual || "").trim();
          const forecast = String(item.forecast || "").trim();
          const previous = String(item.previous || "").trim();
          let category = "Macro Release";
          const lower = title.toLowerCase();
          if (/cpi|pce|ppi|inflation/.test(lower)) category = "Inflation";
          else if (/fomc|rate|fed|ecb|boj|boe|speech|minutes/.test(lower)) category = "Central Bank";
          else if (/payroll|nfp|unemployment|jobless|employment|adp/.test(lower)) category = "Employment";
          else if (/pmi|ism|gdp|retail sales|durable/.test(lower)) category = "Growth & Activity";
          collected.push({
            id,
            title,
            country: CURRENCY_TO_COUNTRY[currency] || currency,
            currency,
            dateIso,
            impact,
            category,
            previous: previous || "--",
            forecast: forecast || "--",
            actual: actual || "--",
            variance: actual && forecast ? computeVariance(actual, forecast) : void 0,
            source: "Forex Factory Feed",
            interpretation: existingInterpretations.get(id)
          });
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Calendar feed error";
    }
  }
  if (anyOk && collected.length > 0) {
    calendarCache = collected.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
    calendarLastUpdated = (/* @__PURE__ */ new Date()).toISOString();
    lastCalendarFetchMs = Date.now();
    calendarSourceStatus = { source: "Forex Factory / FairEconomy Feed", ok: true, error: "" };
  } else {
    calendarSourceStatus = {
      source: "Forex Factory / FairEconomy Feed",
      ok: false,
      error: lastError || "Unable to reach calendar feed"
    };
  }
  return {
    events: calendarCache,
    lastUpdated: calendarLastUpdated || (/* @__PURE__ */ new Date()).toISOString(),
    sourceStatus: calendarSourceStatus
  };
}
function getCalendarEventById(id) {
  return calendarCache.find((e) => e.id === id);
}
function updateCalendarEventInterpretation(id, interpretation) {
  const idx = calendarCache.findIndex((e) => e.id === id);
  if (idx !== -1) {
    calendarCache[idx] = { ...calendarCache[idx], interpretation };
  }
}

// server/marketData.ts
var quoteCache = {};
var dailyStatsCache = {};
var futuresBasisCache = {};
var historyCache = {};
var MAX_HISTORY_CACHE_KEYS = 120;
function setBoundedHistoryCache(key, entry) {
  historyCache[key] = entry;
  const keys = Object.keys(historyCache);
  if (keys.length > MAX_HISTORY_CACHE_KEYS) {
    keys.sort((a, b) => historyCache[a].fetchedAt - historyCache[b].fetchedAt);
    const removeCount = keys.length - MAX_HISTORY_CACHE_KEYS;
    for (let i = 0; i < removeCount; i++) {
      delete historyCache[keys[i]];
    }
  }
}
var wss = null;
var lastWsHeartbeat = 0;
var swissquoteInFlight = false;
var cryptoFastInFlight = false;
var yahooLoopInFlight = false;
var lastQuotesUpdateMs = 0;
var serverlessPollInFlight = null;
function estimateSpread(symbol, price) {
  if (symbol === "XAUUSD") return 0.35;
  if (symbol === "XAGUSD") return 0.025;
  if (symbol.endsWith("JPY")) return 0.015;
  if (price > 0 && price < 1e-3) return Number((price * 1e-3).toFixed(8));
  if (symbol.includes("USD") && price < 5) return 12e-5;
  if (symbol.startsWith("BTC") || symbol.startsWith("ETH")) return Number((price * 2e-4).toFixed(2));
  return Number(Math.max(1e-4, price * 3e-4).toFixed(4));
}
function broadcastMessage(payloadObj) {
  if (!wss || wss.clients.size === 0) return;
  const payload = JSON.stringify(payloadObj);
  for (const client of wss.clients) {
    if (client.readyState === import_ws.WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
function broadcastQuote(quote) {
  broadcastMessage({ type: "quote", data: quote });
}
async function fetchJsonWithTimeout(url, timeoutMs = 8e3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)",
        Accept: "application/json"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
async function fetchCryptoQuotes() {
  const cryptoInstruments = INSTRUMENTS.filter((i) => i.assetClass === "CRYPTO" && i.binanceSymbol);
  const symbolsParam = encodeURIComponent(JSON.stringify(cryptoInstruments.map((i) => i.binanceSymbol)));
  try {
    const data = await fetchJsonWithTimeout(
      `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbolsParam}`,
      6e3
    );
    if (Array.isArray(data)) {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      for (const item of data) {
        const inst = cryptoInstruments.find((i) => i.binanceSymbol === item.symbol);
        if (!inst) continue;
        const price = Number(item.lastPrice);
        if (!Number.isFinite(price) || price <= 0) continue;
        const spread = estimateSpread(inst.symbol, price);
        const quote = {
          symbol: inst.symbol,
          name: inst.name,
          assetClass: inst.assetClass,
          price,
          bid: Number((price - spread / 2).toFixed(inst.decimals)),
          ask: Number((price + spread / 2).toFixed(inst.decimals)),
          spread,
          change: Number(item.priceChange),
          changePercent: Number(item.priceChangePercent),
          high24h: Number(item.highPrice),
          low24h: Number(item.lowPrice),
          volume: Number(item.volume),
          marketOpen: true,
          source: "Binance Spot",
          feedStatus: Date.now() - lastWsHeartbeat < 15e3 ? "LIVE_WS" : "LIVE_POLL",
          lastUpdated: now,
          decimals: inst.decimals
        };
        quoteCache[inst.symbol] = quote;
        broadcastQuote(quote);
      }
      return;
    }
  } catch {
    await Promise.allSettled(
      cryptoInstruments.slice(0, 12).map(async (inst) => {
        try {
          const pair = `${inst.symbol.replace("USD", "")}-USD`;
          const [stats, ticker] = await Promise.all([
            fetchJsonWithTimeout(`https://api.exchange.coinbase.com/products/${pair}/stats`, 2800),
            fetchJsonWithTimeout(`https://api.exchange.coinbase.com/products/${pair}/ticker`, 2800)
          ]);
          const price = Number(ticker.price);
          if (!Number.isFinite(price) || price <= 0) return;
          const open = Number(stats.open) || price;
          const bid = Number(ticker.bid) || price;
          const ask = Number(ticker.ask) || price;
          const quote = {
            symbol: inst.symbol,
            name: inst.name,
            assetClass: inst.assetClass,
            price,
            bid,
            ask,
            spread: Number(Math.max(0, ask - bid).toFixed(inst.decimals)),
            change: Number((price - open).toFixed(inst.decimals)),
            changePercent: open > 0 ? Number(((price - open) / open * 100).toFixed(2)) : 0,
            high24h: Number(stats.high) || price,
            low24h: Number(stats.low) || price,
            volume: Number(stats.volume) || 0,
            marketOpen: true,
            source: "Coinbase Exchange",
            feedStatus: "LIVE_POLL",
            lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
            decimals: inst.decimals
          };
          quoteCache[inst.symbol] = quote;
          broadcastQuote(quote);
        } catch (err) {
          if (quoteCache[inst.symbol]) {
            quoteCache[inst.symbol].feedStatus = "CACHED";
            quoteCache[inst.symbol].error = err instanceof Error ? err.message : "Feed unavailable";
          }
        }
      })
    );
  }
}
async function fetchCryptoQuotesFast() {
  if (cryptoFastInFlight) return;
  cryptoFastInFlight = true;
  try {
    const cryptoInstruments = INSTRUMENTS.filter((i) => i.assetClass === "CRYPTO" && i.binanceSymbol);
    const symbolsParam = encodeURIComponent(JSON.stringify(cryptoInstruments.map((i) => i.binanceSymbol)));
    const data = await fetchJsonWithTimeout(
      `https://data-api.binance.vision/api/v3/ticker/bookTicker?symbols=${symbolsParam}`,
      2500
    );
    if (!Array.isArray(data)) return;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (const item of data) {
      const inst = cryptoInstruments.find((i) => i.binanceSymbol === item.symbol);
      if (!inst) continue;
      const bid = Number(item.bidPrice);
      const ask = Number(item.askPrice);
      if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) continue;
      const mid = Number(((bid + ask) / 2).toFixed(inst.decimals));
      const existing = quoteCache[inst.symbol];
      const openRef = existing && existing.price > 0 ? existing.price - existing.change : mid;
      const change = Number((mid - openRef).toFixed(inst.decimals));
      const changePercent = openRef > 0 ? Number((change / openRef * 100).toFixed(2)) : 0;
      const quote = {
        symbol: inst.symbol,
        name: inst.name,
        assetClass: inst.assetClass,
        price: mid,
        bid: Number(bid.toFixed(inst.decimals)),
        ask: Number(ask.toFixed(inst.decimals)),
        spread: Number(Math.max(0, ask - bid).toFixed(inst.decimals)),
        change,
        changePercent,
        high24h: existing?.high24h ? Math.max(existing.high24h, mid) : mid,
        low24h: existing?.low24h && existing.low24h > 0 ? Math.min(existing.low24h, mid) : mid,
        volume: existing?.volume || 0,
        marketOpen: true,
        source: "Binance Spot",
        feedStatus: Date.now() - lastWsHeartbeat < 5e3 ? "LIVE_WS" : "LIVE_POLL",
        lastUpdated: now,
        decimals: inst.decimals
      };
      const changed = !existing || existing.price !== mid || existing.bid !== quote.bid || existing.ask !== quote.ask;
      quoteCache[inst.symbol] = quote;
      if (changed) broadcastQuote(quote);
    }
  } catch {
  } finally {
    cryptoFastInFlight = false;
  }
}
async function fetchSwissquoteQuotes() {
  if (swissquoteInFlight) return;
  swissquoteInFlight = true;
  try {
    const spotInstruments = INSTRUMENTS.filter((i) => Boolean(i.swissquoteSymbol));
    await Promise.allSettled(
      spotInstruments.map(async (inst) => {
        try {
          const data = await fetchJsonWithTimeout(
            `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${inst.swissquoteSymbol}`,
            2500
          );
          const topo = Array.isArray(data) ? data[0] : null;
          const profiles = topo?.spreadProfilePrices;
          if (!Array.isArray(profiles) || profiles.length === 0) return;
          const chosen = profiles.find((p) => p.spreadProfile === "prime") || profiles.find((p) => p.spreadProfile === "premium") || profiles[0];
          const bid = Number(chosen.bid);
          const ask = Number(chosen.ask);
          if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) return;
          const mid = Number(((bid + ask) / 2).toFixed(inst.decimals));
          const spread = Number(Math.max(0, ask - bid).toFixed(inst.decimals));
          const stats = dailyStatsCache[inst.symbol];
          const existing = quoteCache[inst.symbol];
          const prevClose = stats?.prevClose || (existing?.price ? existing.price - existing.change : mid);
          const change = Number((mid - prevClose).toFixed(inst.decimals));
          const changePercent = prevClose > 0 ? Number((change / prevClose * 100).toFixed(2)) : 0;
          const high24h = Number(
            Math.max(stats?.high24h || 0, existing?.high24h || 0, mid).toFixed(inst.decimals)
          );
          const low24h = Number(
            Math.min(stats?.low24h || Infinity, existing?.low24h || Infinity, mid).toFixed(inst.decimals)
          );
          const priceChanged = !existing || existing.price !== mid || existing.bid !== Number(bid.toFixed(inst.decimals)) || existing.ask !== Number(ask.toFixed(inst.decimals));
          const quote = {
            symbol: inst.symbol,
            name: inst.name,
            assetClass: inst.assetClass,
            price: mid,
            bid: Number(bid.toFixed(inst.decimals)),
            ask: Number(ask.toFixed(inst.decimals)),
            spread,
            change,
            changePercent,
            high24h: Number.isFinite(high24h) ? high24h : mid,
            low24h: Number.isFinite(low24h) ? low24h : mid,
            volume: stats?.volume || existing?.volume || 0,
            marketOpen: stats?.marketOpen ?? true,
            source: "Swissquote Spot",
            feedStatus: "LIVE_WS",
            lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
            decimals: inst.decimals
          };
          quoteCache[inst.symbol] = quote;
          if (priceChanged) {
            broadcastQuote(quote);
          }
        } catch {
        }
      })
    );
  } finally {
    swissquoteInFlight = false;
  }
}
async function fetchYahooQuote(symbol) {
  const inst = getInstrument(symbol);
  if (process.env.TWELVE_DATA_API_KEY && inst.twelveDataSymbol) {
    try {
      const td = await fetchJsonWithTimeout(
        `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(inst.twelveDataSymbol)}&apikey=${process.env.TWELVE_DATA_API_KEY}`,
        5e3
      );
      if (td && td.close && !td.code) {
        const price = Number(td.close);
        const prev = Number(td.previous_close) || price;
        const spread = estimateSpread(inst.symbol, price);
        const quote = {
          symbol: inst.symbol,
          name: inst.name,
          assetClass: inst.assetClass,
          price,
          bid: Number((price - spread / 2).toFixed(inst.decimals)),
          ask: Number((price + spread / 2).toFixed(inst.decimals)),
          spread,
          change: Number((price - prev).toFixed(inst.decimals)),
          changePercent: Number(td.percent_change) || 0,
          high24h: Number(td.high) || price,
          low24h: Number(td.low) || price,
          volume: Number(td.volume) || 0,
          marketOpen: td.is_market_open ?? true,
          source: "Twelve Data",
          feedStatus: "LIVE_POLL",
          lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
          decimals: inst.decimals
        };
        quoteCache[inst.symbol] = quote;
        broadcastQuote(quote);
        return;
      }
    } catch {
    }
  }
  try {
    const data = await fetchJsonWithTimeout(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=1m&range=1d`,
      3200
    );
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error("Empty Yahoo Finance meta");
    }
    const yahooPrice = Number(meta.regularMarketPrice);
    const yahooPrev = Number(meta.chartPreviousClose || meta.previousClose || yahooPrice);
    const yahooHigh = Number((meta.regularMarketDayHigh || yahooPrice).toFixed(inst.decimals));
    const yahooLow = Number((meta.regularMarketDayLow || yahooPrice).toFixed(inst.decimals));
    const isMarketOpen = meta.marketState === "REGULAR" || inst.assetClass === "FOREX" || inst.assetClass === "COMMODITIES";
    const existingSpot = quoteCache[inst.symbol];
    if (inst.swissquoteSymbol && existingSpot?.source === "Swissquote Spot" && existingSpot.price > 0) {
      const basis = existingSpot.price - yahooPrice;
      const adjPrev = Number((yahooPrev + basis).toFixed(inst.decimals));
      dailyStatsCache[inst.symbol] = {
        prevClose: adjPrev,
        high24h: Number((yahooHigh + basis).toFixed(inst.decimals)),
        low24h: Number((yahooLow + basis).toFixed(inst.decimals)),
        volume: Number(meta.regularMarketVolume || 0),
        marketOpen: isMarketOpen
      };
      return;
    }
    const change = yahooPrice - yahooPrev;
    const changePercent = yahooPrev > 0 ? change / yahooPrev * 100 : 0;
    const spread = estimateSpread(inst.symbol, yahooPrice);
    const quote = {
      symbol: inst.symbol,
      name: inst.name,
      assetClass: inst.assetClass,
      price: Number(yahooPrice.toFixed(inst.decimals)),
      bid: Number((yahooPrice - spread / 2).toFixed(inst.decimals)),
      ask: Number((yahooPrice + spread / 2).toFixed(inst.decimals)),
      spread,
      change: Number(change.toFixed(inst.decimals)),
      changePercent: Number(changePercent.toFixed(2)),
      high24h: yahooHigh,
      low24h: yahooLow,
      volume: Number(meta.regularMarketVolume || 0),
      marketOpen: isMarketOpen,
      source: "Yahoo Finance",
      feedStatus: "LIVE_POLL",
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
      decimals: inst.decimals
    };
    quoteCache[inst.symbol] = quote;
    broadcastQuote(quote);
  } catch (err) {
    if (quoteCache[inst.symbol]) {
      quoteCache[inst.symbol] = {
        ...quoteCache[inst.symbol],
        feedStatus: "CACHED",
        error: err instanceof Error ? err.message : "Upstream quote error"
      };
    } else {
      quoteCache[inst.symbol] = {
        symbol: inst.symbol,
        name: inst.name,
        assetClass: inst.assetClass,
        price: 0,
        bid: 0,
        ask: 0,
        spread: 0,
        change: 0,
        changePercent: 0,
        high24h: 0,
        low24h: 0,
        volume: 0,
        marketOpen: false,
        source: "Unavailable",
        feedStatus: "DISCONNECTED",
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
        decimals: inst.decimals,
        error: err instanceof Error ? err.message : "Feed unavailable"
      };
    }
  }
}
async function refreshTraditionalFast() {
  if (yahooLoopInFlight) return;
  yahooLoopInFlight = true;
  try {
    const nonCrypto = INSTRUMENTS.filter((i) => i.assetClass !== "CRYPTO" && !i.swissquoteSymbol);
    await Promise.allSettled(nonCrypto.map((inst) => fetchYahooQuote(inst.symbol)));
  } finally {
    yahooLoopInFlight = false;
  }
}
async function refreshAllQuotes() {
  const nonCrypto = INSTRUMENTS.filter((i) => i.assetClass !== "CRYPTO");
  const pullAll = Promise.allSettled([
    fetchCryptoQuotes(),
    fetchSwissquoteQuotes(),
    ...nonCrypto.map((inst) => fetchYahooQuote(inst.symbol))
  ]);
  await Promise.race([
    pullAll,
    new Promise((resolve) => setTimeout(resolve, 6e3))
  ]);
  lastQuotesUpdateMs = Date.now();
  return INSTRUMENTS.map((i) => quoteCache[i.symbol]).filter(Boolean);
}
async function getQuotesForSymbols(symbols) {
  if (Object.keys(quoteCache).length === 0) {
    await refreshAllQuotes();
  } else if (Date.now() - lastQuotesUpdateMs >= 900) {
    if (!serverlessPollInFlight) {
      serverlessPollInFlight = Promise.allSettled([
        fetchSwissquoteQuotes(),
        fetchCryptoQuotesFast(),
        refreshTraditionalFast()
      ]).then(() => {
        lastQuotesUpdateMs = Date.now();
      }).finally(() => {
        serverlessPollInFlight = null;
      });
    }
    await serverlessPollInFlight;
  }
  if (!symbols || symbols.length === 0) {
    return INSTRUMENTS.map((i) => quoteCache[i.symbol]).filter(Boolean);
  }
  const missing = symbols.filter((s) => !quoteCache[s] || quoteCache[s].feedStatus === "DISCONNECTED");
  if (missing.length > 0) {
    await Promise.allSettled(missing.map((s) => fetchYahooQuote(s)));
  }
  return symbols.map((s) => quoteCache[s]).filter(Boolean);
}
function getCachedQuotesMap() {
  return { ...quoteCache };
}
function mapTimeframeToBinance(tf) {
  switch (tf) {
    case "1s":
    case "5s":
    case "15s":
    case "30s":
    case "1m":
      return { interval: "1m", sec: 60 };
    case "3m":
      return { interval: "3m", sec: 180 };
    case "5m":
      return { interval: "5m", sec: 300 };
    case "15m":
      return { interval: "15m", sec: 900 };
    case "30m":
    case "45m":
      return { interval: "30m", sec: 1800 };
    case "1h":
      return { interval: "1h", sec: 3600 };
    case "2h":
      return { interval: "2h", sec: 7200 };
    case "4h":
      return { interval: "4h", sec: 14400 };
    case "1D":
      return { interval: "1d", sec: 86400 };
    case "1W":
      return { interval: "1w", sec: 604800 };
    case "1M":
      return { interval: "1M", sec: 2592e3 };
  }
}
function mapTimeframeToYahoo(tf) {
  switch (tf) {
    case "1s":
    case "5s":
    case "15s":
    case "30s":
    case "1m":
      return { interval: "1m", range: "7d" };
    case "3m":
    case "5m":
      return { interval: "5m", range: "60d" };
    case "15m":
      return { interval: "15m", range: "60d" };
    case "30m":
    case "45m":
      return { interval: "30m", range: "60d" };
    case "1h":
    case "2h":
    case "4h":
      return { interval: "1h", range: "730d" };
    case "1D":
      return { interval: "1d", range: "max" };
    case "1W":
      return { interval: "1wk", range: "max" };
    case "1M":
      return { interval: "1mo", range: "max" };
  }
}
function resolveHistoricalYahooTimeframe(tf, targetEndSec) {
  const ageDays = (Date.now() / 1e3 - targetEndSec) / 86400;
  if (["1s", "5s", "15s", "30s", "1m"].includes(tf) && ageDays > 6) {
    return ageDays > 700 ? "1D" : "1h";
  }
  if (["3m", "5m", "15m", "30m", "45m"].includes(tf) && ageDays > 55) {
    return ageDays > 700 ? "1D" : "1h";
  }
  if (["1h", "2h", "4h"].includes(tf) && ageDays > 700) {
    return "1D";
  }
  return tf;
}
function aggregateBars(bars, tf) {
  const bucketSec = timeframeToSeconds(tf);
  if (bucketSec <= 3600 || bars.length === 0) return bars;
  const groups = /* @__PURE__ */ new Map();
  for (const b of bars) {
    const key = Math.floor(b.time / bucketSec) * bucketSec;
    const list = groups.get(key);
    if (list) list.push(b);
    else groups.set(key, [b]);
  }
  const out = [];
  for (const chunk of groups.values()) {
    out.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map((c) => c.high)),
      low: Math.min(...chunk.map((c) => c.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((acc, c) => acc + c.volume, 0)
    });
  }
  return out;
}
async function fetchDeeperYahooHistory(symbol, timeframe, beforeSec, limit, cacheKey, fallbackSource, fallbackFeedStatus) {
  const existingCached = historyCache[cacheKey];
  if (["1D", "1W", "1M"].includes(timeframe) || beforeSec <= 946684800 + 86400 * 7) {
    return {
      bars: [],
      source: fallbackSource,
      feedStatus: fallbackFeedStatus,
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
      effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
      hasMoreHistory: false
    };
  }
  const instYahoo = getInstrument(symbol);
  const ageAtCursorDays = (Date.now() / 1e3 - (beforeSec - 86400)) / 86400;
  let initialDeepTf = resolveHistoricalYahooTimeframe(timeframe, beforeSec - 86400);
  if (initialDeepTf === timeframe) {
    initialDeepTf = ageAtCursorDays > 680 ? "1D" : ["1h", "2h", "4h"].includes(timeframe) ? "1D" : "1h";
  }
  const candidateTfs = initialDeepTf === "1h" ? ["1h", "1D"] : [initialDeepTf];
  const minYahooIntraday1h = Math.floor(Date.now() / 1e3 - 725 * 86400);
  const period2 = Math.floor(beforeSec - 1);
  for (const deeperTf of candidateTfs) {
    try {
      const { interval: deepInterval } = mapTimeframeToYahoo(deeperTf);
      const period1 = deeperTf === "1h" ? Math.max(minYahooIntraday1h, period2 - 365 * 86400) : Math.max(946684800, period2 - 15 * 365 * 86400);
      if (period2 <= period1 + 86400) continue;
      const deeperUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instYahoo.yahooSymbol)}?interval=${deepInterval}&period1=${period1}&period2=${period2}`;
      const deepData = await fetchJsonWithTimeout(deeperUrl, 9e3);
      const deepResult = deepData?.chart?.result?.[0];
      const deepTs = deepResult?.timestamp || [];
      const deepQuote = deepResult?.indicators?.quote?.[0];
      if (!deepQuote || deepTs.length === 0) continue;
      const stableBasis = instYahoo.swissquoteSymbol ? futuresBasisCache[symbol]?.basis || 0 : 0;
      const deepBars = [];
      for (let i = 0; i < deepTs.length; i++) {
        const t = deepTs[i];
        if (t >= beforeSec) continue;
        const o = deepQuote.open?.[i];
        const h = deepQuote.high?.[i];
        const l = deepQuote.low?.[i];
        const c = deepQuote.close?.[i];
        const v = deepQuote.volume?.[i] ?? 0;
        if (o == null || h == null || l == null || c == null) continue;
        deepBars.push({
          time: t,
          open: Number((Number(o) + stableBasis).toFixed(instYahoo.decimals)),
          high: Number((Number(h) + stableBasis).toFixed(instYahoo.decimals)),
          low: Number((Number(l) + stableBasis).toFixed(instYahoo.decimals)),
          close: Number((Number(c) + stableBasis).toFixed(instYahoo.decimals)),
          volume: Number(v)
        });
      }
      if (deepBars.length > 0) {
        const mergedMap = /* @__PURE__ */ new Map();
        for (const b of [...deepBars, ...existingCached?.bars || []]) mergedMap.set(b.time, b);
        const combined = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);
        setBoundedHistoryCache(cacheKey, {
          bars: combined,
          source: existingCached?.source || fallbackSource,
          feedStatus: existingCached?.feedStatus || fallbackFeedStatus,
          fetchedAt: existingCached?.fetchedAt || Date.now(),
          cutoffIndex: existingCached?.cutoffIndex,
          effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe
        });
        const slicedDeep = deepBars.slice(-limit);
        return {
          bars: slicedDeep,
          source: `${fallbackSource} (${deeperTf})`,
          feedStatus: fallbackFeedStatus,
          lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
          effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
          hasMoreHistory: period1 > 946684800 + 86400 * 30
        };
      }
    } catch {
    }
  }
  return {
    bars: [],
    source: fallbackSource,
    feedStatus: fallbackFeedStatus,
    lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
    effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
    hasMoreHistory: false
  };
}
async function fetchChartHistory(symbol, timeframe, limit = 2500, endTimeSec, beforeSec) {
  const hasReplayTarget = typeof endTimeSec === "number" && Number.isFinite(endTimeSec) && endTimeSec > 0;
  const hasBeforeCursor = !hasReplayTarget && typeof beforeSec === "number" && Number.isFinite(beforeSec) && beforeSec > 0;
  const cacheKey = hasReplayTarget ? `${symbol}_${timeframe}_replay_${Math.floor(endTimeSec / 60)}` : `${symbol}_${timeframe}`;
  const cached = historyCache[cacheKey];
  const cacheMaxAge = hasReplayTarget ? 3e5 : 12e3;
  if (hasBeforeCursor && cached && cached.bars.length > 0) {
    const olderInCache = cached.bars.filter((b) => b.time < beforeSec);
    if (olderInCache.length > 0) {
      const slicedOlder = olderInCache.slice(-limit);
      return {
        bars: slicedOlder,
        source: cached.source,
        feedStatus: cached.feedStatus,
        lastUpdated: new Date(cached.fetchedAt).toISOString(),
        effectiveTimeframe: cached.effectiveTimeframe,
        hasMoreHistory: olderInCache.length > slicedOlder.length || Boolean(getInstrument(symbol).binanceSymbol) || !["1D", "1W", "1M"].includes(timeframe) && (olderInCache[0]?.time || beforeSec) > 946684800 + 86400 * 30
      };
    }
    if (!getInstrument(symbol).binanceSymbol) {
      return fetchDeeperYahooHistory(
        symbol,
        timeframe,
        beforeSec,
        limit,
        cacheKey,
        cached.source,
        cached.feedStatus
      );
    }
  }
  if (!hasBeforeCursor && cached && Date.now() - cached.fetchedAt < cacheMaxAge) {
    const sliced = hasReplayTarget ? cached.bars : cached.bars.slice(-limit);
    return {
      bars: sliced,
      source: cached.source,
      feedStatus: cached.feedStatus,
      lastUpdated: new Date(cached.fetchedAt).toISOString(),
      cutoffIndex: cached.cutoffIndex,
      effectiveTimeframe: cached.effectiveTimeframe,
      hasMoreHistory: hasReplayTarget ? false : cached.bars.length > sliced.length || Boolean(getInstrument(symbol).binanceSymbol) && sliced.length >= 1e3 || !getInstrument(symbol).binanceSymbol && !["1D", "1W", "1M"].includes(timeframe) && (sliced[0]?.time || Date.now() / 1e3) > 946684800 + 86400 * 30
    };
  }
  const inst = getInstrument(symbol);
  if (inst.binanceSymbol) {
    try {
      const { interval } = mapTimeframeToBinance(timeframe);
      const mapKline = (k) => ({
        time: Math.floor(Number(k[0]) / 1e3),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[5])
      });
      if (hasReplayTarget) {
        const half = Math.min(360, Math.max(120, Math.floor(limit / 2)));
        const targetMs = Math.floor(endTimeSec * 1e3);
        const [pastRaw, futureRaw] = await Promise.all([
          fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&endTime=${targetMs}&limit=${half}`,
            8e3
          ).catch(() => []),
          fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&startTime=${targetMs + 1}&limit=${half}`,
            8e3
          ).catch(() => [])
        ]);
        let pastBars = Array.isArray(pastRaw) ? pastRaw.map(mapKline) : [];
        let futureBars = Array.isArray(futureRaw) ? futureRaw.map(mapKline) : [];
        if (pastBars.length === 0 && futureBars.length > 0) {
          pastBars = futureBars.slice(0, Math.min(60, Math.floor(futureBars.length / 2)));
          futureBars = futureBars.slice(pastBars.length);
        }
        const mergedMap = /* @__PURE__ */ new Map();
        for (const b of [...pastBars, ...futureBars]) mergedMap.set(b.time, b);
        const bars = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);
        if (bars.length > 0) {
          const cutoffIndex = Math.max(15, Math.min(bars.length, pastBars.length || Math.floor(bars.length / 2)));
          setBoundedHistoryCache(cacheKey, {
            bars,
            source: "Binance Historical Replay",
            feedStatus: "LIVE_POLL",
            fetchedAt: Date.now(),
            cutoffIndex,
            effectiveTimeframe: timeframe
          });
          return {
            bars,
            source: "Binance Historical Replay",
            feedStatus: "LIVE_POLL",
            lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
            cutoffIndex,
            effectiveTimeframe: timeframe,
            hasMoreHistory: false
          };
        }
      } else {
        const targetBars = Math.max(200, Math.min(limit, 5e3));
        const maxPages = Math.min(5, Math.ceil(targetBars / 1e3));
        const collectedMap = /* @__PURE__ */ new Map();
        let cursorEndMs = hasBeforeCursor ? Math.floor(beforeSec * 1e3) - 1 : void 0;
        let lastPageWasFull = false;
        for (let page = 0; page < maxPages; page++) {
          const remaining = targetBars - collectedMap.size;
          if (remaining <= 0) break;
          const batchSize = Math.min(1e3, remaining);
          const endParam = cursorEndMs !== void 0 ? `&endTime=${cursorEndMs}` : "";
          const raw = await fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&limit=${batchSize}${endParam}`,
            8e3
          );
          if (!Array.isArray(raw) || raw.length === 0) {
            lastPageWasFull = false;
            break;
          }
          const pageBars = raw.map(mapKline).filter((b) => !hasBeforeCursor || b.time < beforeSec);
          for (const b of pageBars) collectedMap.set(b.time, b);
          lastPageWasFull = raw.length >= batchSize;
          const earliestMs = Number(raw[0]?.[0]);
          if (!Number.isFinite(earliestMs) || !lastPageWasFull) break;
          cursorEndMs = earliestMs - 1;
        }
        const bars = Array.from(collectedMap.values()).sort((a, b) => a.time - b.time);
        const feedStatus = Date.now() - lastWsHeartbeat < 15e3 ? "LIVE_WS" : "LIVE_POLL";
        if (bars.length > 0) {
          if (hasBeforeCursor && cached) {
            const combinedMap = /* @__PURE__ */ new Map();
            for (const b of [...bars, ...cached.bars]) combinedMap.set(b.time, b);
            const combined = Array.from(combinedMap.values()).sort((a, b) => a.time - b.time);
            setBoundedHistoryCache(cacheKey, {
              bars: combined,
              source: "Binance Spot",
              feedStatus,
              fetchedAt: cached.fetchedAt
            });
          } else if (!hasBeforeCursor) {
            setBoundedHistoryCache(cacheKey, { bars, source: "Binance Spot", feedStatus, fetchedAt: Date.now() });
          }
          return {
            bars,
            source: "Binance Spot",
            feedStatus,
            lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
            hasMoreHistory: lastPageWasFull
          };
        }
        if (hasBeforeCursor) {
          return {
            bars: [],
            source: "Binance Spot",
            feedStatus,
            lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
            hasMoreHistory: false
          };
        }
      }
    } catch {
    }
  }
  try {
    const effectiveTf = hasReplayTarget ? resolveHistoricalYahooTimeframe(timeframe, endTimeSec) : timeframe;
    const { interval, range } = mapTimeframeToYahoo(effectiveTf);
    let yahooUrl;
    if (hasReplayTarget) {
      const tfSec = timeframeToSeconds(effectiveTf);
      const nowSec = Math.floor(Date.now() / 1e3);
      const period1 = Math.max(946684800, Math.floor(endTimeSec - tfSec * 240));
      const period2 = Math.min(nowSec, Math.floor(endTimeSec + tfSec * 240));
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=${interval}&period1=${period1}&period2=${Math.max(period1 + tfSec * 10, period2)}`;
    } else {
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=${interval}&range=${range}`;
    }
    const data = await fetchJsonWithTimeout(yahooUrl, 9e3);
    const result = data?.chart?.result?.[0];
    const timestamps = result?.timestamp || [];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || timestamps.length === 0) {
      throw new Error("No historical candle bars returned for the selected date range");
    }
    let bars = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null) continue;
      bars.push({
        time: timestamps[i],
        open: Number(o),
        high: Number(h),
        low: Number(l),
        close: Number(c),
        volume: Number(v)
      });
    }
    if (effectiveTf === "2h" || effectiveTf === "4h") {
      bars = aggregateBars(bars, effectiveTf);
    }
    const tfSecForNorm = timeframeToSeconds(effectiveTf);
    if (tfSecForNorm <= 14400 && bars.length > 0) {
      const normalized = [];
      for (const b of bars) {
        const bucketTime = effectiveTf === "2h" || effectiveTf === "4h" ? b.time : getBarBucketTime(b.time, effectiveTf);
        const prev = normalized[normalized.length - 1];
        if (prev && prev.time === bucketTime) {
          prev.high = Math.max(prev.high, b.high);
          prev.low = Math.min(prev.low, b.low);
          prev.close = b.close;
          prev.volume += b.volume;
        } else if (!prev || bucketTime > prev.time) {
          normalized.push({ ...b, time: bucketTime });
        }
      }
      bars = normalized;
    }
    const deduped = [];
    let lastT = 0;
    for (const b of bars) {
      if (b.time > lastT) {
        deduped.push(b);
        lastT = b.time;
      }
    }
    let fullAligned = deduped;
    let sourceLabel = hasReplayTarget ? "Yahoo Historical Replay" : "Yahoo Finance";
    let feedStatus = "LIVE_POLL";
    const isRecentLive = !hasReplayTarget || Date.now() / 1e3 - endTimeSec < 86400 * 2;
    if (inst.swissquoteSymbol && isRecentLive && fullAligned.length > 0) {
      if (!quoteCache[symbol] || quoteCache[symbol].source !== "Swissquote Spot" || Date.now() - Date.parse(quoteCache[symbol].lastUpdated || "") > 3e3) {
        await fetchSwissquoteQuotes();
      }
      const spot = quoteCache[symbol];
      if (spot?.source === "Swissquote Spot" && spot.price > 0) {
        const metaFutures = Number(result?.meta?.regularMarketPrice);
        const refFutures = Number.isFinite(metaFutures) && metaFutures > 0 ? metaFutures : fullAligned[fullAligned.length - 1].close;
        const measuredBasis = spot.price - refFutures;
        const cachedBasis = futuresBasisCache[symbol];
        if (!cachedBasis || Date.now() - cachedBasis.updatedAt > 18e5 || Math.abs(measuredBasis - cachedBasis.basis) > Math.max(spot.price * 5e-3, 5)) {
          futuresBasisCache[symbol] = { basis: measuredBasis, updatedAt: Date.now() };
        }
        const stableBasis = futuresBasisCache[symbol].basis;
        fullAligned = fullAligned.map((b, idx) => {
          const isLast = idx === fullAligned.length - 1 && !hasReplayTarget;
          const o = b.open + stableBasis;
          const c = isLast ? spot.price : b.close + stableBasis;
          const h = Math.max(b.high + stableBasis, o, c);
          const l = Math.min(b.low + stableBasis, o, c);
          return {
            ...b,
            open: Number(o.toFixed(inst.decimals)),
            high: Number(h.toFixed(inst.decimals)),
            low: Number(l.toFixed(inst.decimals)),
            close: Number(c.toFixed(inst.decimals))
          };
        });
        sourceLabel = "Swissquote Spot";
        feedStatus = "LIVE_WS";
      }
    }
    let cutoffIndex;
    if (hasReplayTarget && fullAligned.length > 0) {
      const idx = fullAligned.findIndex((b) => b.time >= endTimeSec);
      cutoffIndex = idx === -1 ? fullAligned.length : Math.max(15, idx + 1);
    }
    setBoundedHistoryCache(cacheKey, {
      bars: fullAligned,
      source: sourceLabel,
      feedStatus,
      fetchedAt: Date.now(),
      cutoffIndex,
      effectiveTimeframe: effectiveTf
    });
    if (hasBeforeCursor) {
      const older = fullAligned.filter((b) => b.time < beforeSec);
      if (older.length === 0) {
        return fetchDeeperYahooHistory(
          symbol,
          timeframe,
          beforeSec,
          limit,
          cacheKey,
          sourceLabel,
          feedStatus
        );
      }
      const slicedOlder = older.slice(-limit);
      return {
        bars: slicedOlder,
        source: sourceLabel,
        feedStatus,
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
        effectiveTimeframe: effectiveTf,
        hasMoreHistory: older.length > slicedOlder.length || !["1D", "1W", "1M"].includes(timeframe) && (slicedOlder[0]?.time || beforeSec) > 946684800 + 86400 * 30
      };
    }
    const sliced = hasReplayTarget ? fullAligned : fullAligned.slice(-limit);
    return {
      bars: sliced,
      source: sourceLabel,
      feedStatus,
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
      cutoffIndex,
      effectiveTimeframe: effectiveTf,
      hasMoreHistory: hasReplayTarget ? false : fullAligned.length > sliced.length || !["1D", "1W", "1M"].includes(timeframe) && (sliced[0]?.time || Date.now() / 1e3) > 946684800 + 86400 * 30
    };
  } catch (err) {
    if (cached) {
      const sliced = hasBeforeCursor ? cached.bars.filter((b) => b.time < beforeSec).slice(-limit) : hasReplayTarget ? cached.bars : cached.bars.slice(-limit);
      return {
        bars: sliced,
        source: cached.source,
        feedStatus: "CACHED",
        lastUpdated: new Date(cached.fetchedAt).toISOString(),
        cutoffIndex: cached.cutoffIndex,
        effectiveTimeframe: cached.effectiveTimeframe,
        hasMoreHistory: !hasReplayTarget && cached.bars.length > sliced.length,
        error: err instanceof Error ? err.message : "Upstream history fetch failed"
      };
    }
    return {
      bars: [],
      source: "Unavailable",
      feedStatus: "DISCONNECTED",
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
      hasMoreHistory: false,
      error: err instanceof Error ? err.message : "Failed to fetch market history"
    };
  }
}

// server/store.ts
var import_node_crypto2 = __toESM(require("node:crypto"), 1);
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
var IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL_ENV);
var DATA_DIR = IS_SERVERLESS ? "/tmp/sbt-data" : import_node_path2.default.resolve(process.cwd(), "data");
var STORE_PATH = import_node_path2.default.join(DATA_DIR, "sbt-store.json");
var SESSION_SECRET = process.env.SESSION_SECRET || import_node_crypto2.default.randomBytes(32).toString("hex");
function getTierLimits(tier) {
  switch (tier) {
    case "FREE":
      return {
        maxIndicators: 3,
        maxWatchlists: 1,
        maxAlerts: 3,
        maxAiPerDay: 15,
        allowMultiLayout: false,
        allowAdvancedMacro: false,
        historicalBars: 1500
      };
    case "PRO":
      return {
        maxIndicators: 99,
        maxWatchlists: 10,
        maxAlerts: 50,
        maxAiPerDay: 150,
        allowMultiLayout: true,
        allowAdvancedMacro: true,
        historicalBars: 5e3
      };
    case "INSTITUTIONAL":
      return {
        maxIndicators: 999,
        maxWatchlists: 50,
        maxAlerts: 500,
        maxAiPerDay: 1e3,
        allowMultiLayout: true,
        allowAdvancedMacro: true,
        historicalBars: 1e4
      };
  }
}
function createDefaultWorkspace() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    watchlists: [
      {
        id: "wl_macro_core",
        name: "Institutional Macro Core",
        symbols: ["XAUUSD", "DXY", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "ETHUSD", "SOLUSD", "SPX500", "US10Y", "WTI"]
      },
      {
        id: "wl_crypto_247",
        name: "Crypto Spot 24/7",
        symbols: ["BTCUSD", "ETHUSD", "SOLUSD", "BNBUSD", "XRPUSD", "AVAXUSD", "ADAUSD", "DOGEUSD", "LINKUSD", "DOTUSD", "TONUSD", "SUIUSD", "LTCUSD", "NEARUSD", "TRXUSD", "UNIUSD", "PEPEUSD", "SHIBUSD"]
      },
      {
        id: "wl_idx_equities",
        name: "Global & IDX Equities",
        symbols: ["NVDA", "AAPL", "MSFT", "NAS100", "BBCA.JK", "BBRI.JK", "TLKM.JK"]
      }
    ],
    layouts: [
      {
        id: "layout_default",
        name: "Gold & Macro Dual View",
        grid: "1x1",
        panes: [
          {
            paneId: "pane_1",
            symbol: "XAUUSD",
            timeframe: "15m",
            chartType: "candlestick",
            indicators: [
              {
                instanceId: "ema_20_init",
                id: "EMA",
                name: "Exponential Moving Average (EMA)",
                category: "Trend",
                placement: "overlay",
                visible: true,
                color: "#2962FF",
                source: "close",
                lineWidth: 2,
                lineStyle: "solid",
                opacity: 1,
                params: { period: 20 }
              },
              {
                instanceId: "rsi_14_init",
                id: "RSI",
                name: "Relative Strength Index (RSI)",
                category: "Momentum",
                placement: "oscillator",
                visible: true,
                color: "#06B6D4",
                source: "close",
                lineWidth: 2,
                lineStyle: "solid",
                opacity: 1,
                params: { period: 14 }
              }
            ]
          }
        ],
        updatedAt: now
      }
    ],
    chartAppearance: { ...DEFAULT_CHART_APPEARANCE },
    drawings: [],
    positions: [
      {
        id: "pos_demo_1",
        symbol: "XAUUSD",
        side: "LONG",
        entryPrice: 2632.5,
        stopLoss: 2615,
        takeProfit: 2685,
        lotSize: 0.25,
        status: "OPEN",
        openedAt: new Date(Date.now() - 86400 * 1e3 * 2).toISOString(),
        notes: "Breakout above daily order block with falling US10Y real yields"
      },
      {
        id: "pos_demo_2",
        symbol: "EURUSD",
        side: "SHORT",
        entryPrice: 1.062,
        stopLoss: 1.067,
        takeProfit: 1.051,
        lotSize: 0.5,
        status: "CLOSED",
        closePrice: 1.0525,
        openedAt: new Date(Date.now() - 86400 * 1e3 * 5).toISOString(),
        closedAt: new Date(Date.now() - 86400 * 1e3 * 3).toISOString(),
        notes: "DXY impulse rejection at weekly supply zone"
      }
    ],
    alerts: [
      {
        id: "alert_demo_1",
        type: "PRICE",
        symbol: "XAUUSD",
        condition: "ABOVE",
        targetValue: 2700,
        message: "XAUUSD crossed institutional psychological $2,700 level",
        channels: ["web", "browser"],
        active: true,
        triggered: false,
        createdAt: now
      }
    ],
    notifications: [
      {
        id: "notif_welcome",
        title: "Surya Baffet Terminal Ready",
        body: "Live market adapters, Macro Radar RSS feeds, Economic Calendar (WIB), and Surya AI are connected.",
        severity: "info",
        createdAt: now,
        read: false
      }
    ],
    chatThreads: [
      {
        id: "thread_default",
        title: "Gold & USD Macro Outlook",
        messages: [],
        updatedAt: now
      }
    ],
    aiDailyUsage: { date: now.slice(0, 10), count: 0 },
    notificationSettings: {
      browserEnabled: true,
      emailEnabled: false,
      emailAddress: "",
      telegramEnabled: false,
      telegramChatId: ""
    },
    mt5Config: createDefaultMt5Config(),
    mt5Telemetry: createDefaultMt5Telemetry(),
    mt5Orders: []
  };
}
function createDefaultMt5Config() {
  return {
    enabled: false,
    mt5Login: "",
    secretHash: "",
    secretSalt: "",
    keyHint: "",
    symbolSuffix: "",
    magicNumber: 202605,
    slippagePoints: 30,
    executionMode: "BRIDGE_EA",
    metaApiAccountId: ""
  };
}
function createDefaultMt5Telemetry() {
  return {
    connected: false,
    lastHeartbeatAt: null,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim())
  };
}
function sanitizeMt5Config(cfg) {
  const c = cfg || createDefaultMt5Config();
  return {
    enabled: Boolean(c.enabled),
    mt5Login: c.mt5Login || "",
    hasKey: Boolean(c.secretHash && c.secretSalt),
    keyHint: c.keyHint || void 0,
    symbolSuffix: c.symbolSuffix || "",
    magicNumber: Number.isFinite(c.magicNumber) ? c.magicNumber : 202605,
    slippagePoints: Number.isFinite(c.slippagePoints) ? c.slippagePoints : 30,
    executionMode: c.executionMode === "METAAPI_CLOUD" ? "METAAPI_CLOUD" : "BRIDGE_EA",
    metaApiAccountId: c.metaApiAccountId || void 0
  };
}
var store = {
  users: {},
  workspaces: {
    guest: createDefaultWorkspace()
  }
};
function getCloudKvConfig() {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}
var KV_STORE_KEY = "sbt_store_v1";
var lastKvSyncAt = 0;
var lastKvWriteAt = 0;
var lastMt5BrowserActiveAt = 0;
var pendingKvSyncPromise = null;
var pendingKvWritePromise = null;
function markMt5BrowserActive() {
  const now = Date.now();
  lastMt5BrowserActiveAt = now;
  store.mt5BrowserActiveAt = Math.max(store.mt5BrowserActiveAt || 0, now);
}
function isMt5BrowserActive() {
  const activeAt = Math.max(lastMt5BrowserActiveAt, store.mt5BrowserActiveAt || 0);
  return Date.now() - activeAt <= 25e3;
}
function loadStore() {
  try {
    if (!import_node_fs2.default.existsSync(DATA_DIR)) {
      import_node_fs2.default.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (import_node_fs2.default.existsSync(STORE_PATH)) {
      const raw = import_node_fs2.default.readFileSync(STORE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        store = {
          users: parsed.users || {},
          workspaces: parsed.workspaces || { guest: createDefaultWorkspace() },
          mt5BrowserActiveAt: typeof parsed.mt5BrowserActiveAt === "number" ? parsed.mt5BrowserActiveAt : 0
        };
      }
    }
    if (!store.workspaces.guest) {
      store.workspaces.guest = createDefaultWorkspace();
    }
  } catch (err) {
    console.error("[Store] Failed to load sbt-store.json, using fresh workspace:", err);
  }
}
function mt5OrderStatusRank(status) {
  if (status === "EXECUTED" || status === "FAILED") return 3;
  if (status === "SENT") return 2;
  return 1;
}
function mergeMt5OrdersUnion(localOrders = [], remoteOrders = []) {
  const byId = /* @__PURE__ */ new Map();
  for (const ord of [...remoteOrders, ...localOrders]) {
    if (!ord || !ord.id) continue;
    const prev = byId.get(ord.id);
    if (!prev) {
      byId.set(ord.id, ord);
      continue;
    }
    const prevRank = mt5OrderStatusRank(prev.status);
    const nextRank = mt5OrderStatusRank(ord.status);
    if (nextRank > prevRank) {
      byId.set(ord.id, ord);
    } else if (nextRank === prevRank && String(ord.updatedAt || "") >= String(prev.updatedAt || "")) {
      byId.set(ord.id, ord);
    }
  }
  return Array.from(byId.values()).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 150);
}
function mergeRemoteIntoLocalStore(parsed) {
  if (!parsed || typeof parsed !== "object") return;
  const nextWorkspaces = { ...store.workspaces };
  for (const [uid, remoteWs] of Object.entries(parsed.workspaces || {})) {
    const localWs = nextWorkspaces[uid];
    if (!localWs) {
      nextWorkspaces[uid] = remoteWs;
      continue;
    }
    const localHb = localWs.mt5Telemetry?.lastHeartbeatAt ? Date.parse(localWs.mt5Telemetry.lastHeartbeatAt) : 0;
    const remoteHb = remoteWs.mt5Telemetry?.lastHeartbeatAt ? Date.parse(remoteWs.mt5Telemetry.lastHeartbeatAt) : 0;
    const localCfgAt = String(localWs.mt5Config?.updatedAt || "");
    const remoteCfgAt = String(remoteWs.mt5Config?.updatedAt || "");
    const nextMt5Config = localCfgAt > remoteCfgAt ? localWs.mt5Config : remoteCfgAt > localCfgAt ? remoteWs.mt5Config : localWs.mt5Config?.secretHash ? localWs.mt5Config : remoteWs.mt5Config;
    nextWorkspaces[uid] = {
      ...remoteWs,
      ...localWs,
      positions: Array.isArray(localWs.positions) && localWs.positions.length >= (remoteWs.positions?.length || 0) ? localWs.positions : remoteWs.positions,
      mt5Config: nextMt5Config,
      mt5Telemetry: localHb >= remoteHb ? localWs.mt5Telemetry : remoteWs.mt5Telemetry,
      mt5Orders: mergeMt5OrdersUnion(localWs.mt5Orders, remoteWs.mt5Orders)
    };
  }
  const mergedBrowserActiveAt = Math.max(
    lastMt5BrowserActiveAt,
    store.mt5BrowserActiveAt || 0,
    typeof parsed.mt5BrowserActiveAt === "number" ? parsed.mt5BrowserActiveAt : 0
  );
  lastMt5BrowserActiveAt = mergedBrowserActiveAt;
  store = {
    users: { ...store.users, ...parsed.users || {} },
    workspaces: nextWorkspaces,
    mt5BrowserActiveAt: mergedBrowserActiveAt
  };
  if (!store.workspaces.guest) {
    store.workspaces.guest = createDefaultWorkspace();
  }
}
async function fetchStoreSnapshotFromCloudKv(kv) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3e3);
  try {
    const res = await fetch(kv.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${kv.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(["GET", KV_STORE_KEY]),
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.result || typeof data.result !== "string") return null;
    return JSON.parse(data.result);
  } finally {
    clearTimeout(timer);
  }
}
async function syncStoreFromCloudKv(options = false) {
  const kv = getCloudKvConfig();
  if (!kv) return;
  const force = typeof options === "boolean" ? options : Boolean(options.force);
  const customMin = typeof options === "object" ? options.minIntervalMs : void 0;
  const now = Date.now();
  const minIntervalMs = force ? 0 : typeof customMin === "number" ? customMin : isMt5BrowserActive() ? 150 : 4e3;
  if (now - lastKvSyncAt < minIntervalMs) return;
  if (pendingKvSyncPromise) {
    await pendingKvSyncPromise;
    return;
  }
  pendingKvSyncPromise = (async () => {
    try {
      const parsed = await fetchStoreSnapshotFromCloudKv(kv);
      lastKvSyncAt = Date.now();
      if (parsed) {
        mergeRemoteIntoLocalStore(parsed);
      }
    } catch {
    } finally {
      pendingKvSyncPromise = null;
    }
  })();
  await pendingKvSyncPromise;
}
async function saveStoreToCloudKv(force = false) {
  const kv = getCloudKvConfig();
  if (!kv) return;
  const now = Date.now();
  const minWriteMs = force ? 0 : isMt5BrowserActive() ? 900 : 2e4;
  if (now - lastKvWriteAt < minWriteMs) return;
  if (pendingKvWritePromise) {
    if (!force) return;
    await pendingKvWritePromise;
  }
  pendingKvWritePromise = (async () => {
    try {
      const remote = await fetchStoreSnapshotFromCloudKv(kv).catch(() => null);
      if (remote) {
        mergeRemoteIntoLocalStore(remote);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3e3);
      const res = await fetch(kv.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["SET", KV_STORE_KEY, JSON.stringify(store)]),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (res.ok) {
        lastKvWriteAt = Date.now();
        lastKvSyncAt = lastKvWriteAt;
      }
    } catch {
    } finally {
      pendingKvWritePromise = null;
    }
  })();
  await pendingKvWritePromise;
}
function saveStore() {
  try {
    if (!import_node_fs2.default.existsSync(DATA_DIR)) {
      import_node_fs2.default.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    import_node_fs2.default.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf8");
    import_node_fs2.default.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error("[Store] Failed to persist sbt-store.json:", err);
  }
}
async function saveStoreAsync(options) {
  saveStore();
  if (!options?.skipKv) {
    await saveStoreToCloudKv(Boolean(options?.forceKv));
  }
}
loadStore();
function hashPassword(password, salt) {
  const usedSalt = salt || import_node_crypto2.default.randomBytes(16).toString("hex");
  const hash = import_node_crypto2.default.scryptSync(password, usedSalt, 64).toString("hex");
  return { hash, salt: usedSalt };
}
function verifyPassword(password, hash, salt) {
  const derived = import_node_crypto2.default.scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(derived, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length) return false;
  return import_node_crypto2.default.timingSafeEqual(a, b);
}
function sanitizeUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    tier: u.tier,
    timezone: u.timezone,
    avatarUrl: u.avatarUrl,
    provider: u.provider || "google",
    createdAt: u.createdAt
  };
}
function upsertGoogleUser(profile) {
  const existing = store.users[profile.id];
  if (existing) {
    existing.email = profile.email;
    if (profile.name) existing.name = profile.name;
    if (profile.avatarUrl) existing.avatarUrl = profile.avatarUrl;
    existing.provider = "google";
    saveStore();
    return sanitizeUser(existing);
  }
  const newUser = {
    id: profile.id,
    email: profile.email,
    name: profile.name || profile.email.split("@")[0],
    tier: "PRO",
    timezone: "Asia/Jakarta",
    avatarUrl: profile.avatarUrl,
    provider: "google",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    passwordHash: "",
    passwordSalt: ""
  };
  store.users[profile.id] = newUser;
  if (!store.workspaces[profile.id]) {
    store.workspaces[profile.id] = createDefaultWorkspace();
  }
  saveStore();
  return sanitizeUser(newUser);
}
function getUserById(userId) {
  if (userId === "guest") {
    return {
      id: "guest",
      email: "desk@suryabaffet.terminal",
      name: "Surya Desk",
      tier: "INSTITUTIONAL",
      timezone: "Asia/Jakarta",
      provider: "guest",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const u = store.users[userId];
  return u ? sanitizeUser(u) : null;
}
function updateUserAccount(userId, updates) {
  if (userId === "guest") {
    return {
      id: "guest",
      email: "desk@suryabaffet.terminal",
      name: updates.name || "Institutional Desk (Guest)",
      tier: updates.tier || "INSTITUTIONAL",
      timezone: updates.timezone || "Asia/Jakarta",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const u = store.users[userId];
  if (!u) throw new Error("User not found.");
  if (updates.name) u.name = updates.name.trim();
  if (updates.tier) u.tier = updates.tier;
  if (updates.timezone) u.timezone = updates.timezone;
  saveStore();
  return sanitizeUser(u);
}
function getWorkspace(userId) {
  let dirty = false;
  if (!store.workspaces[userId]) {
    store.workspaces[userId] = createDefaultWorkspace();
    dirty = true;
  } else {
    const ws = store.workspaces[userId];
    if (!ws.chartAppearance) {
      ws.chartAppearance = { ...DEFAULT_CHART_APPEARANCE };
      dirty = true;
    }
    if (!ws.mt5Config) {
      ws.mt5Config = createDefaultMt5Config();
      dirty = true;
    }
    if (!ws.mt5Telemetry) {
      ws.mt5Telemetry = createDefaultMt5Telemetry();
      dirty = true;
    }
    if (!Array.isArray(ws.mt5Orders)) {
      ws.mt5Orders = [];
      dirty = true;
    }
  }
  if (dirty) {
    saveStore();
  }
  return store.workspaces[userId];
}
var verifiedMt5CredentialCache = /* @__PURE__ */ new Map();
function buildMt5CredCacheDigest(uid, mt5Login, secretHash, secretSalt, rawKey) {
  return import_node_crypto2.default.createHmac("sha256", secretSalt).update(`${uid}:${mt5Login}:${secretHash}:${rawKey}`).digest("hex");
}
function clearMt5CredentialCache() {
  verifiedMt5CredentialCache.clear();
}
function findWorkspaceByMt5Credentials(mt5Login, mt5Key) {
  const cleanLogin = mt5Login.trim();
  const cleanKey = mt5Key.trim();
  if (!cleanLogin || !cleanKey) return null;
  const entries = Object.entries(store.workspaces).sort(
    ([, a], [, b]) => String(b.mt5Config?.updatedAt || "").localeCompare(String(a.mt5Config?.updatedAt || ""))
  );
  const now = Date.now();
  const matches = [];
  for (const [uid, ws] of entries) {
    const cfg = ws.mt5Config;
    if (!cfg || !cfg.enabled || !cfg.secretHash || !cfg.secretSalt) continue;
    if (cfg.mt5Login !== cleanLogin) continue;
    const digest = buildMt5CredCacheDigest(uid, cleanLogin, cfg.secretHash, cfg.secretSalt, cleanKey);
    const cachedUntil = verifiedMt5CredentialCache.get(digest);
    const verified = Boolean(cachedUntil && cachedUntil > now) || verifyPassword(cleanKey, cfg.secretHash, cfg.secretSalt);
    if (verified) {
      if (!cachedUntil || cachedUntil <= now) {
        if (verifiedMt5CredentialCache.size > 200) {
          verifiedMt5CredentialCache.clear();
        }
        verifiedMt5CredentialCache.set(digest, now + 10 * 6e4);
      }
      const hasPending = Array.isArray(ws.mt5Orders) && ws.mt5Orders.some((o) => o.status === "PENDING");
      matches.push({ uid, workspace: ws, hasPending, updatedAt: String(cfg.updatedAt || "") });
    }
  }
  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    if (a.hasPending !== b.hasPending) return a.hasPending ? -1 : 1;
    const aIsGuest = a.uid === "guest";
    const bIsGuest = b.uid === "guest";
    if (aIsGuest !== bIsGuest) return aIsGuest ? 1 : -1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  return { uid: matches[0].uid, workspace: matches[0].workspace };
}

// server/mt5.ts
var MT5_LOGIN_RE = /^[0-9A-Za-z_-]{3,32}$/;
function isValidMt5Login(login) {
  return MT5_LOGIN_RE.test(login.trim());
}
function maskMt5KeyHint(rawKey) {
  const trimmed = rawKey.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "\u2022\u2022\u2022\u2022";
  return `\u2022\u2022\u2022\u2022${trimmed.slice(-4)}`;
}
function resolveBrokerSymbol(baseSymbol, suffix = "") {
  const clean = baseSymbol.trim().replace(/\.JK$/i, "");
  const cleanSuffix = suffix.trim().slice(0, 16);
  if (!cleanSuffix) return clean;
  if (clean.endsWith(cleanSuffix)) return clean;
  return `${clean}${cleanSuffix}`;
}
function generateMql5BridgeEa(options) {
  const baseUrl = options.originUrl.replace(/\/+$/, "");
  const login = (options.mt5Login || "").replace(/"/g, "").trim();
  const suffix = (options.symbolSuffix || "").replace(/"/g, "").trim();
  const magic = Number.isFinite(options.magicNumber) ? Math.trunc(Number(options.magicNumber)) : 202605;
  const slippage = Number.isFinite(options.slippagePoints) ? Math.max(1, Math.trunc(Number(options.slippagePoints))) : 30;
  return `//+------------------------------------------------------------------+
//|                                          SBT_MT5_AutoBridge.mq5  |
//|         Surya Baffet Terminal <-> MetaTrader 5 Auto-Sync Bridge  |
//+------------------------------------------------------------------+
#property strict
#property version   "1.06"

input string InpBridgeBaseUrl = "${baseUrl}";
input string InpMt5Login      = "${login}";
input string InpMt5Key        = ""; // Masukkan Kata Kunci MT5 yang sama dengan di Web
input string InpSymbolSuffix  = "${suffix}";
input long   InpMagicNumber   = ${magic};
input int    InpSlippagePts   = ${slippage};
input int    InpPollMs        = 250; // Interval polling ultra-cepat (ms)

datetime g_lastHeartbeat = 0;
int      g_pollMs        = 250;
bool     g_isPolling     = false;

string EscapeJson(string s)
{
   StringReplace(s, "\\\\", "\\\\\\\\");
   StringReplace(s, "\\"", "\\\\\\"");
   StringReplace(s, "\\r", " ");
   StringReplace(s, "\\n", " ");
   return s;
}

string ExtractJsonString(const string &json, const string key)
{
   string needle = "\\"" + key + "\\":";
   int pos = StringFind(json, needle);
   if(pos < 0) return "";
   int i = pos + StringLen(needle);
   int len = StringLen(json);
   while(i < len && (StringGetCharacter(json, i) == ' ' || StringGetCharacter(json, i) == '\\t')) i++;
   if(i >= len) return "";
   if(StringGetCharacter(json, i) != '"')
   {
      int endPos = i;
      while(endPos < len)
      {
         ushort ch = StringGetCharacter(json, endPos);
         if(ch == ',' || ch == '}' || ch == ']' || ch == ' ') break;
         endPos++;
      }
      return StringSubstr(json, i, endPos - i);
   }
   i++;
   int endPos = i;
   while(endPos < len)
   {
      ushort ch = StringGetCharacter(json, endPos);
      if(ch == '"' && (endPos == i || StringGetCharacter(json, endPos - 1) != '\\\\')) break;
      endPos++;
   }
   return StringSubstr(json, i, endPos - i);
}

double ExtractJsonDouble(const string &json, const string key)
{
   string val = ExtractJsonString(json, key);
   if(val == "" || val == "null") return 0.0;
   return StringToDouble(val);
}

bool ExtractJsonBool(const string &json, const string key)
{
   string val = ExtractJsonString(json, key);
   return (val == "true" || val == "1");
}

bool TrySelectBrokerCandidate(string token)
{
   if(token == "") return false;
   if(SymbolSelect(token, true)) return true;
   if(InpSymbolSuffix != "" && SymbolSelect(token + InpSymbolSuffix, true)) return true;
   int total = SymbolsTotal(false);
   for(int i = 0; i < total; i++)
   {
      string cand = SymbolName(i, false);
      if(StringFind(cand, token) == 0 && SymbolSelect(cand, true))
         return true;
   }
   for(int i = 0; i < total; i++)
   {
      string cand = SymbolName(i, false);
      if(StringFind(cand, token) >= 0 && SymbolSelect(cand, true))
         return true;
   }
   return false;
}

string FindMatchingSymbolName(string token)
{
   if(SymbolSelect(token, true)) return token;
   if(InpSymbolSuffix != "" && SymbolSelect(token + InpSymbolSuffix, true)) return token + InpSymbolSuffix;
   int total = SymbolsTotal(false);
   for(int i = 0; i < total; i++)
   {
      string cand = SymbolName(i, false);
      if(StringFind(cand, token) == 0 && SymbolSelect(cand, true))
         return cand;
   }
   for(int i = 0; i < total; i++)
   {
      string cand = SymbolName(i, false);
      if(StringFind(cand, token) >= 0 && SymbolSelect(cand, true))
         return cand;
   }
   return "";
}

string ResolveBrokerSymbol(string baseSym)
{
   string found = FindMatchingSymbolName(baseSym);
   if(found != "") return found;

   if(baseSym == "XAUUSD")
   {
      found = FindMatchingSymbolName("GOLD");
      if(found != "") return found;
   }
   else if(baseSym == "SPX500")
   {
      string aliases[3] = {"US500", "SP500", "USA500"};
      for(int k = 0; k < 3; k++)
      {
         found = FindMatchingSymbolName(aliases[k]);
         if(found != "") return found;
      }
   }
   else if(baseSym == "NAS100")
   {
      string aliases[3] = {"USTEC", "US100", "NDX"};
      for(int k = 0; k < 3; k++)
      {
         found = FindMatchingSymbolName(aliases[k]);
         if(found != "") return found;
      }
   }
   else if(baseSym == "WTI")
   {
      string aliases[2] = {"USOIL", "XTIUSD"};
      for(int k = 0; k < 2; k++)
      {
         found = FindMatchingSymbolName(aliases[k]);
         if(found != "") return found;
      }
   }
   return baseSym;
}

double GetLiveOrderPrice(string sym, bool isBuy)
{
   MqlTick tick;
   ZeroMemory(tick);
   if(SymbolInfoTick(sym, tick))
   {
      double px = isBuy ? tick.ask : tick.bid;
      if(px > 0) return px;
   }
   double fallback = SymbolInfoDouble(sym, isBuy ? SYMBOL_ASK : SYMBOL_BID);
   if(fallback > 0) return fallback;
   Sleep(80);
   if(SymbolInfoTick(sym, tick))
   {
      double px2 = isBuy ? tick.ask : tick.bid;
      if(px2 > 0) return px2;
   }
   return SymbolInfoDouble(sym, isBuy ? SYMBOL_ASK : SYMBOL_BID);
}

double NormalizeBrokerVolume(string sym, double reqVol)
{
   double minVol  = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN);
   double maxVol  = SymbolInfoDouble(sym, SYMBOL_VOLUME_MAX);
   double stepVol = SymbolInfoDouble(sym, SYMBOL_VOLUME_STEP);
   if(minVol <= 0) minVol = 0.01;
   if(maxVol <= 0) maxVol = 100.0;
   if(stepVol <= 0) stepVol = 0.01;

   double v = MathMax(minVol, MathMin(maxVol, reqVol));
   v = MathFloor((v + stepVol * 0.5) / stepVol) * stepVol;
   v = MathMax(minVol, MathMin(maxVol, v));

   int volDigits = 2;
   if(stepVol >= 1.0) volDigits = 0;
   else if(stepVol >= 0.1) volDigits = 1;
   else if(stepVol >= 0.01) volDigits = 2;
   else volDigits = 3;
   return NormalizeDouble(v, volDigits);
}

ENUM_ORDER_TYPE_FILLING ResolveFillingMode(string sym)
{
   long filling = SymbolInfoInteger(sym, SYMBOL_FILLING_MODE);
   if((filling & SYMBOL_FILLING_IOC) == SYMBOL_FILLING_IOC) return ORDER_FILLING_IOC;
   if((filling & SYMBOL_FILLING_FOK) == SYMBOL_FILLING_FOK) return ORDER_FILLING_FOK;
   return ORDER_FILLING_RETURN;
}

bool IsTradeRetcodeSuccess(uint retcode)
{
   return (retcode == TRADE_RETCODE_DONE || retcode == TRADE_RETCODE_PLACED || retcode == TRADE_RETCODE_DONE_PARTIAL);
}

bool WaitForTradeServerConnection(int maxWaitSteps)
{
   if(TerminalInfoInteger(TERMINAL_CONNECTED)) return true;
   for(int w = 0; w < maxWaitSteps; w++)
   {
      Sleep(350);
      if(TerminalInfoInteger(TERMINAL_CONNECTED)) return true;
   }
   return (TerminalInfoInteger(TERMINAL_CONNECTED) != 0);
}

bool SendOrderWithFillingRetry(MqlTradeRequest &req, MqlTradeResult &res)
{
   ENUM_ORDER_TYPE_FILLING primary = ResolveFillingMode(req.symbol);
   req.type_filling = primary;

   for(int connTry = 0; connTry < 3; connTry++)
   {
      ZeroMemory(res);
      if(OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode))
         return true;

      if(res.retcode == 10030 || res.retcode == TRADE_RETCODE_INVALID_FILL)
      {
         ENUM_ORDER_TYPE_FILLING fallbacks[3] = { ORDER_FILLING_IOC, ORDER_FILLING_FOK, ORDER_FILLING_RETURN };
         for(int i = 0; i < 3; i++)
         {
            if(fallbacks[i] == primary) continue;
            req.type_filling = fallbacks[i];
            ZeroMemory(res);
            if(OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode))
               return true;
            if(res.retcode != 10030 && res.retcode != TRADE_RETCODE_INVALID_FILL)
               break;
         }
         req.type_filling = primary;
      }

      // Safe retry ONLY for 10031 (TRADE_RETCODE_CONNECTION): server never received/accepted order
      if((res.retcode == 10031 || res.retcode == TRADE_RETCODE_CONNECTION) && connTry < 2)
      {
         PrintFormat("[SBT Bridge] Retcode 10031 on %s \u2014 retry %d/2 after waiting for MT5 broker connection", req.symbol, connTry + 1);
         WaitForTradeServerConnection(1);
         Sleep(400);
         continue;
      }
      break;
   }
   return false;
}

ulong FindOpenTicketByTag(string positionId, string brokerSymbol)
{
   string expectedComment = StringSubstr("SBT:" + positionId, 0, 31);
   int total = PositionsTotal();
   // First pass: exact SBT positionId tag match
   for(int i = total - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_COMMENT) == expectedComment)
         return ticket;
   }
   // Second pass fallback: matching MagicNumber + symbol
   for(int i = total - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      long magic = PositionGetInteger(POSITION_MAGIC);
      if(magic == InpMagicNumber && PositionGetString(POSITION_SYMBOL) == brokerSymbol)
         return ticket;
   }
   return 0;
}

bool PostJson(const string path, const string payload, string &responseText)
{
   string url = InpBridgeBaseUrl + path;
   string headers =
      "Content-Type: application/json\\r\\n" +
      "X-MT5-Login: " + InpMt5Login + "\\r\\n" +
      "X-MT5-Key: " + InpMt5Key + "\\r\\n";

   char post[];
   char result[];
   string resHeaders = "";
   int bytes = StringToCharArray(payload, post, 0, WHOLE_ARRAY, CP_UTF8);
   if(bytes > 0) ArrayResize(post, bytes - 1);

   ResetLastError();
   int status = WebRequest("POST", url, headers, 5000, post, result, resHeaders);
   if(status < 200 || status >= 300)
   {
      int err = GetLastError();
      PrintFormat("[SBT Bridge] HTTP %d on %s (MT5 err=%d)", status, path, err);
      return false;
   }
   responseText = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   return true;
}

string BuildOpenPositionsJson()
{
   int total = PositionsTotal();
   int cap = MathMin(total, 40);
   string arr = "[";
   int written = 0;

   for(int i = 0; i < cap; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      string posSym  = PositionGetString(POSITION_SYMBOL);
      long   posType = PositionGetInteger(POSITION_TYPE);
      double vol     = PositionGetDouble(POSITION_VOLUME);
      double openPx  = PositionGetDouble(POSITION_PRICE_OPEN);
      double curPx   = PositionGetDouble(POSITION_PRICE_CURRENT);
      double sl      = PositionGetDouble(POSITION_SL);
      double tp      = PositionGetDouble(POSITION_TP);
      double profit  = PositionGetDouble(POSITION_PROFIT);
      double swap    = PositionGetDouble(POSITION_SWAP);
      string opened  = TimeToString((datetime)PositionGetInteger(POSITION_TIME), TIME_DATE|TIME_SECONDS);
      string cmt     = PositionGetString(POSITION_COMMENT);
      int    digits  = (int)SymbolInfoInteger(posSym, SYMBOL_DIGITS);
      if(digits < 0 || digits > 8) digits = 5;

      if(written > 0) arr += ",";
      arr += StringFormat(
         "{\\"ticket\\":%I64u,\\"symbol\\":\\"%s\\",\\"side\\":\\"%s\\",\\"volume\\":%.2f,\\"openPrice\\":%s,\\"currentPrice\\":%s,\\"stopLoss\\":%s,\\"takeProfit\\":%s,\\"profit\\":%.2f,\\"swap\\":%.2f,\\"openedAt\\":\\"%s\\",\\"comment\\":\\"%s\\"}",
         ticket,
         EscapeJson(posSym),
         (posType == POSITION_TYPE_BUY) ? "LONG" : "SHORT",
         vol,
         DoubleToString(openPx, digits),
         DoubleToString(curPx, digits),
         DoubleToString(sl, digits),
         DoubleToString(tp, digits),
         profit,
         swap,
         EscapeJson(opened),
         EscapeJson(cmt)
      );
      written++;
   }

   arr += "]";
   return arr;
}

string BuildTelemetryJson()
{
   string positionsJson = BuildOpenPositionsJson();
   return StringFormat(
      "{\\"brokerServer\\":\\"%s\\",\\"accountName\\":\\"%s\\",\\"currency\\":\\"%s\\",\\"balance\\":%.2f,\\"equity\\":%.2f,\\"floatingProfit\\":%.2f,\\"margin\\":%.2f,\\"marginFree\\":%.2f,\\"marginLevel\\":%.2f,\\"openPositionsCount\\":%d,\\"terminalVersion\\":\\"%d\\",\\"positions\\":%s}",
      EscapeJson(AccountInfoString(ACCOUNT_SERVER)),
      EscapeJson(AccountInfoString(ACCOUNT_NAME)),
      EscapeJson(AccountInfoString(ACCOUNT_CURRENCY)),
      AccountInfoDouble(ACCOUNT_BALANCE),
      AccountInfoDouble(ACCOUNT_EQUITY),
      AccountInfoDouble(ACCOUNT_PROFIT),
      AccountInfoDouble(ACCOUNT_MARGIN),
      AccountInfoDouble(ACCOUNT_MARGIN_FREE),
      AccountInfoDouble(ACCOUNT_MARGIN_LEVEL),
      PositionsTotal(),
      TerminalInfoInteger(TERMINAL_BUILD),
      positionsJson
   );
}

void SendHeartbeat()
{
   string resp = "";
   PostJson("/api/mt5/bridge/heartbeat", BuildTelemetryJson(), resp);
}

void AckOrder(string orderId, bool ok, ulong ticket, double execPrice, string msg)
{
   string payload = StringFormat(
      "{\\"orderId\\":\\"%s\\",\\"executed\\":%s,\\"mt5Ticket\\":%I64u,\\"executedPrice\\":%.6f,\\"brokerMessage\\":\\"%s\\"}",
      EscapeJson(orderId),
      ok ? "true" : "false",
      ticket,
      execPrice,
      EscapeJson(msg)
   );
   string resp = "";
   for(int attempt = 0; attempt < 2; attempt++)
   {
      if(PostJson("/api/mt5/bridge/ack", payload, resp)) return;
      Sleep(120);
   }
}

void ExecuteSingleOrderJson(const string &orderJson)
{
   string orderId    = ExtractJsonString(orderJson, "id");
   string positionId = ExtractJsonString(orderJson, "positionId");
   string action     = ExtractJsonString(orderJson, "action");
   string rawSym     = ExtractJsonString(orderJson, "symbol");
   string side       = ExtractJsonString(orderJson, "side");
   double lots       = ExtractJsonDouble(orderJson, "lotSize");
   double webEntry   = ExtractJsonDouble(orderJson, "entryPrice");
   double sl         = ExtractJsonDouble(orderJson, "stopLoss");
   double tp         = ExtractJsonDouble(orderJson, "takeProfit");
   ulong  reqTicket  = (ulong)StringToInteger(ExtractJsonString(orderJson, "mt5Ticket"));

   if(orderId == "" || rawSym == "") return;

   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      string errMsg = "Algo Trading NONAKTIF di MT5! Aktifkan tombol Algo Trading.";
      PrintFormat("[SBT Bridge] %s (%s %s)", errMsg, action, rawSym);
      Alert("SBT_MT5_AutoBridge: " + errMsg);
      AckOrder(orderId, false, 0, 0.0, errMsg);
      return;
   }

   if(!WaitForTradeServerConnection(2))
   {
      string errMsg = "MT5 Retcode 10031 Request rejected due to absence of network connection (Terminal MT5 terputus dari server broker \u2014 cek koneksi kbps kanan bawah MT5 & internet/VPS).";
      PrintFormat("[SBT Bridge] %s (%s %s)", errMsg, action, rawSym);
      AckOrder(orderId, false, 0, 0.0, errMsg);
      return;
   }

   string sym = ResolveBrokerSymbol(rawSym);
   if(!SymbolSelect(sym, true))
   {
      string errMsg = "Simbol tidak ditemukan di Market Watch MT5: " + sym;
      PrintFormat("[SBT Bridge] %s", errMsg);
      AckOrder(orderId, false, 0, 0.0, errMsg);
      return;
   }

   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   if(digits <= 0) digits = 2;

   double normSl = sl > 0 ? NormalizeDouble(sl, digits) : 0.0;
   double normTp = tp > 0 ? NormalizeDouble(tp, digits) : 0.0;

   if(action == "OPEN")
   {
      bool isBuy = (side == "LONG");
      double mktPrice = GetLiveOrderPrice(sym, isBuy);
      double refClose = GetLiveOrderPrice(sym, !isBuy);
      if(mktPrice <= 0)
      {
         string errMsg = "Harga pasar MT5 belum tersedia untuk " + sym;
         PrintFormat("[SBT Bridge] %s", errMsg);
         AckOrder(orderId, false, 0, 0.0, errMsg);
         return;
      }

      double point = SymbolInfoDouble(sym, SYMBOL_POINT);
      if(point <= 0) point = MathPow(10.0, -digits);
      int stopsLvl = (int)SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
      double minDist = (double)MathMax(stopsLvl + 3, 10) * point;
      double guardRef = refClose > 0 ? refClose : mktPrice;

      // Auto-shift SL/TP by original web risk distance if web feed price differs from broker quote
      if(isBuy)
      {
         if(normSl > 0 && normSl >= guardRef - minDist)
         {
            double dist = (webEntry > sl && sl > 0) ? MathMax(webEntry - sl, minDist) : minDist;
            normSl = NormalizeDouble(guardRef - dist, digits);
         }
         if(normTp > 0 && normTp <= guardRef + minDist)
         {
            double dist = (tp > webEntry && tp > 0) ? MathMax(tp - webEntry, minDist) : minDist;
            normTp = NormalizeDouble(guardRef + dist, digits);
         }
      }
      else
      {
         if(normSl > 0 && normSl <= guardRef + minDist)
         {
            double dist = (sl > webEntry && sl > 0) ? MathMax(sl - webEntry, minDist) : minDist;
            normSl = NormalizeDouble(guardRef + dist, digits);
         }
         if(normTp > 0 && normTp >= guardRef - minDist)
         {
            double dist = (webEntry > tp && tp > 0) ? MathMax(webEntry - tp, minDist) : minDist;
            normTp = NormalizeDouble(guardRef - dist, digits);
         }
      }

      MqlTradeRequest req;
      MqlTradeResult  res;
      ZeroMemory(req);
      ZeroMemory(res);

      req.action       = TRADE_ACTION_DEAL;
      req.symbol       = sym;
      req.volume       = NormalizeBrokerVolume(sym, lots);
      req.type         = isBuy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      req.price        = mktPrice;
      req.sl           = normSl;
      req.tp           = normTp;
      req.deviation    = (ulong)InpSlippagePts;
      req.magic        = (ulong)InpMagicNumber;
      req.comment      = StringSubstr("SBT:" + positionId, 0, 31);

      bool sent = SendOrderWithFillingRetry(req, res);
      if(!sent && (res.retcode == 10016 || res.retcode == TRADE_RETCODE_INVALID_STOPS))
      {
         // Fallback once without SL/TP if broker imposes strict dynamic freeze/stop levels
         req.sl = 0.0;
         req.tp = 0.0;
         sent = SendOrderWithFillingRetry(req, res);
      }

      ulong dealTicket = sent ? FindOpenTicketByTag(positionId, sym) : 0;
      if(dealTicket == 0 && sent) dealTicket = (res.order > 0 ? res.order : res.deal);
      double execPrice = res.price > 0 ? res.price : req.price;
      string msg = "MT5 Retcode " + IntegerToString(res.retcode) + (res.comment != "" ? (" " + res.comment) : "");
      if(!sent && (res.retcode == 10031 || res.retcode == TRADE_RETCODE_CONNECTION))
      {
         msg += " (Koneksi terminal MT5 ke server broker terputus \u2014 cek internet/VPS & indikator koneksi kanan bawah MT5)";
      }
      if(!sent)
      {
         PrintFormat("[SBT Bridge] OPEN %s %s FAILED: %s (vol=%.2f px=%.5f sl=%.5f tp=%.5f)", side, sym, msg, req.volume, req.price, req.sl, req.tp);
         Alert("SBT_MT5_AutoBridge GAGAL: " + sym + " (" + msg + ")");
      }
      AckOrder(orderId, sent, dealTicket, execPrice, msg);
      return;
   }

   if(action == "MODIFY_SLTP")
   {
      ulong posTicket = (reqTicket > 0 && PositionSelectByTicket(reqTicket)) ? reqTicket : FindOpenTicketByTag(positionId, sym);
      if(posTicket == 0 || !PositionSelectByTicket(posTicket))
      {
         AckOrder(orderId, false, 0, 0.0, "Open MT5 position not found for modify");
         return;
      }
      MqlTradeRequest req;
      MqlTradeResult  res;
      ZeroMemory(req);
      ZeroMemory(res);

      string posSym = PositionGetString(POSITION_SYMBOL);
      int posDigits = (int)SymbolInfoInteger(posSym, SYMBOL_DIGITS);
      if(posDigits <= 0) posDigits = digits;

      req.action   = TRADE_ACTION_SLTP;
      req.position = posTicket;
      req.symbol   = posSym;
      req.sl       = sl > 0 ? NormalizeDouble(sl, posDigits) : 0.0;
      req.tp       = tp > 0 ? NormalizeDouble(tp, posDigits) : 0.0;
      req.magic    = (ulong)InpMagicNumber;

      bool ok = false;
      for(int connTry = 0; connTry < 3; connTry++)
      {
         ZeroMemory(res);
         ok = OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode);
         if(ok) break;
         if((res.retcode == 10031 || res.retcode == TRADE_RETCODE_CONNECTION) && connTry < 2)
         {
            WaitForTradeServerConnection(1);
            Sleep(400);
            continue;
         }
         break;
      }
      string msg = ok ? "SL/TP modified in MT5" : ("MT5 Retcode " + IntegerToString(res.retcode) + " " + res.comment);
      if(!ok && (res.retcode == 10031 || res.retcode == TRADE_RETCODE_CONNECTION))
      {
         msg += " (Koneksi terminal MT5 ke server broker terputus)";
      }
      AckOrder(orderId, ok, posTicket, 0.0, msg);
      return;
   }

   if(action == "CLOSE")
   {
      ulong posTicket = (reqTicket > 0 && PositionSelectByTicket(reqTicket)) ? reqTicket : FindOpenTicketByTag(positionId, sym);
      if(posTicket == 0 || !PositionSelectByTicket(posTicket))
      {
         AckOrder(orderId, false, 0, 0.0, "Open MT5 position not found for close");
         return;
      }
      string posSym  = PositionGetString(POSITION_SYMBOL);
      double posVol  = PositionGetDouble(POSITION_VOLUME);
      long   posType = PositionGetInteger(POSITION_TYPE);

      MqlTradeRequest req;
      MqlTradeResult  res;
      ZeroMemory(req);
      ZeroMemory(res);

      bool closeBuy = (posType != POSITION_TYPE_BUY);
      req.action   = TRADE_ACTION_DEAL;
      req.position = posTicket;
      req.symbol   = posSym;
      req.volume   = posVol;
      req.type     = closeBuy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      req.price    = GetLiveOrderPrice(posSym, closeBuy);
      req.deviation = (ulong)InpSlippagePts;
      req.magic    = (ulong)InpMagicNumber;

      bool ok = SendOrderWithFillingRetry(req, res);
      double closePx = res.price > 0 ? res.price : req.price;
      string msg = ok ? "Position closed in MT5" : ("MT5 Retcode " + IntegerToString(res.retcode) + " " + res.comment);
      if(!ok && (res.retcode == 10031 || res.retcode == TRADE_RETCODE_CONNECTION))
      {
         msg += " (Koneksi terminal MT5 ke server broker terputus)";
      }
      AckOrder(orderId, ok, posTicket, closePx, msg);
   }
}

void ProcessPollResponse(const string &resp)
{
   int srvPollMs = (int)ExtractJsonDouble(resp, "pollIntervalMs");
   if(srvPollMs >= 250 && srvPollMs <= 10000 && srvPollMs != g_pollMs)
   {
      g_pollMs = srvPollMs;
      EventSetMillisecondTimer(g_pollMs);
   }

   if(!ExtractJsonBool(resp, "hasOrder")) return;

   int executedCount = 0;
   int arrPos = StringFind(resp, "\\"orders\\":[");
   if(arrPos >= 0)
   {
      int i = arrPos + StringLen("\\"orders\\":[");
      int len = StringLen(resp);
      bool inStr = false;
      bool esc = false;
      int objStart = -1;
      int depth = 0;

      while(i < len)
      {
         ushort ch = StringGetCharacter(resp, i);
         if(inStr)
         {
            if(esc) esc = false;
            else if(ch == '\\\\') esc = true;
            else if(ch == '"') inStr = false;
         }
         else
         {
            if(ch == '"') inStr = true;
            else if(ch == '{')
            {
               if(depth == 0) objStart = i;
               depth++;
            }
            else if(ch == '}')
            {
               depth--;
               if(depth == 0 && objStart >= 0)
               {
                  string objJson = StringSubstr(resp, objStart, i - objStart + 1);
                  ExecuteSingleOrderJson(objJson);
                  executedCount++;
                  objStart = -1;
               }
            }
            else if(ch == ']' && depth == 0)
            {
               break;
            }
         }
         i++;
      }
   }

   if(executedCount == 0)
   {
      ExecuteSingleOrderJson(resp);
      executedCount = 1;
   }

   if(executedCount > 0)
   {
      SendHeartbeat();
   }
}

int OnInit()
{
   if(InpMt5Login == "" || InpMt5Key == "")
   {
      Alert("SBT_MT5_AutoBridge: Isi InpMt5Login & InpMt5Key di pengaturan EA!");
      return(INIT_PARAMETERS_INCORRECT);
   }
   string currentLogin = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
   if(currentLogin != InpMt5Login)
   {
      Alert("SBT_MT5_AutoBridge: Account login aktif (" + currentLogin + ") tidak cocok dengan InpMt5Login (" + InpMt5Login + ").");
      return(INIT_PARAMETERS_INCORRECT);
   }
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      Alert("SBT_MT5_AutoBridge: Aktifkan tombol Algo Trading di toolbar MT5 agar entry web bisa terbuka di MT5!");
   }
   g_pollMs = MathMax(250, MathMin(10000, InpPollMs));
   EventSetMillisecondTimer(g_pollMs);
   SendHeartbeat();
   PrintFormat("[SBT Bridge v1.06] Active & polling %s every %d ms", InpBridgeBaseUrl, g_pollMs);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   if(g_isPolling) return;
   g_isPolling = true;
   string pollResp = "";
   if(PostJson("/api/mt5/bridge/poll", BuildTelemetryJson(), pollResp))
   {
      g_lastHeartbeat = TimeCurrent();
      ProcessPollResponse(pollResp);
   }
   g_isPolling = false;
}
`;
}
async function executeMetaApiTradeIfConfigured(params) {
  const token = process.env.METAAPI_TOKEN?.trim();
  const accountId = params.metaApiAccountId?.trim();
  if (!token || !accountId) {
    return {
      attempted: false,
      executed: false,
      brokerMessage: "Waiting for MT5 Bridge EA poll"
    };
  }
  const clientBase = (process.env.METAAPI_CLIENT_URL || "https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai").replace(
    /\/+$/,
    ""
  );
  const symbol = resolveBrokerSymbol(params.order.symbol, params.symbolSuffix);
  const url = `${clientBase}/users/current/accounts/${encodeURIComponent(accountId)}/trade`;
  let tradePayload;
  if (params.order.action === "OPEN") {
    tradePayload = {
      actionType: params.order.side === "LONG" ? "ORDER_TYPE_BUY" : "ORDER_TYPE_SELL",
      symbol,
      volume: params.order.lotSize,
      stopLoss: params.order.stopLoss > 0 ? params.order.stopLoss : void 0,
      takeProfit: params.order.takeProfit > 0 ? params.order.takeProfit : void 0,
      comment: `SBT:${params.order.positionId}`.slice(0, 31)
    };
  } else if (params.order.action === "MODIFY_SLTP") {
    tradePayload = {
      actionType: "POSITION_MODIFY",
      positionId: String(params.order.mt5Ticket || params.order.positionId),
      stopLoss: params.order.stopLoss > 0 ? params.order.stopLoss : void 0,
      takeProfit: params.order.takeProfit > 0 ? params.order.takeProfit : void 0
    };
  } else {
    tradePayload = {
      actionType: params.order.mt5Ticket ? "POSITION_CLOSE_ID" : "POSITION_CLOSE_SYMBOL",
      ...params.order.mt5Ticket ? { positionId: String(params.order.mt5Ticket) } : { symbol }
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8e3);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "auth-token": token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(tradePayload),
      signal: controller.signal
    });
    clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        attempted: true,
        executed: false,
        brokerMessage: data?.message || `MetaApi HTTP ${res.status}`
      };
    }
    const ticketNum = Number(data?.positionId || data?.orderId);
    return {
      attempted: true,
      executed: true,
      mt5Ticket: Number.isFinite(ticketNum) && ticketNum > 0 ? ticketNum : void 0,
      brokerMessage: data?.stringCode || data?.message || "Executed via MetaApi Cloud"
    };
  } catch (err) {
    return {
      attempted: true,
      executed: false,
      brokerMessage: err instanceof Error ? err.message : "MetaApi network error"
    };
  }
}

// src/lib/executionMetrics.ts
var MT5_DELIVERY_TARGET_MS = 3e3;
function generateOrderRequestId() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `req_${Date.now()}_${rand}`;
}
function safeDurationMs(startIso, endIso) {
  if (!startIso || !endIso) return void 0;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return void 0;
  return Math.max(0, Math.round(end - start));
}
function computeOrderLatency(timestamps) {
  if (!timestamps) return {};
  const webToBackendMs = safeDurationMs(timestamps.clientClickedAt, timestamps.backendReceivedAt);
  const backendToMt5Ms = safeDurationMs(timestamps.backendReceivedAt, timestamps.mt5ReceivedAt);
  const totalToMt5Ms = safeDurationMs(timestamps.clientClickedAt, timestamps.mt5ReceivedAt) ?? backendToMt5Ms;
  const brokerFillMs = safeDurationMs(timestamps.mt5ReceivedAt, timestamps.brokerConfirmedAt);
  return {
    ...webToBackendMs !== void 0 ? { webToBackendMs } : {},
    ...backendToMt5Ms !== void 0 ? { backendToMt5Ms } : {},
    ...totalToMt5Ms !== void 0 ? {
      totalToMt5Ms,
      exceeds3sTarget: totalToMt5Ms > MT5_DELIVERY_TARGET_MS
    } : {},
    ...brokerFillMs !== void 0 ? { brokerFillMs } : {}
  };
}

// src/lib/indicators.ts
function getBarSourcePrice(bar, source = "close") {
  switch (source) {
    case "open":
      return bar.open;
    case "high":
      return bar.high;
    case "low":
      return bar.low;
    case "hl2":
      return (bar.high + bar.low) / 2;
    case "hlc3":
      return (bar.high + bar.low + bar.close) / 3;
    case "ohlc4":
      return (bar.open + bar.high + bar.low + bar.close) / 4;
    case "close":
    default:
      return bar.close;
  }
}
function calcEMA(bars, period, source = "close") {
  const p = Math.max(1, Math.floor(period));
  if (bars.length < p) return [];
  const k = 2 / (p + 1);
  let ema = 0;
  for (let i = 0; i < p; i++) ema += getBarSourcePrice(bars[i], source);
  ema /= p;
  const out = [{ time: bars[p - 1].time, value: ema }];
  for (let i = p; i < bars.length; i++) {
    ema = getBarSourcePrice(bars[i], source) * k + ema * (1 - k);
    out.push({ time: bars[i].time, value: ema });
  }
  return out;
}
function calcATR(bars, period = 14) {
  const p = Math.max(1, Math.floor(period));
  if (bars.length < 2) return [];
  const trs = [];
  for (let i = 0; i < bars.length; i++) {
    if (i === 0) {
      trs.push(bars[i].high - bars[i].low);
    } else {
      const hl = bars[i].high - bars[i].low;
      const hc = Math.abs(bars[i].high - bars[i - 1].close);
      const lc = Math.abs(bars[i].low - bars[i - 1].close);
      trs.push(Math.max(hl, hc, lc));
    }
  }
  if (trs.length < p) return [];
  let atr = trs.slice(0, p).reduce((a, b) => a + b, 0) / p;
  const out = [{ time: bars[p - 1].time, value: atr }];
  for (let i = p; i < bars.length; i++) {
    atr = (atr * (p - 1) + trs[i]) / p;
    out.push({ time: bars[i].time, value: atr });
  }
  return out;
}
function calcRSI(bars, period = 14, source = "close") {
  const p = Math.max(1, Math.floor(period));
  if (bars.length <= p) return [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= p; i++) {
    const diff = getBarSourcePrice(bars[i], source) - getBarSourcePrice(bars[i - 1], source);
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / p;
  let avgLoss = losses / p;
  const out = [];
  const rs0 = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  out.push({ time: bars[p].time, value: rs0 });
  for (let i = p + 1; i < bars.length; i++) {
    const diff = getBarSourcePrice(bars[i], source) - getBarSourcePrice(bars[i - 1], source);
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (p - 1) + gain) / p;
    avgLoss = (avgLoss * (p - 1) + loss) / p;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: bars[i].time, value: rsi });
  }
  return out;
}
function calcMACD(bars, fast = 12, slow = 26, signal = 9, source = "close") {
  const fastEma = calcEMA(bars, fast, source);
  const slowEma = calcEMA(bars, slow, source);
  const fastMap = new Map(fastEma.map((p) => [p.time, p.value]));
  const macdLine = [];
  for (const s of slowEma) {
    const f = fastMap.get(s.time);
    if (f !== void 0) {
      macdLine.push({ time: s.time, value: f - s.value });
    }
  }
  const sigP = Math.max(1, Math.floor(signal));
  const signalLine = [];
  const histogram = [];
  if (macdLine.length >= sigP) {
    const k = 2 / (sigP + 1);
    let ema = macdLine.slice(0, sigP).reduce((a, b) => a + b.value, 0) / sigP;
    signalLine.push({ time: macdLine[sigP - 1].time, value: ema });
    const h0 = macdLine[sigP - 1].value - ema;
    histogram.push({ time: macdLine[sigP - 1].time, value: h0, color: h0 >= 0 ? "#10B981" : "#EF4444" });
    for (let i = sigP; i < macdLine.length; i++) {
      ema = macdLine[i].value * k + ema * (1 - k);
      signalLine.push({ time: macdLine[i].time, value: ema });
      const h = macdLine[i].value - ema;
      histogram.push({ time: macdLine[i].time, value: h, color: h >= 0 ? "#10B981" : "#EF4444" });
    }
  }
  return { macdLine, signalLine, histogram };
}
function calcVolumeProfile(bars, bins = 24) {
  if (bars.length === 0) return [];
  let minP = Infinity;
  let maxP = -Infinity;
  for (const b of bars) {
    if (b.low < minP) minP = b.low;
    if (b.high > maxP) maxP = b.high;
  }
  if (maxP <= minP) return [];
  const n = Math.max(6, Math.min(48, Math.floor(bins)));
  const step = (maxP - minP) / n;
  const vols = new Array(n).fill(0);
  for (const b of bars) {
    const idx = Math.min(n - 1, Math.max(0, Math.floor((b.close - minP) / step)));
    vols[idx] += Math.max(1, b.volume);
  }
  const maxVol = Math.max(...vols);
  return vols.map((volume, idx) => ({
    priceLow: minP + idx * step,
    priceHigh: minP + (idx + 1) * step,
    priceMid: minP + (idx + 0.5) * step,
    volume,
    isPOC: volume === maxVol && maxVol > 0
  }));
}
function calcPivotPoints(bars, lookback = 24) {
  if (bars.length === 0) return null;
  const slice = bars.slice(-Math.max(2, Math.min(bars.length, lookback)));
  const high = Math.max(...slice.map((b) => b.high));
  const low = Math.min(...slice.map((b) => b.low));
  const close = slice[slice.length - 1].close;
  const P = (high + low + close) / 3;
  return {
    P,
    R1: 2 * P - low,
    R2: P + (high - low),
    S1: 2 * P - high,
    S2: P - (high - low)
  };
}
function detectMarketStructure(bars, pivotLen = 5) {
  const markers = [];
  const zones = [];
  if (bars.length < pivotLen * 2 + 2) return { markers, zones };
  let lastSwingHigh = null;
  let lastSwingLow = null;
  let trend = null;
  for (let i = pivotLen; i < bars.length - pivotLen; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - pivotLen; j <= i + pivotLen; j++) {
      if (j === i) continue;
      if (bars[j].high >= bars[i].high) isHigh = false;
      if (bars[j].low <= bars[i].low) isLow = false;
    }
    if (isHigh) {
      if (lastSwingHigh && bars[i].high > lastSwingHigh.price) {
        const isChoch = trend === "BEAR";
        markers.push({
          time: bars[i].time,
          position: "aboveBar",
          color: isChoch ? "#F59E0B" : "#10B981",
          shape: "arrowUp",
          text: isChoch ? "CHoCH" : "BOS"
        });
        trend = "BULL";
        for (let k = i - 1; k >= Math.max(0, lastSwingHigh.idx); k--) {
          if (bars[k].close < bars[k].open) {
            zones.push({
              id: `ob_bull_${bars[k].time}`,
              label: "Bull OB",
              top: bars[k].high,
              bottom: bars[k].low,
              startTime: bars[k].time,
              endTime: bars[bars.length - 1].time,
              color: "rgba(16, 185, 129, 0.16)",
              kind: "OB_BULL"
            });
            break;
          }
        }
      }
      lastSwingHigh = { idx: i, price: bars[i].high };
    }
    if (isLow) {
      if (lastSwingLow && bars[i].low < lastSwingLow.price) {
        const isChoch = trend === "BULL";
        markers.push({
          time: bars[i].time,
          position: "belowBar",
          color: isChoch ? "#F59E0B" : "#EF4444",
          shape: "arrowDown",
          text: isChoch ? "CHoCH" : "BOS"
        });
        trend = "BEAR";
        for (let k = i - 1; k >= Math.max(0, lastSwingLow.idx); k--) {
          if (bars[k].close > bars[k].open) {
            zones.push({
              id: `ob_bear_${bars[k].time}`,
              label: "Bear OB",
              top: bars[k].high,
              bottom: bars[k].low,
              startTime: bars[k].time,
              endTime: bars[bars.length - 1].time,
              color: "rgba(239, 68, 68, 0.16)",
              kind: "OB_BEAR"
            });
            break;
          }
        }
      }
      lastSwingLow = { idx: i, price: bars[i].low };
    }
  }
  const endTime = bars[bars.length - 1].time;
  for (let i = Math.max(2, bars.length - 60); i < bars.length; i++) {
    const b0 = bars[i - 2];
    const b2 = bars[i];
    if (b2.low > b0.high) {
      zones.push({
        id: `fvg_bull_${b2.time}`,
        label: "Bull FVG",
        top: b2.low,
        bottom: b0.high,
        startTime: b0.time,
        endTime,
        color: "rgba(6, 182, 212, 0.14)",
        kind: "FVG_BULL"
      });
    } else if (b2.high < b0.low) {
      zones.push({
        id: `fvg_bear_${b2.time}`,
        label: "Bear FVG",
        top: b0.low,
        bottom: b2.high,
        startTime: b0.time,
        endTime,
        color: "rgba(245, 158, 11, 0.14)",
        kind: "FVG_BEAR"
      });
    }
  }
  return { markers, zones: zones.slice(-10) };
}
function detectSupportResistance(bars, lookback = 80) {
  const slice = bars.slice(-Math.min(bars.length, lookback));
  if (slice.length < 10) return [];
  const swings = [];
  for (let i = 3; i < slice.length - 3; i++) {
    const isH = slice[i].high >= slice[i - 1].high && slice[i].high >= slice[i + 1].high && slice[i].high >= slice[i - 2].high && slice[i].high >= slice[i + 2].high;
    const isL = slice[i].low <= slice[i - 1].low && slice[i].low <= slice[i + 1].low && slice[i].low <= slice[i - 2].low && slice[i].low <= slice[i + 2].low;
    if (isH) swings.push(slice[i].high);
    if (isL) swings.push(slice[i].low);
  }
  const lastClose = slice[slice.length - 1].close;
  const threshold = lastClose * 4e-3;
  const levels = [];
  for (const s of swings) {
    if (!levels.some((l) => Math.abs(l - s) < threshold)) {
      levels.push(s);
    }
  }
  return levels.slice(-6);
}

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "gen-lang-client-0959185750",
  appId: "1:1061921765291:web:c058b6183d10125315c4ee",
  apiKey: "AIzaSyBH_bUJvnKpI9szASeQvDorYE9whIN0vy8",
  authDomain: "gen-lang-client-0959185750.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-suryabaffettermi-b5858ef5-e9b4-486d-8d21-98425ea9853f",
  storageBucket: "gen-lang-client-0959185750.firebasestorage.app",
  messagingSenderId: "1061921765291",
  measurementId: "",
  oAuthClientId: "1061921765291-7p8g15lv2s0j4u5ie5dlclu5hpmqa7e1.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/app.ts
function computeLiveMt5Telemetry(ws) {
  const base = ws.mt5Telemetry || createDefaultMt5Telemetry();
  const lastMs = base.lastHeartbeatAt ? Date.parse(base.lastHeartbeatAt) : 0;
  const isFresh = Boolean(base.connected && lastMs > 0 && Date.now() - lastMs <= 45e3);
  return {
    ...base,
    connected: isFresh,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim())
  };
}
function sanitizeIncomingMt5Positions(raw) {
  if (!Array.isArray(raw)) return void 0;
  const result = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const p = item;
    const ticket = Number(p.ticket);
    const symbol = typeof p.symbol === "string" ? p.symbol.trim().slice(0, 32) : "";
    const volume = Number(p.volume);
    const openPrice = Number(p.openPrice);
    const currentPrice = Number(p.currentPrice);
    const profit = Number(p.profit);
    if (!Number.isFinite(ticket) || ticket <= 0 || !symbol) continue;
    result.push({
      ticket: Math.trunc(ticket),
      symbol,
      side: p.side === "SHORT" ? "SHORT" : "LONG",
      volume: Number.isFinite(volume) ? volume : 0,
      openPrice: Number.isFinite(openPrice) ? openPrice : 0,
      currentPrice: Number.isFinite(currentPrice) ? currentPrice : 0,
      stopLoss: Number.isFinite(Number(p.stopLoss)) ? Number(p.stopLoss) : 0,
      takeProfit: Number.isFinite(Number(p.takeProfit)) ? Number(p.takeProfit) : 0,
      profit: Number.isFinite(profit) ? profit : 0,
      swap: Number.isFinite(Number(p.swap)) ? Number(p.swap) : 0,
      openedAt: typeof p.openedAt === "string" ? p.openedAt.slice(0, 40) : void 0,
      comment: typeof p.comment === "string" ? p.comment.slice(0, 64) : void 0
    });
  }
  return result;
}
function applyMt5TelemetryPayload(ws, b, nowIso) {
  const prev = ws.mt5Telemetry || createDefaultMt5Telemetry();
  const nextBalance = Number.isFinite(Number(b.balance)) ? Number(b.balance) : prev.balance;
  const nextEquity = Number.isFinite(Number(b.equity)) ? Number(b.equity) : prev.equity;
  const nextFloating = Number.isFinite(Number(b.floatingProfit)) ? Number(b.floatingProfit) : prev.floatingProfit;
  const nextMargin = Number.isFinite(Number(b.margin)) ? Number(b.margin) : prev.margin;
  const nextMarginFree = Number.isFinite(Number(b.marginFree)) ? Number(b.marginFree) : prev.marginFree;
  const nextMarginLevel = Number.isFinite(Number(b.marginLevel)) ? Number(b.marginLevel) : prev.marginLevel;
  const nextOpenCount = Number.isFinite(Number(b.openPositionsCount)) ? Math.trunc(Number(b.openPositionsCount)) : prev.openPositionsCount;
  const parsedPositions = sanitizeIncomingMt5Positions(b.positions);
  const nextPositions = parsedPositions !== void 0 ? parsedPositions : prev.positions;
  const hasMetrics = Number.isFinite(Number(b.balance)) || Number.isFinite(Number(b.equity)) || Number.isFinite(Number(b.floatingProfit)) || Number.isFinite(Number(b.marginFree)) || Number.isFinite(Number(b.openPositionsCount)) || parsedPositions !== void 0;
  const positionsChanged = parsedPositions !== void 0 && JSON.stringify(prev.positions || []) !== JSON.stringify(parsedPositions);
  const metricsChanged = nextBalance !== prev.balance || nextEquity !== prev.equity || nextFloating !== prev.floatingProfit || nextMargin !== prev.margin || nextMarginFree !== prev.marginFree || nextOpenCount !== prev.openPositionsCount || positionsChanged;
  ws.mt5Telemetry = {
    ...prev,
    connected: true,
    lastHeartbeatAt: nowIso,
    brokerServer: typeof b.brokerServer === "string" && b.brokerServer ? b.brokerServer.slice(0, 80) : prev.brokerServer,
    accountName: typeof b.accountName === "string" && b.accountName ? b.accountName.slice(0, 80) : prev.accountName,
    currency: typeof b.currency === "string" && b.currency ? b.currency.slice(0, 12) : prev.currency,
    balance: nextBalance,
    equity: nextEquity,
    floatingProfit: nextFloating,
    margin: nextMargin,
    marginFree: nextMarginFree,
    marginLevel: nextMarginLevel,
    openPositionsCount: nextOpenCount,
    positions: nextPositions,
    terminalVersion: b.terminalVersion !== void 0 && b.terminalVersion !== "" ? String(b.terminalVersion).slice(0, 32) : prev.terminalVersion,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim())
  };
  return { hasMetrics, metricsChanged };
}
var firebaseApiKey = firebase_applet_config_default?.apiKey || "";
if (!firebaseApiKey) {
  try {
    const cfgPath = import_node_path3.default.resolve(process.cwd(), "firebase-applet-config.json");
    if (import_node_fs3.default.existsSync(cfgPath)) {
      const cfg = JSON.parse(import_node_fs3.default.readFileSync(cfgPath, "utf8"));
      firebaseApiKey = cfg?.apiKey || "";
    }
  } catch {
  }
}
var verifiedGoogleTokenCache = /* @__PURE__ */ new Map();
async function verifyGoogleBearerToken(token) {
  const cached = verifiedGoogleTokenCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }
  try {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      const info = await res.json();
      if (info?.sub && info?.email) {
        const uid = `google_${info.sub}`;
        upsertGoogleUser({
          id: uid,
          email: info.email,
          name: info.name || info.email.split("@")[0],
          avatarUrl: info.picture
        });
        verifiedGoogleTokenCache.set(token, { uid, expiresAt: Date.now() + 1e3 * 60 * 10 });
        return uid;
      }
    }
  } catch {
  }
  if (firebaseApiKey) {
    try {
      const fbRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token })
      });
      if (fbRes.ok) {
        const fbData = await fbRes.json();
        const u = fbData.users?.[0];
        if (u?.localId && u?.email) {
          const uid = `google_${u.localId}`;
          upsertGoogleUser({
            id: uid,
            email: u.email,
            name: u.displayName || u.email.split("@")[0],
            avatarUrl: u.photoUrl
          });
          verifiedGoogleTokenCache.set(token, { uid, expiresAt: Date.now() + 1e3 * 60 * 10 });
          return uid;
        }
      }
    } catch {
    }
  }
  return null;
}
async function resolveRequestUserId(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) {
      const uid = await verifyGoogleBearerToken(token);
      if (uid) return uid;
    }
  }
  return "guest";
}
function createApiApp() {
  const app = (0, import_express.default)();
  app.use(import_express.default.json({ limit: "10mb" }));
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    next();
  });
  app.get("/api/auth/me", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      if (!user) {
        res.status(401).json({ error: "Invalid Google session" });
        return;
      }
      const workspace = getWorkspace(uid);
      res.json({
        user,
        limits: getTierLimits(user.tier),
        isGuest: uid === "guest",
        notificationSettings: workspace.notificationSettings
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Auth lookup failed" });
    }
  });
  app.patch("/api/auth/profile", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const { name, tier, timezone, notificationSettings } = req.body || {};
      const updated = updateUserAccount(uid, { name, tier, timezone });
      const ws = getWorkspace(uid);
      if (notificationSettings) {
        ws.notificationSettings = { ...ws.notificationSettings, ...notificationSettings };
        saveStore();
      }
      res.json({
        user: updated,
        limits: getTierLimits(updated.tier),
        notificationSettings: ws.notificationSettings
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Profile update failed" });
    }
  });
  app.get("/api/market/quotes", async (req, res) => {
    try {
      const symbolsParam = typeof req.query.symbols === "string" ? req.query.symbols.split(",").filter(Boolean) : void 0;
      if (req.query.refresh === "1") {
        await refreshAllQuotes();
      }
      const quotes = await getQuotesForSymbols(symbolsParam);
      res.json({ quotes, serverTime: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Market data error" });
    }
  });
  app.get("/api/market/history", async (req, res) => {
    try {
      const symbol = String(req.query.symbol || "XAUUSD").toUpperCase();
      const timeframe = String(req.query.timeframe || "1h");
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || "PRO");
      const rawLimit = Number(req.query.limit || 2500);
      const requestedLimit = Math.min(
        Math.max(100, Number.isFinite(rawLimit) ? rawLimit : 2500),
        Math.max(2500, limits.historicalBars)
      );
      const endTimeRaw = Number(req.query.endTime);
      const endTimeSec = Number.isFinite(endTimeRaw) && endTimeRaw > 0 ? endTimeRaw : void 0;
      const beforeRaw = Number(req.query.before);
      const beforeSec = Number.isFinite(beforeRaw) && beforeRaw > 0 ? beforeRaw : void 0;
      const result = await fetchChartHistory(symbol, timeframe, requestedLimit, endTimeSec, beforeSec);
      res.json({ symbol, timeframe: result.effectiveTimeframe || timeframe, ...result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "History error" });
    }
  });
  app.get("/api/market/providers", (_req, res) => {
    res.json({
      providers: [
        { id: "swissquote", name: "Swissquote Live BBO Spot (FX & XAU/XAG)", configured: true, status: "Active 1s Spot Feed" },
        { id: "binance", name: "Binance Vision Spot (WS + REST)", configured: true, status: "Active for Crypto" },
        { id: "yahoo", name: "Yahoo Finance Public Feed", configured: true, status: "Active for Indices/Stocks/Bonds" },
        { id: "twelvedata", name: "Twelve Data Commercial Adapter", configured: Boolean(process.env.TWELVE_DATA_API_KEY), status: process.env.TWELVE_DATA_API_KEY ? "Configured" : "API Key Optional" },
        { id: "finnhub", name: "Finnhub Commercial Adapter", configured: Boolean(process.env.FINNHUB_API_KEY), status: process.env.FINNHUB_API_KEY ? "Configured" : "API Key Optional" },
        { id: "polygon", name: "Polygon.io Institutional Adapter", configured: Boolean(process.env.POLYGON_API_KEY), status: process.env.POLYGON_API_KEY ? "Configured" : "API Key Optional" },
        { id: "oanda", name: "OANDA v20 FX Adapter", configured: Boolean(process.env.OANDA_API_KEY), status: process.env.OANDA_API_KEY ? "Configured" : "API Key Optional" }
      ]
    });
  });
  app.get("/api/news", async (req, res) => {
    try {
      const force = req.query.refresh === "1";
      const data = await fetchMacroNews(force);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load macro news" });
    }
  });
  app.post("/api/news/translate-batch", async (_req, res) => {
    try {
      await fetchMacroNews(false);
      const latest = await translateRemainingPoolItems(8);
      res.json(latest);
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : "AI translation unavailable" });
    }
  });
  app.post("/api/news/analyze", async (req, res) => {
    try {
      const { id } = req.body || {};
      let item = getNewsItemById(String(id));
      if (!item) {
        await fetchMacroNews(false);
        item = getNewsItemById(String(id));
      }
      if (!item) {
        res.status(404).json({ error: "Berita tidak ditemukan di cache server. Silakan segarkan berita." });
        return;
      }
      const analysis = await translateAndAnalyzeNews(item);
      updateNewsItemAnalysis(item.id, analysis);
      res.json({ item: getNewsItemById(item.id) });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : "AI impact analysis failed" });
    }
  });
  app.get("/api/calendar", async (req, res) => {
    try {
      const force = req.query.refresh === "1";
      const data = await fetchEconomicCalendar(force);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load calendar" });
    }
  });
  app.post("/api/calendar/interpret", async (req, res) => {
    try {
      const { id } = req.body || {};
      let ev = getCalendarEventById(String(id));
      if (!ev) {
        await fetchEconomicCalendar(false);
        ev = getCalendarEventById(String(id));
      }
      if (!ev) {
        res.status(404).json({ error: "Acara kalender ekonomi tidak ditemukan." });
        return;
      }
      const interpretation = await interpretEconomicEvent(ev);
      updateCalendarEventInterpretation(ev.id, interpretation);
      res.json({ event: getCalendarEventById(ev.id) });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : "AI interpretation failed" });
    }
  });
  app.get("/api/ai/threads", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({ threads: ws.chatThreads, usage: ws.aiDailyUsage });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load AI threads" });
    }
  });
  app.post("/api/ai/threads", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const title = String(req.body?.title || "New Market Analysis");
      const thread = {
        id: `thread_${Date.now()}`,
        title,
        messages: [],
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      ws.chatThreads.unshift(thread);
      saveStore();
      res.json({ thread });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create AI thread" });
    }
  });
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || "PRO");
      const ws = getWorkspace(uid);
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      if (ws.aiDailyUsage.date !== today) {
        ws.aiDailyUsage = { date: today, count: 0 };
      }
      if (ws.aiDailyUsage.count >= limits.maxAiPerDay) {
        res.status(403).json({
          error: `Daily Surya AI quota (${limits.maxAiPerDay} messages) reached for ${user?.tier} tier. Upgrade in Settings to continue.`
        });
        return;
      }
      const {
        threadId,
        message,
        history: clientHistory,
        threadTitle,
        imageBase64,
        imageMimeType,
        useSearch,
        activeSymbol: rawActiveSymbol,
        activeTimeframe: rawActiveTf
      } = req.body || {};
      if (!message || !String(message).trim()) {
        res.status(400).json({ error: "Message text is required." });
        return;
      }
      const activeSymbol = typeof rawActiveSymbol === "string" && rawActiveSymbol.trim() ? rawActiveSymbol.trim().toUpperCase().slice(0, 24) : "XAUUSD";
      const validTimeframes = ["1m", "3m", "5m", "15m", "30m", "45m", "1h", "2h", "4h", "1D", "1W", "1M"];
      const activeTimeframe = validTimeframes.includes(rawActiveTf) ? rawActiveTf : "1h";
      let thread = ws.chatThreads.find((t) => t.id === threadId);
      if (!thread) {
        const restoredMessages = Array.isArray(clientHistory) ? clientHistory.slice(-16).filter(
          (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
        ).map((m, idx) => ({
          id: typeof m.id === "string" ? m.id : `restored_${Date.now()}_${idx}`,
          role: m.role,
          content: String(m.content).slice(0, 6e3),
          createdAt: typeof m.createdAt === "string" ? m.createdAt : (/* @__PURE__ */ new Date()).toISOString()
        })) : [];
        thread = {
          id: typeof threadId === "string" && threadId.trim() ? threadId.trim().slice(0, 80) : `thread_${Date.now()}`,
          title: typeof threadTitle === "string" && threadTitle.trim() ? threadTitle.trim().slice(0, 64) : String(message).slice(0, 42),
          messages: restoredMessages,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        ws.chatThreads.unshift(thread);
      }
      if (thread.messages.length === 0) {
        thread.title = String(message).slice(0, 42);
      }
      const userMsg = {
        id: `msg_${Date.now()}_u`,
        role: "user",
        content: String(message),
        imagePreview: imageBase64 ? `data:${imageMimeType || "image/png"};base64,${String(imageBase64).replace(/^data:[^;]+;base64,/, "")}` : void 0,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (Object.keys(getCachedQuotesMap()).length === 0) {
        await getQuotesForSymbols([activeSymbol, "XAUUSD", "DXY", "EURUSD", "BTCUSD", "US10Y"]).catch(() => {
        });
      }
      const quotes = getCachedQuotesMap();
      const newsData = getNewsSnapshot();
      if (newsData.items.length === 0) {
        await fetchMacroNews(false).catch(() => {
        });
      }
      const calData = getCalendarSnapshot();
      if (calData.events.length === 0) {
        fetchEconomicCalendar(false).catch(() => {
        });
      }
      let technicalContext = "DATA_TIDAK_TERSEDIA \u2014 riwayat OHLCV belum tersedia.";
      try {
        const hist = await fetchChartHistory(activeSymbol, activeTimeframe, 200);
        if (hist.bars.length >= 20) {
          const bars = hist.bars;
          const dec = getInstrument(activeSymbol).decimals;
          const lastBar = bars[bars.length - 1];
          const ema20 = calcEMA(bars, 20);
          const ema50 = calcEMA(bars, 50);
          const ema200 = calcEMA(bars, 200);
          const rsi14 = calcRSI(bars, 14);
          const macd = calcMACD(bars, 12, 26, 9);
          const atr14 = calcATR(bars, 14);
          const pivots = calcPivotPoints(bars, 24);
          const sr = detectSupportResistance(bars, 80);
          const smc = detectMarketStructure(bars, 5);
          const vp = calcVolumeProfile(bars, 24);
          const poc = vp.find((b) => b.isPOC);
          const lastEma20 = ema20.at(-1)?.value;
          const lastEma50 = ema50.at(-1)?.value;
          const lastEma200 = ema200.at(-1)?.value;
          const lastRsi = rsi14.at(-1)?.value;
          const lastMacd = macd.macdLine.at(-1)?.value;
          const lastMacdSig = macd.signalLine.at(-1)?.value;
          const lastMacdHist = macd.histogram.at(-1)?.value;
          const lastAtr = atr14.at(-1)?.value;
          const recentEvents = smc.markers.slice(-4).map((m) => `${m.text} (${m.position === "aboveBar" ? "Bullish High" : "Bearish Low"})`).join(", ");
          const activeZones = smc.zones.slice(-6).map((z) => `${z.label} [${z.bottom.toFixed(dec)} - ${z.top.toFixed(dec)}]`).join(", ");
          technicalContext = [
            `Last Close (${activeTimeframe}, ${hist.source}): ${lastBar.close.toFixed(dec)} (H ${lastBar.high.toFixed(dec)} / L ${lastBar.low.toFixed(dec)})`,
            `EMA(20): ${lastEma20 !== void 0 ? lastEma20.toFixed(dec) : "N/A"} | EMA(50): ${lastEma50 !== void 0 ? lastEma50.toFixed(dec) : "N/A"} | EMA(200): ${lastEma200 !== void 0 ? lastEma200.toFixed(dec) : "N/A"}`,
            `RSI(14): ${lastRsi !== void 0 ? lastRsi.toFixed(2) : "N/A"} | ATR(14): ${lastAtr !== void 0 ? lastAtr.toFixed(dec) : "N/A"}`,
            `MACD(12,26,9): Line ${lastMacd !== void 0 ? lastMacd.toFixed(4) : "N/A"} | Signal ${lastMacdSig !== void 0 ? lastMacdSig.toFixed(4) : "N/A"} | Hist ${lastMacdHist !== void 0 ? lastMacdHist.toFixed(4) : "N/A"}`,
            pivots ? `Pivots: P ${pivots.P.toFixed(dec)} | R1 ${pivots.R1.toFixed(dec)} | R2 ${pivots.R2.toFixed(dec)} | S1 ${pivots.S1.toFixed(dec)} | S2 ${pivots.S2.toFixed(dec)}` : "Pivots: N/A",
            `S/R Levels: ${sr.length > 0 ? sr.map((v) => v.toFixed(dec)).join(", ") : "N/A"}`,
            `Volume Profile POC: ${poc ? poc.priceMid.toFixed(dec) : "N/A"}`,
            `Recent Structure (BOS/CHoCH): ${recentEvents || "No recent structural break"}`,
            `Active SMC Zones (OB/FVG): ${activeZones || "None detected"}`
          ].join("\n");
        }
      } catch {
      }
      const openWebPositions = ws.positions.filter((p) => p.status === "OPEN").slice(0, 6);
      const mt5Live = computeLiveMt5Telemetry(ws);
      const portfolioLines = [];
      if (mt5Live.connected) {
        portfolioLines.push(
          `MT5 Live (${ws.mt5Config.mt5Login}): Balance ${mt5Live.currency || "$"}${mt5Live.balance ?? "N/A"} | Equity ${mt5Live.currency || "$"}${mt5Live.equity ?? "N/A"} | Floating P/L ${mt5Live.floatingProfit ?? "N/A"} | Free Margin ${mt5Live.marginFree ?? "N/A"} | Open MT5 Pos: ${mt5Live.openPositionsCount ?? 0}`
        );
      } else {
        portfolioLines.push("MT5 Live: Tidak terhubung saat ini.");
      }
      if (openWebPositions.length > 0) {
        portfolioLines.push(
          `Open Web Positions (${openWebPositions.length}): ${openWebPositions.map((p) => `${p.symbol} ${p.side} ${p.lotSize}lot @ ${p.entryPrice} (SL ${p.stopLoss}, TP ${p.takeProfit})`).join("; ")}`
        );
      } else {
        portfolioLines.push("Open Web Positions: 0");
      }
      const aiRes = await runSuryaAiChat({
        message: String(message),
        history: thread.messages.map((m) => ({ role: m.role, content: m.content })),
        imageBase64,
        imageMimeType,
        quotes,
        recentNews: getNewsSnapshot().items,
        upcomingEvents: calData.events,
        useSearch: Boolean(useSearch),
        activeSymbol,
        activeTimeframe,
        technicalContext,
        portfolioContext: portfolioLines.join("\n")
      });
      const assistantMsg = {
        id: `msg_${Date.now()}_a`,
        role: "assistant",
        content: aiRes.reply,
        modelUsed: aiRes.modelUsed,
        sources: aiRes.sources,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      thread.messages.push(userMsg, assistantMsg);
      thread.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      ws.aiDailyUsage.count += 1;
      saveStore();
      res.json({ thread, assistantMsg, usage: ws.aiDailyUsage });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : "Surya AI failed to respond" });
    }
  });
  app.get("/api/workspace", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        watchlists: ws.watchlists,
        layouts: ws.layouts,
        chartAppearance: ws.chartAppearance,
        drawings: ws.drawings,
        positions: ws.positions,
        alerts: ws.alerts,
        notifications: ws.notifications,
        notificationSettings: ws.notificationSettings
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Workspace load failed" });
    }
  });
  app.put("/api/workspace/appearance", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const appearance = req.body?.chartAppearance;
      if (!appearance || typeof appearance.background !== "string") {
        res.status(400).json({ error: "Invalid chart appearance payload" });
        return;
      }
      ws.chartAppearance = appearance;
      saveStore();
      res.json({ chartAppearance: ws.chartAppearance });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save appearance" });
    }
  });
  app.put("/api/workspace/watchlists", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || "PRO");
      const ws = getWorkspace(uid);
      const watchlists = req.body?.watchlists;
      if (!Array.isArray(watchlists)) {
        res.status(400).json({ error: "Invalid watchlists array" });
        return;
      }
      if (watchlists.length > limits.maxWatchlists) {
        res.status(403).json({ error: `Your ${user?.tier} tier allows up to ${limits.maxWatchlists} watchlists.` });
        return;
      }
      ws.watchlists = watchlists;
      saveStore();
      res.json({ watchlists: ws.watchlists });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save watchlists" });
    }
  });
  app.put("/api/workspace/layouts", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || "PRO");
      const ws = getWorkspace(uid);
      const { layouts } = req.body || {};
      if (!Array.isArray(layouts)) {
        res.status(400).json({ error: "Invalid layouts array" });
        return;
      }
      if (!limits.allowMultiLayout && layouts.some((l) => l.grid !== "1x1")) {
        res.status(403).json({ error: "Multi-pane split layouts require PRO or INSTITUTIONAL tier." });
        return;
      }
      ws.layouts = layouts;
      saveStore();
      res.json({ layouts: ws.layouts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save layouts" });
    }
  });
  app.put("/api/workspace/drawings", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const { drawings } = req.body || {};
      if (!Array.isArray(drawings)) {
        res.status(400).json({ error: "Invalid drawings array" });
        return;
      }
      ws.drawings = drawings;
      saveStore();
      res.json({ drawings: ws.drawings });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save drawings" });
    }
  });
  app.put("/api/workspace/positions", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const { positions } = req.body || {};
      if (!Array.isArray(positions)) {
        res.status(400).json({ error: "Invalid positions array" });
        return;
      }
      ws.positions = positions;
      saveStore();
      res.json({ positions: ws.positions });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save positions" });
    }
  });
  app.put("/api/workspace/alerts", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || "PRO");
      const ws = getWorkspace(uid);
      const { alerts, notifications } = req.body || {};
      if (Array.isArray(alerts)) {
        if (alerts.length > limits.maxAlerts) {
          res.status(403).json({ error: `Your ${user?.tier} tier allows up to ${limits.maxAlerts} alerts.` });
          return;
        }
        ws.alerts = alerts;
      }
      if (Array.isArray(notifications)) {
        ws.notifications = notifications.slice(0, 100);
      }
      saveStore();
      res.json({ alerts: ws.alerts, notifications: ws.notifications });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save alerts" });
    }
  });
  app.use("/api/mt5", async (req, _res, next) => {
    const forceSync = req.method === "PUT" || req.method === "DELETE" || req.path === "/orders" || req.path === "/restore" || req.path === "/bridge/ack" || req.query.refresh === "1";
    await syncStoreFromCloudKv({
      force: forceSync,
      minIntervalMs: req.path === "/bridge/poll" ? 150 : void 0
    });
    next();
  });
  app.get("/api/mt5/config", async (req, res) => {
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws),
        orders: ws.mt5Orders.slice(0, 100)
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load MT5 config" });
    }
  });
  app.put("/api/mt5/config", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const body = req.body || {};
      const mt5Login = String(body.mt5Login ?? "").trim();
      const rawKey = typeof body.mt5Key === "string" ? body.mt5Key.trim() : "";
      const enabled = body.enabled !== void 0 ? Boolean(body.enabled) : true;
      const symbolSuffix = String(body.symbolSuffix ?? ws.mt5Config.symbolSuffix ?? "").trim().slice(0, 16);
      const magicNumberRaw = Number(body.magicNumber ?? ws.mt5Config.magicNumber ?? 202605);
      const magicNumber = Number.isFinite(magicNumberRaw) && magicNumberRaw >= 0 ? Math.trunc(magicNumberRaw) : 202605;
      const slippageRaw = Number(body.slippagePoints ?? ws.mt5Config.slippagePoints ?? 30);
      const slippagePoints = Number.isFinite(slippageRaw) && slippageRaw >= 1 && slippageRaw <= 5e3 ? Math.trunc(slippageRaw) : 30;
      const executionMode = body.executionMode === "METAAPI_CLOUD" ? "METAAPI_CLOUD" : "BRIDGE_EA";
      const metaApiAccountId = typeof body.metaApiAccountId === "string" ? body.metaApiAccountId.trim().slice(0, 80) : ws.mt5Config.metaApiAccountId || "";
      if (!isValidMt5Login(mt5Login)) {
        res.status(400).json({
          error: "Kode Login MT5 tidak valid (gunakan 3-32 karakter angka/huruf tanpa spasi)."
        });
        return;
      }
      const hasExistingKey = Boolean(ws.mt5Config.secretHash && ws.mt5Config.secretSalt);
      if (!rawKey && !hasExistingKey) {
        res.status(400).json({ error: "Kata Kunci MT5 wajib diisi untuk menghubungkan akun MT5." });
        return;
      }
      if (rawKey && rawKey.length < 4) {
        res.status(400).json({ error: "Kata Kunci MT5 minimal 4 karakter." });
        return;
      }
      let secretHash = ws.mt5Config.secretHash;
      let secretSalt = ws.mt5Config.secretSalt;
      let keyHint = ws.mt5Config.keyHint;
      if (rawKey) {
        const hashed = hashPassword(rawKey);
        secretHash = hashed.hash;
        secretSalt = hashed.salt;
        keyHint = maskMt5KeyHint(rawKey);
      }
      ws.mt5Config = {
        enabled,
        mt5Login,
        secretHash,
        secretSalt,
        keyHint,
        symbolSuffix,
        magicNumber,
        slippagePoints,
        executionMode,
        metaApiAccountId,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        cloudVerifier: secretHash && secretSalt ? { keyHash: secretHash, keySalt: secretSalt, keyHint: keyHint || "" } : void 0,
        telemetry: computeLiveMt5Telemetry(ws)
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save MT5 config" });
    }
  });
  app.post("/api/mt5/restore", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      if (uid === "guest") {
        res.status(401).json({ error: "Google sign-in required to restore MT5 config." });
        return;
      }
      const ws = getWorkspace(uid);
      const body = req.body || {};
      const mt5Login = String(body.mt5Login ?? "").trim();
      const keyHash = String(body.keyHash ?? "").trim();
      const keySalt = String(body.keySalt ?? "").trim();
      const keyHint = String(body.keyHint ?? "").trim().slice(0, 24);
      const enabled = body.enabled !== void 0 ? Boolean(body.enabled) : true;
      const symbolSuffix = String(body.symbolSuffix ?? "").trim().slice(0, 16);
      const magicNumberRaw = Number(body.magicNumber ?? 202605);
      const magicNumber = Number.isFinite(magicNumberRaw) && magicNumberRaw >= 0 ? Math.trunc(magicNumberRaw) : 202605;
      const slippageRaw = Number(body.slippagePoints ?? 30);
      const slippagePoints = Number.isFinite(slippageRaw) && slippageRaw >= 1 && slippageRaw <= 5e3 ? Math.trunc(slippageRaw) : 30;
      const executionMode = body.executionMode === "METAAPI_CLOUD" ? "METAAPI_CLOUD" : "BRIDGE_EA";
      const metaApiAccountId = typeof body.metaApiAccountId === "string" ? body.metaApiAccountId.trim().slice(0, 80) : "";
      if (!isValidMt5Login(mt5Login) || !/^[a-f0-9]{64,160}$/i.test(keyHash) || !/^[a-f0-9]{16,80}$/i.test(keySalt)) {
        res.status(400).json({ error: "Invalid cloud MT5 bridge verifier." });
        return;
      }
      ws.mt5Config = {
        enabled,
        mt5Login,
        secretHash: keyHash,
        secretSalt: keySalt,
        keyHint: keyHint || "\u2022\u2022\u2022\u2022",
        symbolSuffix,
        magicNumber,
        slippagePoints,
        executionMode,
        metaApiAccountId,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws),
        orders: ws.mt5Orders.slice(0, 100)
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to restore MT5 config" });
    }
  });
  app.delete("/api/mt5/config", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      ws.mt5Config = {
        ...createDefaultMt5Config(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      ws.mt5Telemetry = createDefaultMt5Telemetry();
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws)
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to clear MT5 config" });
    }
  });
  app.get("/api/mt5/orders", async (req, res) => {
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        orders: ws.mt5Orders.slice(0, 100),
        telemetry: computeLiveMt5Telemetry(ws)
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load MT5 orders" });
    }
  });
  app.post("/api/mt5/orders", async (req, res) => {
    const backendReceivedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const cfg = ws.mt5Config;
      if (!cfg?.enabled || !cfg.mt5Login || !cfg.secretHash) {
        res.status(400).json({
          error: "MT5 Auto-Sync belum aktif. Isi Kode Login MT5 dan Kata Kunci MT5 di menu MT5 Auto-Sync."
        });
        return;
      }
      const body = req.body || {};
      const rawRequestId = typeof body.requestId === "string" ? body.requestId.trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 96) : "";
      if (rawRequestId) {
        const existing = ws.mt5Orders.find((o) => o.requestId === rawRequestId);
        if (existing) {
          res.status(200).json({ order: existing, deduplicated: true });
          return;
        }
      }
      const requestId = rawRequestId || generateOrderRequestId();
      const clientClickedAt = typeof body.clientClickedAt === "string" && Number.isFinite(Date.parse(body.clientClickedAt)) ? new Date(Date.parse(body.clientClickedAt)).toISOString() : void 0;
      const validActions = ["OPEN", "MODIFY_SLTP", "CLOSE"];
      const action = validActions.includes(body.action) ? body.action : "OPEN";
      const positionId = String(body.positionId || `pos_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
      const symbol = String(body.symbol || "").trim().toUpperCase().slice(0, 32);
      const side = body.side === "SHORT" ? "SHORT" : "LONG";
      const lotSize = Number(body.lotSize);
      const entryPrice = Number(body.entryPrice);
      const stopLoss = Number(body.stopLoss ?? 0);
      const takeProfit = Number(body.takeProfit ?? 0);
      if (!symbol || !Number.isFinite(lotSize) || lotSize <= 0 || !Number.isFinite(entryPrice) || entryPrice < 0) {
        res.status(400).json({ error: "Payload order MT5 tidak valid." });
        return;
      }
      const requestedTicket = Number(body.mt5Ticket);
      const prevTicket = Number.isFinite(requestedTicket) && requestedTicket > 0 ? Math.trunc(requestedTicket) : ws.mt5Orders.find(
        (o) => o.positionId === positionId && typeof o.mt5Ticket === "number" && o.mt5Ticket > 0
      )?.mt5Ticket;
      const queuedAt = (/* @__PURE__ */ new Date()).toISOString();
      const initialTimestamps = {
        ...clientClickedAt ? { clientClickedAt } : {},
        backendReceivedAt,
        queuedAt
      };
      const order = {
        id: `mt5o_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        requestId,
        positionId,
        mt5Login: cfg.mt5Login,
        action,
        symbol,
        side,
        lotSize,
        entryPrice,
        stopLoss: Number.isFinite(stopLoss) && stopLoss >= 0 ? stopLoss : 0,
        takeProfit: Number.isFinite(takeProfit) && takeProfit >= 0 ? takeProfit : 0,
        status: "PENDING",
        ...prevTicket ? { mt5Ticket: prevTicket } : {},
        brokerMessage: cfg.executionMode === "METAAPI_CLOUD" ? "Submitting to MetaApi Cloud..." : "Menunggu polling MT5 Bridge EA...",
        timestamps: initialTimestamps,
        latency: computeOrderLatency(initialTimestamps),
        createdAt: queuedAt,
        updatedAt: queuedAt
      };
      if (cfg.executionMode === "METAAPI_CLOUD") {
        const metaRes = await executeMetaApiTradeIfConfigured({
          metaApiAccountId: cfg.metaApiAccountId,
          symbolSuffix: cfg.symbolSuffix,
          order
        });
        if (metaRes.attempted) {
          const doneIso = (/* @__PURE__ */ new Date()).toISOString();
          order.status = metaRes.executed ? "EXECUTED" : "FAILED";
          if (metaRes.mt5Ticket) order.mt5Ticket = metaRes.mt5Ticket;
          order.brokerMessage = metaRes.brokerMessage.slice(0, 300);
          order.timestamps = {
            ...order.timestamps,
            mt5ReceivedAt: queuedAt,
            brokerConfirmedAt: doneIso,
            webUpdatedAt: doneIso
          };
          order.latency = computeOrderLatency(order.timestamps);
          order.updatedAt = doneIso;
        }
      }
      ws.mt5Orders = [order, ...ws.mt5Orders].slice(0, 150);
      await saveStoreAsync({ forceKv: true });
      res.status(201).json({ order });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to queue MT5 order" });
    }
  });
  app.get("/api/mt5/ea-script", async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
      const host = String(req.headers["x-forwarded-host"] || req.get("host") || "").split(",")[0].trim();
      const requestedOriginRaw = typeof req.query.origin === "string" ? req.query.origin.trim() : "";
      let originUrl = "";
      if (requestedOriginRaw) {
        try {
          const parsed = new URL(requestedOriginRaw);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            originUrl = parsed.origin;
          }
        } catch {
        }
      }
      if (!originUrl) {
        const isLocalHost = !host || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
        if (!isLocalHost) {
          originUrl = `${proto}://${host}`;
        } else {
          originUrl = process.env.APP_URL?.trim() || `${proto}://${host || "localhost:3000"}`;
        }
      }
      if (!requestedOriginRaw || /^https:\/\/ais-dev-/i.test(originUrl)) {
        originUrl = originUrl.replace(/^https:\/\/ais-dev-/i, "https://ais-pre-");
      }
      const code = generateMql5BridgeEa({
        originUrl,
        mt5Login: ws.mt5Config.mt5Login,
        symbolSuffix: ws.mt5Config.symbolSuffix,
        magicNumber: ws.mt5Config.magicNumber,
        slippagePoints: ws.mt5Config.slippagePoints
      });
      res.json({ filename: "SBT_MT5_AutoBridge.mq5", originUrl, code });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to generate MT5 EA script" });
    }
  });
  app.post("/api/mt5/bridge/heartbeat", async (req, res) => {
    const mt5Login = String(req.headers["x-mt5-login"] || "");
    const mt5Key = String(req.headers["x-mt5-key"] || "");
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: "Invalid MT5 login or sync key." });
      return;
    }
    const b = req.body || {};
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const { metricsChanged } = applyMt5TelemetryPayload(match.workspace, b, nowIso);
    await saveStoreAsync({ skipKv: !metricsChanged });
    res.json({ ok: true, serverTime: nowIso });
  });
  app.post("/api/mt5/bridge/poll", async (req, res) => {
    const mt5Login = String(req.headers["x-mt5-login"] || "");
    const mt5Key = String(req.headers["x-mt5-key"] || "");
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: "Invalid MT5 login or sync key." });
      return;
    }
    const b = req.body || {};
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const { hasMetrics, metricsChanged } = applyMt5TelemetryPayload(match.workspace, b, nowIso);
    let reconciled = false;
    const nowMs = Date.parse(nowIso);
    const livePositions = match.workspace.mt5Telemetry.positions || [];
    for (const ord of match.workspace.mt5Orders) {
      if (ord.status !== "SENT" && ord.status !== "PENDING") continue;
      if (ord.action === "OPEN" && livePositions.length > 0) {
        const fullTag = `SBT:${ord.positionId}`;
        const truncTag = fullTag.slice(0, 31);
        const liveMatch = livePositions.find(
          (p) => p.comment === fullTag || p.comment === truncTag
        );
        if (liveMatch) {
          ord.status = "EXECUTED";
          ord.mt5Ticket = liveMatch.ticket;
          if (liveMatch.openPrice > 0) ord.executedPrice = liveMatch.openPrice;
          ord.brokerMessage = `Tereksekusi #${liveMatch.ticket} (live sync MT5)`;
          ord.timestamps = {
            ...ord.timestamps || {},
            mt5ReceivedAt: ord.timestamps?.mt5ReceivedAt || nowIso,
            brokerConfirmedAt: nowIso
          };
          ord.latency = computeOrderLatency(ord.timestamps);
          ord.updatedAt = nowIso;
          reconciled = true;
          continue;
        }
      }
      if (ord.status === "SENT") {
        const sentAtMs = Date.parse(ord.timestamps?.mt5ReceivedAt || ord.updatedAt || "");
        if (Number.isFinite(sentAtMs) && nowMs - sentAtMs > 15e3) {
          ord.status = "FAILED";
          ord.brokerMessage = "Order tidak terkonfirmasi oleh MT5 dalam 15 detik (cek tab Experts/Journal MT5 & tombol Algo Trading, lalu tekan Kirim Ulang).";
          ord.updatedAt = nowIso;
          reconciled = true;
        }
      }
    }
    const pendingOrders = [...match.workspace.mt5Orders].reverse().filter((o) => o.status === "PENDING").slice(0, 10);
    const recommendedPollMs = pendingOrders.length > 0 ? 250 : isMt5BrowserActive() ? 250 : 2e3;
    if (pendingOrders.length === 0) {
      await saveStoreAsync({ skipKv: !(reconciled || hasMetrics && metricsChanged), forceKv: reconciled });
      res.json({ hasOrder: false, pollIntervalMs: recommendedPollMs });
      return;
    }
    for (const ord of pendingOrders) {
      ord.status = "SENT";
      ord.timestamps = {
        ...ord.timestamps || {},
        mt5ReceivedAt: ord.timestamps?.mt5ReceivedAt || nowIso
      };
      ord.latency = computeOrderLatency(ord.timestamps);
      ord.updatedAt = nowIso;
      ord.brokerMessage = "Dikirim ke terminal MT5...";
    }
    await saveStoreAsync({ forceKv: true });
    const formattedOrders = pendingOrders.map((ord) => ({
      id: ord.id,
      requestId: ord.requestId,
      positionId: ord.positionId,
      action: ord.action,
      symbol: resolveBrokerSymbol(ord.symbol, match.workspace.mt5Config.symbolSuffix),
      side: ord.side,
      lotSize: ord.lotSize,
      entryPrice: ord.entryPrice,
      stopLoss: ord.stopLoss,
      takeProfit: ord.takeProfit,
      mt5Ticket: ord.mt5Ticket || 0
    }));
    res.json({
      hasOrder: true,
      pollIntervalMs: recommendedPollMs,
      ...formattedOrders[0],
      orders: formattedOrders
    });
  });
  app.post("/api/mt5/bridge/ack", async (req, res) => {
    const mt5Login = String(req.headers["x-mt5-login"] || "");
    const mt5Key = String(req.headers["x-mt5-key"] || "");
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: "Invalid MT5 login or sync key." });
      return;
    }
    const b = req.body || {};
    const orderId = String(b.orderId || "").trim();
    const order = match.workspace.mt5Orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: "MT5 order command not found." });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (b.telemetry && typeof b.telemetry === "object") {
      applyMt5TelemetryPayload(match.workspace, b.telemetry, nowIso);
    }
    const executed = Boolean(b.executed);
    const ticketRaw = Number(b.mt5Ticket);
    const execPriceRaw = Number(b.executedPrice);
    order.status = executed ? "EXECUTED" : "FAILED";
    if (Number.isFinite(ticketRaw) && ticketRaw > 0) order.mt5Ticket = Math.trunc(ticketRaw);
    if (Number.isFinite(execPriceRaw) && execPriceRaw > 0) order.executedPrice = execPriceRaw;
    if (typeof b.brokerMessage === "string" && b.brokerMessage.trim()) {
      order.brokerMessage = b.brokerMessage.trim().slice(0, 300);
    } else {
      order.brokerMessage = executed ? "Tereksekusi di MT5" : "Eksekusi MT5 gagal";
    }
    order.timestamps = {
      ...order.timestamps || {},
      mt5ReceivedAt: order.timestamps?.mt5ReceivedAt || nowIso,
      brokerConfirmedAt: nowIso
    };
    order.latency = computeOrderLatency(order.timestamps);
    order.updatedAt = nowIso;
    await saveStoreAsync({ forceKv: true });
    res.json({ ok: true, order });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });
  app.use("/api", (err, _req, res, _next) => {
    res.status(err?.status || 500).json({ error: err?.message || "Internal API error" });
  });
  return app;
}

// server/vercelHandler.ts
var cachedApp = null;
function getApp() {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}
function handler(req, res) {
  try {
    const app = getApp();
    return app(req, res);
  } catch (err) {
    console.error("[Vercel API Handler Error]", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : "Internal server error"
        })
      );
    }
  }
}
if(module.exports&&module.exports.default){var _h=module.exports.default;_h.default=_h;module.exports=_h;}
