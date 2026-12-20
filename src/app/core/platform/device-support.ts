import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Local plugin: android/app/src/main/java/pl/kolejkomat/app/DeviceSupportPlugin.java */
interface DeviceSupportPlugin {
  batteryStatus(): Promise<{ ignoringOptimizations: boolean }>;
  openAppSettings(): Promise<void>;
  requestReview(): Promise<void>;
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
}
