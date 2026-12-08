// Fact registry (content/facts.yaml). Rule C2: numbers and addresses in lessons come only from here.
// Translations of the fact TEXT live in content/i18n/<lang>/facts.yaml; values and sources never change.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from './config.js';
import type { Lang } from './i18n.js';

export type Fact = { id: string; value: string | null; text_ru: string; source_url: string; source_title: string };

let cache: Map<string, Fact> | null = null;
const trCache = new Map<Lang, Map<string, string>>();

export function facts(): Map<string, Fact> {
  if (cache) return cache;
  const p = join(config.CONTENT_DIR, 'facts.yaml');
  const raw = existsSync(p) ? (parse(readFileSync(p, 'utf8')) as { facts?: Fact[] }) : {};
  cache = new Map((raw.facts ?? []).map((f) => [f.id, f]));
  return cache;
}

function translations(lang: Lang): Map<string, string> {
  if (lang === 'ru') return new Map();
  const hit = trCache.get(lang);
  if (hit) return hit;
  const p = join(config.CONTENT_DIR, 'i18n', lang, 'facts.yaml');
  let m = new Map<string, string>();
  if (existsSync(p)) {
    try {
      const raw = parse(readFileSync(p, 'utf8')) as { facts?: { id: string; text: string }[] };
      m = new Map((raw.facts ?? []).filter((f) => f?.id && f?.text).map((f) => [f.id, f.text]));
    } catch (e) {
      console.warn(`[i18n] cannot parse ${p}: ${(e as Error).message}`);
    }
  }
  trCache.set(lang, m);
  return m;
}

export function factText(f: Fact, lang: Lang): string {
  return translations(lang).get(f.id) ?? f.text_ru;
}

/** Replaces {fact:id} with the fact value (or removes the slot if the fact is unknown). */
export function fillFacts(text: string): string {
  return text.replace(/\{fact:([a-z0-9-]+)\}/g, (_, id: string) => facts().get(id)?.value ?? '');
}
