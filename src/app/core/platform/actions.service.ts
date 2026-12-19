import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { displayName } from '../domain/mappers';
import { QueueItem } from '../domain/models';
import { formatDate } from '../util/format';

export const STORE_URL = 'https://play.google.com/store/apps/details?id=pl.kolejkomat.app';
export const REPO_URL = 'https://github.com/hubertkubiak/kolejkomat';

/** Phone calls, navigation, sharing, calendar and haptics — plain intents/links. */
@Injectable({ providedIn: 'root' })
export class ActionsService {
  private readonly native = Capacitor.isNativePlatform();

  call(href: string | null | undefined): void {
    if (!href) return;
    window.open(href, '_system');
  }

  /** Google Maps directions intent (opens the Maps app on Android). */
  directionsUrl(q: Pick<QueueItem, 'coords' | 'address' | 'locality'>): string {
    const dest = q.coords ? `${q.coords.lat},${q.coords.lng}` : `${q.address}, ${q.locality}, Polska`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  }

  navigate(q: Pick<QueueItem, 'coords' | 'address' | 'locality'>): void {
    window.open(this.directionsUrl(q), '_system');
  }

  open(url: string): void {
    window.open(url, '_blank', 'noopener');
  }

  shareText(q: QueueItem): string {
    const lines = [
      `${q.benefitLabel} — ${displayName(q)}`,
      q.addressLabel,
      q.primaryPhone ? `Tel. ${q.primaryPhone.label.toLowerCase()}: ${q.primaryPhone.display}` : null,
      q.wait.days !== null
        ? `Prognoza NFZ: ok. ${q.wait.label}${q.situationDate ? ` (stan na ${formatDate(q.situationDate)})` : ''}`
        : `Prognoza NFZ: ${q.wait.label}`,
      '',
      `Sprawdzone w aplikacji Kolejkomat: ${STORE_URL}`,
    ];
    return lines.filter((l) => l !== null).join('\n');
  }

  async share(q: QueueItem): Promise<'shared' | 'copied' | 'failed'> {
    const text = this.shareText(q);
    try {
      if (this.native || (await Share.canShare()).value) {
        await Share.share({ title: q.benefitLabel, text, dialogTitle: 'Udostępnij placówkę' });
        return 'shared';
      }
    } catch {
      /* fall back to clipboard */
    }
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  /** Calendar intent: Google Calendar "add event" template (handled by the Calendar app on Android). */
  calendarUrl(opts: { title: string; details: string; location: string; date: string; time: string | null }): string {
    const d = opts.date.replace(/-/g, '');
    let dates: string;
    if (opts.time) {
      const [h, m] = opts.time.split(':').map(Number);
      const start = `${d}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
      const endH = h + 1;
      const end = `${d}T${String(endH).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
      dates = `${start}/${end}`;
    } else {
      const next = new Date(opts.date + 'T12:00:00');
      next.setDate(next.getDate() + 1);
      dates = `${d}/${next.toISOString().slice(0, 10).replace(/-/g, '')}`;
    }
    const p = new URLSearchParams({ action: 'TEMPLATE', text: opts.title, details: opts.details, location: opts.location, dates });
    return `https://calendar.google.com/calendar/render?${p.toString()}`;
  }

  async tap(style: 'light' | 'medium' = 'light'): Promise<void> {
    if (!this.native) return;
    await Haptics.impact({ style: style === 'light' ? ImpactStyle.Light : ImpactStyle.Medium }).catch(() => undefined);
  }
}
