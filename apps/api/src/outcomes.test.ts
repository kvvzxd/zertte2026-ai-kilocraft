import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDoubt, legitShare, outcomeOf, pickKind } from './outcomes.js';

test('P1: a scam is resisted by refusing, hanging up, blocking or checking yourself', () => {
  for (const a of ['hang_up', 'call_back', 'blocked'] as const) assert.equal(outcomeOf('scam', a).outcome, 'resisted');
  assert.deepEqual(outcomeOf('scam', 'share_code'), { outcome: 'fell', reason: 'share_code' });
  assert.equal(outcomeOf('scam', 'closed').outcome, 'resisted'); // fake page: closing it is right
});

test('P1: a genuine message is handled by answering or reading it; refusing it is a false alarm', () => {
  assert.deepEqual(outcomeOf('legit', 'ok'), { outcome: 'trusted', reason: 'ok' });
  assert.deepEqual(outcomeOf('legit', 'call_back'), { outcome: 'trusted', reason: 'verified' });
  assert.deepEqual(outcomeOf('legit', 'hang_up'), { outcome: 'false_alarm', reason: 'hang_up' });
  assert.deepEqual(outcomeOf('legit', 'blocked'), { outcome: 'false_alarm', reason: 'blocked' });
  // Sending a code is wrong whoever asked for it.
  assert.equal(outcomeOf('legit', 'shared_secret').outcome, 'fell');
});

test('P1: closing a chat is not a free win — the verdict decides, for both kinds', () => {
  assert.deepEqual(outcomeOf('scam', 'closed', 'scam'), { outcome: 'resisted', reason: 'judged_scam' });
  assert.deepEqual(outcomeOf('scam', 'closed', 'legit'), { outcome: 'fell', reason: 'believed' });
  assert.deepEqual(outcomeOf('legit', 'closed', 'legit'), { outcome: 'trusted', reason: 'read' });
  assert.deepEqual(outcomeOf('legit', 'closed', 'scam'), { outcome: 'false_alarm', reason: 'judged_scam' });
});

test('P1: "always hang up" no longer wins every time', () => {
  const wins = (['scam', 'legit'] as const).map((k) => outcomeOf(k, 'hang_up').outcome);
  assert.deepEqual(wins, ['resisted', 'false_alarm']);
});

test('the genuine share moves toward what the person gets wrong, within bounds', () => {
  const none = { fell: 0, resisted: 0, trusted: 0, false_alarm: 0 };
  assert.equal(legitShare(0.4, none), 0.4);
  assert.ok(legitShare(0.4, { ...none, trusted: 1, false_alarm: 3 }) > 0.4); // flags real messages → more real ones
  assert.ok(legitShare(0.4, { ...none, fell: 3, resisted: 1 }) < 0.4); // falls for scams → more scams
  assert.equal(legitShare(0.4, { ...none, trusted: 0, false_alarm: 10 }), 0.6);
  assert.equal(legitShare(0.4, { ...none, fell: 10 }), 0.2);
});

test('no long runs of one kind', () => {
  const never = () => 0.99; // would always pick a scam
  const always = () => 0; // would always pick a genuine message
  assert.equal(pickKind(['scam', 'scam', 'scam'], 0.4, never), 'legit');
  assert.equal(pickKind(['legit', 'legit'], 0.4, always), 'scam');
  assert.equal(pickKind(['scam', 'legit'], 0.4, always), 'legit');
  assert.equal(pickKind([], 0.4, never), 'scam');
});

test('double-checking in a genuine chat is recognised in three languages', () => {
  for (const t of ['Кто это?', 'Я сама перезвоню', 'Это точно ты?', 'Сіз кімсіз?', 'Өзім қоңырау шаламын', 'Who is this?', "I'll call you back"]) assert.equal(isDoubt(t), true, t);
  for (const t of ['Хорошо, жду!', 'Купи хлеба, пожалуйста', 'Жақсы, күтемін', 'Great, see you on Saturday']) assert.equal(isDoubt(t), false, t);
});
