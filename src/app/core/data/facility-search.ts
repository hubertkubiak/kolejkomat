import { QueueResult } from '../domain/models';
import { plural } from '../util/format';
import { normalizePl, tokenize, tokensMatch } from '../util/text';
import aliasData from './facility-aliases.json';
import { sortResults } from './results';

/** The API needs at least this many characters in `provider`. */
export const FACILITY_MIN_CHARS = 3;
/** Pages of 25 fetched per searched name: the biggest institutes have ~350 queues in one province. */
export const FACILITY_PAGE_BUDGET = 16;

/** One provider (hospital, clinic, company) with all its queues found. */
export interface FacilityGroup {
  key: string;
  name: string;
  /** "Warszawa" or "Kraków i 2 inne" */
  localityLabel: string;
  queues: QueueResult[];
}

/** Collapses whitespace and trims; the API matches `provider` as a substring. */
export function cleanFacilityTerm(term: string): string {
  return term.replace(/\s+/g, ' ').trim().slice(0, 100);
}

export function hasPolishChars(term: string): boolean {
  return /[ąćęłńóśźż]/i.test(term);
}

/**
 * The API matches provider names with diacritics only ("bielanski" finds nothing,
 * "bielański" finds the hospital). Suggest typing Polish letters when nothing was
 * found and the term has none but could have.
 */
export function needsDiacriticsHint(term: string, found: number): boolean {
  return found === 0 && !hasPolishChars(term) && /[acelnosz]/i.test(term);
}

export interface FacilityAlias {
  /** normalised abbreviations, e.g. "mswia" */
  keys: string[];
  /** fragment of the official NFZ name, e.g. "SPRAW WEWNĘTRZNYCH I ADMINISTRACJI" */
  expansion: string;
}

export const FACILITY_ALIASES: readonly FacilityAlias[] = aliasData.aliases;
/** At most this many extra queries for abbreviations in one search. */
export const MAX_EXPANSIONS = 2;

/**
 * Official name fragments for abbreviations in the term: "szpital MSWiA" →
 * ["SPRAW WEWNĘTRZNYCH I ADMINISTRACJI"]. The API matches literal fragments and
 * NFZ registers most providers under full names, so the abbreviation alone
 * misses them. Skips expansions the term already contains.
 */
export function expandFacilityTerm(term: string, aliases: readonly FacilityAlias[] = FACILITY_ALIASES): string[] {
  const tokens = new Set(tokenize(term));
  const norm = normalizePl(term);
  const out: string[] = [];
  for (const a of aliases) {
    if (!a.keys.some((k) => tokens.has(k))) continue;
    if (norm.includes(normalizePl(a.expansion))) continue;
    if (!out.includes(a.expansion)) out.push(a.expansion);
  }
  return out.slice(0, MAX_EXPANSIONS);
}

/** "SPRAW WEWNĘTRZNYCH I ADMINISTRACJI" → "Spraw Wewnętrznych i Administracji" */
export function expansionLabel(expansion: string): string {
  const small = new Set(['i', 'w', 'z', 'im', 'na', 'do']);
  return expansion
    .toLowerCase()
    .split(' ')
    .map((w, idx) => (idx > 0 && small.has(w) ? w : w.charAt(0).toLocaleUpperCase('pl') + w.slice(1)))
    .join(' ');
}

/** Groups queues by provider; providers with more queues first, then by name. */
export function groupFacilities(items: QueueResult[], now: number = Date.now()): FacilityGroup[] {
  const map = new Map<string, QueueResult[]>();
  for (const i of items) {
    const key = i.provider || i.providerLabel;
    map.set(key, [...(map.get(key) ?? []), i]);
  }
  const groups = [...map.entries()].map(([key, queues]): FacilityGroup => {
    return {
      key,
      name: queues[0].providerLabel || queues[0].placeLabel,
      localityLabel: localityLabel(queues.map((q) => q.locality)),
      queues: sortResults(queues, 'fastest', false, now),
    };
  });
  return groups.sort((a, b) => b.queues.length - a.queues.length || a.name.localeCompare(b.name, 'pl'));
}

/**
 * Narrows the queues of one facility to what the user typed ("ortopeda", "oczy").
 * A queue matches when its benefit is one the search engine resolved the term to,
 * or when the words of the term appear in the benefit or place name.
 */
export function filterFacilityQueues(queues: QueueResult[], term: string, resolvedBenefits: ReadonlySet<string> = new Set()): QueueResult[] {
  const tokens = tokenize(term);
  if (!tokens.length) return queues;
  return queues.filter((q) => resolvedBenefits.has(q.benefit) || tokensMatch(tokens, tokenize(`${q.benefitLabel} ${q.placeLabel}`)));
}

/**
 * The most frequent town, plus how many others: one hospital is often listed
 * under "WARSZAWA" and "WARSZAWA BIELANY", a chain under many towns.
 */
function localityLabel(raw: string[]): string {
  const counts = new Map<string, number>();
  for (const t of raw) if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (!top) return '';
  const others = counts.size - 1;
  return others ? `${cityLabel(top[0])} i ${others} ${plural(others, 'inna', 'inne', 'innych')}` : cityLabel(top[0]);
}

/** "WARSZAWA BIELANY" → "Warszawa Bielany" */
function cityLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split(/(\s|-)/)
    .map((w) => (w.trim() && w !== '-' ? w[0].toLocaleUpperCase('pl') + w.slice(1) : w))
    .join('');
}
