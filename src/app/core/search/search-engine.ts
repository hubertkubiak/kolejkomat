import Fuse from 'fuse.js';
import { BenefitTarget } from '../domain/models';
import { sentenceCase } from '../util/format';
import { normalizePl, stem, tokenize, tokensMatch, withoutChildWords } from '../util/text';

export interface SynonymEntry {
  id?: string;
  label: string;
  phrases: string[];
  benefits: string[];
  kidsBenefits?: string[];
  category: 'specjalista' | 'badanie' | 'zabieg' | 'rehabilitacja' | 'stomatologia' | 'inne';
  icon?: string;
  /** Position on the "popular" tiles (lower = earlier). */
  popular?: number;
}

export interface Suggestion {
  key: string;
  label: string;
  /** Official NFZ name(s), shown in small print. */
  official: string;
  source: 'synonym' | 'nfz';
  icon: string;
  score: number;
  target: BenefitTarget;
}

interface PreparedSynonym {
  entry: SynonymEntry & { id: string };
  phrases: { norm: string; tokens: string[] }[];
}

export function slugify(label: string): string {
  return normalizePl(label).replace(/ /g, '-');
}

export function synonymTarget(entry: SynonymEntry): BenefitTarget {
  return {
    key: entry.id ?? slugify(entry.label),
    label: entry.label,
    benefits: entry.benefits,
    kidsBenefits: entry.kidsBenefits,
    icon: entry.icon,
  };
}

export function nfzTarget(name: string): BenefitTarget {
  return { key: `nfz:${name}`, label: sentenceCase(name), benefits: [name] };
}

/**
 * Two-source search: hand-made synonyms first (colloquial phrases, inflection tolerant),
 * then fuzzy matching on the full NFZ benefits dictionary.
 */
export class SearchEngine {
  private synonyms: PreparedSynonym[] = [];
  private dictionary: string[] = [];
  private fuse: Fuse<{ name: string; norm: string }> | null = null;
  /** Typo tolerance for synonym phrases ("okulsta" → Okulista). */
  private synonymFuse: Fuse<{ id: string; norm: string }> | null = null;

  constructor(synonyms: SynonymEntry[] = [], dictionary: string[] = []) {
    this.setSynonyms(synonyms);
    this.setDictionary(dictionary);
  }

  setSynonyms(entries: SynonymEntry[]): void {
    this.synonyms = entries.map((e) => {
      const entry = { ...e, id: e.id ?? slugify(e.label) };
      const all = [e.label, ...e.phrases];
      return { entry, phrases: all.map((p) => ({ norm: normalizePl(p), tokens: tokenize(p) })) };
    });
    this.synonymFuse = new Fuse(
      this.synonyms.flatMap((s) => s.phrases.map((p) => ({ id: s.entry.id, norm: p.norm }))),
      { keys: ['norm'], includeScore: true, threshold: 0.3, minMatchCharLength: 3 },
    );
  }

  setDictionary(names: string[]): void {
    this.dictionary = [...new Set(names)];
    this.fuse = new Fuse(
      this.dictionary.map((name) => ({ name, norm: normalizePl(name) })),
      { keys: ['norm'], includeScore: true, ignoreLocation: true, threshold: 0.34, minMatchCharLength: 2 },
    );
  }

  get dictionarySize(): number {
    return this.dictionary.length;
  }

  get synonymEntries(): (SynonymEntry & { id: string })[] {
    return this.synonyms.map((s) => s.entry);
  }

  findSynonym(id: string): (SynonymEntry & { id: string }) | undefined {
    return this.synonyms.find((s) => s.entry.id === id)?.entry;
  }

  /** Synonym entry that maps to the given official benefit name, if any. */
  synonymForBenefit(benefit: string): (SynonymEntry & { id: string }) | undefined {
    return this.synonyms.find((s) => s.entry.benefits.includes(benefit) || s.entry.kidsBenefits?.includes(benefit))?.entry;
  }

