import { normalizePl } from './text';

/**
 * Parsed PCUS ("prognozowany czas udzielenia świadczenia") value.
 * `days` is null when the text could not be understood; `raw` is then shown as-is.
 */
export interface WaitEstimate {
  days: number | null;
  /** Short human label, e.g. "11 dni", "3 mies.", or the raw text. */
  label: string;
  raw: string;
  applicable: boolean;
}

const UNIT_DAYS: { re: RegExp; days: number }[] = [
  { re: /^(dz|dni|dnia|d|dzien|dzionek)$/, days: 1 },
  { re: /^(tydz|tydzien|tygodni|tygodnie|tygodnia|tyg|tygodniu)$/, days: 7 },
  { re: /^(m|mies|miesiac|miesiace|miesiecy|miesiaca|mc)$/, days: 30 },
  { re: /^(rok|lata|lat|roku)$/, days: 365 },
];

function unitToDays(unit: string): number | null {
  const u = unit.replace(/\.$/, '');
  for (const { re, days } of UNIT_DAYS) if (re.test(u)) return days;
  return null;
}

export function daysLabel(days: number): string {
  if (days === 1) return '1 dzień';
  return `${days} dni`;
}

/**
 * Turns API text like "11 dni", "1 dzień", "2 tygodnie", "ok. 3 miesiące",
 * "powyżej 1 roku", "10-14 dni" into a number of days. Never throws.
 */
export function parsePcus(pcus: string | null | undefined, applicable = true): WaitEstimate {
  const raw = (pcus ?? '').trim();
  if (!applicable) {
    return { days: null, label: raw || 'nie dotyczy', raw, applicable: false };
  }
  if (!raw) return { days: null, label: 'brak danych', raw, applicable };

  // keep decimal separators: "1,5 miesiąca" -> "1p5 miesiaca" -> "1.5 miesiaca"
  const norm = normalizePl(raw.replace(/(\d)[.,](\d)/g, '$1p$2')).replace(/(\d)p(\d)/g, '$1.$2');
  // "dzisiaj", "od razu", "0"
  if (/^(dzis|dzisiaj|od reki|od razu|natychmiast)/.test(norm)) {
    return { days: 0, label: '0 dni', raw, applicable };
  }

  // number [optional range] unit
  const m = norm.match(/(\d+(?:\.\d+)?)(?:\s+(?:do\s+)?(\d+(?:\.\d+)?))?\s*([a-z]+)?/);
  if (!m) return { days: null, label: raw, raw, applicable };

  const a = parseFloat(m[1]);
  const b = m[2] ? parseFloat(m[2]) : null;
  const value = b !== null ? Math.max(a, b) : a;
  const unitDays = m[3] ? unitToDays(m[3]) : 1;
  if (unitDays === null || !isFinite(value)) return { days: null, label: raw, raw, applicable };

  const days = Math.round(value * unitDays);
  return { days, label: daysLabel(days), raw, applicable };
}

/** "ok. 11 dni" / "bez czekania (0 dni)" / raw text — for sentences. */
export function waitPhrase(w: WaitEstimate): string {
  if (w.days === null) return w.label;
  if (w.days === 0) return 'bez czekania (0 dni)';
  return `ok. ${w.label}`;
}

/** Comparator: ascending by days, unknown values last. */
export function compareWait(a: WaitEstimate, b: WaitEstimate): number {
  if (a.days === null && b.days === null) return 0;
  if (a.days === null) return 1;
  if (b.days === null) return -1;
  return a.days - b.days;
}

export type WaitLevel = 'short' | 'medium' | 'long' | 'very-long' | 'unknown';

/** Colour bands from the spec: <30, 30–90, 90–180, >180 days. */
export function waitLevel(days: number | null): WaitLevel {
  if (days === null) return 'unknown';
  if (days < 30) return 'short';
  if (days <= 90) return 'medium';
  if (days <= 180) return 'long';
  return 'very-long';
}

export const WAIT_LEVEL_TEXT: Record<WaitLevel, string> = {
  short: 'krótko',
  medium: 'średnio',
  long: 'długo',
  'very-long': 'bardzo długo',
  unknown: 'brak prognozy',
};
