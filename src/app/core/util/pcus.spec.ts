import { compareWait, parsePcus, waitLevel } from './pcus';

describe('parsePcus', () => {
  it.each([
    ['11 dni', 11],
    ['0 dni', 0],
    ['1 dzień', 1],
    ['2 tygodnie', 14],
    ['1 tydzień', 7],
    ['3 miesiące', 90],
    ['ok. 5 miesięcy', 150],
    ['1,5 miesiąca', 45],
    ['powyżej 1 roku', 365],
    ['2 lata', 730],
    ['10-14 dni', 14],
    ['od 10 do 14 dni', 14],
    ['45', 45],
    ['dzisiaj', 0],
  ])('parses "%s" as %i days', (text, days) => {
    expect(parsePcus(text).days).toBe(days);
  });

  it('labels days in Polish', () => {
    expect(parsePcus('1 dzień').label).toBe('1 dzień');
    expect(parsePcus('2 tygodnie').label).toBe('14 dni');
  });

  it('returns raw text for unknown formats without throwing', () => {
    const r = parsePcus('termin ustalany indywidualnie');
    expect(r.days).toBeNull();
    expect(r.label).toBe('termin ustalany indywidualnie');
  });

  it('handles empty and not-applicable values', () => {
    expect(parsePcus('').days).toBeNull();
    expect(parsePcus(null).label).toBe('brak danych');
    const na = parsePcus('11 dni', false);
    expect(na.days).toBeNull();
    expect(na.applicable).toBe(false);
  });

  it('handles unknown unit as unknown', () => {
    expect(parsePcus('3 kwartały').days).toBeNull();
  });
});

describe('compareWait', () => {
  it('sorts ascending with unknown values last', () => {
    const list = ['brak danych', '30 dni', '2 dni', 'xyz', '1 tydzień'].map((t) => parsePcus(t));
    expect(list.sort(compareWait).map((w) => w.days)).toEqual([2, 7, 30, null, null]);
  });
});

describe('waitLevel', () => {
  it('uses the spec colour bands', () => {
    expect(waitLevel(0)).toBe('short');
    expect(waitLevel(29)).toBe('short');
    expect(waitLevel(30)).toBe('medium');
    expect(waitLevel(90)).toBe('medium');
    expect(waitLevel(91)).toBe('long');
    expect(waitLevel(180)).toBe('long');
    expect(waitLevel(181)).toBe('very-long');
    expect(waitLevel(null)).toBe('unknown');
  });
});

describe('waitPhrase', () => {
  it('reads naturally', async () => {
    const { waitPhrase } = await import('./pcus');
    expect(waitPhrase(parsePcus('11 dni'))).toBe('ok. 11 dni');
    expect(waitPhrase(parsePcus('0 dni'))).toBe('bez czekania (0 dni)');
    expect(waitPhrase(parsePcus('xyz'))).toBe('xyz');
  });
});
