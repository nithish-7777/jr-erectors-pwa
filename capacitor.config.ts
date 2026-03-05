import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jrerectors.app',
  appName: 'JR Erectors',
  webDir: 'out',
  server: {
    androidScheme: 'https'
  }
};

export default config;
