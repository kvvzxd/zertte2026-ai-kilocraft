// Loads fictional brands (C4) and the real-brand blacklist (C3) from content/*.yaml.
// Tolerant of the exact YAML shape: we only need names/domains and flat string lists.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from '../config.js';

export type Brand = { id: string; name: string; name_latin?: string; kind: string; fake_domain?: string };

function load(file: string): unknown {
  const p = join(config.CONTENT_DIR, file);
  return existsSync(p) ? parse(readFileSync(p, 'utf8')) : null;
}

export function loadBrands(): Brand[] {
  const raw = load('brands.yaml');
  const list = Array.isArray(raw) ? raw : ((raw as { brands?: unknown[] } | null)?.brands ?? []);
  return (list as Record<string, unknown>[])
    .filter((b) => typeof b?.name === 'string' && typeof b?.id === 'string')
    .map((b) => ({ id: String(b.id), name: String(b.name), name_latin: b.name_latin ? String(b.name_latin) : undefined, kind: String(b.kind ?? ''), fake_domain: b.fake_domain ? String(b.fake_domain) : undefined }));
}

export type Blacklist = {
  /** Real brands/orgs/people + messengers: auto-reject in ATTACK text (C3). Lower-cased. */
  hard: string[];
  /** Ordinary words that are also brands ("мечта", "халық"): flag for the moderator, never auto-reject. */
  ambiguous: string[];
};

/**
 * Reads `variants`/`name` (hard) and `ambiguous_variants` from every entry. Messengers from
 * `channels_allowed_in_lessons` are hard-blocked too: allowed in lessons, never in attack text.
 * Free-text fields such as `note` are ignored.
 */
export function loadBlacklist(): Blacklist {
  const raw = load('blacklist.yaml');
  const hard = new Set<string>();
  const ambiguous = new Set<string>();
  const addAll = (set: Set<string>, v: unknown) => {
    for (const s of Array.isArray(v) ? v : [v]) if (typeof s === 'string' && s.trim().length >= 2) set.add(s.trim().toLowerCase());
  };
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const o = node as Record<string, unknown>;
    if ('variants' in o || 'ambiguous_variants' in o) {
      addAll(hard, o.variants);
      if (typeof o.name === 'string' && !o.name.includes('/')) addAll(hard, o.name);
      addAll(ambiguous, o.ambiguous_variants);
    }
    for (const [k, v] of Object.entries(o)) if (!['variants', 'ambiguous_variants', 'name', 'note'].includes(k)) walk(v);
  };
  walk(raw);
  for (const a of ambiguous) hard.delete(a);
  return { hard: [...hard], ambiguous: [...ambiguous] };
}

// Keys = scheme categories; values = substrings of `kind` in content/brands.yaml.
const CATEGORY_TO_KINDS: Record<string, string[]> = {
  bank: ['bank', 'payment'],
  police: ['bank'],
  government: ['government', 'pension'],
  delivery: ['post', 'courier'],
  marketplace: ['marketplace', 'classifieds'],
  prize: ['marketplace', 'mobile-operator'],
  investment: ['investment'],
  'account-takeover': ['mobile-operator'],
  utilities: ['utility'],
  charity: ['charity'],
  'remote-access': ['bank', 'support-app'],
};

/**
 * A brand that fits the scheme, or null. Categories without a mapping (family, job, charity…) get
 * NO brand — a random one produced nonsense like "переведите другу Шабдар Курьер" (17.11).
 */
export function brandFor(category: string, brands: Brand[], seed: number): Brand | null {
  const kinds = CATEGORY_TO_KINDS[category];
  if (!kinds) return null;
  const pool = brands.filter((b) => kinds.some((k) => b.kind.toLowerCase().includes(k)));
  return pool.length ? pool[seed % pool.length]! : null;
}
