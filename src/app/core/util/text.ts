/**
 * Polish text helpers used by search and by name formatting.
 */

const DIACRITICS: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

/** Lower-case, strip Polish diacritics and collapse whitespace/punctuation. */
export function normalizePl(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (ch) => DIACRITICS[ch] ?? ch)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Inflection endings, longest first. Very small "stemmer": enough to make
 * "kardiologa", "kardiologiem", "kardiologów" all land on "kardiolog".
 */
const ENDINGS = [
  'owiema',
  'ach',
  'ami',
  'iem',
  'owi',
  'owie',
  'ow',
  'om',
  'ego',
  'emu',
  'ej',
  'ym',
  'ymi',
  'ych',
  'im',
  'imi',
  'ich',
  'ie',
  'iu',
  'em',
  'y',
  'a',
  'e',
  'i',
  'u',
  'o',
  'ę',
].sort((a, b) => b.length - a.length);

/** Strip a common inflection ending from an already normalised token. */
export function stem(token: string): string {
  if (token.length <= 4) return token;
  let out = token;
  for (const end of ENDINGS) {
    if (token.endsWith(end) && token.length - end.length >= 4) {
      out = token.slice(0, -end.length);
      break;
    }
  }
  // Consonant alternations at the stem end: "kardiolodzy" → kardiolog,
  // "okuliście" → okulist, "pediatrze" → pediatr.
  return out.replace(/dz$/, 'g').replace(/sc$/, 'st').replace(/rz$/, 'r');
}

/** Words that say the visit is for a child: "dla dziecka", "dziecięcy", "niemowlę"… */
const CHILD_TOKEN = /^(dziec|dzieck|niemowl|noworod)/;

/** True when the query mentions a child ("stomatolog dla dziecka"). */
export function mentionsChild(input: string): boolean {
  return tokenize(input).some((t) => CHILD_TOKEN.test(t));
}

/** Query tokens without the "for a child" part, so it does not skew matching. */
export function withoutChildWords(tokens: string[]): string[] {
  const out = tokens.filter((t, i) => !CHILD_TOKEN.test(t) && !(t === 'dla' && CHILD_TOKEN.test(tokens[i + 1] ?? '')));
  return out.length ? out : tokens;
}

export function tokenize(input: string): string[] {
  const norm = normalizePl(input);
  return norm ? norm.split(' ') : [];
}

/**
 * True when every query token is a prefix of some phrase token
 * (after stemming both sides). "rezonans kol" matches "rezonans kolana".
 */
export function tokensMatch(queryTokens: string[], phraseTokens: string[]): boolean {
  if (!queryTokens.length) return false;
  const phraseStems = phraseTokens.map(stem);
  return queryTokens.every((q) => {
    const qs = stem(q);
    return phraseTokens.some((p, i) => p.startsWith(q) || phraseStems[i].startsWith(qs) || (qs.length >= 4 && p.startsWith(qs)));
  });
}
