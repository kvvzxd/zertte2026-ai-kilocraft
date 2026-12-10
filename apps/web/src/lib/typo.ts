// Russian/Kazakh/English line-break typography for narrow phones: a line never ends on a one- or
// two-letter word ("в", "и", "на", "a", "to") and never starts with a particle ("ли", "же", "да") or a dash.
// Done with no-break spaces in the strings themselves; CSS alone (text-wrap) cannot express this.
// Every change swaps exactly one space for one NBSP, so string length and character offsets
// (verdict highlights) stay the same.

const NBSP = ' ';
const LETTER = 'A-Za-zА-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһ';
/** A short word after a space/start/opening quote, then one space → glue it to the next word. */
const SHORT = new RegExp(`(?<=^|[\\s\\u00A0(«"“„'])([${LETTER}]{1,2}) (?=\\S)`, 'g');
/** Enclitic particles glue to the previous word. */
const PARTICLE = / (ли|же|ж|бы|б|да|де|та|те)(?=[\s .,!?;:»"”)…]|$)/g;
/** A dash stays at the end of the previous line, never at the start of the next one. */
const DASH = / ([—–])(?= )/g;
/** Numbers stay together and with the word after them: "15 000 ₸", "18 лет". */
const NUMBER_UNIT = /(\d) (?=[\da-zа-яёәіңғүұқөһ%₸$€])/g;

/** A number range never splits: "22:00 – 9:00". Runs after DASH, which already glued the left side. */
const NUMBER_RANGE = /(\d [—–]) (?=\d)/g;

export function typo(s: string): string {
  if (s.length < 3 || !s.includes(' ')) return s;
  return s
    .replace(SHORT, `$1${NBSP}`)
    .replace(PARTICLE, `${NBSP}$1`)
    .replace(DASH, `${NBSP}$1`)
    .replace(NUMBER_RANGE, `$1${NBSP}`)
    .replace(NUMBER_UNIT, `$1${NBSP}`);
}

/** Keys whose values are identifiers, addresses or the user's own data — never touched. */
const SKIP = /^(id|.*_id|.*Id|email|name|image|url|.*_url|.*Url|token|code|endpoint|key|.*Key|path|href|lang|state|status|kind|type|role|category|severity|tactics|source|outcome|.*_at|version)$/;

/** Texts that red-flag quotes are matched against, character for character: left exactly as sent. */
const RAW = new Set(['example', 'highlights', 'message', 'marks']);

/** Applies typo() to every display string in a JSON value (dictionaries, API responses). */
export function typoDeep<T>(value: T, key = ''): T {
  if (RAW.has(key)) return value;
  if (typeof value === 'string') return (SKIP.test(key) ? value : typo(value)) as T;
  if (Array.isArray(value)) return value.map((v) => typoDeep(v, key)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = typoDeep(v, k);
    return out as T;
  }
  return value;
}
