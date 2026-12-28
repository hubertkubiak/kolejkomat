import cerJson from '../../../../public/assets/cer.json';
import { CerData, cerEntryForBenefits, cerOnlyEntryForTerm, sinceLabel } from './cer';
import { normalizePl } from '../util/text';

const data = cerJson as CerData;
const entries = data.entries;

describe('e-Rejestracja (CeR)', () => {
  it('finds the CeR entry of a search by its NFZ benefits', () => {
    expect(cerEntryForBenefits(['ŚWIADCZENIA Z ZAKRESU ENDOKRYNOLOGII'], entries)?.key).toBe('endokrynologia');
    expect(cerEntryForBenefits(['PORADNIA IMMUNOLOGICZNA DLA DZIECI'], entries)?.key).toBe('immunologia');
    expect(cerEntryForBenefits(['PORADNIA OKULISTYCZNA'], entries)).toBeNull();
  });

  it('points typed words to services booked only through CeR', () => {
    expect(cerOnlyEntryForTerm('kardiolog', entries)?.key).toBe('kardiologia');
    expect(cerOnlyEntryForTerm('Kardiologia (oddział)', entries)?.key).toBe('kardiologia');
    expect(cerOnlyEntryForTerm('kardiol', entries)?.key).toBe('kardiologia'); // while typing
    expect(cerOnlyEntryForTerm('mammografia', entries)?.key).toBe('mammografia');
    expect(cerOnlyEntryForTerm('test HPV', entries)?.key).toBe('cytologia');
  });

  it('does not match other words that only start the same', () => {
    expect(cerOnlyEntryForTerm('kardiochirurg', entries)).toBeNull();
    expect(cerOnlyEntryForTerm('okulista', entries)).toBeNull();
    expect(cerOnlyEntryForTerm('ka', entries)).toBeNull();
  });

  it('keeps the data file consistent', () => {
    expect(data.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
    for (const e of entries) {
      expect(e.since).toMatch(/^2026-\d{2}-01$/);
      // CeR-only services have no NFZ queues, so they are found by typed words
      if (e.cerOnly) expect(e.phrases.length).toBeGreaterThan(0);
      else expect(e.benefits.length).toBeGreaterThan(0);
      for (const p of e.phrases) expect(normalizePl(p)).toBe(p);
    }
    expect(data.mojeIkpStoreUrl).toContain('pl.gov.cez.mojeikp');
  });

  it('formats dates', () => {
    expect(sinceLabel('2026-08-01')).toBe('1.08.2026');
  });
});
