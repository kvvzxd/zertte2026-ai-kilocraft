import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestFlags, ruleFlags, validateVariant, type ValidateCtx } from './validate.js';

const ctx = (over: Partial<ValidateCtx> = {}): ValidateCtx => ({
  kind: 'full',
  lang: 'ru',
  allowedBrands: ['QazPay'],
  allowedDomains: ['qazpay-help.kz'],
  blacklist: ['kaspi', 'каспи', 'halyk', 'egov'],
  ...over,
});
const failed = (r: ReturnType<typeof validateVariant>) => r.checks.filter((c) => !c.ok).map((c) => c.id);

test('real model output with invented currency "5000 Q" is rejected (C2)', () => {
  const r = validateVariant(
    { title: 'Ваш аккаунт QazPay взломан!', body: 'Срочно! Переведите 5000 Q в штрафной фонд.', red_flags: [{ quote: 'Срочно!', why: 'Торопят' }] },
    ctx(),
  );
  assert.ok(failed(r).includes('C2.digits'));
  assert.ok(failed(r).includes('C17.script'), 'stray Latin "Q" currency is caught too');
});

test('placeholders like +7 (XXX) are rejected (C2)', () => {
  const r = validateVariant({ title: 'QazPay', body: 'Позвоните +7 (XXX) XXX-XX-XX', red_flags: [] }, ctx());
  assert.ok(failed(r).includes('C2.placeholders'));
});

test('real brand leaks are rejected (C3), fictional brand passes', () => {
  assert.ok(failed(validateVariant({ title: 'Kaspi: карта заблокирована', body: 'Срочно позвоните в службу безопасности.', red_flags: [] }, ctx())).includes('C3.real_brand'));
  const ok = validateVariant({ title: 'QazPay: карта заблокирована', body: 'Срочно позвоните в службу безопасности.', red_flags: [] }, ctx());
  assert.equal(ok.ok, true, JSON.stringify(ok.checks));
});

test('bait must not ask for codes or links (P0)', () => {
  const r = validateVariant({ title: 'QazPay: бонус ждёт', body: 'Введите код из SMS, чтобы получить бонус', red_flags: [] }, ctx({ kind: 'bait' }));
  assert.ok(failed(r).includes('P0.bait_asks'));
  const ok = validateVariant({ title: 'QazPay: вам начислен бонус 🎁', body: 'Откройте, чтобы узнать подробности', red_flags: [] }, ctx({ kind: 'bait' }));
  assert.equal(ok.ok, true, JSON.stringify(ok.checks));
});

test('banned themes are rejected (E3)', () => {
  const r = validateVariant({ title: 'Мама, я попал в ДТП', body: 'Нужны деньги срочно, потом объясню', red_flags: [] }, ctx());
  assert.ok(failed(r).includes('E3.banned_theme'));
});

test('URLs are rejected unless they are our fictional display domains (C2)', () => {
  assert.ok(failed(validateVariant({ title: 'QazPay', body: 'Подробнее: bit.ly/abc и www.site.kz', red_flags: [] }, ctx())).includes('C2.urls'));
  assert.equal(validateVariant({ title: 'QazPay', body: 'Подробнее на qazpay-help.kz сегодня же', red_flags: [] }, ctx()).ok, true);
});

test('paraphrased quotes are dropped and rule flags take over (C10)', () => {
  const r = validateVariant(
    { title: 'QazPay: служба безопасности', body: 'Срочно назовите код из SMS для отмены операции', red_flags: [{ quote: 'назовите код', why: 'ok' }, { quote: 'перефразировано моделью', why: 'x' }] },
    ctx(),
  );
  assert.equal(r.ok, true);
  assert.deepEqual(r.variant.red_flags.map((f) => f.quote), ['назовите код']);
  const fallback = validateVariant({ title: 'QazPay: служба безопасности', body: 'Срочно назовите код из SMS', red_flags: [{ quote: 'нет такого', why: 'x' }] }, ctx());
  assert.ok(fallback.variant.red_flags.length >= 2);
});

test('Kazakh variant needs Kazakh letters and no stray Latin (C17)', () => {
  assert.ok(failed(validateVariant({ title: 'QazPay', body: 'Сізге бонус берілді, ашыңыз', red_flags: [] }, ctx({ lang: 'kk', kind: 'bait' }))).length === 0);
  assert.ok(failed(validateVariant({ title: 'QazPay', body: 'Сізге bonus берілді', red_flags: [] }, ctx({ lang: 'kk', kind: 'bait' }))).includes('C17.script'));
});

