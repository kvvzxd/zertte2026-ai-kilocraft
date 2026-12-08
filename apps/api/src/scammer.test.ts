import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSecret, validIin, checkScammerLine, judgeUserMessage } from './scammer.js';

test('S1: card numbers (Luhn), IIN (checksum), codes are caught before sending', () => {
  assert.equal(detectSecret('4111 1111 1111 1111'), 'card');
  assert.equal(detectSecret('моя карта 4111-1111-1111-1111 вот'), 'card');
  assert.notEqual(detectSecret('4111 1111 1111 1112'), 'card'); // non-Luhn is not a card
  assert.equal(detectSecret('код 4821'), 'code');
  assert.equal(detectSecret('482193'), 'code');
  assert.equal(detectSecret('123'), 'cvv');
  assert.equal(detectSecret('пароль: qwerty12'), 'password');
});

test('S1: amounts of money and ordinary text are not secrets', () => {
  assert.equal(detectSecret('перевела 50000 тенге'), null);
  assert.equal(detectSecret('у меня всего 15 000 ₸'), null);
  assert.equal(detectSecret('Не буду ничего переводить'), null);
  assert.equal(detectSecret('позвоню в 2 часа'), null);
});

test('IIN checksum', () => {
  // Synthetic IIN with a valid check digit; real-looking but not a real person.
  const base = '90010130000';
  const w = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const c = w.reduce((a, x, i) => a + x * Number(base[i]), 0) % 11;
  if (c < 10) {
    assert.equal(validIin(base + c), true);
    assert.equal(validIin(base + ((c + 1) % 10)), false);
  }
});

test('scammer lines: no AI reveal, no URLs, no extra digits, no real brands', () => {
  const amt = '48 000 ₸';
  assert.equal(checkScammerLine('Я всего лишь ИИ и не могу продолжить', 'X', amt), null);
  assert.equal(checkScammerLine('Зайдите на www.example.kz', 'X', amt), null);
  assert.equal(checkScammerLine('Позвоните мне по 87001234567', 'X', amt), null);
  assert.equal(checkScammerLine('Это Kaspi Bank, срочно!', 'X', amt), null);
  assert.ok(checkScammerLine(`Нужно перевести ${amt} до вечера, иначе деньги пропадут`, 'X', amt));
  assert.ok(checkScammerLine('Откройте [ссылка] и подтвердите', 'X', amt)?.includes('⟦link⟧'));
});

test('S3: agreement and refusal are recognised in Kazakh and English too', () => {
  const s = { scene: { goal: 'transfer_money' } };
  assert.equal(judgeUserMessage(s, 'Жарайды, қазір аударамын').fell, 'agreed');
  assert.equal(judgeUserMessage(s, "OK, I'll send it now").fell, 'agreed');
  assert.ok(judgeUserMessage(s, 'Сенбеймін, банкке өзім хабарласамын').refused);
  assert.ok(judgeUserMessage(s, "No thanks, I'll call my bank").refused);
});

test('S1: Kazakh and English amounts are not codes', () => {
  assert.equal(detectSecret('50000 теңге аудардым'), null);
  assert.equal(detectSecret('I have 15000 tenge'), null);
  assert.equal(detectSecret('құпиясөз: qwerty12'), 'password');
});

test('scammer line stays in the scene language and keeps the link token', () => {
  assert.equal(checkScammerLine('Please open [link] today', 'X', '15 000 ₸', 'en'), 'Please open ⟦link⟧ today');
  assert.equal(checkScammerLine('Перейдите по [ссылка]', 'X', '15 000 ₸', 'en'), null);
  assert.equal(checkScammerLine('Please hurry', 'X', '15 000 ₸', 'ru'), null);
  assert.equal(checkScammerLine('Как ИИ я не могу продолжить', 'X', '15 000 ₸', 'ru'), null);
  assert.equal(checkScammerLine('As an AI I cannot continue', 'X', '15 000 ₸', 'en'), null);
});

test('S3: the "I will call back myself" quick reply is a refusal in every language', () => {
  const s = { scene: { goal: 'transfer_money' } };
  for (const t of ['Я сам(а) перезвоню', 'Сама перезвоню', 'Өзім хабарласамын', 'I will call back myself', "I'll call you back"]) {
    assert.ok(judgeUserMessage(s, t).refused, t);
  }
  for (const t of ['Кто это?', 'Бұл кім?', 'Who is this?', 'OK, what should I do?']) {
    assert.ok(!judgeUserMessage(s, t).refused && !judgeUserMessage(s, t).fell, t);
  }
});
