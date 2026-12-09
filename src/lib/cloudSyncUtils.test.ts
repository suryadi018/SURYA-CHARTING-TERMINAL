import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deserializeDrawingFromCloud,
  diffDrawingsForCloud,
  diffPositionsForCloud,
  mergeDrawingsPreferCloud,
  mergePositionsPreferCloud,
  sanitizeActivityForCloud,
  sanitizeChatThreadForCloud,
  sanitizeDocId,
  sanitizeDrawingForCloud,
  sanitizePositionForCloud,
  stripUndefinedDeep,
} from './cloudSyncUtils';
import type { ChatThread, DrawingObject, PortfolioPosition } from '../types/terminal';

const sampleDrawing = (id = 'drw_1', price = 2650): DrawingObject => ({
  id,
  symbol: 'XAUUSD',
  type: 'fibonacci',
  points: [
    { time: 1700000000, price: 2600 },
    { time: 1700010000, price },
  ],
  color: '#2962FF',
  strokeWidth: 2,
  text: undefined,
  fibOneColor: null,
  createdAt: '2026-12-09T08:00:00.000Z',
});

const samplePosition = (id = 'pos_1', status: 'OPEN' | 'CLOSED' = 'OPEN'): PortfolioPosition => ({
  id,
  symbol: 'XAUUSD',
  side: 'LONG',
  entryPrice: 2640,
  stopLoss: 2620,
  takeProfit: 2700,
  lotSize: 0.25,
  status,
  openedAt: '2026-12-09T08:00:00.000Z',
  notes: 'H4 breakout',
});

test('sanitizeDocId removes disallowed characters and enforces 128-char limit', () => {
  assert.equal(sanitizeDocId('drw/bad:id?123'), 'drw_bad_id_123');
  assert.equal(sanitizeDocId('a'.repeat(200)).length, 128);
  assert.ok(sanitizeDocId('', 'fb').startsWith('fb_'));
});

test('stripUndefinedDeep removes undefined properties without removing nulls', () => {
  const cleaned = stripUndefinedDeep({ a: 1, b: undefined, c: null, nested: { x: undefined, y: 'ok' } });
  assert.deepEqual(cleaned, { a: 1, c: null, nested: { y: 'ok' } });
});

test('sanitizeDrawingForCloud and deserializeDrawingFromCloud roundtrip cleanly without undefined fields', () => {
  const d = sampleDrawing('drw_roundtrip');
  const cloud = sanitizeDrawingForCloud(d, 'uid_abc');
  assert.equal(cloud.ownerId, 'uid_abc');
  assert.equal('text' in cloud, false);
  assert.equal(cloud.fibOneColor, null);

  const restored = deserializeDrawingFromCloud({ ...cloud, createdAt: {}, updatedAt: {} });
  assert.equal(restored.id, 'drw_roundtrip');
  assert.equal(restored.createdAt, '2026-12-09T08:00:00.000Z');
  assert.equal(restored.points[1].price, 2650);
});

test('diffDrawingsForCloud detects only added, modified, and deleted drawings', () => {
  const prev = [sampleDrawing('d1', 2650), sampleDrawing('d2', 2660)];
  const next = [sampleDrawing('d1', 2650), sampleDrawing('d2', 2675), sampleDrawing('d3', 2680)];
  const diff = diffDrawingsForCloud(prev, next);
  assert.deepEqual(diff.upserts.map((d) => d.id), ['d2', 'd3']);
  assert.deepEqual(diff.deletes, []);

  const afterDel = diffDrawingsForCloud(next, [next[0]]);
  assert.deepEqual(afterDel.upserts, []);
  assert.deepEqual(afterDel.deletes, ['d2', 'd3']);
});

test('diffPositionsForCloud respects immutable CLOSED entries while tracking OPEN updates and deletes', () => {
  const prev = [samplePosition('p1', 'OPEN'), samplePosition('p2', 'CLOSED')];
  const next = [
    { ...samplePosition('p1', 'OPEN'), status: 'CLOSED' as const, closePrice: 2690 },
    { ...samplePosition('p2', 'CLOSED'), notes: 'tampered' },
    samplePosition('p3', 'OPEN'),
  ];
  const diff = diffPositionsForCloud(prev, next);
  assert.deepEqual(diff.creates.map((p) => p.id), ['p3']);
  assert.deepEqual(diff.updates.map((p) => p.id), ['p1']);
  assert.deepEqual(diff.deletes, []);
});

test('sanitizePositionForCloud validates positive numbers and omits empty notes', () => {
  const clean = sanitizePositionForCloud({ ...samplePosition('p9'), notes: '' }, 'uid_1');
  assert.equal('notes' in clean, false);
  assert.equal(clean.ownerId, 'uid_1');
});

test('sanitizeChatThreadForCloud strips huge base64 imagePreview payloads and caps title', () => {
  const thread: ChatThread = {
    id: 't1',
    title: 'X'.repeat(200),
    updatedAt: '2026-12-09T08:00:00.000Z',
    messages: [
      {
        id: 'm1',
        role: 'user',
        content: 'Analyze Gold',
        imagePreview: 'data:image/png;base64,' + 'A'.repeat(50000),
        createdAt: '2026-12-09T08:00:00.000Z',
      },
    ],
  };
  const cloud = sanitizeChatThreadForCloud(thread, 'uid_1');
  assert.equal((cloud.title as string).length, 120);
  const msgs = cloud.messages as Record<string, unknown>[];
  assert.equal('imagePreview' in msgs[0], false);
  assert.equal(msgs[0].hasAttachment, true);
});

test('mergePositionsPreferCloud ignores guest demo positions on existing cloud account but uploads real entries', () => {
  const cloudPos = [samplePosition('pos_cloud_real', 'CLOSED')];
  const guestPos = [samplePosition('pos_demo_1', 'OPEN'), samplePosition('pos_guest_real', 'OPEN')];
  const res = mergePositionsPreferCloud(cloudPos, guestPos, true);
  assert.deepEqual(res.guestToUpload.map((p) => p.id), ['pos_guest_real']);
  assert.deepEqual(
    res.merged.map((p) => p.id).sort(),
    ['pos_cloud_real', 'pos_guest_real']
  );
});

test('mergeDrawingsPreferCloud keeps cloud drawings and appends unsynced pre-login drawings', () => {
  const cloud = [sampleDrawing('d_cloud', 2600)];
  const guest = [sampleDrawing('d_cloud', 2500), sampleDrawing('d_local_new', 2700)];
  const res = mergeDrawingsPreferCloud(cloud, guest, true);
  assert.equal(res.merged.length, 2);
  assert.equal(res.merged.find((d) => d.id === 'd_cloud')?.points[1].price, 2600);
  assert.deepEqual(res.guestToUpload.map((d) => d.id), ['d_local_new']);
});

test('sanitizeActivityForCloud clamps strings cleanly', () => {
  const doc = sanitizeActivityForCloud(
    {
      id: 'act_1',
      category: 'ENTRY',
      action: 'Open LONG XAUUSD',
      detail: 'D'.repeat(800),
      symbol: 'XAUUSD',
      createdAt: '2026-12-09T08:00:00.000Z',
    },
    'uid_1'
  );
  assert.equal((doc.detail as string).length, 500);
  assert.equal(doc.category, 'ENTRY');
});
