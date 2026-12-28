import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Local plugin: android/app/src/main/java/pl/kolejkomat/app/DeviceSupportPlugin.java */
interface DeviceSupportPlugin {
  batteryStatus(): Promise<{ ignoringOptimizations: boolean }>;
  openAppSettings(): Promise<void>;
  requestReview(): Promise<void>;
  speechAvailable(): Promise<{ available: boolean }>;
  recognizeSpeech(options: { prompt: string }): Promise<{ text: string | null; alternatives: string[] }>;
}

/** The browser's Web Speech API (Chrome on a computer); Android's WebView does not have it. */
interface WebSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start(): void;
}
type WebSpeechCtor = new () => WebSpeechRecognition;

function webSpeech(): WebSpeechCtor | null {
  const w = globalThis as unknown as { SpeechRecognition?: WebSpeechCtor; webkitSpeechRecognition?: WebSpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
const DeviceSupport = registerPlugin<DeviceSupportPlugin>('DeviceSupport');

/** Manufacturer-specific guides for keeping background work alive (Xiaomi, Huawei, Samsung…). */
export const DONT_KILL_MY_APP_URL = 'https://dontkillmyapp.com/';

/** Android-only helpers; every method is a safe no-op on the web or in an older build. */
@Injectable({ providedIn: 'root' })
export class DeviceSupportService {
  readonly native = Capacitor.getPlatform() === 'android';

  /** true = battery optimisation is on (the OS may delay the daily check); null = unknown. */
  async batteryOptimized(): Promise<boolean | null> {
    if (!this.native) return null;
    try {
      return !(await DeviceSupport.batteryStatus()).ignoringOptimizations;
    } catch {
      return null;
    }
  }

  async openAppSettings(): Promise<boolean> {
    if (!this.native) return false;
    try {
      await DeviceSupport.openAppSettings();
      return true;
    } catch {
      return false;
    }
  }

  async requestReview(): Promise<void> {
    if (!this.native) return;
    await DeviceSupport.requestReview().catch(() => undefined);
  }

  /** Voice search is offered only where it works: a speech app on Android, or the Web Speech API. */
  async speechAvailable(): Promise<boolean> {
    if (!this.native) return !!webSpeech();
    try {
      return (await DeviceSupport.speechAvailable()).available;
    } catch {
      return false; // an older native build without the method
    }
  }

  /** Listens once, in Polish; null when nothing was understood or the user cancelled. */
  async recognizeSpeech(prompt = 'Powiedz, czego szukasz'): Promise<string | null> {
    if (this.native) {
      try {
        return (await DeviceSupport.recognizeSpeech({ prompt })).text?.trim() || null;
      } catch {
        return null;
      }
    }
    const Ctor = webSpeech();
    if (!Ctor) return null;
    return new Promise((resolve) => {
      const r = new Ctor();
      let text: string | null = null;
      r.lang = 'pl-PL';
      r.interimResults = false;
      r.maxAlternatives = 1;
      r.onresult = (e) => (text = e.results[0]?.[0]?.transcript?.trim() || null);
      r.onerror = () => undefined;
      r.onend = () => resolve(text);
      r.start();
    });
  }
}
