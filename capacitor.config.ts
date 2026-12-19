/// <reference types="@capacitor-firebase/authentication" />
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.robi.lifeos',
  appName: 'robi',
  webDir: 'dist',
  backgroundColor: '#07090f',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    // Offline-first: never point to a remote server URL; always load bundled local dist/
    cleartext: false,
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
    },
  },
  android: {
    backgroundColor: '#07090f',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#07090f',
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    scrollEnabled: true,
  },
};

export default config;
