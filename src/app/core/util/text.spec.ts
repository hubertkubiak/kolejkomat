import { mentionsChild, normalizePl, stem, tokenize, tokensMatch, withoutChildWords } from './text';

describe('text utils', () => {
  it('normalises Polish text', () => {
    expect(normalizePl('  Żółć, ŁĄKA!  ')).toBe('zolc laka');
    expect(normalizePl('USG-brzucha')).toBe('usg brzucha');
  });

  it('stems common inflections', () => {
    expect(stem('kardiologa')).toBe('kardiolog');
    expect(stem('kardiologiem')).toBe('kardiolog');
    expect(stem('kardiologow')).toBe('kardiolog');
    expect(stem('kolana')).toBe(stem('kolano'));
    expect(stem('oko')).toBe('oko');
  });

  it('matches prefixes after stemming', () => {
    expect(tokensMatch(tokenize('rezonans kol'), tokenize('rezonans kolana'))).toBe(true);
    expect(tokensMatch(tokenize('kardiologa'), tokenize('kardiolog'))).toBe(true);
    expect(tokensMatch(tokenize('okuliste'), tokenize('okulista'))).toBe(true);
    expect(tokensMatch(tokenize('dermatolog'), tokenize('kardiolog'))).toBe(false);
  });

  it('stems consonant alternations', () => {
    expect(stem('kardiolodzy')).toBe('kardiolog');
    expect(stem(normalizePl('okuliście'))).toBe('okulist');
  });

  it('detects and strips "for a child" words', () => {
    expect(mentionsChild('Stomatolog dla dziecka')).toBe(true);
    expect(mentionsChild('kardiolog dziecięcy')).toBe(true);
    expect(mentionsChild('kardiolog')).toBe(false);
    expect(withoutChildWords(['stomatolog', 'dla', 'dziecka'])).toEqual(['stomatolog']);
    expect(withoutChildWords(['dzieci'])).toEqual(['dzieci']);
  });
});
