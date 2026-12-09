import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildForwardedWheelInit,
  shouldDrawingFillInterceptPointer,
  shouldForwardWheelEvent,
} from './chartInteraction';

test('shouldDrawingFillInterceptPointer lets chart pan through unselected & locked zones and all fib bands', () => {
  // Fibonacci / Fib Extension shaded bands never block chart panning
  assert.equal(shouldDrawingFillInterceptPointer('fibonacci', false, false, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('fibonacci', true, false, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('fib_extension', true, false, 'cursor'), false);

  // Unselected Rectangle / Position / Channel let drags pass through interior to pan chart
  assert.equal(shouldDrawingFillInterceptPointer('rectangle', false, false, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('long_position', false, false, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('parallel_channel', false, false, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('circle', false, false, 'cursor'), false);

  // Selected & unlocked Rectangle / Position can be dragged from interior
  assert.equal(shouldDrawingFillInterceptPointer('rectangle', true, false, 'cursor'), true);
  assert.equal(shouldDrawingFillInterceptPointer('long_position', true, false, 'cursor'), true);

  // Locked drawing never blocks chart panning even when selected
  assert.equal(shouldDrawingFillInterceptPointer('rectangle', true, true, 'cursor'), false);
  assert.equal(shouldDrawingFillInterceptPointer('long_position', true, true, 'cursor'), false);

  // Eraser can click any drawing fill, preview never intercepts
  assert.equal(shouldDrawingFillInterceptPointer('fibonacci', false, false, 'eraser'), true);
  assert.equal(shouldDrawingFillInterceptPointer('rectangle', true, false, 'cursor', true), false);
});

test('shouldForwardWheelEvent forwards wheel from sibling overlays only', () => {
  assert.equal(shouldForwardWheelEvent(false, false), true);
  assert.equal(shouldForwardWheelEvent(true, false), false);
  assert.equal(shouldForwardWheelEvent(false, true), false);
});

test('buildForwardedWheelInit preserves cursor coordinates and delta values cleanly', () => {
  const init = buildForwardedWheelInit({
    clientX: 640,
    clientY: 420,
    screenX: 640,
    screenY: 520,
    deltaX: -12,
    deltaY: -120,
    deltaZ: 0,
    deltaMode: 0,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
  });

  assert.equal(init.bubbles, true);
  assert.equal(init.cancelable, true);
  assert.equal(init.clientX, 640);
  assert.equal(init.clientY, 420);
  assert.equal(init.deltaY, -120);
  assert.equal(init.deltaX, -12);
});
