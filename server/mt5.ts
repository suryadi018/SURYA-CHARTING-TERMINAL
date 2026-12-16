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
#property version   "1.01"

input string InpBridgeBaseUrl = "${baseUrl}";
input string InpMt5Login      = "${login}";
input string InpMt5Key        = ""; // Masukkan Kata Kunci MT5 yang sama dengan di Web
input string InpSymbolSuffix  = "${suffix}";
input long   InpMagicNumber   = ${magic};
input int    InpSlippagePts   = ${slippage};
input int    InpPollSec       = 1;

datetime g_lastHeartbeat = 0;

string EscapeJson(string s)
{
   StringReplace(s, "\\\\", "\\\\\\\\");
   StringReplace(s, "\\"", "\\\\\\"");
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
         if(ch == ',' || ch == '}' || ch == ' ') break;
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

string ResolveBrokerSymbol(string baseSym)
{
   if(SymbolSelect(baseSym, true)) return baseSym;
   if(InpSymbolSuffix != "")
   {
      string withSuffix = baseSym + InpSymbolSuffix;
      if(SymbolSelect(withSuffix, true)) return withSuffix;
   }
   int total = SymbolsTotal(false);
   for(int i = 0; i < total; i++)
   {
      string cand = SymbolName(i, false);
      if(StringFind(cand, baseSym) == 0 && SymbolSelect(cand, true))
         return cand;
   }
   return baseSym;
}

ENUM_ORDER_TYPE_FILLING ResolveFillingMode(string sym)
{
   long filling = SymbolInfoInteger(sym, SYMBOL_FILLING_MODE);
   if((filling & SYMBOL_FILLING_FOK) == SYMBOL_FILLING_FOK) return ORDER_FILLING_FOK;
   if((filling & SYMBOL_FILLING_IOC) == SYMBOL_FILLING_IOC) return ORDER_FILLING_IOC;
   return ORDER_FILLING_RETURN;
}

bool IsTradeRetcodeSuccess(uint retcode)
{
   return (retcode == TRADE_RETCODE_DONE || retcode == TRADE_RETCODE_PLACED || retcode == TRADE_RETCODE_DONE_PARTIAL);
}

ulong FindOpenTicketByTag(string positionId, string brokerSymbol)
{
   string expectedComment = "SBT:" + positionId;
   int total = PositionsTotal();
   for(int i = total - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      string cmt = PositionGetString(POSITION_COMMENT);
      long magic = PositionGetInteger(POSITION_MAGIC);
      if(cmt == expectedComment || (magic == InpMagicNumber && PositionGetString(POSITION_SYMBOL) == brokerSymbol))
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

void SendHeartbeat()
{
   string payload = StringFormat(
      "{\\"brokerServer\\":\\"%s\\",\\"accountName\\":\\"%s\\",\\"currency\\":\\"%s\\",\\"balance\\":%.2f,\\"equity\\":%.2f,\\"marginFree\\":%.2f,\\"openPositionsCount\\":%d,\\"terminalVersion\\":\\"%d\\"}",
      EscapeJson(AccountInfoString(ACCOUNT_SERVER)),
      EscapeJson(AccountInfoString(ACCOUNT_NAME)),
      EscapeJson(AccountInfoString(ACCOUNT_CURRENCY)),
      AccountInfoDouble(ACCOUNT_BALANCE),
      AccountInfoDouble(ACCOUNT_EQUITY),
      AccountInfoDouble(ACCOUNT_MARGIN_FREE),
      PositionsTotal(),
      TerminalInfoInteger(TERMINAL_BUILD)
   );
   string resp = "";
   PostJson("/api/mt5/bridge/heartbeat", payload, resp);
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
   PostJson("/api/mt5/bridge/ack", payload, resp);
}

void ProcessPollResponse(const string &resp)
{
   if(!ExtractJsonBool(resp, "hasOrder")) return;

   string orderId    = ExtractJsonString(resp, "id");
   string positionId = ExtractJsonString(resp, "positionId");
   string action     = ExtractJsonString(resp, "action");
   string rawSym     = ExtractJsonString(resp, "symbol");
   string side       = ExtractJsonString(resp, "side");
   double lots       = ExtractJsonDouble(resp, "lotSize");
   double sl         = ExtractJsonDouble(resp, "stopLoss");
   double tp         = ExtractJsonDouble(resp, "takeProfit");

   if(orderId == "" || rawSym == "") return;

   string sym = ResolveBrokerSymbol(rawSym);
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   if(digits <= 0) digits = 2;

   double normSl = sl > 0 ? NormalizeDouble(sl, digits) : 0.0;
   double normTp = tp > 0 ? NormalizeDouble(tp, digits) : 0.0;

   if(action == "OPEN")
   {
      MqlTradeRequest req;
      MqlTradeResult  res;
      ZeroMemory(req);
      ZeroMemory(res);

      bool isBuy = (side == "LONG");
      req.action       = TRADE_ACTION_DEAL;
      req.symbol       = sym;
      req.volume       = lots;
      req.type         = isBuy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      req.price        = SymbolInfoDouble(sym, isBuy ? SYMBOL_ASK : SYMBOL_BID);
      req.sl           = normSl;
      req.tp           = normTp;
      req.deviation    = (ulong)InpSlippagePts;
      req.magic        = (ulong)InpMagicNumber;
      req.comment      = "SBT:" + positionId;
      req.type_filling = ResolveFillingMode(sym);

      bool sent = OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode);
      ulong dealTicket = res.order > 0 ? res.order : res.deal;
      double execPrice = res.price;
      string msg = "MT5 Retcode " + IntegerToString(res.retcode) + (res.comment != "" ? (" " + res.comment) : "");
      AckOrder(orderId, sent, dealTicket, execPrice, msg);
      return;
   }

   if(action == "MODIFY_SLTP")
   {
      ulong posTicket = FindOpenTicketByTag(positionId, sym);
      if(posTicket == 0 || !PositionSelectByTicket(posTicket))
      {
         AckOrder(orderId, false, 0, 0.0, "Open MT5 position not found for modify");
         return;
      }
      MqlTradeRequest req;
      MqlTradeResult  res;
      ZeroMemory(req);
      ZeroMemory(res);

      req.action   = TRADE_ACTION_SLTP;
      req.position = posTicket;
      req.symbol   = PositionGetString(POSITION_SYMBOL);
      req.sl       = normSl;
      req.tp       = normTp;
      req.magic    = (ulong)InpMagicNumber;

      bool ok = OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode);
      string msg = ok ? "SL/TP modified in MT5" : ("MT5 Retcode " + IntegerToString(res.retcode) + " " + res.comment);
      AckOrder(orderId, ok, posTicket, 0.0, msg);
      return;
   }

   if(action == "CLOSE")
   {
      ulong posTicket = FindOpenTicketByTag(positionId, sym);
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

      req.action       = TRADE_ACTION_DEAL;
      req.position     = posTicket;
      req.symbol       = posSym;
      req.volume       = posVol;
      req.type         = (posType == POSITION_TYPE_BUY) ? ORDER_TYPE_SELL : ORDER_TYPE_BUY;
      req.price        = SymbolInfoDouble(posSym, (req.type == ORDER_TYPE_BUY) ? SYMBOL_ASK : SYMBOL_BID);
      req.deviation    = (ulong)InpSlippagePts;
      req.magic        = (ulong)InpMagicNumber;
      req.type_filling = ResolveFillingMode(posSym);

      bool ok = OrderSend(req, res) && IsTradeRetcodeSuccess(res.retcode);
      double closePx = res.price;
      string msg = ok ? "Position closed in MT5" : ("MT5 Retcode " + IntegerToString(res.retcode) + " " + res.comment);
      AckOrder(orderId, ok, posTicket, closePx, msg);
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
   EventSetTimer(MathMax(1, InpPollSec));
   SendHeartbeat();
   Print("[SBT Bridge] Active & polling ", InpBridgeBaseUrl);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   if(TimeCurrent() - g_lastHeartbeat >= 10)
   {
      g_lastHeartbeat = TimeCurrent();
      SendHeartbeat();
   }
   string pollResp = "";
   if(PostJson("/api/mt5/bridge/poll", "{}", pollResp))
   {
      ProcessPollResponse(pollResp);
   }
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
