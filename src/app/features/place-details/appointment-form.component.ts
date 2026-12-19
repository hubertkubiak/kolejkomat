import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { Appointment } from '../../core/data/appointments.repository';

export interface AppointmentFormResult {
  date: string;
  time: string | null;
  note: string;
}

/** "Mam termin" — date (and optional time) of a visit booked by phone. */
@Component({
  selector: 'k-appointment-form',
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonDatetime, IonList, IonItem, IonToggle, IonInput],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Mam termin</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cancel()" aria-label="Zamknij"><ion-icon slot="icon-only" name="close-outline" /></ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <p class="lead">Zapisz datę wizyty umówionej przez telefon. Przypomnimy Ci dzień wcześniej.</p>
      <ion-datetime
        presentation="date"
        locale="pl-PL"
        [firstDayOfWeek]="1"
        [min]="today"
        [value]="date()"
        (ionChange)="date.set($any($event).detail.value?.slice(0, 10))"
        aria-label="Data wizyty"
      />
      <ion-list lines="none">
        <ion-item>
          <ion-toggle [checked]="withTime()" (ionChange)="withTime.set($any($event).detail.checked)" justify="space-between">Znam godzinę</ion-toggle>
        </ion-item>
        @if (withTime()) {
          <ion-item>
            <ion-input type="time" label="Godzina" labelPlacement="stacked" [value]="time()" (ionInput)="time.set($any($event).detail.value)" />
          </ion-item>
        }
        <ion-item>
          <ion-input label="Notatka (opcjonalnie)" labelPlacement="stacked" placeholder="np. gabinet 12, zabrać skierowanie" [value]="note()" (ionInput)="note.set($any($event).detail.value ?? '')" />
        </ion-item>
      </ion-list>
      <ion-button expand="block" (click)="save()" [disabled]="!date()">Zapisz termin</ion-button>
    </ion-content>
  `,
  styles: `
    .lead { color: var(--k-muted); margin-top: 0; }
    ion-datetime { margin: 0 auto 12px; border-radius: 16px; --background: var(--k-surface); }
  `,
})
export class AppointmentFormComponent implements OnInit {
  private readonly modalCtrl = inject(ModalController);
  /** Set through ModalController componentProps. */
  existing: Appointment | null = null;
  readonly today = new Date().toISOString().slice(0, 10);
  readonly date = signal<string>(this.today);
  readonly withTime = signal(false);
  readonly time = signal<string>('09:00');
  readonly note = signal('');

  ngOnInit(): void {
    const e = this.existing;
    if (e) {
      this.date.set(e.date);
      this.withTime.set(!!e.time);
      if (e.time) this.time.set(e.time);
      this.note.set(e.note);
    }
  }

  save(): void {
    const result: AppointmentFormResult = { date: this.date(), time: this.withTime() ? this.time() : null, note: this.note().trim() };
    void this.modalCtrl.dismiss(result, 'save');
  }

  cancel(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
  }
}
