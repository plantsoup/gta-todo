import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.homevi.missions',
  appName: 'HOME VI',
  webDir: 'dist',
  backgroundColor: '#151a2e',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#151a2e',
    appendUserAgent: 'HomeVIMissions/1.0 (Android)',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
  },
};

export default config;
