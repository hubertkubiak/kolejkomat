import { QueueResult } from '../domain/models';
import { plural } from '../util/format';
import { tokenize, tokensMatch } from '../util/text';
import { sortResults } from './results';

/** The API needs at least this many characters in `provider`. */
export const FACILITY_MIN_CHARS = 3;
/** Pages of 25 fetched per facility search (a big hospital has ~120 queues). */
export const FACILITY_PAGE_BUDGET = 8;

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
