import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WAIT_LEVEL_TEXT, WaitEstimate, waitLevel } from '../core/util/pcus';

/**
 * The main visual element: a big number of days with a coloured bar.
 * Colour is always accompanied by text (number + level word).
 */
@Component({
  selector: 'k-wait-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="badge" [class]="'badge ' + level() + ' ' + size()" [attr.aria-label]="aria()" role="img">
      <span class="bar" aria-hidden="true"></span>
      @if (wait().days !== null) {
        <span class="num tabular" aria-hidden="true">{{ number() }}</span>
        <span class="unit" aria-hidden="true">{{ unit() }}</span>
      } @else {
        <span class="raw" aria-hidden="true">{{ wait().label }}</span>
      }
      <span class="level" aria-hidden="true">{{ levelText() }}</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .badge {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 84px;
      padding: 10px 8px 10px 14px;
      border-radius: 14px;
      text-align: center;
      line-height: 1.05;
      overflow: hidden;
    }
    .bar { position: absolute; left: 0; top: 0; bottom: 0; width: 6px; }
    .num { font-size: 2rem; font-weight: 800; letter-spacing: -0.03em; }
    .unit { font-size: 0.85rem; font-weight: 600; margin-top: 2px; }
    .raw { font-size: 0.85rem; font-weight: 600; max-width: 90px; word-break: break-word; }
    .level { font-size: 0.7rem; margin-top: 6px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; opacity: 0.85; }
    .large { min-width: 120px; padding: 16px 12px 14px 18px; }
    .large .num { font-size: 3.2rem; }
    .large .unit { font-size: 1rem; }
    .short { background: var(--k-wait-short-bg); .bar { background: var(--k-wait-short); } .num, .unit, .level { color: var(--k-wait-short); } }
    .medium { background: var(--k-wait-medium-bg); .bar { background: var(--k-wait-medium); } .num, .unit, .level { color: color-mix(in srgb, var(--k-wait-medium) 60%, var(--ion-text-color)); } }
    .long { background: var(--k-wait-long-bg); .bar { background: var(--k-wait-long); } .num, .unit, .level { color: color-mix(in srgb, var(--k-wait-long) 65%, var(--ion-text-color)); } }
    .very-long { background: var(--k-wait-very-long-bg); .bar { background: var(--k-wait-very-long); } .num, .unit, .level { color: var(--k-wait-very-long); } }
    .unknown { background: var(--k-wait-unknown-bg); .bar { background: var(--k-wait-unknown); } .raw, .level { color: var(--k-muted); } }
  `,
})
export class WaitBadgeComponent {
  readonly wait = input.required<WaitEstimate>();
  readonly size = input<'normal' | 'large'>('normal');

  readonly level = computed(() => waitLevel(this.wait().days));
  readonly levelText = computed(() => WAIT_LEVEL_TEXT[this.level()]);
  readonly number = computed(() => this.wait().days ?? '');
  readonly unit = computed(() => (this.wait().days === 1 ? 'dzień' : 'dni'));
  readonly aria = computed(() => {
    const w = this.wait();
    return w.days !== null ? `Prognoza: około ${w.label}, ${this.levelText()}` : `Prognoza: ${w.label}`;
  });
}
