import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGate, LlmBusyError } from './llmGate.js';

const tick = () => new Promise((r) => setImmediate(r));

test('X1: strangers beyond the queue are refused at once', async () => {
  const g = createGate({ maxActive: 1, maxQueued: 2 });
  const busy = await g.acquire(false, 1000);
  const waiting = [g.acquire(false, 1000), g.acquire(false, 1000)];
  await assert.rejects(g.acquire(false, 1000), (e) => e instanceof LlmBusyError && e.reason === 'queue_full');
  assert.deepEqual(g.stats(), { active: 1, queued: 2 });
  busy();
  (await waiting[0]!)();
  (await waiting[1]!)();
  assert.deepEqual(g.stats(), { active: 0, queued: 0 });
});

test('X1: priority callers go ahead of strangers and are never refused', async () => {
  const g = createGate({ maxActive: 1, maxQueued: 1 });
  const order: string[] = [];
  const busy = await g.acquire(false, 1000);
  const stranger = g.acquire(false, 1000).then((rel) => (order.push('stranger'), rel));
  const demo1 = g.acquire(true, 1000).then((rel) => (order.push('demo1'), rel));
  const demo2 = g.acquire(true, 1000).then((rel) => (order.push('demo2'), rel));
  busy();
  (await demo1)();
  (await demo2)();
  (await stranger)();
  assert.deepEqual(order, ['demo1', 'demo2', 'stranger']);
});

test('X1: a caller that waited too long leaves the queue', async () => {
  const g = createGate({ maxActive: 1, maxQueued: 2 });
  const busy = await g.acquire(false, 1000);
  await assert.rejects(g.acquire(false, 20), (e) => e instanceof LlmBusyError && e.reason === 'wait_timeout');
  assert.deepEqual(g.stats(), { active: 1, queued: 0 });
  busy();
  busy(); // releasing twice must not free a second slot
  await tick();
  assert.deepEqual(g.stats(), { active: 0, queued: 0 });
});
