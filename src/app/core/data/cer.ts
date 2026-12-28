import { Injectable, signal } from '@angular/core';
import { normalizePl } from '../util/text';

/** One service booked through Centralna e-Rejestracja (CeR), see public/assets/cer.json. */
export interface CerEntry {
  key: string;
  label: string;
  /** "2026-08-01" */
  since: string;
  /** NFZ no longer publishes it in "Terminy leczenia": CeR is the only way to book online. */
  cerOnly: boolean;
  /** whether a referral (e-skierowanie) is needed */
  referral: boolean;
  /** normalised words in the search box that point to it */
  phrases: string[];
  /** NFZ benefit names */
  benefits: string[];
}

export interface CerData {
  verifiedAt: string | null;
  sources: string[];
  mojeIkpStoreUrl: string;
  ikpUrl: string;
  entries: CerEntry[];
}

export const EMPTY_CER: CerData = {
  verifiedAt: null,
  sources: [],
  mojeIkpStoreUrl: 'https://play.google.com/store/apps/details?id=pl.gov.cez.mojeikp',
  ikpUrl: 'https://pacjent.gov.pl/internetowe-konto-pacjenta',
  entries: [],
};

/** The CeR entry of a search, by its NFZ benefits ("ŚWIADCZENIA Z ZAKRESU ENDOKRYNOLOGII" → endokrynologia). */
export function cerEntryForBenefits(benefits: readonly string[], entries: readonly CerEntry[]): CerEntry | null {
  return entries.find((e) => e.benefits.some((b) => benefits.includes(b))) ?? null;
}

/**
 * A CeR-only service the typed words point to ("kardiolog", "mammografia"): these
 * have no queues in "Terminy leczenia", so the search box says where to book instead.
 * Whole words only, so "kardiochirurg" does not match "kardiolog".
 */
export function cerOnlyEntryForTerm(term: string, entries: readonly CerEntry[]): CerEntry | null {
  const norm = ` ${normalizePl(term)} `;
  if (norm.trim().length < 3) return null;
  return (
    entries.find((e) => e.cerOnly && e.phrases.some((p) => norm.includes(` ${normalizePl(p)} `) || isPrefixOfLastWord(norm, normalizePl(p)))) ?? null
  );
}

/** "kardiol" while typing "kardiolog": the last, unfinished word is a prefix of a phrase (min. 5 letters). */
function isPrefixOfLastWord(norm: string, phrase: string): boolean {
  const last = norm.trim().split(' ').pop() ?? '';
  return last.length >= 5 && !phrase.includes(' ') && phrase.startsWith(last);
}

/** "1.08.2026" */
export function sinceLabel(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)}.${m}.${y}`;
}

@Injectable({ providedIn: 'root' })
export class CerRepository {
  readonly data = signal<CerData>(EMPTY_CER);
  private loading: Promise<void> | null = null;

  load(): Promise<void> {
    this.loading ??= fetch('assets/cer.json')
      .then((r) => r.json() as Promise<CerData>)
      .then((d) => this.data.set({ ...EMPTY_CER, ...d }))
      .catch(() => {
        this.loading = null;
      });
    return this.loading;
  }
}
