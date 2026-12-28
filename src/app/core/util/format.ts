/**
 * Formatting of texts that come from the NFZ API (mostly UPPER CASE).
 */

/** Acronyms kept upper-case after case conversion. */
const ACRONYMS = new Set([
  'NZOZ',
  'SPZOZ',
  'ZOZ',
  'SP',
  'USG',
  'RTG',
  'MRI',
  'TK',
  'EKG',
  'EEG',
  'EMG',
  'NFZ',
  'POZ',
  'AOS',
  'SOR',
  'MSWiA',
  'MSWIA',
  'CMKP',
  'UCK',
  'WUM',
  'UM',
  'PCK',
  'II',
  'III',
  'IV',
  'VI',
  'VII',
  'VIII',
  'IX',
  'XI',
  'XII',
  'HIV',
  'AIDS',
  'CMV',
  'PKP',
  'PAN',
  'SA',
  'ZZSK',
  'AL',
  'LUX',
  'MED',
  'PZU',
  'SPSK',
  'USK',
  'CSK',
  'WIM',
  'CZD',
  'IMID',
  'SPZZOZ',
  'ZZOZ',
  'NZOZ',
]);

/** Short words written in lower case (unless first). */
const LOWER_WORDS = new Set(['i', 'w', 'z', 'ze', 'we', 'na', 'do', 'od', 'dla', 'im', 'oraz', 'lub', 'o', 'u', 'po', 'pod', 'przy', 'nad', 'a']);

const LEGAL_FORMS: [RegExp, string][] = [
  [/SP[ÓO]ŁKA Z OGRANICZON[ĄA] ODPOWIEDZIALNO[ŚS]CI[ĄA]/gi, 'sp. z o.o.'],
  [/SP\.\s*Z\s*O\.\s*O\.?/gi, 'sp. z o.o.'],
  [/SP[ÓO]ŁKA AKCYJNA/gi, 'S.A.'],
  [/SP[ÓO]ŁKA KOMANDYTOWA/gi, 'sp.k.'],
  [/SP[ÓO]ŁKA JAWNA/gi, 'sp.j.'],
  [/SP[ÓO]ŁKA PARTNERSKA/gi, 'sp.p.'],
  [/SP[ÓO]ŁKA CYWILNA/gi, 's.c.'],
  [/SAMODZIELNY PUBLICZNY ZAK[ŁL]AD OPIEKI ZDROWOTNEJ/gi, 'SPZOZ'],
  [/NIEPUBLICZNY ZAK[ŁL]AD OPIEKI ZDROWOTNEJ/gi, 'NZOZ'],
  [/ZAK[ŁL]AD OPIEKI ZDROWOTNEJ/gi, 'ZOZ'],
];

const PROTECTED = new Set(['sp. z o.o.', 'S.A.', 'sp.k.', 'sp.j.', 'sp.p.', 's.c.']);

function capitalise(word: string): string {
  // handle hyphenated words: "SZCZĘKOWO-TWARZOWA" -> "Szczękowo-Twarzowa"
  return word
    .split('-')
    .map((p) => (p ? p.charAt(0).toLocaleUpperCase('pl') + p.slice(1).toLocaleLowerCase('pl') : p))
    .join('-');
}

/**
 * "SAMODZIELNY PUBLICZNY ZAKŁAD OPIEKI ZDROWOTNEJ W OSTROWI MAZOWIECKIEJ"
 *   -> "SPZOZ w Ostrowi Mazowieckiej"
 */
