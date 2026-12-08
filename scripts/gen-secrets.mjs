// Creates .env from .env.example and fills EMPTY secrets only.
// Never overwrites an existing value: regenerating VAPID keys kills all push subscriptions (PITFALLS P9).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { generateKeyPairSync, randomBytes } from 'node:crypto';

const envPath = new URL('../.env', import.meta.url);
const examplePath = new URL('../.env.example', import.meta.url);
let text = readFileSync(existsSync(envPath) ? envPath : examplePath, 'utf8');

function vapid() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pub = publicKey.export({ format: 'jwk' });
  const priv = privateKey.export({ format: 'jwk' });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]);
  return { pub: raw.toString('base64url'), priv: priv.d };
}

const filled = [];
function fill(key, value) {
  const re = new RegExp(`^${key}=(.*)$`, 'm');
  const m = text.match(re);
  if (m && m[1].trim() === '') {
    text = text.replace(re, `${key}=${value}`);
    filled.push(key);
  }
}

fill('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
if (/^VAPID_PUBLIC_KEY=\s*$/m.test(text) && /^VAPID_PRIVATE_KEY=\s*$/m.test(text)) {
  const k = vapid();
  fill('VAPID_PUBLIC_KEY', k.pub);
  fill('VAPID_PRIVATE_KEY', k.priv);
}

writeFileSync(envPath, text);
console.log(filled.length ? `Filled: ${filled.join(', ')}` : 'Nothing to fill — existing secrets kept.');
