import { Injectable, inject, signal } from '@angular/core';
import { DICTIONARY_TTL_MS, NfzApiService } from '../api/nfz-api.service';
import { KvStore } from '../platform/kv-store';
import { SearchEngine, SynonymEntry } from '../search/search-engine';

/**
 * The dictionary endpoint requires `name` of at least 3 characters, so the
 * "full dictionary" is collected by querying a set of fragments that together
 * cover every benefit name, paging each to the end.
 */
export const DICTIONARY_SEEDS = [
  'nia', 'ODD', 'POR', 'BAD', 'ZAB', 'LEC', 'ENT', 'OGI', 'RAF', 'CJA', 'OWE', 'OWY', 'ZNE', 'ZNA', 'ACJ',
  'STY', 'ROK', 'KOP', 'RIA', 'IKA', 'ALN', 'WIA', 'ŚWI', 'LOG', 'IAT', 'TAC', 'MIA', 'TRA', 'PRO',
];

interface StoredDictionary {
  ts: number;
  names: string[];
}

export interface NoReferral {
  verifiedAt: string | null;
  /** page the list was checked against */
  source?: string;
  items: { label: string; benefits: string[] }[];
  groups: string[];
}

const DICT_KEY = 'dict:benefits';

@Injectable({ providedIn: 'root' })
export class BenefitsRepository {
  private readonly api = inject(NfzApiService);
  private readonly kv = inject(KvStore);

  readonly engine = new SearchEngine();
  readonly ready = signal(false);
  readonly dictionarySize = signal(0);
  readonly dictionaryUpdatedAt = signal<number | null>(null);
  readonly noReferral = signal<NoReferral>({ verifiedAt: null, items: [], groups: [] });
  private noReferralSet = new Set<string>();
  private loading: Promise<void> | null = null;

  /** Loads bundled synonyms + dictionary snapshot, then the locally stored dictionary. */
  init(): Promise<void> {
    this.loading ??= this.doInit();
    return this.loading;
  }

  private async doInit(): Promise<void> {
    const [synonyms, snapshot, noRef] = await Promise.all([
      fetchJson<SynonymEntry[]>('assets/synonyms.json', []),
      fetchJson<string[]>('assets/benefits-snapshot.json', []),
      fetchJson<NoReferral>('assets/no-referral.json', { verifiedAt: null, items: [], groups: [] }),
    ]);
    this.engine.setSynonyms(synonyms);
    this.noReferral.set(noRef);
    this.noReferralSet = new Set(noRef.items.flatMap((i) => i.benefits));

    const stored = await this.kv.get<StoredDictionary>(DICT_KEY);
    const names = stored?.names?.length ? [...new Set([...snapshot, ...stored.names])] : snapshot;
    this.engine.setDictionary(names);
    this.dictionarySize.set(names.length);
    this.dictionaryUpdatedAt.set(stored?.ts ?? null);
    this.ready.set(true);

    // refresh every 7 days, in the background
    if (!stored || Date.now() - stored.ts > DICTIONARY_TTL_MS) {
      void this.refreshDictionary().catch(() => undefined);
    }
  }

  /** Downloads the dictionary from the API (paging each seed to the end). */
  async refreshDictionary(): Promise<number> {
    const all = new Set<string>();
    for (const seed of DICTIONARY_SEEDS) {
      let page = 1;
      for (;;) {
        const res = await this.api.benefits(seed, page);
        res.data?.forEach((d) => all.add(d.name));
        if (!res.links?.next || page >= 30) break;
        page++;
      }
    }
    if (all.size < 50) return all.size; // something went wrong, keep what we have
    const names = [...all].sort();
    await this.kv.set<StoredDictionary>(DICT_KEY, { ts: Date.now(), names });
    this.engine.setDictionary([...new Set([...names])]);
    this.dictionarySize.set(names.length);
    this.dictionaryUpdatedAt.set(Date.now());
    return names.length;
  }

  isNoReferral(benefit: string): boolean {
    return this.noReferralSet.has(benefit);
  }

  async clear(): Promise<void> {
    await this.kv.delete(DICT_KEY);
  }
}

async function fetchJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}
