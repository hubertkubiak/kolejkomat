import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Trend } from '../core/data/history';
import { plural } from '../core/util/format';

const W = 132;
const H = 36;
const PAD = 5;

/**
 * Trend of a watched wait: the change in words (with an arrow, never colour alone),
 * a small line in the muted hue with the latest point in the accent, and the
 * checks as a table under "Historia sprawdzeń" for screen readers and exact values.
 */
@Component({
  selector: 'k-trend-line',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // opening the history must not open the watched item the line sits in
  host: { '(click)': 'keepInside($event)', '(keydown.enter)': 'keepInside($event)' },
  template: `
    <div class="trend" data-cy="trend">
      <span class="label" [class]="trend().direction">
        <ion-icon [name]="icon()" aria-hidden="true" />
        {{ trend().label }}
      </span>
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" [attr.width]="w" [attr.height]="h" role="img" [attr.aria-label]="summary()">
        <polyline [attr.points]="line()" class="line" />
        @for (p of dots(); track p.at) {
          <circle [attr.cx]="p.x" [attr.cy]="p.y" r="7" class="hit"><title>{{ p.title }}</title></circle>
        }
        <circle [attr.cx]="end().x" [attr.cy]="end().y" r="4" class="end" />
      </svg>
    </div>
    <details class="history">
      <summary>Historia sprawdzeń</summary>
      <table>
        <thead>
          <tr><th scope="col">Dzień</th><th scope="col">Najkrótszy termin</th></tr>
        </thead>
        <tbody>
          @for (p of rows(); track p.at) {
            <tr><td>{{ p.date }}</td><td>{{ p.days }}</td></tr>
          }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    .trend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 6px;
    }
    .label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.88rem;
      font-weight: 700;
    }
    .label.down {
      color: var(--k-wait-short);
    }
    .label.up {
      color: var(--k-wait-very-long);
    }
    .label.flat {
      color: var(--k-muted);
    }
    svg {
      flex: none;
      overflow: visible;
    }
    .line {
      fill: none;
      stroke: var(--k-muted);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .hit {
      fill: transparent;
    }
    .end {
      fill: var(--ion-color-primary);
      stroke: var(--k-surface, #fff);
      stroke-width: 2;
    }
    .history {
      margin-top: 4px;
      font-size: 0.82rem;
    }
    summary {
      cursor: pointer;
      color: var(--ion-color-primary);
      font-weight: 600;
      padding: 4px 0;
    }
    table {
      border-collapse: collapse;
      margin-top: 4px;
    }
    th,
    td {
      text-align: left;
      padding: 2px 12px 2px 0;
      font-variant-numeric: tabular-nums;
    }
    th {
      color: var(--k-muted);
      font-weight: 600;
    }
  `,
})
export class TrendLineComponent {
  readonly trend = input.required<Trend>();
  readonly w = W;
  readonly h = H;

  private readonly scaled = computed(() => {
    const pts = this.trend().points;
    const t0 = pts[0].at;
    const t1 = pts[pts.length - 1].at;
    const max = Math.max(...pts.map((p) => p.days));
    const min = Math.min(...pts.map((p) => p.days));
    const span = max - min || 1;
    return pts.map((p) => ({
      at: p.at,
      days: p.days,
      x: PAD + ((p.at - t0) / (t1 - t0 || 1)) * (W - PAD * 2),
      // a longer wait is higher: the line falls when the queue gets shorter
      y: PAD + (1 - (p.days - min) / span) * (H - PAD * 2),
    }));
  });

  readonly line = computed(() =>
    this.scaled()
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' '),
  );
  readonly end = computed(() => this.scaled()[this.scaled().length - 1]);
  readonly dots = computed(() => this.scaled().map((p) => ({ ...p, title: `${dayLabel(p.at)}: ${daysText(p.days)}` })));
  readonly rows = computed(() =>
    [...this.trend().points].reverse().map((p) => ({ at: p.at, date: dayLabel(p.at), days: daysText(p.days) })),
  );
  readonly icon = computed(() =>
    this.trend().direction === 'down' ? 'arrow-down-outline' : this.trend().direction === 'up' ? 'arrow-up-outline' : 'remove-outline',
  );
  keepInside(e: Event): void {
    if ((e.target as HTMLElement | null)?.closest('details')) e.stopPropagation();
  }

  readonly summary = computed(() => {
    const pts = this.trend().points;
    return `Wykres najkrótszego terminu: od ${daysText(pts[0].days)} do ${daysText(pts[pts.length - 1].days)}. ${this.trend().label}.`;
  });
}

function dayLabel(at: number): string {
  const d = new Date(at);
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function daysText(days: number): string {
  return `${days} ${plural(days, 'dzień', 'dni', 'dni')}`;
}
