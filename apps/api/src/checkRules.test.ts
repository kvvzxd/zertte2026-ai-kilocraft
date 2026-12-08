import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules } from './checkRules.js';

const risk = (t: string, lang: 'ru' | 'kk' | 'en' = 'ru') => rules(t, lang).risk;

test('Kazakh: asking for the code is caught in any case form', () => {
  for (const t of [
    'Күмәнді операцияға байланысты картаңыз бұғатталды. Бұғаттан шығару үшін SMS кодын маманға айтыңыз: +7 701 000 00 00',
    'Кодты маған айтыңызшы, тексеремін',
    'SMS-тегі кодыңызды осы нөмірге жіберіңіз',
    'Растау кодын хабарлаңыз',
    'Картаның артындағы үш санды айтуыңыз керек',
  ]) {
    assert.equal(risk(t, 'kk'), 'high', t);
  }
});

test('Kazakh: the bank’s own warnings about codes stay low', () => {
  for (const t of [
    'Растау коды: 4821. Кодты ешкімге айтпаңыз.',
    'Сіздің кодыңыз 4821. Оны ешкімге жібермеңіз, банк қызметкерлері кодты сұрамайды.',
    'Растау коды жіберілді. Ол 5 минут жарамды.',
    'Аударым сәтті орындалды: 12 000 ₸.',
  ]) {
    assert.equal(risk(t, 'kk'), 'low', t);
  }
});

test('Kazakh: parcel fee + deadline + link and "relative on a new number" reach high', () => {
  assert.equal(risk('Сәлемдемеңіз қоймада тұр. 24 сағат ішінде жеткізу ақысын 350 ₸ төлеңіз, әйтпесе ол қайтарылады: posylka-kz.top/pay', 'kk'), 'high');
  assert.equal(risk('Мама, бұл менмін, жаңа нөмірден жазып тұрмын, ескісі бұзылды. Ақша керек, осы картаға 50 000 ₸ аудара салшы', 'kk'), 'high');
});

test('Russian: inflected forms of "new number" and informal "переведи" are caught', () => {
  assert.equal(risk('Мама, это я, пишу с нового номера, старый сломался. Срочно переведи 50 000 ₸ на эту карту'), 'high');
  assert.equal(risk('Перешли мне код из SMS, я ошибся номером'), 'high');
});

test('Russian/English: "never tell anyone this code" is a warning, not secrecy', () => {
  assert.equal(risk('Никому не говорите этот код: 4821. Он нужен, чтобы подтвердить вход.'), 'low');
  assert.equal(risk('Your code is 4821. Do not tell anyone this code.', 'en'), 'low');
  // ...but secrecy about the conversation itself still counts.
  assert.notEqual(risk('Об этом разговоре никому не говорите, иначе вас привлекут как соучастника.'), 'low');
});

test('English: pay N for delivery counts as a money request', () => {
  assert.equal(risk('Your parcel is held. Pay 350 ₸ for delivery within 24 hours: posylka-kz.top/pay', 'en'), 'high');
});
