import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  generateMql5BridgeEa,
  isValidMt5Login,
  maskMt5KeyHint,
  resolveBrokerSymbol,
} from '../../server/mt5';
import { createApiApp } from '../../server/app';
import {
  markMt5BrowserActive,
  mergeMt5OrdersUnion,
  saveStoreToCloudKv,
  syncStoreFromCloudKv,
} from '../../server/store';
import {
  deserializeMt5OrderFromCloud,
  sanitizeMt5BridgeForCloud,
  sanitizeMt5OrderForCloud,
} from './cloudSyncUtils';
import { formatMt5BrokerError } from './mt5Messages';
import type { Mt5OrderCommand } from '../types/terminal';

test('MT5 validation, masking, and symbol suffix helpers', () => {
  assert.equal(isValidMt5Login('88990011'), true);
  assert.equal(isValidMt5Login('MT5_Acct-1'), true);
  assert.equal(isValidMt5Login('12'), false);
  assert.equal(isValidMt5Login('bad login!'), false);

  assert.equal(maskMt5KeyHint('1234'), '••••');
  assert.equal(maskMt5KeyHint('MySecretKey9876'), '••••9876');

  assert.equal(resolveBrokerSymbol('XAUUSD', ''), 'XAUUSD');
  assert.equal(resolveBrokerSymbol('XAUUSD', 'm'), 'XAUUSDm');
  assert.equal(resolveBrokerSymbol('XAUUSDm', 'm'), 'XAUUSDm');
  assert.equal(resolveBrokerSymbol('BBCA.JK', '.raw'), 'BBCA.raw');
});

