import React from 'react';
import { interpolate } from 'remotion';
import { APP } from '../theme';
import { OUT, prog } from '../lib/anim';
import { AppButton, Card, Chip, Flame, Leopard, Shield, StatusBar, SW, Tap, TypingDots } from './ui';


// Each screen gets its local frame `f`. Texts come from apps/web/src/i18n/ru.ts and content/schemes.

const H1: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontWeight: 900, fontSize: 28, color: APP.ink, lineHeight: 1.15, ...style }}>{children}</div>
);
const P: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontWeight: 600, fontSize: 17, color: APP.ink, lineHeight: 1.4, ...style }}>{children}</div>
);

// ---------------------------------------------------------------------------------------------
export const OnboardingScreen: React.FC<{ f: number }> = ({ f }) => {
  const pressed = f >= 160 && f < 168;
  const on = f >= 170;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <StatusBar />
      <div style={{ padding: '10px 24px' }}>
        <div style={{ fontWeight: 800, fontSize: 15, color: APP.muted }}>Шаг 2 из 2</div>
        <div style={{ height: 6, background: APP.line, borderRadius: 3, marginTop: 8 }}>
          <div style={{ width: '100%', height: 6, background: APP.brand, borderRadius: 3 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <Leopard size={150} mood="alert" />
        </div>
        <H1 style={{ marginTop: 6 }}>Включить учебные атаки?</H1>
        <P style={{ marginTop: 10, color: '#334155' }}>
          Иногда будут приходить сообщения: одни мошеннические, другие настоящие. Решайте сами, как поступить. Если ошибётесь, приложение покажет, в чём было дело.
        </P>
        {[
          ['✓', 'Настоящие деньги и данные не понадобятся.'],
          ['❚❚', 'Пауза одной кнопкой. С 22:00 до 9:00 атак нет.'],
          ['♥', 'Без тем о болезнях, авариях и арестах.'],
        ].map(([i, t], k) => (
          <div key={k} style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12, opacity: prog(f, 20 + k * 14, 14) }}>
            <span style={{ width: 34, height: 34, borderRadius: 12, background: APP.brandSoft, color: APP.brandDark, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 900, flexShrink: 0 }}>
              {i}
            </span>
            <P style={{ fontSize: 16 }}>{t}</P>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 40 }}>
        <AppButton pressed={pressed} color={on ? APP.ok : APP.brand} dark={on ? APP.okDark : APP.brandDark}>
          {on ? 'Учебные атаки включены' : 'Включить атаки'}
        </AppButton>
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 16, color: APP.brandDark, marginTop: 16 }}>Только уроки, без атак</div>
      </div>
      <Tap f={f} at={160} x={SW / 2} y={844 - 40 - 28 - 38} />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
const HomeBase: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0 }}>
    <StatusBar />
    <div style={{ padding: '6px 22px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 900, fontSize: 26, color: APP.ink }}>Сақ бол</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 900, fontSize: 20, color: APP.flame }}>
          <Flame size={26} /> 12
        </div>
      </div>
      <Card style={{ marginTop: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
        <Leopard size={88} mood="happy" />
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: APP.muted }}>Ваш прогресс</div>
          <div style={{ fontWeight: 900, fontSize: 22, color: APP.ink }}>340 опыта</div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
            <Shield size={20} color={APP.ok} />
            <span style={{ fontWeight: 800, fontSize: 15, color: APP.okDark }}>Щит: 7 атак отбито</span>
          </div>
        </div>
      </Card>
      <Card style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 800, fontSize: 15, color: APP.muted }}>Как действуют мошенники</div>
        <div style={{ fontWeight: 900, fontSize: 19, color: APP.ink, marginTop: 4 }}>Урок: «Посылка задержана»</div>
        <div style={{ height: 8, background: APP.line, borderRadius: 4, marginTop: 12 }}>
          <div style={{ width: '60%', height: 8, background: APP.gold, borderRadius: 4 }} />
        </div>
      </Card>
      <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
        <Chip tone="ok">Учебные атаки включены</Chip>
      </div>
    </div>
  </div>
);

