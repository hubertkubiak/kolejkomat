/// <reference types="@capacitor/background-runner" />
/// <reference types="@capacitor/local-notifications" />
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'pl.kolejkomat.app',
  appName: 'Kolejkomat',
  webDir: 'dist/kolejkomat/browser',
  android: {
    // no mixed content, no debugging in release builds
    allowMixedContent: false,
  },
  plugins: {
    // Native HTTP is used explicitly via CapacitorHttp in NfzApiService.
    CapacitorHttp: { enabled: false },
    BackgroundRunner: {
      label: 'pl.kolejkomat.app.watches',
      src: 'runners/runner.js',
      event: 'checkWatches',
      repeat: true,
      interval: 24 * 60, // once a day (minutes)
      autoStart: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_kolejkomat',
      iconColor: '#0F4C5C',
    },
  },
};

export default config;
