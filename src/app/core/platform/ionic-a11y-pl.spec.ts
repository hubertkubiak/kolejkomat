import { translateIonicLabels } from './ionic-a11y-pl';

describe('translateIonicLabels', () => {
  it('translates known Ionic labels in light DOM and shadow roots', () => {
    const host = document.createElement('div');
    host.innerHTML = '<button aria-label="reset"></button><button aria-label="Moja etykieta"></button>';
    const dt = document.createElement('section');
    const sr = dt.attachShadow({ mode: 'open' });
    sr.innerHTML = '<button aria-label="Next month"></button>';
    host.appendChild(dt);

    const roots: ShadowRoot[] = [];
    translateIonicLabels(host, (r) => roots.push(r));

    const [clear, own] = Array.from(host.querySelectorAll('button'));
    expect(clear.getAttribute('aria-label')).toBe('Wyczyść');
    expect(own.getAttribute('aria-label')).toBe('Moja etykieta');
    expect(sr.querySelector('button')!.getAttribute('aria-label')).toBe('Następny miesiąc');
    expect(roots).toEqual([sr]);
  });
});