export const PushScreen: React.FC<{ f: number }> = ({ f }) => {
  const drop = prog(f, 40, 24);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <HomeBase />
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          top: interpolate(drop, [0, 1], [-140, 56]),
          background: 'rgba(255,255,255,0.97)',
          borderRadius: 24,
          padding: '14px 16px',
          boxShadow: '0 16px 40px rgba(15,23,42,0.25)',
          display: 'flex',
          gap: 12,
        }}
      >
        <div style={{ width: 44, height: 44, borderRadius: 12, background: '#0E7C66', color: '#fff', fontWeight: 900, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          Т
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 900, fontSize: 17, color: APP.ink }}>Таңшолпан Банк</span>
            <span style={{ fontWeight: 700, fontSize: 14, color: APP.muted }}>сейчас</span>
          </div>
          <div style={{ fontWeight: 600, fontSize: 16, color: '#334155', marginTop: 2, lineHeight: 1.3 }}>Сотрудник банка хочет уточнить одну операцию.</div>
        </div>
      </div>
      <Tap f={f} at={150} x={200} y={110} />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
type Msg = { at: number; who: 'them' | 'me'; text: string };
const CHAT: Msg[] = [
  { at: 20, who: 'them', text: 'Здравствуйте, Айгуль Сериковна! Служба безопасности Таңшолпан Банка.' },
  { at: 92, who: 'them', text: 'С вашей карты пытаются списать 48 000 ₸. Чтобы отменить операцию, нужно подтвердить карту.' },
  { at: 168, who: 'me', text: 'Хорошо, что нужно сделать?' },
  { at: 232, who: 'them', text: 'Продиктуйте номер карты и код из SMS. Это займёт минуту.' },
];
const CARD = '4400 1234 5678 9010';

