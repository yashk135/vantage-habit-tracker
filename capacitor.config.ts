import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vantage.habittracker',
  appName: 'VANTAGE',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SystemBars: {
      style: 'DARK',
      insetsHandling: 'disable',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_vantage',
      iconColor: '#84A98C',
    },
  },
};

export default config;
