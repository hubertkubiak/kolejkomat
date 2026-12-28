/// <reference types="cypress" />

describe('Kolejkomat', () => {
  beforeEach(() => {
    cy.stubNfz();
  });

  it('shows onboarding on first launch and can skip it', () => {
    cy.visitApp('/', { onboarded: false });
    cy.contains('Sprawdź, gdzie najszybciej dostaniesz się do specjalisty na NFZ');
    cy.get('[data-cy=onboarding-skip]').click();
    cy.url().should('include', '/tabs/search');
    cy.contains('Popularne');
  });

  it('names the area button for screen readers', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=location-chip]').should('have.attr', 'role', 'button').and('have.attr', 'aria-label', 'Okolica: Warszawa · 25 km. Zmień');
  });

  it('changes only the radius without picking the town again', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=location-chip]').click();
    cy.contains('ion-segment-button', '100 km').click();
    cy.get('[data-cy=location-keep]').should('contain', 'Warszawa · 100 km').click();
    cy.get('[data-cy=location-chip]').should('contain', 'Warszawa · 100 km');
  });

  it('shows the app logo next to the title', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=app-logo]')
      .should('be.visible')
      .and(($img) => expect(($img[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0));
  });

  it('suggests MRI for "rezonans kolana" and "mri" (acceptance)', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=search-input] input').type('rezonans kolana');
    cy.get('[data-cy=suggestions] ion-item')
      .first()
      .should('contain', 'Rezonans magnetyczny (MRI)')
      .and('contain', 'Rezonans magnetyczny');
    cy.get('[data-cy=search-input] input').clear().type('mri');
    cy.get('[data-cy=suggestions] ion-item')
      .first()
      .should('contain', 'Rezonans magnetyczny (MRI)');
  });

  it('Enter right after typing opens the first suggestion, not the facility search', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=search-input] input').type('dermatolog{enter}', { delay: 0 }); // not okulista: later tests wait to fetch it
    cy.url().should('include', '/results');
    cy.contains('Dermatolog');
  });

  it('voice search puts what was said into the box with its suggestions', () => {
    cy.visitApp('/tabs/search', { speech: 'lekarz od oczu' });
    cy.get('[data-cy=voice-search]').click();
    cy.get('[data-cy=suggestions] ion-item').first().should('contain', 'Okulista');
  });

  it('finds an inflected form: "kardiologa" (acceptance)', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=search-input] input').type('kardiologa');
    cy.get('[data-cy=suggestions] ion-item').first().should('contain', 'Kardiolog');
  });

  it('shows results sorted by wait, filters radius, unreadable PCUS last (acceptance)', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.url().should('include', '/results');
    cy.wait('@queues');
    cy.get('k-place-card').should('have.length', 3); // Kraków is outside 25 km
    cy.get('k-place-card').eq(0).should('contain', 'Centrum Medyczne Zdrowie').and('contain', '11');
    cy.get('k-place-card').eq(1).should('contain', 'sp. z o.o.').and('contain', 'e-Rejestracja');
    cy.get('k-place-card')
      .eq(2)
      .should('contain', 'brak danych')
      .and('contain', 'dane sprzed 2 miesięcy');
    cy.get('k-place-card').eq(0).should('not.contain', 'dane sprzed');
    cy.get('[data-cy=results-subtitle]')
      .should('contain', '3 miejsca')
      .and('contain', 'Warszawa · 25 km');
    // all places are in Warsaw: a faster one across the city is no reason for "Czy warto dojechać?"
    cy.get('[data-cy=travel-tradeoff]').should('not.exist');
  });

  it('finds a facility by name and narrows it to one clinic', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=search-input] input').type('Bielański');
    cy.get('[data-cy=facility-suggestion]').click();
    cy.url().should('include', '/facility');
    cy.wait('@queues').its('request.query.provider').should('eq', 'Bielański');
    cy.get('[data-cy=facility-selected]')
      .should('contain', 'Szpital Bielański')
      .and('contain', '3 świadczenia');
    cy.get('k-place-card')
      .should('have.length', 3)
      .first()
      .invoke('text')
      .should('match', /poradnia chirurgii urazowo-ortopedycznej/i);
    cy.get('[data-cy=facility-filter] input').type('okulista');
    cy.get('k-place-card')
      .should('have.length', 1)
      .invoke('text')
      .should('match', /poradnia okulistyczna/i);
  });

  it('also searches the official name of an abbreviation (MSWiA)', () => {
    cy.visitApp('/facility?q=MSWiA');
    cy.get('[data-cy=facility-expansions]').should('contain', 'Spraw Wewnętrznych i Administracji');
    cy.get('[data-cy=facility-count]').should('contain', '2 placówki');
    cy.get('[data-cy=facility-groups] ion-item')
      .should('have.length', 2)
      .invoke('text')
      .should('match', /Państwowy Instytut Medyczny/i);
  });

  it('hints at Polish letters when a facility is not found', () => {
    cy.visitApp('/facility?q=bielanski');
    cy.wait('@queues');
    cy.contains('Nie znaleziono placówki');
    cy.contains('z polskimi literami');
  });

  it('the Kardiolog tile leads to e-Rejestracja', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-kardiolog-cer]').should('contain', 'e-Rejestracja').click();
    cy.url().should('include', '/cer');
    cy.contains('Jak się zapisać');
  });

  it('sends "kardiolog" to e-Rejestracja and explains how to book', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=search-input] input').type('kardiolog');
    cy.get('[data-cy=cer-notice]')
      .should('contain', 'Zapisy tylko przez e-Rejestrację')
      .and('contain', 'mojeIKP');
    cy.get('[data-cy=cer-guide-link]').click();
    cy.url().should('include', '/cer');
    cy.contains('Jak się zapisać');
    cy.contains('e-skierowania');
    cy.contains('Endokrynolog');
  });

  it('opens place details with stats in plain language', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('k-place-card').first().find('button.main').click();
    cy.url().should('include', '/place/q-fast');
    cy.contains('Prognoza NFZ: ok. 11 dni');
    cy.contains('W kolejce czeka 230 osób.');
    cy.contains('W listopadzie przyjęto 85 osób.');
    cy.contains('orientacyjnie');
    cy.contains('+48 22 880 90 80');
    cy.get('[data-cy=stale-notice]').should('not.exist');
    cy.get('[data-cy=call-checklist]').should('not.have.attr', 'open');
    cy.contains('Zanim zadzwonisz').click();
    cy.get('[data-cy=call-checklist]').should('have.attr', 'open');
    cy.contains('4-cyfrowy kod i PESEL').should('be.visible');
  });

  it('adds a favourite and lists it in Ulubione', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('k-place-card').first().find('button.main').click();
    cy.get('[data-cy=favorite]').click();
    cy.visit('/tabs/favorites');
    cy.contains('Centrum Medyczne Zdrowie');
  });

  it('watches a search', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('[data-cy=watch-search]').click();
    cy.contains('Obserwujesz to wyszukiwanie');
    cy.visit('/tabs/watches');
    cy.get('[data-cy=watch-item]').should('have.length', 1).and('contain', 'Okulista');
  });

  it('watches a search with the bell in the results header', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-ortopeda]').click(); // not watched by the previous test
    cy.get('[data-cy=watch-search-header] ion-icon').should(
      'have.prop',
      'name',
      'notifications-outline',
    );
    cy.get('[data-cy=watch-search-header]').click();
    cy.get('[data-cy=watch-search-header] ion-icon').should('have.prop', 'name', 'notifications');
    cy.contains('Obserwujesz to wyszukiwanie');
  });

  it('shows last results from memory when offline (acceptance)', () => {
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('k-place-card').should('have.length', 3);
    cy.window().then((win) => {
      Object.defineProperty(win.navigator, 'onLine', { configurable: true, get: () => false });
    });
    cy.get('ion-back-button').click();
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('[data-cy=offline-notice]').should('contain', 'Dane z pamięci');
    cy.get('k-place-card').should('have.length', 3);
  });

  it('caregiver mode: searches and watches for a close person', () => {
    cy.visitApp('/settings');
    cy.get('[data-cy=caregiver-toggle]').click();
    cy.get('[data-cy=add-person]').click();
    cy.get('ion-alert input').type('mama');
    cy.contains('ion-alert button', 'Zapisz').click();
    cy.get('[data-cy=location-close]').click(); // keep the user's area
    cy.get('[data-cy=person-item]').should('contain', 'Mama');
    cy.visit('/tabs/search');
    cy.get('[data-cy=for-whom]').contains('ion-chip', 'Mama').click();
    cy.get('[data-cy=tile-neurolog]').click();
    cy.get('[data-cy=results-subtitle]').should('contain', 'dla: Mama');
    cy.get('[data-cy=watch-search-header]').click();
    cy.visit('/tabs/watches');
    cy.get('[data-cy=watch-item]').should('contain', 'Neurolog').and('contain', 'dla: Mama');
  });

  it('reminds about one queue per benefit when a second visit is saved', () => {
    const save = () => {
      cy.get('[data-cy=have-appointment]').click();
      cy.contains('ion-button', 'Zapisz termin').click();
    };
    cy.visitApp('/tabs/search');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('k-place-card').eq(0).find('button.main').click();
    save();
    cy.go('back');
    cy.get('k-place-card').eq(1).find('button.main').click();
    save();
    cy.get('ion-alert').should('contain', 'Zostaw jedną kolejkę').and('contain', 'Centrum Medyczne Zdrowie');
    cy.contains('ion-alert button', 'Usuń tamtą wizytę').click();
    cy.get('ion-alert').should('not.exist');
  });

  it('says when NFZ no longer publishes a queue', () => {
    cy.visitApp('/place/q-gone');
    cy.contains('NFZ nie publikuje już tej kolejki');
    cy.contains('Nie udało się wczytać placówki').should('not.exist');
  });

  // last: it caches the Okulista results the tests above wait to fetch
  it('shows first-use tips one at a time and not again after "Rozumiem"', () => {
    cy.visitApp('/tabs/search', { tips: true });
    cy.get('[data-cy=coach-mark]').should('contain', 'Wpisz zwykłymi słowami');
    cy.get('[data-cy=coach-ok]').click();
    cy.get('[data-cy=coach-mark]').should('not.exist');
    cy.get('[data-cy=tile-okulista]').click();
    cy.get('[data-cy=coach-mark]').should('contain', 'dzwonka');
    cy.get('[data-cy=coach-ok]').click();
    cy.get('[data-cy=coach-mark]').should('contain', 'Zadzwoń do rejestracji');
    cy.get('[data-cy=coach-ok]').click();
    cy.get('[data-cy=coach-mark]').should('not.exist');
    cy.go('back');
    cy.get('[data-cy=search-input]').should('be.visible');
    cy.wait(1000);
    cy.get('[data-cy=coach-mark]').should('not.exist');
  });
});
