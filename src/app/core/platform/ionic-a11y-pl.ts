/**
 * Ionic hard-codes a few English accessibility labels inside its components
 * (searchbar clear button, datetime navigation, sheet-modal handle…). Screen
 * readers would read them aloud in English, so we translate them in place.
 *
 * Works on light DOM and open shadow roots, and keeps watching for re-renders
 * (Stencil re-applies a label when its own state changes, e.g. year picker).
 */
export const IONIC_LABELS_PL: Readonly<Record<string, string>> = {
  reset: 'Wyczyść',
  'search text': 'Wyszukaj',
  back: 'Wstecz',
  Close: 'Zamknij',
  menu: 'Menu',
  'Previous month': 'Poprzedni miesiąc',
  'Next month': 'Następny miesiąc',
  'Show year picker': 'Pokaż wybór miesiąca i roku',
  'Hide year picker': 'Ukryj wybór miesiąca i roku',
  'Select a date': 'Wybierz datę',
  'Select a day': 'Wybierz dzień',
  'Select a month': 'Wybierz miesiąc',
  'Select a year': 'Wybierz rok',
  'Select an hour': 'Wybierz godzinę',
  'Select a minute': 'Wybierz minutę',
  'Select a day period': 'Wybierz porę dnia',
  'Show password': 'Pokaż hasło',
  'Hide password': 'Ukryj hasło',
  'Show more breadcrumbs': 'Pokaż więcej',
  'Activate to adjust the size of the dialog overlaying the screen': 'Zmień wysokość okna',
};

const LABEL = 'aria-label';

/** Translates labels in `root` and its open shadow roots (reported via `onShadow`). */
export function translateIonicLabels(root: ParentNode, onShadow?: (sr: ShadowRoot) => void): void {
  const visit = (el: Element): void => {
    const label = el.getAttribute(LABEL);
    if (label !== null) {
      const pl = IONIC_LABELS_PL[label];
      if (pl) el.setAttribute(LABEL, pl);
    }
    if (el.shadowRoot) {
      onShadow?.(el.shadowRoot);
      translateIonicLabels(el.shadowRoot, onShadow);
    }
  };
  if (root instanceof Element) visit(root);
  root.querySelectorAll('*').forEach(visit);
}

/** Starts translating for the whole document. Idempotent per shadow root. */
export function installIonicA11yPl(doc: Document = document): void {
  if (typeof MutationObserver === 'undefined') return;
  const observed = new WeakSet<Node>();
  const observe = (target: Node): void => {
    if (observed.has(target)) return;
    observed.add(target);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes') {
          translateIonicLabels(r.target as Element, observe);
        } else {
          r.addedNodes.forEach((n) => {
            if (n instanceof Element) translateIonicLabels(n, observe);
          });
        }
      }
    }).observe(target, { subtree: true, childList: true, attributes: true, attributeFilter: [LABEL] });
  };
  observe(doc.documentElement);
  translateIonicLabels(doc.documentElement, observe);
  // Shadow roots are attached asynchronously after hydration; catch late ones.
  const sweep = () => translateIonicLabels(doc.documentElement, observe);
  doc.addEventListener('ionModalDidPresent', sweep, true);
  doc.addEventListener('ionViewDidEnter', sweep, true);
}
