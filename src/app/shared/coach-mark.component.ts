import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CoachService } from '../core/platform/coach.service';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const GAP = 12;
const MARGIN = 12;
const MAX_WIDTH = 320;
const PAD = 6;

/**
 * The tip bubble ("dymek") with an arrow to its control, over a dimmed screen
 * with the control left bright. Tapping anywhere or "Rozumiem" dismisses it.
 */
@Component({
  selector: 'k-coach-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'coach.current() && coach.dismiss()' },
  template: `
    @if (coach.current(); as tip) {
      @if (rect(); as r) {
        <div class="backdrop" (click)="coach.dismiss()" aria-hidden="true"></div>
        <div
          class="spot"
          aria-hidden="true"
          [style.top.px]="r.top - pad"
          [style.left.px]="r.left - pad"
          [style.width.px]="r.width + pad * 2"
          [style.height.px]="r.height + pad * 2"
        ></div>
        <div
          #bubble
          class="bubble"
          [class.above]="above()"
          role="dialog"
          aria-modal="false"
          aria-labelledby="coach-text"
          data-cy="coach-mark"
          [style.top.px]="bubbleTop()"
          [style.left.px]="bubbleLeft()"
          [style.width.px]="bubbleWidth()"
        >
          <span class="arrow" [style.left.px]="arrowLeft()" aria-hidden="true"></span>
          <p id="coach-text">{{ tip.text }}</p>
          <button type="button" class="ok" (click)="coach.dismiss()" data-cy="coach-ok">
            Rozumiem
          </button>
        </div>
      }
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 30000;
    }
    .spot {
      position: fixed;
      z-index: 30001;
      border-radius: 14px;
      box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
      outline: 3px solid #fbf8f4;
      pointer-events: none;
    }
    .bubble {
      position: fixed;
      z-index: 30002;
      box-sizing: border-box;
      padding: 14px 16px 12px;
      border-radius: 16px;
      background: var(--ion-color-primary, #0f4c5c);
      color: var(--ion-color-primary-contrast, #fff);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
      font-size: 1.05rem;
      line-height: 1.4;
    }
    p {
      margin: 0 0 10px;
    }
    .arrow {
      position: absolute;
      top: -9px;
      width: 18px;
      height: 18px;
      margin-left: -9px;
      background: inherit;
      transform: rotate(45deg);
      border-radius: 3px;
    }
    .above .arrow {
      top: auto;
      bottom: -9px;
    }
    .ok {
      all: unset;
      cursor: pointer;
      display: block;
      margin-left: auto;
      padding: 10px 18px;
      border-radius: 12px;
      background: var(--ion-color-primary-contrast, #fff);
      color: var(--ion-color-primary, #0f4c5c);
      font-weight: 800;
      font-size: 1rem;
    }
    .ok:focus-visible {
      outline: 3px solid #7ccf9c;
      outline-offset: 2px;
    }
  `,
})
export class CoachMarkComponent implements OnDestroy {
  readonly coach = inject(CoachService);
  readonly pad = PAD;
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');
  readonly rect = signal<Rect | null>(null);
  private readonly bubbleHeight = signal(120);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly bubbleWidth = computed(() => Math.min(MAX_WIDTH, window.innerWidth - MARGIN * 2));
  /** Below the control, unless there is no room there. */
  readonly above = computed(() => {
    const r = this.rect();
    return (
      !!r &&
      r.top + r.height + GAP + this.bubbleHeight() > window.innerHeight - MARGIN &&
      r.top > this.bubbleHeight() + GAP
    );
  });
  readonly bubbleTop = computed(() => {
    const r = this.rect()!;
    return this.above() ? r.top - PAD - GAP - this.bubbleHeight() : r.top + r.height + PAD + GAP;
  });
  readonly bubbleLeft = computed(() => {
    const r = this.rect()!;
    const centre = r.left + r.width / 2;
    return Math.max(
      MARGIN,
      Math.min(centre - this.bubbleWidth() / 2, window.innerWidth - MARGIN - this.bubbleWidth()),
    );
  });
  readonly arrowLeft = computed(() => {
    const r = this.rect()!;
    return Math.max(
      20,
      Math.min(r.left + r.width / 2 - this.bubbleLeft(), this.bubbleWidth() - 20),
    );
  });

  constructor() {
    effect(() => {
      const tip = this.coach.current();
      // only the tip itself re-runs this; measuring reads and writes signals of its own
      untracked(() => this.follow(tip));
    });
  }

  private follow(tip: ReturnType<CoachService['current']>): void {
    this.stop();
    this.rect.set(null);
    if (!tip) return;
    tip.target.scrollIntoView?.({ block: 'nearest' });
    // follow layout changes (results streaming in, keyboard, rotation)
    const measure = () => {
      if (!tip.target.isConnected) {
        this.coach.leave();
        return;
      }
      const b = tip.target.getBoundingClientRect();
      const prev = this.rect();
      if (
        !prev ||
        prev.top !== b.top ||
        prev.left !== b.left ||
        prev.width !== b.width ||
        prev.height !== b.height
      ) {
        this.rect.set({ top: b.top, left: b.left, width: b.width, height: b.height });
      }
      const h = this.bubble()?.nativeElement.offsetHeight;
      if (h && h !== this.bubbleHeight()) this.bubbleHeight.set(h);
    };
    measure();
    this.timer = setInterval(measure, 250);
    setTimeout(
      () => (this.bubble()?.nativeElement.querySelector('button') as HTMLElement | null)?.focus(),
      50,
    );
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
