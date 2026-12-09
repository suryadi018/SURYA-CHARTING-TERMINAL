import assert from 'node:assert/strict';
import test from 'node:test';
import { safeParseJson, sanitizeApiKeyValue } from './safeJson.ts';

test('safeParseJson parses valid JSON payloads cleanly', async () => {
  const res = new Response(JSON.stringify({ ok: true, price: 3750.5 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await safeParseJson<{ ok: boolean; price: number }>(res);
  assert.equal(data.ok, true);
  assert.equal(data.price, 3750.5);
});

test('safeParseJson throws readable Indonesian error instead of SyntaxError on <!doctype html>', async () => {
  const html = '<!doctype html><html><body>502 Bad Gateway</body></html>';
  const res = new Response(html, { status: 502, headers: { 'Content-Type': 'text/html' } });
  await assert.rejects(
    () => safeParseJson(res),
    (err: Error) => {
      assert.ok(err.message.includes('502'));
      assert.ok(!err.message.includes("Unexpected token '<'"));
      return true;
    }
  );
});

test('safeParseJson throws HTTP status error on empty non-OK response', async () => {
  const res = new Response('', { status: 504 });
  await assert.rejects(() => safeParseJson(res), /504/);
});

test('sanitizeApiKeyValue extracts single valid key when duplicated with spaces, newlines, or quotes', () => {
  const dup = '  "AQ.Ab8RN6ExampleKey123\nAQ.Ab8RN6ExampleKey123 AQ.Ab8RN6ExampleKey123"  ';
  assert.equal(sanitizeApiKeyValue(dup), 'AQ.Ab8RN6ExampleKey123');
  assert.equal(sanitizeApiKeyValue('AIzaSyExampleKey456'), 'AIzaSyExampleKey456');
  assert.equal(sanitizeApiKeyValue('   '), '');
});