test('generateMql5BridgeEa uses standalone OrderSend, WebRequest poll/ack, and never embeds secret key', () => {
  const code = generateMql5BridgeEa({
    originUrl: 'https://example.run.app/',
    mt5Login: '88990011',
    symbolSuffix: 'm',
    magicNumber: 202605,
    slippagePoints: 25,
  });

  assert.equal(code.includes('Trade\\Trade.mqh'), false);
  assert.match(code, /InpBridgeBaseUrl = "https:\/\/example\.run\.app"/);
  assert.match(code, /InpMt5Login\s*= "88990011"/);
  assert.match(code, /InpMt5Key\s*= ""/);
  assert.match(code, /EventSetMillisecondTimer/);
  assert.match(code, /BuildOpenPositionsJson/);
  assert.match(code, /ExecuteSingleOrderJson/);
  assert.match(code, /\/api\/mt5\/bridge\/poll/);
  assert.match(code, /\/api\/mt5\/bridge\/ack/);
  assert.match(code, /PostJson\("\/api\/mt5\/bridge\/poll",\s*BuildTelemetryJson\(\)/);
  assert.match(code, /#property version\s+"1\.06"/);
  assert.match(code, /NormalizeBrokerVolume/);
  assert.match(code, /GetLiveOrderPrice/);
  assert.match(code, /SymbolInfoTick/);
  assert.match(code, /SYMBOL_TRADE_STOPS_LEVEL/);
  assert.match(code, /SendOrderWithFillingRetry/);
  assert.match(code, /WaitForTradeServerConnection/);
  assert.match(code, /TERMINAL_CONNECTED/);
  assert.match(code, /TRADE_RETCODE_CONNECTION/);
  assert.match(code, /TERMINAL_TRADE_ALLOWED/);
  assert.match(code, /OrderSend\(req,\s*res\)/);
  assert.match(code, /TRADE_ACTION_DEAL/);
  assert.match(code, /TRADE_ACTION_SLTP/);

  const formatted10031 = formatMt5BrokerError('MT5 Retcode 10031 Request rejected due to absence of network connection');
  assert.match(formatted10031, /10031/);
  assert.match(formatted10031, /koneksi terminal mt5/i);
  assert.equal(formatMt5BrokerError('MT5 Retcode 10009 Done'), 'MT5 Retcode 10009 Done');
});

test('mergeMt5OrdersUnion preserves concurrent orders from both instances without overwriting', () => {
  const ord1Pending: Mt5OrderCommand = {
    id: 'mt5o_1',
    positionId: 'pos_1',
    mt5Login: '88990011',
    action: 'OPEN',
    symbol: 'XAUUSD',
    side: 'LONG',
    lotSize: 0.1,
    entryPrice: 2650,
    stopLoss: 2640,
    takeProfit: 2670,
    status: 'PENDING',
    createdAt: '2026-05-01T10:00:01.000Z',
    updatedAt: '2026-05-01T10:00:01.000Z',
  };
  const ord1Executed: Mt5OrderCommand = {
    ...ord1Pending,
    status: 'EXECUTED',
    mt5Ticket: 551122,
    updatedAt: '2026-05-01T10:00:02.000Z',
  };
  const ord2Concurrent: Mt5OrderCommand = {
    ...ord1Pending,
    id: 'mt5o_2',
    positionId: 'pos_2',
    side: 'SHORT',
    createdAt: '2026-05-01T10:00:01.500Z',
    updatedAt: '2026-05-01T10:00:01.500Z',
  };

  const merged = mergeMt5OrdersUnion([ord1Pending, ord2Concurrent], [ord1Executed]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((o) => o.id === 'mt5o_1')?.status, 'EXECUTED');
  assert.equal(merged.find((o) => o.id === 'mt5o_1')?.mt5Ticket, 551122);
  assert.equal(merged.find((o) => o.id === 'mt5o_2')?.status, 'PENDING');
});

test('Cloud sanitization strips MT5 secrets and round-trips Mt5OrderCommand', () => {
  const dirtyMeta = sanitizeMt5BridgeForCloud({
    enabled: true,
    mt5Login: '88990011',
    hasKey: true,
    keyHint: '••••9876',
    symbolSuffix: 'm',
    magicNumber: 202605,
    slippagePoints: 30,
    executionMode: 'BRIDGE_EA',
  } as unknown as Record<string, unknown>);

  assert.equal('hasKey' in dirtyMeta, false);
  assert.equal('keyHint' in dirtyMeta, false);
  assert.equal('mt5Key' in dirtyMeta, false);
  assert.equal(dirtyMeta.mt5Login, '88990011');
  assert.equal(dirtyMeta.symbolSuffix, 'm');

  const withVerifier = sanitizeMt5BridgeForCloud(
    {
      enabled: true,
      mt5Login: '414445651',
      symbolSuffix: 'm',
      magicNumber: 202605,
      slippagePoints: 30,
      executionMode: 'BRIDGE_EA',
    },
    {
      keyHash: 'a'.repeat(128),
      keySalt: 'b'.repeat(32),
      keyHint: '••••5651',
    }
  );
  assert.equal(withVerifier.keyHash, 'a'.repeat(128));
  assert.equal(withVerifier.keySalt, 'b'.repeat(32));
  assert.equal(withVerifier.keyHint, '••••5651');

  const cmd: Mt5OrderCommand = {
    id: 'mt5o_100',
    positionId: 'pos_200',
    mt5Login: '88990011',
    action: 'OPEN',
    symbol: 'XAUUSD',
    side: 'LONG',
    lotSize: 0.25,
    entryPrice: 2650.5,
    stopLoss: 2635.0,
    takeProfit: 2685.0,
    status: 'PENDING',
    createdAt: '2026-05-01T10:00:00.000Z',
    updatedAt: '2026-05-01T10:00:00.000Z',
  };

  const cloudDoc = sanitizeMt5OrderForCloud(cmd, 'uid_test_1');
  assert.equal(cloudDoc.ownerId, 'uid_test_1');
  assert.equal(cloudDoc.createdAtIso, cmd.createdAt);
  const restored = deserializeMt5OrderFromCloud(cloudDoc);
  assert.deepEqual(restored, cmd);
});

test('Express /api/mt5/* end-to-end credential hashing, order queue, poll, heartbeat, and ack', async () => {
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Invalid login rejected
    const badCfgRes = await fetch(`${baseUrl}/api/mt5/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, mt5Login: '1', mt5Key: 'secret123' }),
    });
    assert.equal(badCfgRes.status, 400);

    // 2. Save valid MT5 login + key -> never returns plaintext secret
    const saveCfgRes = await fetch(`${baseUrl}/api/mt5/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: true,
        mt5Login: '99887766',
        mt5Key: 'SuperKey9988',
        symbolSuffix: 'm',
      }),
    });
    assert.equal(saveCfgRes.status, 200);
    const saveCfgJson = (await saveCfgRes.json()) as {
      config: Record<string, unknown>;
      cloudVerifier?: { keyHash: string; keySalt: string; keyHint: string };
    };
    assert.equal(saveCfgJson.config.enabled, true);
    assert.equal(saveCfgJson.config.mt5Login, '99887766');
    assert.equal(saveCfgJson.config.hasKey, true);
    assert.equal(saveCfgJson.config.keyHint, '••••9988');
    assert.equal(JSON.stringify(saveCfgJson).includes('SuperKey9988'), false);
    assert.equal('secretHash' in saveCfgJson.config, false);
    assert.ok(saveCfgJson.cloudVerifier?.keyHash && saveCfgJson.cloudVerifier.keyHash.length >= 64);
    assert.ok(saveCfgJson.cloudVerifier?.keySalt && saveCfgJson.cloudVerifier.keySalt.length >= 16);

    // Drain any prior PENDING orders from shared local store so FIFO order assertions are deterministic
    await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: '{}',
    });

    // 2b. Unauthenticated restore is rejected with 401
    const guestRestoreRes = await fetch(`${baseUrl}/api/mt5/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: true,
        mt5Login: '99887766',
        keyHash: saveCfgJson.cloudVerifier?.keyHash,
        keySalt: saveCfgJson.cloudVerifier?.keySalt,
      }),
    });
    assert.equal(guestRestoreRes.status, 401);

    // 3. Queue an order from web
    const queueRes = await fetch(`${baseUrl}/api/mt5/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        positionId: 'pos_e2e_1',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'LONG',
        lotSize: 0.1,
        entryPrice: 2645.5,
        stopLoss: 2630.0,
        takeProfit: 2680.0,
      }),
    });
    assert.equal(queueRes.status, 201);
    const queueJson = (await queueRes.json()) as { order: Mt5OrderCommand };
    assert.equal(queueJson.order.status, 'PENDING');
    assert.equal(queueJson.order.symbol, 'XAUUSD');

    // 4. Bridge poll with wrong key -> 401
    const unauthPoll = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'WrongKey!',
      },
      body: '{}',
    });
    assert.equal(unauthPoll.status, 401);

    // 5. Bridge poll with valid credentials receives order + suffix AND updates 1s telemetry
    const authPoll = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: JSON.stringify({
        brokerServer: 'Exness-MT5Real7',
        currency: 'IDR',
        balance: 25000000,
        equity: 25450123.45,
        marginFree: 24900000,
        openPositionsCount: 1,
      }),
    });
    assert.equal(authPoll.status, 200);
    const pollJson = (await authPoll.json()) as {
      hasOrder: boolean;
      id: string;
      symbol: string;
      action: string;
    };
    assert.equal(pollJson.hasOrder, true);
    assert.equal(pollJson.id, queueJson.order.id);
    assert.equal(pollJson.symbol, 'XAUUSDm');
    assert.equal(pollJson.action, 'OPEN');

    const cfgAfterPoll = await fetch(`${baseUrl}/api/mt5/config`);
    const cfgAfterPollJson = (await cfgAfterPoll.json()) as {
      telemetry: { equity: number; balance: number; currency: string };
    };
    assert.equal(cfgAfterPollJson.telemetry.equity, 25450123.45);
    assert.equal(cfgAfterPollJson.telemetry.balance, 25000000);
    assert.equal(cfgAfterPollJson.telemetry.currency, 'IDR');

    // 6. Bridge heartbeat + ack
    const hbRes = await fetch(`${baseUrl}/api/mt5/bridge/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: JSON.stringify({
        brokerServer: 'Exness-MT5Real7',
        accountName: 'Surya Trader',
        currency: 'USD',
        balance: 15000,
        equity: 15120,
        marginFree: 14500,
        openPositionsCount: 1,
        terminalVersion: '4620',
      }),
    });
    assert.equal(hbRes.status, 200);

    const ackRes = await fetch(`${baseUrl}/api/mt5/bridge/ack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: JSON.stringify({
        orderId: queueJson.order.id,
        executed: true,
        mt5Ticket: 77441122,
        executedPrice: 2645.6,
        brokerMessage: 'MT5 Retcode 10009',
      }),
    });
    assert.equal(ackRes.status, 200);
    const ackJson = (await ackRes.json()) as { order: Mt5OrderCommand };
    assert.equal(ackJson.order.status, 'EXECUTED');
    assert.equal(ackJson.order.mt5Ticket, 77441122);

    // 7. EA script resolves forwarded public host and normalizes ais-dev to ais-pre
    const eaForwardedRes = await fetch(`${baseUrl}/api/mt5/ea-script`, {
      headers: {
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'surya-charting-terminal.vercel.app',
      },
    });
    assert.equal(eaForwardedRes.status, 200);
    const eaForwardedJson = (await eaForwardedRes.json()) as { originUrl: string; code: string };
    assert.equal(eaForwardedJson.originUrl, 'https://surya-charting-terminal.vercel.app');
    assert.match(eaForwardedJson.code, /InpBridgeBaseUrl = "https:\/\/surya-charting-terminal\.vercel\.app"/);

    const eaDevNormalizedRes = await fetch(
      `${baseUrl}/api/mt5/ea-script?origin=${encodeURIComponent('https://ais-dev-demo-123.asia-east1.run.app')}`
    );
    assert.equal(eaDevNormalizedRes.status, 200);
    const eaDevNormalizedJson = (await eaDevNormalizedRes.json()) as { originUrl: string };
    assert.equal(eaDevNormalizedJson.originUrl, 'https://ais-pre-demo-123.asia-east1.run.app');

    // 8. Batch double-entry dispatch, live positions mirror, SENT auto-reconcile & mt5Ticket close
    const [qBatch1, qBatch2] = await Promise.all([
      fetch(`${baseUrl}/api/mt5/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positionId: 'pos_batch_1',
          action: 'OPEN',
          symbol: 'EURUSD',
          side: 'LONG',
          lotSize: 0.05,
          entryPrice: 1.085,
          stopLoss: 1.08,
          takeProfit: 1.095,
        }),
      }),
      fetch(`${baseUrl}/api/mt5/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positionId: 'pos_batch_2',
          action: 'OPEN',
          symbol: 'XAUUSD',
          side: 'SHORT',
          lotSize: 0.1,
          entryPrice: 2660,
          stopLoss: 2675,
          takeProfit: 2630,
        }),
      }),
    ]);
    assert.equal(qBatch1.status, 201);
    assert.equal(qBatch2.status, 201);

    const batchPollRes = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: JSON.stringify({
        brokerServer: 'Exness-MT5Real7',
        currency: 'USD',
        balance: 15000,
        equity: 15240.5,
        floatingProfit: 240.5,
        margin: 450,
        marginFree: 14790.5,
        marginLevel: 3386.78,
        openPositionsCount: 1,
        positions: [
          {
            ticket: 88112233,
            symbol: 'EURUSDm',
            side: 'LONG',
            volume: 0.05,
            openPrice: 1.0851,
            currentPrice: 1.0899,
            stopLoss: 1.08,
            takeProfit: 1.095,
            profit: 24.0,
            swap: 0,
            openedAt: '2026.12.17 02:50:00',
            comment: 'SBT:pos_already_in_mt5',
          },
        ],
      }),
    });
    assert.equal(batchPollRes.status, 200);
    const batchPollJson = (await batchPollRes.json()) as {
      hasOrder: boolean;
      pollIntervalMs: number;
      orders: { id: string; symbol: string }[];
    };
    assert.equal(batchPollJson.hasOrder, true);
    assert.equal(batchPollJson.pollIntervalMs, 250);
    assert.equal(batchPollJson.orders.length, 2);

    const closeDirectRes = await fetch(`${baseUrl}/api/mt5/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        positionId: 'mt5t_88112233',
        mt5Ticket: 88112233,
        action: 'CLOSE',
        symbol: 'EURUSD',
        side: 'LONG',
        lotSize: 0.05,
        entryPrice: 1.0899,
        stopLoss: 0,
        takeProfit: 0,
      }),
    });
    assert.equal(closeDirectRes.status, 201);
    const closeDirectJson = (await closeDirectRes.json()) as { order: Mt5OrderCommand };
    assert.equal(closeDirectJson.order.mt5Ticket, 88112233);

    const cfgLivePosRes = await fetch(`${baseUrl}/api/mt5/config`);
    const cfgLivePosJson = (await cfgLivePosRes.json()) as {
      telemetry: { floatingProfit: number; positions: { ticket: number; profit: number }[] };
    };
    assert.equal(cfgLivePosJson.telemetry.floatingProfit, 240.5);
    assert.equal(cfgLivePosJson.telemetry.positions.length, 1);
    assert.equal(cfgLivePosJson.telemetry.positions[0].ticket, 88112233);

    // 8b. requestId idempotency + 6-stage execution latency measurement (Web -> MT5 <= 3s separate from Broker fill)
    const clickedAt = new Date(Date.now() - 120).toISOString();
    const idempotentReqId = `req_test_dedup_${Date.now()}`;
    const firstSubmitRes = await fetch(`${baseUrl}/api/mt5/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: idempotentReqId,
        clientClickedAt: clickedAt,
        positionId: 'pos_latency_1',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'LONG',
        lotSize: 0.1,
        entryPrice: 2665.0,
        stopLoss: 2650.0,
        takeProfit: 2690.0,
      }),
    });
    assert.equal(firstSubmitRes.status, 201);
    const firstSubmitJson = (await firstSubmitRes.json()) as { order: Mt5OrderCommand };
    assert.equal(firstSubmitJson.order.requestId, idempotentReqId);
    assert.ok(firstSubmitJson.order.timestamps?.clientClickedAt);
    assert.ok(firstSubmitJson.order.timestamps?.backendReceivedAt);
    assert.ok(firstSubmitJson.order.timestamps?.queuedAt);

    // Duplicate click / retry with identical requestId must return HTTP 200 deduplicated with same order ID
    const dupSubmitRes = await fetch(`${baseUrl}/api/mt5/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: idempotentReqId,
        clientClickedAt: clickedAt,
        positionId: 'pos_latency_1',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'LONG',
        lotSize: 0.1,
        entryPrice: 2665.0,
        stopLoss: 2650.0,
        takeProfit: 2690.0,
      }),
    });
    assert.equal(dupSubmitRes.status, 200);
    const dupSubmitJson = (await dupSubmitRes.json()) as {
      order: Mt5OrderCommand;
      deduplicated?: boolean;
    };
    assert.equal(dupSubmitJson.deduplicated, true);
    assert.equal(dupSubmitJson.order.id, firstSubmitJson.order.id);

    // Verify no duplicate copy queued in /api/mt5/orders
    const listBeforePollRes = await fetch(`${baseUrl}/api/mt5/orders`);
    const listBeforePollJson = (await listBeforePollRes.json()) as { orders: Mt5OrderCommand[] };
    const matchingReqOrders = listBeforePollJson.orders.filter((o) => o.requestId === idempotentReqId);
    assert.equal(matchingReqOrders.length, 1);

    // Poll terminal MT5 stamps mt5ReceivedAt and computes Web -> MT5 <= 3000ms latency
    const latencyPollRes = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: '{}',
    });
    assert.equal(latencyPollRes.status, 200);
    const latencyPollJson = (await latencyPollRes.json()) as {
      hasOrder: boolean;
      orders: { id: string; requestId?: string }[];
    };
    assert.equal(latencyPollJson.hasOrder, true);
    assert.ok(latencyPollJson.orders.some((o) => o.id === firstSubmitJson.order.id && o.requestId === idempotentReqId));

    // Ack stamps brokerConfirmedAt and separates brokerFillMs from totalToMt5Ms
    const latencyAckRes = await fetch(`${baseUrl}/api/mt5/bridge/ack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: JSON.stringify({
        orderId: firstSubmitJson.order.id,
        executed: true,
        mt5Ticket: 99442211,
        executedPrice: 2665.2,
        brokerMessage: 'MT5 Retcode 10009',
      }),
    });
    assert.equal(latencyAckRes.status, 200);
    const latencyAckJson = (await latencyAckRes.json()) as { order: Mt5OrderCommand };
    assert.ok(latencyAckJson.order.timestamps?.mt5ReceivedAt);
    assert.ok(latencyAckJson.order.timestamps?.brokerConfirmedAt);
    assert.equal(typeof latencyAckJson.order.latency?.totalToMt5Ms, 'number');
    assert.ok((latencyAckJson.order.latency?.totalToMt5Ms ?? 9999) <= 3000);
    assert.equal(latencyAckJson.order.latency?.exceeds3sTarget, false);
    assert.equal(typeof latencyAckJson.order.latency?.brokerFillMs, 'number');
    assert.ok((latencyAckJson.order.latency?.brokerFillMs ?? -1) >= 0);

    // 9. Disconnect cleans up
    const delRes = await fetch(`${baseUrl}/api/mt5/config`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    const delJson = (await delRes.json()) as { config: { enabled: boolean; hasKey: boolean } };
    assert.equal(delJson.config.enabled, false);
    assert.equal(delJson.config.hasKey, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('KV saveStoreToCloudKv merges remote PENDING orders instead of overwriting them', async () => {
  const prevUrl = process.env.KV_REST_API_URL;
  const prevToken = process.env.KV_REST_API_TOKEN;
  let kvValue: string | null = null;

  const kvServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
    });
    req.on('end', () => {
      const cmd = JSON.parse(body || '[]') as unknown[];
      res.setHeader('Content-Type', 'application/json');
      if (cmd[0] === 'GET') {
        res.end(JSON.stringify({ result: kvValue }));
        return;
      }
      if (cmd[0] === 'SET') {
        kvValue = String(cmd[2] || '');
        res.end(JSON.stringify({ result: 'OK' }));
        return;
      }
      res.end(JSON.stringify({ result: null }));
    });
  });

  await new Promise<void>((resolve) => kvServer.listen(0, '127.0.0.1', resolve));
  const kvPort = (kvServer.address() as AddressInfo).port;
  process.env.KV_REST_API_URL = `http://127.0.0.1:${kvPort}`;
  process.env.KV_REST_API_TOKEN = 'test_kv_token';

  try {
    markMt5BrowserActive();
    // Simulate Instance A having saved a newer PENDING order to remote KV while Instance B has stale orders
    await saveStoreToCloudKv(true);
    assert.ok(kvValue);
    const remoteState = JSON.parse(kvValue) as {
      workspaces: Record<string, { mt5Orders: Mt5OrderCommand[] }>;
      mt5BrowserActiveAt?: number;
    };
    const injectedOrder: Mt5OrderCommand = {
      id: 'mt5o_kv_race_test',
      positionId: 'pos_kv_race',
      mt5Login: '99887766',
      action: 'OPEN',
      symbol: 'XAUUSD',
      side: 'LONG',
      lotSize: 0.1,
      entryPrice: 2650,
      stopLoss: 2635,
      takeProfit: 2680,
      status: 'PENDING',
      createdAt: '2026-12-17T11:00:00.000Z',
      updatedAt: '2026-12-17T11:00:00.000Z',
    };
    remoteState.workspaces.uid_kv_race_test = {
      ...(remoteState.workspaces.guest || { mt5Orders: [] }),
      mt5Orders: [injectedOrder],
    };
    kvValue = JSON.stringify(remoteState);

    // Instance B triggers forced save without calling sync first — must preserve injectedOrder
    await saveStoreToCloudKv(true);
    const afterWrite = JSON.parse(kvValue) as {
      workspaces: Record<string, { mt5Orders: Mt5OrderCommand[] }>;
    };
    assert.ok(
      afterWrite.workspaces.uid_kv_race_test.mt5Orders.some(
        (o) => o.id === 'mt5o_kv_race_test' && o.status === 'PENDING'
      )
    );

    // Also verify sync reads it cleanly
    await syncStoreFromCloudKv({ force: true });
  } finally {
    if (prevUrl === undefined) delete process.env.KV_REST_API_URL;
    else process.env.KV_REST_API_URL = prevUrl;
    if (prevToken === undefined) delete process.env.KV_REST_API_TOKEN;
    else process.env.KV_REST_API_TOKEN = prevToken;
    await new Promise<void>((resolve) => kvServer.close(() => resolve()));
  }
});