  private scoreSynonym(s: PreparedSynonym, qNorm: string, qTokens: string[]): number {
    let best = 0;
    const qStem = qTokens.map(stem).join(' ');
    for (const p of s.phrases) {
      let score = 0;
      if (p.norm === qNorm || p.tokens.map(stem).join(' ') === qStem) score = 100;
      else if (p.norm.startsWith(qNorm)) score = 92 - Math.min(10, p.norm.length - qNorm.length) * 0.3;
      else if (tokensMatch(qTokens, p.tokens)) score = 84 - Math.max(0, p.tokens.length - qTokens.length) * 2;
      // query is longer than the phrase: "rezonans kolana lewego" contains "rezonans"
      else if (p.tokens.length && tokensMatch(p.tokens, qTokens) && p.norm.length >= 3) score = 64 + p.tokens.length * 2;
      if (score > best) best = score;
    }
    return best;
  }

  suggest(query: string, limit = 8): Suggestion[] {
    const fullNorm = normalizePl(query);
    if (fullNorm.length < 2) return [];
    // "stomatolog dla dziecka": match on "stomatolog"; the child option is handled by the caller.
    const qTokens = withoutChildWords(fullNorm.split(' '));
    const qNorm = qTokens.join(' ');

    const exact = this.synonyms.map((s) => this.scoreSynonym(s, qNorm, qTokens));
    // Fuzzy synonym scores, only for typos: used when no synonym matched for real.
    const typo = new Map<string, number>();
    if (this.synonymFuse && qNorm.length >= 4 && !exact.some((x) => x > 0)) {
      for (const r of this.synonymFuse.search(qNorm, { limit: 10 })) {
        const score = 70 * (1 - (r.score ?? 1));
        if (score > (typo.get(r.item.id) ?? 0)) typo.set(r.item.id, score);
      }
    }

    const out: Suggestion[] = [];
    const covered = new Set<string>();

    for (const [i, s] of this.synonyms.entries()) {
      const score = exact[i] || (typo.get(s.entry.id) ?? 0);
      if (score <= 0) continue;
      out.push({
        key: s.entry.id,
        label: s.entry.label,
        official: s.entry.benefits.map(sentenceCase).join(' · '),
        source: 'synonym',
        icon: s.entry.icon ?? 'medkit-outline',
        score,
        target: synonymTarget(s.entry),
      });
    }
    out.sort((a, b) => b.score - a.score);
    out.forEach((s) => [...s.target.benefits, ...(s.target.kidsBenefits ?? [])].forEach((b) => covered.add(b)));

    // Raw dictionary: substring hits are strong, fuzzy hits weaker.
    const dictHits = new Map<string, number>();
    for (const name of this.dictionary) {
      const n = normalizePl(name);
      if (n.includes(qNorm)) dictHits.set(name, 60 + (n.startsWith(qNorm) ? 5 : 0) - Math.min(10, n.length / 20));
      else if (qTokens.length > 1 && tokensMatch(qTokens, n.split(' '))) dictHits.set(name, 55);
    }
    if (this.fuse && qNorm.length >= 3) {
      for (const r of this.fuse.search(qNorm, { limit: 20 })) {
        const score = 50 * (1 - (r.score ?? 1));
        if (!dictHits.has(r.item.name) || (dictHits.get(r.item.name) ?? 0) < score) dictHits.set(r.item.name, score);
      }
    }
    const dict = [...dictHits.entries()]
      .filter(([name]) => !covered.has(name))
      .sort((a, b) => b[1] - a[1])
      .map(
        ([name, score]): Suggestion => ({
          key: `nfz:${name}`,
          label: sentenceCase(name),
          official: 'nazwa NFZ',
          source: 'nfz',
          icon: 'document-text-outline',
          score,
          target: nfzTarget(name),
        }),
      );

    return [...out, ...dict].sort((a, b) => b.score - a.score).slice(0, limit);
  }

  popular(limit = 12): (SynonymEntry & { id: string })[] {
    return this.synonyms
      .map((s) => s.entry)
      .filter((e) => e.popular !== undefined)
      .sort((a, b) => (a.popular ?? 0) - (b.popular ?? 0))
      .slice(0, limit);
  }
}
