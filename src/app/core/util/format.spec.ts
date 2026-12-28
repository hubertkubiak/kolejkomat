import { localIsoDate, formatAddress, formatDate, formatDistance, formatPhone, monthLocative, plural, prettifyName, sentenceCase, telHref, websiteHref } from './format';

describe('prettifyName', () => {
  it('shortens legal forms and converts shouting case', () => {
    expect(prettifyName('CENTRUM MEDYCZNE ZDROWIE SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ')).toBe('Centrum Medyczne Zdrowie sp. z o.o.');
  });

  it('keeps acronyms and lower-cases short words', () => {
    expect(prettifyName('SAMODZIELNY PUBLICZNY ZAKŁAD OPIEKI ZDROWOTNEJ W OSTROWI MAZOWIECKIEJ')).toBe('SPZOZ w Ostrowi Mazowieckiej');
    expect(prettifyName('NZOZ PRZYCHODNIA USG I RTG')).toBe('NZOZ Przychodnia USG i RTG');
    expect(prettifyName('SZPITAL IM. JANA PAWŁA II')).toBe('Szpital im. Jana Pawła II');
  });

  it('handles hyphenated words and house numbers', () => {
    expect(prettifyName('PORADNIA SZCZĘKOWO-TWARZOWA')).toBe('Poradnia Szczękowo-Twarzowa');
    expect(prettifyName('JANA PAWŁA II 120A')).toBe('Jana Pawła II 120A');
  });

  it('leaves mixed-case text untouched', () => {
    expect(prettifyName('Przychodnia Zdrowie sp. z o.o.')).toBe('Przychodnia Zdrowie sp. z o.o.');
  });

  it('copes with empty input', () => {
    expect(prettifyName(null)).toBe('');
  });
});

describe('sentenceCase', () => {
  it('converts benefit names', () => {
    expect(sentenceCase('PORADNIA DERMATOLOGICZNA')).toBe('Poradnia dermatologiczna');
    expect(sentenceCase('PORADNIA PROFILAKTYCZNO-LECZNICZA (HIV/AIDS)')).toBe('Poradnia profilaktyczno-lecznicza (HIV/AIDS)');
  });
});

describe('formatPhone', () => {
  it('formats landlines and mobiles', () => {
    expect(formatPhone('22 8809080')).toBe('+48 22 880 90 80');
    expect(formatPhone('(22) 880-90-80')).toBe('+48 22 880 90 80');
    expect(formatPhone('600100200')).toBe('+48 600 100 200');
    expect(formatPhone('+48 600 100 200')).toBe('+48 600 100 200');
    expect(formatPhone('029 7651732')).toBe('+48 29 765 17 32');
  });

  it('keeps unknown shapes', () => {
    expect(formatPhone('112')).toBe('112');
    expect(formatPhone('')).toBe('');
  });

  it('builds tel: links from the first number', () => {
    expect(telHref('22 8809080; 22 8809081')).toBe('tel:+48228809080');
  });
});

describe('misc formatting', () => {
  it('formats distances', () => {
    expect(formatDistance(6.24)).toBe('6,2 km');
    expect(formatDistance(37.6)).toBe('38 km');
    expect(formatDistance(0.43)).toBe('400 m');
    expect(formatDistance(null)).toBe('odległość nieznana');
  });

  it('formats dates', () => {
    expect(formatDate('2026-12-10')).toBe('10.12.2026');
    expect(formatDate('2026-12-10', true)).toBe('10.12');
  });

  it('builds website links', () => {
    expect(websiteHref('WWW.SZPITAL.PL')).toBe('https://www.szpital.pl');
    expect(websiteHref('http://a.pl')).toBe('http://a.pl');
  });

  it('builds addresses', () => {
    expect(formatAddress('MODLIŃSKA 58', 'WARSZAWA')).toBe('Modlińska 58, Warszawa');
  });

  it('Polish months and plurals', () => {
    expect(monthLocative('2026-11')).toBe('w listopadzie');
    expect(plural(1, 'osoba', 'osoby', 'osób')).toBe('osoba');
    expect(plural(3, 'osoba', 'osoby', 'osób')).toBe('osoby');
    expect(plural(12, 'osoba', 'osoby', 'osób')).toBe('osób');
    expect(plural(22, 'osoba', 'osoby', 'osób')).toBe('osoby');
    expect(plural(230, 'osoba', 'osoby', 'osób')).toBe('osób');
  });
});

describe('local date', () => {
  it('uses the phone time zone, not UTC', () => {
    const justAfterMidnight = new Date(2026, 11, 29, 0, 30); // local time
    expect(localIsoDate(justAfterMidnight)).toBe('2026-12-29');
  });
});
