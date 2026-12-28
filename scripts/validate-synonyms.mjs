#!/usr/bin/env node
/**
 * Checks that every NFZ benefit name used in public/assets/synonyms.json and
 * public/assets/no-referral.json exists in the live NFZ dictionary (API v1.4),
 * and that every facility abbreviation expansion in
 * src/app/core/data/facility-aliases.json still finds queues (live API only).
 *
 * The dictionary endpoint needs `name` with at least 3 characters, so each name is
 * looked up directly (`/dictionaries/benefits?name=<name>`) and compared exactly.
 *
 * Usage: node scripts/validate-synonyms.mjs [--offline]
 *   --offline  validate against public/assets/benefits-snapshot.json instead of the API
 * Exit code 1 when any name has no exact match.
 */
import { readFile } from 'node:fs/promises';

const BASE = 'https://apinfz.nfz.gov.pl/app-itl-api-pcus';
const root = new URL('../', import.meta.url);
const offline = process.argv.includes('--offline');

const synonyms = JSON.parse(await readFile(new URL('public/assets/synonyms.json', root), 'utf8'));
const noReferral = JSON.parse(await readFile(new URL('public/assets/no-referral.json', root), 'utf8'));
const cer = JSON.parse(await readFile(new URL('public/assets/cer.json', root), 'utf8'));
const facilityAliases = JSON.parse(await readFile(new URL('src/app/core/data/facility-aliases.json', root), 'utf8')).aliases;

/** @type {Map<string, string[]>} name -> where it is used */
const names = new Map();
const use = (name, where) => names.set(name, [...(names.get(name) ?? []), where]);
for (const e of synonyms) {
  for (const b of e.benefits) use(b, `synonyms: ${e.label}`);
  for (const b of e.kidsBenefits ?? []) use(b, `synonyms: ${e.label} (kids)`);
}
for (const e of noReferral.items) for (const b of e.benefits) use(b, `no-referral: ${e.label}`);
for (const e of cer.entries) for (const b of e.benefits) use(b, `cer: ${e.label}`);

// sanity checks of the synonyms file itself
const problems = [];
const labels = new Set();
for (const e of synonyms) {
  if (!e.label || !Array.isArray(e.phrases) || !e.phrases.length || !Array.isArray(e.benefits) || !e.benefits.length) {
    problems.push(`Invalid entry: ${JSON.stringify(e).slice(0, 80)}`);
  }
  if (labels.has(e.label)) problems.push(`Duplicate label: ${e.label}`);
  labels.add(e.label);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function existsOnline(name) {
  const url = `${BASE}/dictionaries/benefits?name=${encodeURIComponent(name.slice(0, 250))}&limit=25&format=json&api-version=1.4`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Kolejkomat-validate/1.0', Accept: 'application/json' } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(500 * 2 ** attempt);
      continue;
    }
    const json = await res.json();
    return (json.data ?? []).some((d) => d.name === name);
  }
  throw new Error(`API unavailable for "${name}"`);
}

let snapshot = null;
if (offline) {
  snapshot = new Set(JSON.parse(await readFile(new URL('public/assets/benefits-snapshot.json', root), 'utf8')));
}

const missing = [];
let i = 0;
for (const [name, where] of names) {
  i++;
  const ok = snapshot ? snapshot.has(name) : await existsOnline(name);
  if (!ok) missing.push({ name, where });
  if (!snapshot) {
    if (process.stdout.isTTY) process.stdout.write(`\r${i}/${names.size} checked`);
    await sleep(120); // be polite to the API
  }
}
if (!snapshot && process.stdout.isTTY) process.stdout.write("\n");

if (problems.length) {
  console.error('\nSynonyms file problems:');
  problems.forEach((p) => console.error('  - ' + p));
}
if (missing.length) {
  console.error(`\n${missing.length} benefit name(s) not found in the NFZ dictionary:`);
  for (const m of missing) console.error(`  - "${m.name}"  ← ${m.where.join('; ')}`);
}

/** Queues found for a provider name fragment in one province. */
async function providerCount(provider, province) {
  const sp = new URLSearchParams({ case: '1', province, provider, page: '1', limit: '1', format: 'json', 'api-version': '1.4' });
  for (let attempt = 0; attempt < 7; attempt++) {
    const res = await fetch(`${BASE}/queues?${sp}`, { headers: { 'User-Agent': 'Kolejkomat-validate/1.0', Accept: 'application/json' } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 * 2 ** attempt); // up to ~1 min in total: the API rate-limits bursts
      continue;
    }
    return (await res.json()).meta?.count ?? 0;
  }
  throw new Error(`API unavailable for provider "${provider}"`);
}

const deadAliases = [];
if (!offline) {
  for (const a of facilityAliases) {
    if ((await providerCount(a.expansion, a.checkProvince)) === 0) deadAliases.push(a);
    await sleep(300);
  }
  if (deadAliases.length) {
    console.error(`\n${deadAliases.length} facility abbreviation(s) whose official name finds no queues:`);
    for (const a of deadAliases) console.error(`  - ${a.keys.join('/')} → "${a.expansion}" (province ${a.checkProvince})`);
  }
}

if (problems.length || missing.length || deadAliases.length) process.exit(1);
console.log(
  `OK: ${synonyms.length} synonym entries, ${names.size} distinct NFZ names, all matched ${offline ? '(offline snapshot)' : '(live API)'}` +
    (offline ? '.' : `; ${facilityAliases.length} facility abbreviations find queues.`),
);
