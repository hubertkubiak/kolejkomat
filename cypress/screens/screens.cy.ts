/// <reference types="cypress" />
/**
 * Generates README screenshots against the live NFZ API (not part of CI).
 *   npx cypress run --spec cypress/screens/screens.cy.ts --config specPattern=cypress/screens/*.cy.ts
 */
const WARSAW = { lat: 52.2297, lng: 21.0122 };

function boot(path: string, theme: 'light' | 'dark') {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        'CapacitorStorage.settings.v1',
        JSON.stringify({
          onboardingDone: path !== '/onboarding',
          theme,
          location: { name: 'Warszawa', coords: WARSAW, provinceCode: '07', nfzLocality: 'WARSZAWA', source: 'manual' },
          radius: 25,
        }),
      );
    },
  });
}

(['light', 'dark'] as const).forEach((theme) => {
  describe(`screens (${theme})`, () => {
    it('search + suggestions', () => {
      boot('/tabs/search', theme);
      cy.contains('Popularne');
      cy.wait(800);
      cy.screenshot(`${theme}-1-search`, { capture: 'viewport', overwrite: true });
      cy.get('[data-cy=search-input] input').type('rezonans kol');
      cy.wait(500);
      cy.screenshot(`${theme}-2-suggestions`, { capture: 'viewport', overwrite: true });
    });

    it('results, map and details', () => {
      boot('/tabs/search', theme);
      cy.get('[data-cy=tile-okulista]').click();
      cy.get('k-place-card', { timeout: 30000 }).should('have.length.greaterThan', 2);
      cy.wait(6000);
      cy.screenshot(`${theme}-3-results`, { capture: 'viewport', overwrite: true });
      cy.get('[data-cy=view-map]').click();
      cy.wait(4000);
      cy.screenshot(`${theme}-4-map`, { capture: 'viewport', overwrite: true });
      cy.get('[data-cy=view-list]').click();
      cy.get('k-place-card').first().find('button.main').click();
      cy.contains('Prognoza NFZ');
      cy.wait(2500);
      cy.screenshot(`${theme}-5-details`, { capture: 'viewport', overwrite: true });
    });
  });
});

describe('onboarding', () => {
  it('first screen', () => {
    boot('/onboarding', 'light');
    cy.contains('Sprawdź, gdzie');
    cy.wait(500);
    cy.screenshot('light-0-onboarding', { capture: 'viewport', overwrite: true });
  });
});
