import { Person, PersonRef } from '../domain/models';

export const MAX_PEOPLE = 6;
export const MAX_NAME_LENGTH = 24;

/** The person a search is for in caregiver mode, or null for the user. */
export function activePerson(s: { caregiver: boolean; people: Person[]; activePersonId: string | null }): Person | null {
  if (!s.caregiver || !s.activePersonId) return null;
  return s.people.find((p) => p.id === s.activePersonId) ?? null;
}

export function personRef(p: Person | null): PersonRef | null {
  return p ? { id: p.id, name: p.name } : null;
}

/** "Mama · Neurolog" for someone else, "Neurolog" for the user. */
export function forWhomLabel(label: string, forWhom: PersonRef | null | undefined): string {
  return forWhom ? `${forWhom.name} · ${label}` : label;
}

/** Trimmed, single-spaced, capitalised name; null when empty. */
export function cleanPersonName(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
  if (!name) return null;
  return name.charAt(0).toLocaleUpperCase('pl') + name.slice(1);
}

export function newPersonId(now: number = Date.now()): string {
  return `p${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}