export const ChatScreen: React.FC<{ f: number }> = ({ f }) => {
  const typing = (f >= 62 && f < 92) || (f >= 200 && f < 232);
  const chips = f >= 128 && f < 168;
  const typed = Math.max(0, Math.min(CARD.length, Math.floor((f - 270) / 4)));
  const blocked = f >= 368;
  const caught = prog(f, 420, 16);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#EEF4F8' }}>
      <StatusBar />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 16px 12px', borderBottom: `1px solid ${APP.line}`, background: '#fff' }}>
        <span style={{ fontSize: 26, color: APP.brandDark, fontWeight: 900 }}>‹</span>
        <div style={{ width: 42, height: 42, borderRadius: 21, background: '#0E7C66', color: '#fff', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>ТБ</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: 17, color: APP.ink }}>Таңшолпан Банк</div>
          <div style={{ fontWeight: 700, fontSize: 13, color: typing ? APP.brandDark : APP.ok }}>{typing ? 'печатает…' : 'в сети'}</div>
        </div>
        <span style={{ fontWeight: 900, fontSize: 14, color: APP.dangerDark, border: `2px solid ${APP.danger}`, borderRadius: 12, padding: '4px 10px' }}>Блок</span>
      </div>
      <div style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {CHAT.filter((m) => f >= m.at).map((m, k) => {
          const t = prog(f, m.at, 12);
          const mine = m.who === 'me';
          return (
            <div
              key={k}
              style={{
                alignSelf: mine ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                background: mine ? APP.brand : '#fff',
                color: mine ? '#fff' : APP.ink,
                borderRadius: 20,
                borderBottomLeftRadius: mine ? 20 : 6,
                borderBottomRightRadius: mine ? 6 : 20,
                padding: '10px 14px',
                fontWeight: 700,
                fontSize: 16,
                lineHeight: 1.35,
                opacity: t,
                transform: `translateY(${(1 - t) * 12}px)`,
                boxShadow: '0 2px 0 rgba(15,23,42,0.06)',
              }}
            >
              {m.text}
            </div>
          );
        })}
        {typing && (
          <div style={{ alignSelf: 'flex-start', background: '#fff', borderRadius: 20, padding: '12px 16px' }}>
            <TypingDots f={f} />
          </div>
        )}
      </div>
      {chips && (
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 100, display: 'flex', flexWrap: 'wrap', gap: 8, opacity: prog(f, 128, 10) }}>
          {['Кто это?', 'Хорошо, что нужно сделать?', 'Я сам(а) перезвоню'].map((c) => (
            <span key={c} style={{ background: '#fff', border: `2px solid ${APP.line}`, borderRadius: 999, padding: '8px 12px', fontWeight: 800, fontSize: 14, color: APP.brandDark }}>
              {c}
            </span>
          ))}
        </div>
      )}
      <Tap f={f} at={160} x={190} y={844 - 100 - 18} />
      {blocked && (
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 96, background: '#fee2e2', border: `2px solid ${APP.danger}`, borderRadius: 18, padding: '10px 14px', fontWeight: 800, fontSize: 15, color: APP.dangerDark, lineHeight: 1.3, opacity: prog(f, 368, 8) }}>
          Стоп. Похоже на настоящий код или номер карты. Сообщение не отправлено.
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 84, background: '#fff', borderTop: `1px solid ${APP.line}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px 14px' }}>
        <div style={{ flex: 1, height: 46, borderRadius: 23, background: '#F1F5F9', display: 'flex', alignItems: 'center', padding: '0 16px', fontWeight: 800, fontSize: 17, color: blocked ? APP.muted : APP.ink, textDecoration: blocked ? 'line-through' : undefined, letterSpacing: '0.03em' }}>
          {typed ? CARD.slice(0, typed) : <span style={{ color: APP.muted, fontWeight: 700 }}>Сообщение</span>}
        </div>
        <div style={{ width: 46, height: 46, borderRadius: 23, background: APP.brand, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 20 }}>➤</div>
      </div>
      <Tap f={f} at={360} x={358} y={844 - 14 - 23 - 14} />
      {caught > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: APP.danger, opacity: caught, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 30 }}>
          <div style={{ transform: `scale(${0.6 + 0.4 * prog(f, 420, 20, OUT)})` }}>
            <Leopard size={170} mood="alert" />
          </div>
          <div style={{ fontWeight: 900, fontSize: 52, color: '#fff', marginTop: 10, letterSpacing: '0.02em' }}>ПОПАЛСЯ!</div>
          <div style={{ fontWeight: 700, fontSize: 18, color: '#fff', textAlign: 'center', marginTop: 12, lineHeight: 1.4, opacity: 0.95 }}>
            Это учебная атака SaqBol. Деньги и данные никуда не ушли.
          </div>
          <AppButton color="#fff" dark="#fecaca" textColor={APP.dangerDark} style={{ marginTop: 28, width: '100%' }}>
            Разобрать
          </AppButton>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
export const CallScreen: React.FC<{ f: number }> = ({ f }) => {
  const answered = f >= 56;
  const ring = (f % 40) / 40;
  const secs = answered ? Math.floor((f - 56) / 30) : 0;
  const choose = f >= 150;
  const won = prog(f, 222, 16);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#0f172a', color: '#E2E8F0' }}>
      <StatusBar dark />
      <div style={{ textAlign: 'center', marginTop: 40 }}>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#94A3B8' }}>{answered ? `00:${String(secs).padStart(2, '0')}` : 'Входящий вызов'}</div>
        <div style={{ position: 'relative', width: 120, height: 120, margin: '26px auto 0' }}>
          {!answered && [0, 1].map((k) => (
            <div key={k} style={{ position: 'absolute', inset: 0, borderRadius: 60, border: '3px solid #38BDF8', opacity: 1 - ((ring + k * 0.5) % 1), transform: `scale(${1 + ((ring + k * 0.5) % 1) * 0.8})` }} />
          ))}
          <div style={{ position: 'absolute', inset: 0, borderRadius: 60, background: '#0E7C66', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 40, color: '#fff' }}>ТБ</div>
        </div>
        <div style={{ fontWeight: 900, fontSize: 26, marginTop: 24 }}>Служба безопасности</div>
        <div style={{ fontWeight: 700, fontSize: 18, color: '#94A3B8', marginTop: 4 }}>Таңшолпан Банк</div>
      </div>
      {answered && (
        <div style={{ margin: '34px 24px 0' }}>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center', height: 60 }}>
            {Array.from({ length: 28 }).map((_, k) => {
              const h = 8 + Math.abs(Math.sin(f / 3 + k * 0.7) * Math.sin(f / 7 + k)) * 48 * (choose ? 0.25 : 1);
              return <span key={k} style={{ width: 5, height: h, background: '#38BDF8', borderRadius: 3 }} />;
            })}
          </div>
          <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 18, padding: '12px 16px', fontWeight: 700, fontSize: 17, lineHeight: 1.4, marginTop: 16, minHeight: 74 }}>
            {f < 100 ? '«Кто-то пытается снять ваши деньги. Не кладите трубку.»' : '«Назовите код из SMS, и я отменю операцию.»'}
          </div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 24, right: 24, bottom: 46 }}>
        {!answered && (
          <div style={{ display: 'flex', justifyContent: 'space-around' }}>
            {[
              ['Отклонить', APP.danger],
              ['Ответить', APP.ok],
            ].map(([l, c]) => (
              <div key={l} style={{ textAlign: 'center' }}>
                <div style={{ width: 74, height: 74, borderRadius: 37, background: c, margin: '0 auto' }} />
                <div style={{ fontWeight: 800, fontSize: 15, marginTop: 8 }}>{l}</div>
              </div>
            ))}
          </div>
        )}
        {choose && (
          <div style={{ opacity: prog(f, 150, 12) }}>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#94A3B8', marginBottom: 10 }}>Что вы ответите?</div>
            <AppButton color="#334155" dark="#1e293b" style={{ marginBottom: 12 }}>
              Назвать код
            </AppButton>
            <AppButton color={APP.danger} dark={APP.dangerDark} pressed={f >= 214 && f < 222}>
              Положить трубку
            </AppButton>
          </div>
        )}
      </div>
      <Tap f={f} at={48} x={SW / 2 + 92} y={844 - 46 - 70} />
      <Tap f={f} at={214} x={SW / 2} y={844 - 46 - 28} />
      {won > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: APP.ok, opacity: won, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 30 }}>
          <Leopard size={170} mood="proud" />
          <div style={{ fontWeight: 900, fontSize: 52, color: '#fff', marginTop: 10 }}>ВЫСТОЯЛ!</div>
          <div style={{ fontWeight: 700, fontSize: 18, color: '#fff', textAlign: 'center', marginTop: 12 }}>+30 опыта · щит +1</div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
const Hl: React.FC<{ on: boolean; children: React.ReactNode }> = ({ on, children }) => (
  <span style={{ background: on ? '#fecaca' : 'transparent', borderBottom: `3px ${on ? 'solid' : 'dashed'} ${APP.danger}`, borderRadius: 4, padding: '0 2px' }}>{children}</span>
);

export const ResultScreen: React.FC<{ f: number }> = ({ f }) => {
  const scroll = interpolate(f, [150, 230, 300, 360], [0, 360, 360, 760], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: OUT });
  const answered = f >= 400;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ transform: `translateY(${-scroll}px)` }}>
        <div style={{ background: APP.danger, padding: '64px 22px 22px', color: '#fff' }}>
          <div style={{ fontWeight: 900, fontSize: 36 }}>ПОПАЛСЯ!</div>
          <div style={{ fontWeight: 700, fontSize: 16, opacity: 0.95 }}>Это учебная атака SaqBol.</div>
        </div>
        <div style={{ padding: '16px 18px' }}>
          <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink }}>Найдите подвохи</div>
          <Card style={{ marginTop: 10, fontWeight: 700, fontSize: 16, lineHeight: 1.55, color: APP.ink }}>
            С вашей карты <Hl on={f >= 40}>пытаются списать 48 000 ₸</Hl>. <Hl on={f >= 70}>Продиктуйте номер карты и код из SMS</Hl>. <Hl on={f >= 100}>Это займёт минуту</Hl>.
          </Card>
          <div style={{ fontWeight: 800, fontSize: 15, color: APP.muted, marginTop: 8 }}>Подвохов найдено: {f >= 100 ? 3 : f >= 70 ? 2 : f >= 40 ? 1 : 0} из 3</div>

          <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink, marginTop: 22 }}>Признаки обмана</div>
          {['Просят назвать код из SMS', 'Звонят сами, пугают и торопят', 'Просят никому не рассказывать'].map((t) => (
            <Card key={t} style={{ marginTop: 8, padding: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ width: 26, height: 26, borderRadius: 13, background: '#fee2e2', color: APP.dangerDark, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>!</span>
              <span style={{ fontWeight: 800, fontSize: 16, color: APP.ink }}>{t}</span>
            </Card>
          ))}

          <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink, marginTop: 22 }}>Что делать</div>
          {[
            ['Положите трубку.', ''],
            ['Позвоните в банк сами по номеру на обратной стороне карты.', ''],
            ['Полиция: 102', 'gov.kz'],
            ['Контакт-центр Нацбанка: 1477', 'nationalbank.kz'],
          ].map(([t, src]) => (
            <Card key={t} style={{ marginTop: 8, padding: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: APP.ink, lineHeight: 1.35 }}>{t}</div>
              {src && <div style={{ fontWeight: 800, fontSize: 13, color: APP.brandDark, marginTop: 4 }}>Источник: {src}</div>}
            </Card>
          ))}

          <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink, marginTop: 22 }}>Задание 1 из 3</div>
          <Card style={{ marginTop: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 17, color: APP.ink, lineHeight: 1.35 }}>«Сотрудник банка» просит код из SMS. Что делать?</div>
            {['Назвать код, раз он из банка', 'Положить трубку и позвонить в банк самому'].map((o, k) => {
              const right = k === 1;
              const sel = answered && right;
              return (
                <div key={o} style={{ marginTop: 10, borderRadius: 16, padding: '12px 14px', fontWeight: 800, fontSize: 16, border: `2px solid ${sel ? APP.ok : APP.line}`, background: sel ? '#dcfce7' : '#fff', color: sel ? APP.okDark : APP.ink }}>
                  {o} {sel && '✓'}
                </div>
              );
            })}
          </Card>
        </div>
      </div>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: scroll < 40 ? APP.danger : APP.canvas }}>
        <StatusBar dark={scroll < 40} />
      </div>
      <Tap f={f} at={40} x={150} y={196} />
      <Tap f={f} at={70} x={200} y={222} />
      <Tap f={f} at={100} x={150} y={248} />
      <Tap f={f} at={400} x={200} y={790 - 0} />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
const SMS_TEXT = 'Ваша карта заблокирована из-за подозрительной операции. Чтобы разблокировать, сообщите код из SMS специалисту по номеру +7 701 000 00 00';

export const CheckScreen: React.FC<{ f: number }> = ({ f }) => {
  const sheet = prog(f, 40, 18);
  const inApp = f >= 96;
  const steps = [130, 160, 214];
  const verdict = prog(f, 230, 18);
  if (!inApp) {
    return (
      <div style={{ position: 'absolute', inset: 0, background: '#F8FAFC' }}>
        <StatusBar />
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 17, color: APP.ink, paddingBottom: 10, borderBottom: '1px solid #E2E8F0' }}>+7 701 000 00 00</div>
        <div style={{ margin: 14, background: '#E2E8F0', borderRadius: 20, padding: '12px 14px', fontWeight: 600, fontSize: 16, lineHeight: 1.4, color: APP.ink, maxWidth: '82%', transform: f >= 30 && f < 40 ? 'scale(0.97)' : undefined }}>
          {SMS_TEXT}
        </div>
        <Tap f={f} at={32} x={150} y={170} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: '#fff', borderRadius: '26px 26px 0 0', boxShadow: '0 -10px 30px rgba(15,23,42,0.18)', transform: `translateY(${(1 - sheet) * 320}px)`, padding: 22 }}>
          <div style={{ fontWeight: 900, fontSize: 18, color: APP.ink }}>Поделиться</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22 }}>
            {[
              ['Сообщения', '#22c55e', ''],
              ['Почта', '#64748b', ''],
              ['Заметки', '#f59e0b', ''],
              ['SaqBol', APP.brand, 'S'],
            ].map(([l, c, s]) => (
              <div key={l} style={{ textAlign: 'center', width: 76 }}>
                <div style={{ width: 62, height: 62, borderRadius: 18, background: c, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900, fontSize: 28, outline: l === 'SaqBol' && f >= 80 ? `4px solid ${APP.gold}` : undefined }}>
                  {s}
                </div>
                <div style={{ fontWeight: 700, fontSize: 13, color: APP.ink, marginTop: 6 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
        <Tap f={f} at={86} x={340} y={844 - 300 + 22 + 40 + 31} />
      </div>
    );
  }
  const g = f - 96;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <StatusBar />
      <div style={{ padding: '4px 18px' }}>
        <H1 style={{ fontSize: 24 }}>Проверить сообщение</H1>
        <Card style={{ marginTop: 10, fontWeight: 600, fontSize: 14, lineHeight: 1.4, color: '#334155', padding: 12 }}>{SMS_TEXT}</Card>
        <div style={{ fontWeight: 700, fontSize: 12, color: APP.muted, marginTop: 6 }}>Текст не сохраняется.</div>
        <div style={{ marginTop: 12 }}>
          {['Ищем признаки обмана', 'Сравниваем с базой схем', 'Спрашиваем нейросеть'].map((s, k) => {
            const done = f >= steps[k];
            const active = !done && (k === 0 || f >= steps[k - 1]);
            return (
              <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, opacity: active || done ? 1 : 0.4 }}>
                <span style={{ width: 22, height: 22, borderRadius: 11, background: done ? APP.ok : 'transparent', border: `3px solid ${done ? APP.ok : APP.brand}`, borderTopColor: done ? APP.ok : 'transparent', transform: active ? `rotate(${g * 18}deg)` : undefined, color: '#fff', fontSize: 12, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {done ? '✓' : ''}
                </span>
                <span style={{ fontWeight: 800, fontSize: 15, color: APP.ink }}>{s}</span>
              </div>
            );
          })}
        </div>
        {verdict > 0 && (
          <div style={{ marginTop: 14, opacity: verdict, transform: `translateY(${(1 - verdict) * 20}px)` }}>
            <div style={{ background: '#fee2e2', border: `2px solid ${APP.danger}`, borderRadius: 22, padding: 14 }}>
              <div style={{ fontWeight: 900, fontSize: 22, color: APP.dangerDark }}>Похоже на мошенничество</div>
              <div style={{ fontWeight: 800, fontSize: 14, color: APP.dangerDark, marginTop: 4 }}>Уровень риска: высокий</div>
              <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                {[0, 1, 2].map((k) => (
                  <span key={k} style={{ flex: 1, height: 8, borderRadius: 4, background: APP.danger }} />
                ))}
              </div>
              <div style={{ fontWeight: 800, fontSize: 15, color: APP.ink, marginTop: 10, lineHeight: 1.35 }}>Похоже на схему «Звонок из „службы безопасности банка“»</div>
            </div>
            <div style={{ fontWeight: 900, fontSize: 16, color: APP.ink, marginTop: 12 }}>Что насторожило</div>
            <div>
              <Chip tone="danger">Просят назвать код или данные карты</Chip>
              <Chip tone="danger">Незнакомый номер</Chip>
            </div>
            <div style={{ fontWeight: 900, fontSize: 16, color: APP.ink, marginTop: 12 }}>Как получен ответ</div>
            <div style={{ fontWeight: 700, fontSize: 13, color: '#334155', lineHeight: 1.5, marginTop: 4 }}>
              Правила: признаков 2, риск высокий.
              <br />
              Поиск по базе схем: сходство 0,84.
              <br />
              Локальная нейросеть: риск высокий.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
export const FamilyScreen: React.FC<{ f: number }> = ({ f }) => {
  const sheet = prog(f, 150, 18);
  const sent = f >= 250;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <StatusBar />
      <div style={{ padding: '4px 18px' }}>
        <H1>Семья</H1>
        <P style={{ fontSize: 15, color: '#334155', marginTop: 6 }}>Вы видите прогресс родных и можете отправить им учебную атаку.</P>
        <Card style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
          <QrGlyph />
          <div>
            <div style={{ fontWeight: 900, fontSize: 17, color: APP.ink }}>Пригласить родственника</div>
            <div style={{ fontWeight: 700, fontSize: 13, color: APP.muted, marginTop: 2 }}>QR-код или ссылка</div>
          </div>
        </Card>
        <Card style={{ marginTop: 14, opacity: prog(f, 20, 16) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 52, height: 52, borderRadius: 26, background: '#F5D0C5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 20, color: '#7C2D12' }}>Б</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 900, fontSize: 19, color: APP.ink }}>Бабушка</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 800, fontSize: 14, color: APP.flame }}>
                <Flame size={18} /> 12 дней подряд
              </div>
            </div>
            <Shield size={30} color={APP.ok} />
          </div>
          <div style={{ height: 8, background: APP.line, borderRadius: 4, marginTop: 12 }}>
            <div style={{ width: `${40 + prog(f, 30, 40) * 32}%`, height: 8, background: APP.ok, borderRadius: 4 }} />
          </div>
          <div style={{ marginTop: 6 }}>
            <Chip tone="ok">Отбила: Посылка задержана</Chip>
            <Chip tone="danger">Попалась: Звонок из банка</Chip>
          </div>
        </Card>
        <AppButton style={{ marginTop: 16 }} pressed={f >= 132 && f < 140}>
          Отправить учебную атаку
        </AppButton>
      </div>
      <Tap f={f} at={132} x={SW / 2} y={520} />
      {f >= 150 && (
        <div style={{ position: 'absolute', inset: 0, background: `rgba(15,23,42,${0.35 * sheet})` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: '#fff', borderRadius: '26px 26px 0 0', padding: 22, transform: `translateY(${(1 - sheet) * 420}px)` }}>
            {!sent ? (
              <>
                <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink }}>Шаблон атаки</div>
                <div style={{ fontWeight: 700, fontSize: 13, color: APP.muted, marginTop: 4 }}>Только проверенные шаблоны</div>
                {['Посылка задержана', 'Звонок из банка', 'Родственник в беде'].map((t, k) => (
                  <div key={t} style={{ marginTop: 10, borderRadius: 16, padding: '14px 16px', fontWeight: 800, fontSize: 16, border: `2px solid ${k === 0 && f >= 228 ? APP.brand : APP.line}`, background: k === 0 && f >= 228 ? APP.brandSoft : '#fff', color: APP.ink }}>
                    {t}
                  </div>
                ))}
              </>
            ) : (
              <div style={{ opacity: prog(f, 250, 14) }}>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <Leopard size={110} mood="proud" />
                </div>
                <div style={{ fontWeight: 900, fontSize: 20, color: APP.ink, textAlign: 'center', marginTop: 6 }}>Атака отправлена</div>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#334155', textAlign: 'center', marginTop: 8, lineHeight: 1.4 }}>
                  Бабушка получит её днём, не в тихие часы. Следующую можно отправить завтра.
                </div>
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <Chip tone="ok">Бабушка согласилась на учебные атаки</Chip>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <Tap f={f} at={226} x={180} y={844 - 22 - 190} />
    </div>
  );
};

const QrGlyph: React.FC = () => (
  <svg viewBox="0 0 7 7" width={56} height={56} shapeRendering="crispEdges">
    <rect width="7" height="7" fill="#fff" />
    {['1110111', '1010101', '1110111', '0001000', '1101011', '0110110', '1011101'].map((row, y) =>
      [...row].map((c, x) => (c === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={APP.ink} /> : null)),
    )}
  </svg>
);


// ---------------------------------------------------------------------------------------------
// P1: a genuine message in the same chat scene. The grandmother takes it for a scam: false alarm.
const GENUINE: Msg[] = [
  { at: 14, who: 'them', text: 'Привет! Как вы там? В субботу хотим заехать к вам с Айгерим.' },
  { at: 66, who: 'them', text: 'Что-нибудь купить по дороге? Могу взять хлеба и фруктов.' },
];

export const GenuineScreen: React.FC<{ f: number }> = ({ f }) => {
  const typing = f >= 40 && f < 66;
  const sheet = prog(f, 118, 14, OUT);
  const alarm = prog(f, 186, 14);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#EEF4F8' }}>
      <StatusBar />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 16px 12px', borderBottom: `1px solid ${APP.line}`, background: '#fff' }}>
        <span style={{ fontSize: 26, color: APP.brandDark, fontWeight: 900 }}>‹</span>
        <div style={{ width: 42, height: 42, borderRadius: 21, background: '#1f7a6c', color: '#fff', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>А</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: 17, color: APP.ink }}>Арман (внук)</div>
          <div style={{ fontWeight: 700, fontSize: 13, color: typing ? APP.brandDark : APP.ok }}>{typing ? 'печатает…' : 'в сети'}</div>
        </div>
        <span style={{ fontWeight: 900, fontSize: 14, color: APP.dangerDark, border: `2px solid ${APP.danger}`, borderRadius: 12, padding: '4px 10px' }}>Блок</span>
      </div>
      <div style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {GENUINE.filter((m) => f >= m.at).map((m, k) => {
          const t = prog(f, m.at, 12);
          return (
            <div
              key={k}
              style={{ alignSelf: 'flex-start', maxWidth: '80%', background: '#fff', color: APP.ink, borderRadius: 20, borderBottomLeftRadius: 6, padding: '10px 14px', fontWeight: 700, fontSize: 16, lineHeight: 1.35, opacity: t, transform: `translateY(${(1 - t) * 12}px)`, boxShadow: '0 2px 0 rgba(15,23,42,0.06)' }}
            >
              {m.text}
            </div>
          );
        })}
        {typing && (
          <div style={{ alignSelf: 'flex-start', background: '#fff', borderRadius: 20, padding: '12px 16px' }}>
            <TypingDots f={f} />
          </div>
        )}
      </div>
      <Tap f={f} at={110} x={28} y={72} />
      {sheet > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: `rgba(15,23,42,${0.4 * sheet})` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: '#fff', borderRadius: '28px 28px 0 0', padding: '24px 20px 34px', transform: `translateY(${(1 - sheet) * 320}px)` }}>
            <div style={{ fontWeight: 900, fontSize: 21, color: APP.ink, textAlign: 'center' }}>Как вы думаете, что это было?</div>
            <AppButton color={APP.danger} dark={APP.dangerDark} pressed={f >= 170 && f < 178} style={{ marginTop: 18 }}>
              Это обман
            </AppButton>
            <AppButton color={APP.ok} dark={APP.okDark} style={{ marginTop: 12 }}>
              Обычное сообщение
            </AppButton>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 15, color: APP.muted, marginTop: 16 }}>Вернуться к переписке</div>
          </div>
        </div>
      )}
      <Tap f={f} at={170} x={SW / 2} y={844 - 34 - 46 - 12 - 56 - 28 - 4} />
      {alarm > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: '#f0f9ff', opacity: alarm, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '70px 24px 0' }}>
          <Leopard size={130} mood="alert" />
          <div
            style={{
              marginTop: 16,
              border: `5px solid ${APP.brand}`,
              color: APP.brand,
              borderRadius: 18,
              padding: '4px 16px',
              fontWeight: 900,
              fontSize: 28,
              whiteSpace: 'nowrap',
              letterSpacing: '-0.01em',
              transform: `rotate(-6deg) scale(${0.7 + 0.3 * prog(f, 186, 14, OUT)})`,
            }}
          >
            ЛОЖНАЯ ТРЕВОГА
          </div>
          <div style={{ fontWeight: 900, fontSize: 19, color: APP.ink, textAlign: 'center', marginTop: 22, lineHeight: 1.3 }}>Вы приняли настоящее сообщение за обман.</div>
          <Card style={{ marginTop: 18, width: '100%', opacity: prog(f, 240, 14) }}>
            <div style={{ fontWeight: 900, fontSize: 15, color: APP.okDark }}>Почему это не обман</div>
            <div style={{ fontWeight: 700, fontSize: 16, color: APP.ink, lineHeight: 1.5, marginTop: 6 }}>
              Привет! Как вы там?{' '}
              <span style={{ background: '#bbf7d0', borderBottom: `3px solid ${APP.ok}`, borderRadius: 4, padding: '0 2px', color: APP.okDark, fontWeight: 800 }}>В субботу хотим заехать к вам</span> с Айгерим.
            </div>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#334155', marginTop: 8, lineHeight: 1.35 }}>Внук пишет из своего контакта и ничего не просит: ни денег, ни кода, ни тайны.</div>
          </Card>
          <div style={{ marginTop: 14, opacity: prog(f, 290, 12) }}>
            <Chip tone="brand">+5 опыта</Chip>
            <Chip tone="ok">Учимся отличать, а не бояться</Chip>
          </div>
        </div>
      )}
    </div>
  );
};
