import { Injectable, inject } from '@angular/core';
import { PersonRef, QueueItem } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { ListStore } from './list-store';

/** "Mam termin": an appointment the user booked by phone. */
export interface Appointment {
  queueId: string;
  /** "2027-02-14" */
  date: string;
  /** "09:30" or null */
  time: string | null;
  note: string;
  item: QueueItem;
  notificationId: number;
  createdAt: number;
  /** Caregiver mode: whose visit it is; absent = the user's. */
  forWhom?: PersonRef | null;
}

@Injectable({ providedIn: 'root' })
export class AppointmentsRepository {
  private readonly store = new ListStore<Appointment>(inject(KvStore), 'appointments.v1');
  readonly appointments = this.store.items;

  load(): Promise<void> {
    return this.store.load();
  }

  forQueue(queueId: string): Appointment | undefined {
    return this.appointments().find((a) => a.queueId === queueId);
  }

  async save(a: Appointment): Promise<void> {
    await this.store.update((l) => [a, ...l.filter((x) => x.queueId !== a.queueId)]);
  }

  async remove(queueId: string): Promise<void> {
    await this.store.update((l) => l.filter((x) => x.queueId !== queueId));
  }

  async clear(): Promise<void> {
    await this.store.set([]);
  }
}

/**
 * NFZ: one queue per benefit. Another upcoming visit for the same benefit and the
 * same person at a different place means the user should sign off the other queue.
 */
export function otherQueueForSameBenefit(list: readonly Appointment[], appt: Appointment, now = new Date()): Appointment | null {
  return (
    list.find(
      (a) =>
        a.queueId !== appt.queueId &&
        a.item.benefit === appt.item.benefit &&
        (a.forWhom?.id ?? null) === (appt.forWhom?.id ?? null) &&
        daysUntil(a.date, now) >= 0,
    ) ?? null
  );
}

/** Days from today to an ISO date (negative when in the past). */
export function daysUntil(isoDate: string, now = new Date()): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}
