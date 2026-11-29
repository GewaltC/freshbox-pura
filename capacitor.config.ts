import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.freshbox.pura',
  appName: '鲜匣 FreshBox',
  webDir: 'dist',
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#0d9488',
    },
  },
};

export default config;
