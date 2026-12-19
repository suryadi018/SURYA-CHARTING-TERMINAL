import type { Mt5OrderCommand } from '../src/types/terminal';

const MT5_LOGIN_RE = /^[0-9A-Za-z_-]{3,32}$/;

export function isValidMt5Login(login: string): boolean {
  return MT5_LOGIN_RE.test(login.trim());
}

export function maskMt5KeyHint(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

export function resolveBrokerSymbol(baseSymbol: string, suffix = ''): string {
  const clean = baseSymbol.trim().replace(/\.JK$/i, '');
  const cleanSuffix = suffix.trim().slice(0, 16);
  if (!cleanSuffix) return clean;
  if (clean.endsWith(cleanSuffix)) return clean;
  return `${clean}${cleanSuffix}`;
}

export function generateMql5BridgeEa(options: {
  originUrl: string;
  mt5Login?: string;
  symbolSuffix?: string;
  magicNumber?: number;
  slippagePoints?: number;
}): string {
  const baseUrl = options.originUrl.replace(/\/+$/, '');
  const login = (options.mt5Login || '').replace(/"/g, '').trim();
  const suffix = (options.symbolSuffix || '').replace(/"/g, '').trim();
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
         PrintFormat("[SBT Bridge] Retcode 10031 on %s — retry %d/2 after waiting for MT5 broker connection", req.symbol, connTry + 1);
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
      string errMsg = "MT5 Retcode 10031 Request rejected due to absence of network connection (Terminal MT5 terputus dari server broker — cek koneksi kbps kanan bawah MT5 & internet/VPS).";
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
         msg += " (Koneksi terminal MT5 ke server broker terputus — cek internet/VPS & indikator koneksi kanan bawah MT5)";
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

export async function executeMetaApiTradeIfConfigured(params: {
  metaApiAccountId?: string;
  symbolSuffix: string;
  order: Mt5OrderCommand;
}): Promise<{
  attempted: boolean;
  executed: boolean;
  mt5Ticket?: number;
  executedPrice?: number;
  brokerMessage: string;
}> {
  const token = process.env.METAAPI_TOKEN?.trim();
  const accountId = params.metaApiAccountId?.trim();
  if (!token || !accountId) {
    return {
      attempted: false,
      executed: false,
      brokerMessage: 'Waiting for MT5 Bridge EA poll',
    };
  }

  const clientBase = (process.env.METAAPI_CLIENT_URL || 'https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai').replace(
    /\/+$/,
    ''
  );
  const symbol = resolveBrokerSymbol(params.order.symbol, params.symbolSuffix);
  const url = `${clientBase}/users/current/accounts/${encodeURIComponent(accountId)}/trade`;

  let tradePayload: Record<string, unknown>;
  if (params.order.action === 'OPEN') {
    tradePayload = {
      actionType: params.order.side === 'LONG' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL',
      symbol,
      volume: params.order.lotSize,
      stopLoss: params.order.stopLoss > 0 ? params.order.stopLoss : undefined,
      takeProfit: params.order.takeProfit > 0 ? params.order.takeProfit : undefined,
      comment: `SBT:${params.order.positionId}`.slice(0, 31),
    };
  } else if (params.order.action === 'MODIFY_SLTP') {
    tradePayload = {
      actionType: 'POSITION_MODIFY',
      positionId: String(params.order.mt5Ticket || params.order.positionId),
      stopLoss: params.order.stopLoss > 0 ? params.order.stopLoss : undefined,
      takeProfit: params.order.takeProfit > 0 ? params.order.takeProfit : undefined,
    };
  } else {
    tradePayload = {
      actionType: params.order.mt5Ticket ? 'POSITION_CLOSE_ID' : 'POSITION_CLOSE_SYMBOL',
      ...(params.order.mt5Ticket ? { positionId: String(params.order.mt5Ticket) } : { symbol }),
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'auth-token': token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tradePayload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = (await res.json().catch(() => ({}))) as {
      numericCode?: number;
      stringCode?: string;
      message?: string;
      orderId?: string | number;
      positionId?: string | number;
    };

    if (!res.ok) {
      return {
        attempted: true,
        executed: false,
        brokerMessage: data?.message || `MetaApi HTTP ${res.status}`,
      };
    }

    const ticketNum = Number(data?.positionId || data?.orderId);
    return {
      attempted: true,
      executed: true,
      mt5Ticket: Number.isFinite(ticketNum) && ticketNum > 0 ? ticketNum : undefined,
      brokerMessage: data?.stringCode || data?.message || 'Executed via MetaApi Cloud',
    };
  } catch (err) {
    return {
      attempted: true,
      executed: false,
      brokerMessage: err instanceof Error ? err.message : 'MetaApi network error',
    };
  }
}
