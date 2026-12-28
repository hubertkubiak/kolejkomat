import { Injectable, inject, signal } from '@angular/core';
import { SettingsService } from '../data/settings.service';

/** First-use tips: few, short, about what a first-time (often older) user would miss. */
export type TipId = 'search' | 'search-voice' | 'results-bell' | 'results-call' | 'details-appointment';

export const TIP_TEXTS: Record<TipId, string> = {
  search: 'Wpisz zwykłymi słowami, czego szukasz, np. „lekarz od oczu” albo „rezonans kolana”.',
  'search-voice': 'Wpisz albo powiedz (mikrofon obok), czego szukasz, np. „lekarz od oczu”.',
  'results-bell': 'Dotknij dzwonka, a powiadomimy Cię, gdy termin się skróci.',
  'results-call': 'Aplikacja nie umawia wizyt. Zadzwoń do rejestracji i zapisz się na termin.',
  'details-appointment': 'Masz już umówioną wizytę? Zapisz termin, a przypomnimy dzień wcześniej.',
};

export interface ActiveTip {
  id: TipId;
  text: string;
  target: HTMLElement;
}

/** Whether a tip may be shown: tips are on and this one was not dismissed before. */
export function shouldShowTip(id: TipId, s: { tips: boolean; tipsSeen: string[] }): boolean {
  return s.tips && !s.tipsSeen.includes(id);
}

/**
 * Shows one tip at a time next to its control ("dymek"); further tips offered
 * meanwhile wait in a queue. The bubble itself is CoachMarkComponent in the app root.
 */
@Injectable({ providedIn: 'root' })
export class CoachService {
  private readonly settings = inject(SettingsService);
  private queue: ActiveTip[] = [];
  /** bumped when leaving a page, to stop waiting for its controls */
  private generation = 0;
  readonly current = signal<ActiveTip | null>(null);

  /** Offers a tip for a control; ignored when seen, disabled, or the control is missing. */
  offer(id: TipId, target: HTMLElement | null | undefined): void {
    if (!target || !shouldShowTip(id, this.settings.settings())) return;
    if (this.current()?.id === id || this.queue.some((t) => t.id === id)) return;
    const tip: ActiveTip = { id, text: TIP_TEXTS[id], target };
    if (this.current()) this.queue.push(tip);
    else this.current.set(tip);
  }

  /**
   * Waits (up to `timeoutMs`) until the control matching `selector` is rendered
   * and visible inside `root`, then offers the tip. Pages call this on enter.
   */
  offerWhenReady(id: TipId, root: HTMLElement, selector: string, timeoutMs = 10000): void {
    if (!shouldShowTip(id, this.settings.settings())) return;
    const gen = this.generation;
    const started = Date.now();
    const poll = () => {
      if (gen !== this.generation) return;
      const el = root.querySelector<HTMLElement>(selector);
      if (el && el.getBoundingClientRect().height > 0) {
        this.offer(id, el);
        return;
      }
      if (Date.now() - started < timeoutMs) setTimeout(poll, 300);
    };
    setTimeout(poll, 400); // let the page transition finish
  }

  /** "Rozumiem": remember the tip and show the next one waiting. */
  async dismiss(): Promise<void> {
    const tip = this.current();
    if (!tip) return;
    this.current.set(null);
    const seen = this.settings.settings().tipsSeen;
    if (!seen.includes(tip.id)) await this.settings.update({ tipsSeen: [...seen, tip.id] });
    this.showNext();
  }

  /** Leaving a page: its tips no longer point at anything; they come back next time. */
  leave(): void {
    this.generation++;
    this.queue = [];
    this.current.set(null);
  }

  /** Settings → "Podpowiedzi": turning them on again shows all of them anew. */
  async setEnabled(on: boolean): Promise<void> {
    await this.settings.update(on ? { tips: true, tipsSeen: [] } : { tips: false });
    if (!on) this.leave();
  }

  private showNext(): void {
    while (this.queue.length) {
      const next = this.queue.shift()!;
      if (next.target.isConnected && shouldShowTip(next.id, this.settings.settings())) {
        this.current.set(next);
        return;
      }
    }
  }
}