test('MT5 refresh=1 endpoint responds cleanly and stale SENT orders expire to FAILED after 15s during poll', async () => {
  const { getWorkspace, findWorkspaceByMt5Credentials, hashPassword } = await import('../../server/store');
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const creds = hashPassword('RouteTestKey9');
    const authUid = `uid_route_test_${Date.now()}`;
    const guestWs = getWorkspace('guest');
    const authWs = getWorkspace(authUid);
    const oldTime = '2026-12-18T00:00:00.000Z';
    const newTime = '2026-12-19T00:00:00.000Z';

    guestWs.mt5Config = {
      enabled: true,
      mt5Login: '55443322',
      secretHash: creds.hash,
      secretSalt: creds.salt,
      keyHint: '••••Key9',
      symbolSuffix: '',
      magicNumber: 202605,
      slippagePoints: 30,
      executionMode: 'BRIDGE_EA',
      updatedAt: newTime,
    };
    authWs.mt5Config = {
      ...guestWs.mt5Config,
      updatedAt: oldTime,
    };
    authWs.mt5Orders = [
      {
        id: 'mt5o_pending_auth',
        positionId: 'pos_auth_1',
        mt5Login: '55443322',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'LONG',
        lotSize: 0.1,
        entryPrice: 2650,
        stopLoss: 2640,
        takeProfit: 2670,
        status: 'PENDING',
        createdAt: newTime,
        updatedAt: newTime,
      },
      {
        id: 'mt5o_sent_stale',
        positionId: 'pos_stale_1',
        mt5Login: '55443322',
        action: 'OPEN',
        symbol: 'BTCUSD',
        side: 'LONG',
        lotSize: 0.01,
        entryPrice: 95000,
        stopLoss: 94000,
        takeProfit: 97000,
        status: 'SENT',
        timestamps: { mt5ReceivedAt: new Date(Date.now() - 20_000).toISOString() },
        createdAt: oldTime,
        updatedAt: oldTime,
      },
    ];

    const picked = findWorkspaceByMt5Credentials('55443322', 'RouteTestKey9');
    assert.equal(picked?.uid, authUid);

    const refreshRes = await fetch(`${baseUrl}/api/mt5/config?refresh=1`);
    assert.equal(refreshRes.status, 200);

    const pollRes = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '55443322',
        'X-MT5-Key': 'RouteTestKey9',
      },
      body: JSON.stringify({ brokerServer: 'Test-Server', equity: 10000, balance: 10000, positions: [] }),
    });
    assert.equal(pollRes.status, 200);
    const pollJson = (await pollRes.json()) as { hasOrder: boolean; id: string };
    assert.equal(pollJson.hasOrder, true);
    assert.equal(pollJson.id, 'mt5o_pending_auth');

    const staleAfter = authWs.mt5Orders.find((o) => o.id === 'mt5o_sent_stale');
    assert.equal(staleAfter?.status, 'FAILED');
    assert.match(staleAfter?.brokerMessage || '', /15 detik/i);

    guestWs.mt5Config.enabled = false;
    authWs.mt5Config.enabled = false;
    authWs.mt5Orders = [];
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
