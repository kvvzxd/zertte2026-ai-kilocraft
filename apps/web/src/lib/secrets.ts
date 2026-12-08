// S1 on the device: real card numbers / IIN / codes never leave the phone. Mirrors apps/api/src/scammer.ts.
function luhn(d: string): boolean {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function validIin(d: string): boolean {
  if (!/^\d{12}$/.test(d)) return false;
  const n = [...d].map(Number);
  const w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const w2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2];
  let c = w1.reduce((a, w, i) => a + w * n[i]!, 0) % 11;
  if (c === 10) {
    c = w2.reduce((a, w, i) => a + w * n[i]!, 0) % 11;
    if (c === 10) return false;
  }
  return c === n[11];
}

export function looksLikeSecret(text: string): boolean {
  const compact = text.replace(/[\s-]/g, '');
  for (const m of compact.matchAll(/\d{13,19}/g)) if (luhn(m[0])) return true;
  for (const m of compact.matchAll(/(?<!\d)\d{12}(?!\d)/g)) if (validIin(m[0])) return true;
  if (/(парол\p{L}*|құпиясөз\p{L}*|password|пин-?код|pin)\s*[:\-–]?\s*\S{3,}/iu.test(text)) return true;
  if (/(?<![\d.,])\d{4,6}(?![\d.,]|\s*(₸|тг|тенге|теңге|тысяч|мың|руб|kzt|tenge|\$|%))/i.test(text)) return true;
  if (/^\s*\d{3}\s*$/.test(text)) return true;
  return false;
}
