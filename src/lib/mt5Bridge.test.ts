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
  deserializeMt5OrderFromCloud,
  sanitizeMt5BridgeForCloud,
  sanitizeMt5OrderForCloud,
} from './cloudSyncUtils';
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
  assert.match(code, /\/api\/mt5\/bridge\/poll/);
  assert.match(code, /\/api\/mt5\/bridge\/ack/);
  assert.match(code, /OrderSend\(req,\s*res\)/);
  assert.match(code, /TRADE_ACTION_DEAL/);
  assert.match(code, /TRADE_ACTION_SLTP/);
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

    // 5. Bridge poll with valid credentials receives order + suffix
    const authPoll = await fetch(`${baseUrl}/api/mt5/bridge/poll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-MT5-Login': '99887766',
        'X-MT5-Key': 'SuperKey9988',
      },
      body: '{}',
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

    // 8. Disconnect cleans up
    const delRes = await fetch(`${baseUrl}/api/mt5/config`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    const delJson = (await delRes.json()) as { config: { enabled: boolean; hasKey: boolean } };
    assert.equal(delJson.config.enabled, false);
    assert.equal(delJson.config.hasKey, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