export function prettifyName(input: string | null | undefined): string {
  if (!input) return '';
  let s = input.replace(/\s+/g, ' ').trim();
  for (const [re, rep] of LEGAL_FORMS) s = s.replace(re, rep);

  // if text is not shouting (has lower-case letters), keep it as-is
  const letters = s.replace(/sp\. z o\.o\.|S\.A\.|sp\.[kjp]\.|s\.c\./g, '');
  if (/[a-ząćęłńóśźż]/.test(letters)) return s;

  // tokenise but keep legal forms intact
  const parts = s.split(/(sp\. z o\.o\.|S\.A\.|sp\.[kjp]\.|s\.c\.)/);
  let first = true;
  const out = parts.map((part) => {
    if (PROTECTED.has(part)) {
      first = false;
      return part;
    }
    return part.replace(/[^\s]+/g, (raw) => {
      const lead = raw.match(/^[("„"']*/)?.[0] ?? '';
      const trail = raw.match(/[)"”'.,;:]*$/)?.[0] ?? '';
      const word = raw.slice(lead.length, raw.length - trail.length || undefined);
      if (!word) return raw;
      let res: string;
      const bare = word.replace(/\./g, '');
      if (ACRONYMS.has(bare) || (/^[A-Z0-9]+$/.test(bare) && /\d/.test(bare))) res = word;
      else if (!first && LOWER_WORDS.has(word.toLocaleLowerCase('pl'))) res = word.toLocaleLowerCase('pl');
      else res = capitalise(word);
      first = false;
      return lead + res + trail;
    });
  });
  return out.join('').replace(/\s+/g, ' ').trim();
}

/** Sentence-case for benefit names: "PORADNIA DERMATOLOGICZNA" -> "Poradnia dermatologiczna". */
export function sentenceCase(input: string | null | undefined): string {
  if (!input) return '';
  const lower = input.toLocaleLowerCase('pl');
  const withAcronyms = lower.replace(/\b([a-ząćęłńóśźż]+)\b/g, (w) => {
    const up = w.toLocaleUpperCase('pl');
    return ACRONYMS.has(up) && w.length > 1 ? up : w;
  });
  return withAcronyms.charAt(0).toLocaleUpperCase('pl') + withAcronyms.slice(1);
}

/**
 * Formats a Polish phone number: "22 8809080" -> "+48 22 880 90 80",
 * "600100200" -> "+48 600 100 200". Unknown shapes are returned trimmed.
 */
export function formatPhone(input: string | null | undefined): string {
  if (!input) return '';
  const trimmed = input.trim();
  let digits = trimmed.replace(/[^\d]/g, '');
  if (digits.startsWith('0048')) digits = digits.slice(4);
  else if (digits.length === 11 && digits.startsWith('48')) digits = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length !== 9) return trimmed;
  const mobilePrefixes = /^(4[59]|5[0137]|6[069]|7[2389]|88)/;
  if (mobilePrefixes.test(digits)) {
    return `+48 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return `+48 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}

/** Value for a `tel:` link: "+48228809080". Picks the first number if several are given. */
export function telHref(input: string | null | undefined): string {
  if (!input) return '';
  const firstNumber = input.split(/[;,/]| lub | wew/)[0];
  const formatted = formatPhone(firstNumber);
  return 'tel:' + formatted.replace(/[^\d+]/g, '');
}

/** "WWW.SZPITAL.PL" -> "https://www.szpital.pl" */
export function websiteHref(input: string | null | undefined): string {
  if (!input) return '';
  const s = input.trim().toLowerCase();
  if (!s) return '';
  return /^https?:\/\//.test(s) ? s : `https://${s}`;
}

/** 6.2 -> "6,2 km"; 0.4 -> "400 m"; 37.6 -> "38 km" */
export function formatDistance(km: number | null | undefined): string {
  if (km === null || km === undefined || !isFinite(km)) return 'odległość nieznana';
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

/** "2026-12-10" -> "10.12.2026"; with short=true -> "10.12" */
export function formatDate(iso: string | null | undefined, short = false): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return short ? `${m[3]}.${m[2]}` : `${m[3]}.${m[2]}.${m[1]}`;
}

const MONTHS_LOCATIVE = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'];

/** "2026-11" -> "w listopadzie" */
export function monthLocative(yyyyMm: string | null | undefined): string {
  if (!yyyyMm) return 'w ostatnim miesiącu';
  const m = yyyyMm.match(/^(\d{4})-(\d{2})/);
  if (!m) return 'w ostatnim miesiącu';
  const idx = parseInt(m[2], 10) - 1;
  return idx >= 0 && idx < 12 ? `w ${MONTHS_LOCATIVE[idx]}` : 'w ostatnim miesiącu';
}

/** Polish plural: plural(5, 'osoba', 'osoby', 'osób') -> 'osób' */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** "JANA PAWŁA II 120A" + "OSTROŁĘKA" -> "Jana Pawła II 120A, Ostrołęka" */
export function formatAddress(address: string | null | undefined, locality: string | null | undefined): string {
  const a = prettifyName(address ?? '').replace(/\bUl\.\s*/i, 'ul. ');
  const l = prettifyName(locality ?? '');
  return [a, l].filter(Boolean).join(', ');
}

/**
 * "2026-12-29" in the phone's time zone. `toISOString()` gives the UTC date, which in
 * Poland is still yesterday between midnight and 1:00 (2:00 in summer).
 */
export function localIsoDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
