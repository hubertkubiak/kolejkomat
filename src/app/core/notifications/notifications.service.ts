import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export interface NotificationPayload {
  title: string;
  body: string;
  /** Route opened on tap, e.g. "/place/<id>" */
  route?: string;
  /** Stable id (e.g. hash of the watch id) so updates replace older notifications. */
  id?: number;
  at?: Date;
}

/** Stable positive 31-bit int from a string (notification ids). */
export function hashId(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 1) % 2147483000 || 1;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly router = inject(Router);
  private listening = false;

  /** Registers the tap handler (opens the route stored in `extra`). */
  async init(): Promise<void> {
    if (this.listening) return;
    this.listening = true;
    try {
      await LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
        const route = (e.notification.extra as { route?: string } | undefined)?.route;
        if (route) void this.router.navigateByUrl(route);
      });
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'waits',
          name: 'Krótsze terminy',
          description: 'Powiadomienia o spadku prognozowanego czasu oczekiwania',
          importance: 4,
        });
        await LocalNotifications.createChannel({
          id: 'appointments',
          name: 'Przypomnienia o wizytach',
          description: 'Przypomnienie dzień przed zapisaną wizytą',
          importance: 4,
        });
      }
    } catch {
      /* web without Notification API */
    }
  }

  async ensurePermission(): Promise<boolean> {
    try {
      let status = await LocalNotifications.checkPermissions();
      if (status.display === 'prompt' || status.display === 'prompt-with-rationale') {
        status = await LocalNotifications.requestPermissions();
      }
      return status.display === 'granted';
    } catch {
      return false;
    }
  }

  async notify(p: NotificationPayload, channelId: 'waits' | 'appointments' = 'waits'): Promise<boolean> {
    if (!(await this.ensurePermission())) return false;
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: p.id ?? hashId(p.title + p.body + Date.now()),
            title: p.title,
            body: p.body,
            largeBody: p.body,
            channelId,
            smallIcon: 'ic_stat_kolejkomat',
            extra: { route: p.route },
            schedule: p.at ? { at: p.at, allowWhileIdle: true } : undefined,
            // Neither "now" nor a reminder a day ahead needs a to-the-minute alarm. With the
            // default (true) the plugin opens the system "Alarms & reminders" screen on Android 13+,
            // because the app does not hold SCHEDULE_EXACT_ALARM there (see AndroidManifest.xml).
            isExactNotification: false,
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  async cancel(id: number): Promise<void> {
    await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => undefined);
  }
}
