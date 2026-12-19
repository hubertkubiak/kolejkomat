import synonyms from '../../../../public/assets/synonyms.json';
import dictionary from '../../../../public/assets/benefits-snapshot.json';
import { SearchEngine, SynonymEntry } from './search-engine';

describe('SearchEngine', () => {
  const engine = new SearchEngine(synonyms as SynonymEntry[], dictionary as string[]);

  const first = (q: string) => engine.suggest(q)[0];

  it('"rezonans kolana" and "mri" suggest MRI first (acceptance)', () => {
    expect(first('rezonans kolana').label).toBe('Rezonans magnetyczny (MRI)');
    expect(first('mri').label).toBe('Rezonans magnetyczny (MRI)');
    expect(first('Rezonans').target.benefits).toEqual(['REZONANS MAGNETYCZNY']);
  });

  it('handles inflection: "kardiologa" finds cardiology (acceptance)', () => {
    expect(first('kardiologa').label).toContain('Kardiolog');
    expect(first('okulisty').label).toBe('Okulista');
    expect(first('ortopedy').label).toBe('Ortopeda');
  });

  it('ignores diacritics and case', () => {
    expect(first('ZACMA').label).toBe('Operacja zaćmy');
    expect(first('żylaki').label).toBe('Operacja żylaków');
  });

  it('matches prefixes while typing', () => {
    expect(first('derma').label).toBe('Dermatolog');
    expect(first('endokr').label).toBe('Endokrynolog');
  });

  it('falls back to the NFZ dictionary for phrases outside synonyms (acceptance)', () => {
    const s = engine.suggest('hipertensjolog');
    expect(s.some((x) => x.target.benefits.includes('ODDZIAŁ HIPERTENSJOLOGICZNY'))).toBe(true);
    const fuzzy = engine.suggest('akromegalia');
    expect(fuzzy.some((x) => x.target.benefits.includes('LECZENIE AKROMEGALII'))).toBe(true);
  });

  it('does not duplicate dictionary entries already covered by a synonym', () => {
    const s = engine.suggest('gastroskopia');
    expect(s.filter((x) => x.target.benefits.includes('GASTROSKOPIA')).length).toBe(1);
  });

  it('exposes kids variants and popular tiles', () => {
    const derm = engine.findSynonym('dermatolog');
    expect(derm?.kidsBenefits).toEqual(['PORADNIA DERMATOLOGICZNA DLA DZIECI']);
    const tiles = engine.popular();
    expect(tiles.length).toBeGreaterThanOrEqual(8);
    expect(tiles.length).toBeLessThanOrEqual(12);
  });

  it('returns nothing for too short input', () => {
    expect(engine.suggest('a')).toEqual([]);
  });
});
