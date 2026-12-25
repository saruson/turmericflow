import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.turmericflow.app',
  appName: 'TurmericFlow',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#253C2F',
    },
  },
};

export default config;