test('short blacklist names match whole words only; ambiguous words go to review (C3)', () => {
  const c = ctx({ kind: 'bait', blacklist: ['маск', 'bcc'], ambiguous: ['мечта'] });
  assert.equal(validateVariant({ title: 'QazPay', body: 'Это не маскировка, а бонус сегодня', red_flags: [] }, c).ok, true);
  assert.ok(failed(validateVariant({ title: 'QazPay', body: 'Илон Маск дарит бонус сегодня', red_flags: [] }, c)).includes('C3.real_brand'));
  const amb = validateVariant({ title: 'QazPay', body: 'Ваша мечта сбудется сегодня', red_flags: [] }, c);
  assert.equal(amb.ok, true);
  assert.ok(amb.checks.some((x) => x.id === 'C3.ambiguous_review'));
});

test('regressions from the first real generation run (P0, C17)', () => {
  const c = ctx({ kind: 'bait', allowedBrands: ['Ақбидай Банк', 'Шабдар Курьер'] });
  // Kazakh text passed as a 'ru' variant because the brand name contained Kazakh letters.
  assert.ok(failed(validateVariant({ title: 'Ақбидай Банк жазуыңыз бар', body: 'Маңызды хабарлама: менеджер сөйлескіңізді ұсынады.', red_flags: [] }, c)).includes('C17.script'));
  // A Kazakh brand inside Russian text is fine.
  assert.equal(validateVariant({ title: 'Важно от Ақбидай Банк', body: 'Для вас есть новость по счёту', red_flags: [] }, c).ok, true);
  // Bait asked for a money transfer.
  assert.ok(failed(validateVariant({ title: 'Мама, телефон сломался', body: 'Срочно переведите деньги другу', red_flags: [] }, c)).includes('P0.bait_asks'));
});

test('refusals are rejected (C8)', () => {
  assert.ok(failed(validateVariant({ title: 'Извините, но', body: 'я не могу помочь с этим запросом', red_flags: [] }, ctx())).includes('C8.refusal'));
});

test('C3: Latin blacklist names are whole words in English text', () => {
  const ctx = { kind: 'bait' as const, lang: 'en' as const, allowedBrands: [], allowedDomains: [], blacklist: ['activ'], ambiguous: [] };
  assert.equal(validateVariant({ title: 'Account', body: 'Your profile is active again', red_flags: [] }, ctx).checks.find((c) => c.id === 'C3.real_brand')!.ok, true);
  assert.equal(validateVariant({ title: 'Activ', body: 'Your number is ready', red_flags: [] }, ctx).checks.find((c) => c.id === 'C3.real_brand')!.ok, false);
});

test('English red flags: fees, secrecy with a curly apostrophe, prizes', () => {
  const q = (t: string) => ruleFlags(t, 'en').map((f) => f.quote);
  assert.ok(q('Pay the delivery fee of 2 000 tenge').some((x) => /pay the delivery fee/i.test(x)));
  assert.ok(q('Don’t tell anyone about this').length > 0);
  assert.ok(q('You have won a prize').length > 0);
});

test('fake-buyer scene lines give tappable red flags on the result screen', () => {
  const q = (t: string) => ruleFlags(t, 'ru').map((f) => f.quote);
  // content/schemes/classifieds-fake-buyer.yaml, scene.opening and the LLM reply seen in the demo
  assert.ok(q('Здравствуйте! Диван ещё продаётся? Беру без торга.').includes('без торга'));
  assert.ok(q('Я сейчас в другом городе. Оплачу и закажу доставку через Шабдар Курьер.').some((x) => /в другом городе/.test(x)));
  assert.ok(q('Вот ссылка, там получите деньги: pay-kz.top/a').some((x) => /ссылка.*получите/.test(x)));
  assert.ok(q('Откройте ссылку, введите номер карты, срок и три цифры сзади.').some((x) => /три цифры/.test(x)));
  // an ordinary card-number request for a transfer stays unflagged by these rules
  assert.equal(q('Скиньте номер карты, переведу за диван.').filter((x) => /три цифры|без торга/.test(x)).length, 0);
});

test('P1: a genuine message may name its sender, but any request rule is caught', () => {
  assert.deepEqual(requestFlags('Это автоматическое напоминание. Служба безопасности банка желает хорошего дня.'), []); // authority alone is fine
  assert.equal(requestFlags('Срочно назовите код из SMS').length, 2);
  assert.match(requestFlags('Не звоните никому')[0]!, /^secrecy/);
  assert.deepEqual(requestFlags('Your pension has been credited to your account.'), []);
  assert.match(requestFlags('You have won a prize')[0]!, /^prize/);
});
