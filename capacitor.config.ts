import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.titan.core',
  appName: 'Titan Core',
  // Kleine vaste map in de repo: de app zelf komt van de Vercel-site (server.url);
  // hier staat alleen de pagina die je ziet als die niet bereikbaar is.
  webDir: 'native-shell',
  server: {
    url: 'https://gym-app-v2-rho.vercel.app',
    // alleen https: geen onversleuteld verkeer vanuit de app
    cleartext: false,
    androidScheme: 'https',
    // geen internet bij het opstarten: nette TITAN-pagina i.p.v. de Android-foutpagina
    errorPath: 'offline.html',
  },
  plugins: {
    // rusttimer: het logo als klein icoon in de statusbalk
    LocalNotifications: { smallIcon: 'ic_stat_titan', iconColor: '#4F7CFF' },
  },
};

export default config;
