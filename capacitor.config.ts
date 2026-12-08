import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.titan.core',
  appName: 'Titan Core',
  webDir: 'out',
  server: {
    url: 'https://gym-app-v2-rho.vercel.app',
    // alleen https: geen onversleuteld verkeer vanuit de app
    cleartext: false,
    androidScheme: 'https'
  }
};

export default config;