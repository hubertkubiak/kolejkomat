/// <reference types="cypress" />

const WARSAW = { lat: 52.2297, lng: 21.0122 };

/** "YYYY-MM-DD" of `days` days ago, so fixture forecasts keep their age. */
function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Builds an NFZ v1.4 queue DTO for the requested benefit. */
function queue(id: string, benefit: string, pcus: string, lat: number | null, lng: number | null, provider: string, ageDays = 10) {
  return {
    type: 'queue',
    id,
    attributes: {
      case: 1,
      benefit,
      'many-places': 'N',
      provider,
      place: 'PORADNIA',
      address: 'MODLIŃSKA 58',
      locality: 'WARSZAWA',
      county: 'WARSZAWA',
      phone: '22 8809080',
      'registration-phone': '22 8809080',
      'information-phone': '',
      'additional-phone': '',
      website: 'WWW.EXAMPLE.PL',
      'benefits-for-children': 'N',
      'age-range': null,
      toilet: 'Y',
      ramp: 'Y',
      'car-park': '',
      elevator: 'Y',
      'type-building': 2,
      'public-transport-lines': '114;314',
      latitude: lat,
      longitude: lng,
      statistics: { 'provider-data': { awaiting: 230, removed: 85, 'average-period': 34, update: '2026-11' }, 'computed-data': null },
      dates: { applicable: true, pcus, 'date-situation-as-at': daysAgo(ageDays) },
    },
  };
}

/** Marks a queue as booked through Centralna e-Rejestracja. */
function inCer<T extends { attributes: object }>(q: T): T {
  return { ...q, attributes: { ...q.attributes, 'queue-in-cer': 'Y' } };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      stubNfz(): Chainable<void>;
      visitApp(path?: string, opts?: { onboarded?: boolean; tips?: boolean; speech?: string }): Chainable<void>;
    }
  }
}

Cypress.Commands.add('stubNfz', () => {
  cy.intercept('GET', '/nfz-api/queues?*', (req) => {
    if (req.query['provider']) {
      // search by facility name: one hospital with three clinics
      const h = 'SZPITAL BIELAŃSKI IM.KS.JERZEGO POPIEŁUSZKI SPZOZ';
      const name = String(req.query['provider']).toLowerCase();
      if (name === 'mswia' || name === 'spraw wewnętrznych i administracji') {
        // the abbreviation finds only Otwock; the official name finds the Warsaw institute
        const provider =
          name === 'mswia'
            ? 'SAMODZIELNY PUBLICZNY ZAKŁAD OPIEKI ZDROWOTNEJ SZPITAL SPECJALISTYCZNY MSWIA W OTWOCKU'
            : 'PAŃSTWOWY INSTYTUT MEDYCZNY MINISTERSTWA SPRAW WEWNĘTRZNYCH I ADMINISTRACJI';
        const q = queue(name === 'mswia' ? 'm-otwock' : 'm-warszawa', 'PORADNIA NEUROLOGICZNA', '20 dni', 52.2, 21.0, provider);
        req.reply({ meta: { count: 1, page: 1, limit: 25 }, links: { next: null }, data: [q] });
        return;
      }
      const data = 'szpital bielański'.includes(name) || name.includes('bielański')
        ? [
            queue('f-neuro', 'PORADNIA NEUROLOGICZNA', '30 dni', 52.29, 20.95, h),
            queue('f-orto', 'ŚWIADCZENIA Z ZAKRESU ORTOPEDII I TRAUMATOLOGII NARZĄDU RUCHU', '5 dni', 52.29, 20.95, h),
            queue('f-oko', 'ŚWIADCZENIA Z ZAKRESU OKULISTYKI', '3 miesiące', 52.29, 20.95, h),
          ]
        : [];
      for (const [i, place] of ['PORADNIA NEUROLOGICZNA', 'PORADNIA CHIRURGII URAZOWO-ORTOPEDYCZNEJ', 'PORADNIA OKULISTYCZNA'].entries()) {
        if (data[i]) data[i].attributes.place = place;
      }
      req.reply({ meta: { count: data.length, page: 1, limit: 25 }, links: { next: null }, data });
      return;
    }
    const benefit = String(req.query['benefit'] ?? 'X');
    req.reply({
      meta: { count: 4, page: 1, limit: 25 },
      links: { next: null },
      data: [
        inCer(queue('q-slow', benefit, '3 miesiące', 52.25, 21.03, 'SZPITAL BRÓDNOWSKI SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ')),
        queue('q-fast', benefit, '11 dni', 52.2, 21.0, 'CENTRUM MEDYCZNE ZDROWIE'),
        queue('q-unknown', benefit, 'brak danych', 52.21, 21.02, 'PRZYCHODNIA NIEZNANA', 75),
        queue('q-far', benefit, '2 dni', 50.06, 19.94, 'KLINIKA W KRAKOWIE'),
      ],
    });
  }).as('queues');
  cy.intercept('GET', '/nfz-api/queues/*', (req) => {
    const id = req.url.split('/queues/')[1].split('?')[0];
    if (id === 'q-gone') {
      req.reply({ statusCode: 400, body: { errors: [{ 'error-code': 1200051, 'error-reason': 'Nieprawidłowa wartość atrybutu id' }] } });
      return;
    }
    req.reply({ meta: {}, data: queue(id, 'ŚWIADCZENIA Z ZAKRESU OKULISTYKI', '11 dni', 52.2, 21.0, 'CENTRUM MEDYCZNE ZDROWIE') });
  });
  cy.intercept('GET', '/nfz-api/dictionaries/benefits*', { meta: {}, links: { next: null }, data: [] });
  cy.intercept('GET', '/nfz-api/dictionaries/localities*', {
    meta: {},
    links: { next: null },
    data: [{ name: 'WARSZAWA', province: '07', county: 'WARSZAWA' }],
  });
  cy.intercept('GET', '/nfz-api/version*', { 'api-version': { major: 1, minor: 4, patch: 3, 'date-mod': '2026-12-19', deprecated: false } });
  cy.intercept('GET', 'https://nominatim.openstreetmap.org/**', [{ lat: String(WARSAW.lat), lon: String(WARSAW.lng) }]);
  cy.intercept('GET', 'https://*.tile.openstreetmap.org/**', { statusCode: 204, body: '' });
});

Cypress.Commands.add('visitApp', (path = '/', opts = {}) => {
  cy.visit(path, {
    onBeforeLoad(win) {
      // voice search: a fake Web Speech API that "hears" opts.speech (none = no microphone button)
      const said = opts.speech;
      const w = win as unknown as Record<string, unknown>;
      delete w['webkitSpeechRecognition'];
      delete w['SpeechRecognition'];
      if (said) {
        w['webkitSpeechRecognition'] = class {
          onresult: ((e: unknown) => void) | null = null;
          onend: (() => void) | null = null;
          start() {
            setTimeout(() => {
              this.onresult?.({ results: [[{ transcript: said }]] });
              this.onend?.();
            }, 50);
          }
        };
      }
      if (opts.onboarded !== false) {
        win.localStorage.setItem(
          'CapacitorStorage.settings.v1',
          JSON.stringify({
            onboardingDone: true,
            location: { name: 'Warszawa', coords: WARSAW, provinceCode: '07', nfzLocality: 'WARSZAWA', source: 'manual' },
            radius: 25,
            // first-use tips would cover the controls the tests tap
            tips: opts.tips ?? false,
          }),
        );
      }
    },
  });
});

export {};
