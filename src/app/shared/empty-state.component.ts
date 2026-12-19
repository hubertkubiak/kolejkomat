import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type Illustration = 'search' | 'star' | 'bell' | 'offline' | 'error' | 'empty';

/** Empty states with small, hand-made SVG illustrations (no external assets). */
@Component({
  selector: 'k-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty">
      <svg viewBox="0 0 160 120" width="160" height="120" aria-hidden="true">
        <ellipse cx="80" cy="104" rx="56" ry="8" class="shadow" />
        @switch (illustration()) {
          @case ('star') {
            <circle cx="80" cy="56" r="42" class="bg" />
            <path class="fg" d="M80 26l9.4 19 21 3.1-15.2 14.8 3.6 20.9L80 74l-18.8 9.8 3.6-20.9L49.6 48.1l21-3.1z" />
          }
          @case ('bell') {
            <circle cx="80" cy="56" r="42" class="bg" />
            <path class="fg" d="M80 28c-12 0-21 9-21 21v14l-7 9h56l-7-9V49c0-12-9-21-21-21z" />
            <circle cx="80" cy="80" r="6" class="accent" />
          }
          @case ('offline') {
            <circle cx="80" cy="56" r="42" class="bg" />
            <path class="line" d="M54 50a38 38 0 0152 0M62 60a26 26 0 0136 0M71 70a13 13 0 0118 0" />
            <path class="line accent-stroke" d="M56 34l48 48" />
          }
          @case ('error') {
            <circle cx="80" cy="56" r="42" class="bg" />
            <path class="fg" d="M80 30l26 46H54z" />
            <rect x="77" y="46" width="6" height="16" rx="3" class="bgfill" />
            <circle cx="80" cy="68" r="3.5" class="bgfill" />
          }
          @case ('empty') {
            <rect x="44" y="26" width="72" height="60" rx="10" class="bg" />
            <rect x="54" y="38" width="40" height="7" rx="3.5" class="fg" />
            <rect x="54" y="52" width="52" height="7" rx="3.5" class="fg soft" />
            <rect x="54" y="66" width="30" height="7" rx="3.5" class="fg soft" />
          }
          @default {
            <circle cx="72" cy="52" r="30" class="bg" />
            <circle cx="72" cy="52" r="18" class="ring" />
            <path class="line" d="M86 66l22 22" />
            <circle cx="112" cy="30" r="6" class="accent" />
          }
        }
      </svg>
      <h2>{{ title() }}</h2>
      @if (text()) {
        <p>{{ text() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .empty { text-align: center; padding: 32px 20px; max-width: 420px; margin: 0 auto; }
    h2 { font-size: 1.15rem; font-weight: 700; margin: 12px 0 6px; }
    p { color: var(--k-muted); margin: 0 0 16px; line-height: 1.45; }
    .shadow { fill: rgba(var(--ion-text-color-rgb), 0.06); }
    .bg { fill: rgba(var(--ion-color-primary-rgb), 0.12); }
    .bgfill { fill: var(--ion-background-color); }
    .fg { fill: var(--ion-color-primary); }
    .soft { opacity: 0.45; }
    .accent { fill: var(--ion-color-tertiary); }
    .ring { fill: none; stroke: var(--ion-color-primary); stroke-width: 7; }
    .line { fill: none; stroke: var(--ion-color-primary); stroke-width: 7; stroke-linecap: round; }
    .accent-stroke { stroke: var(--ion-color-tertiary); }
  `,
})
export class EmptyStateComponent {
  readonly illustration = input<Illustration>('search');
  readonly title = input.required<string>();
  readonly text = input<string>('');
}
