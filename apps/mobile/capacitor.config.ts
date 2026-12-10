import type { CapacitorConfig } from '@capacitor/cli';

const allowCleartext = process.env.CAP_ALLOW_CLEARTEXT === 'true';

const config: CapacitorConfig = {
  appId: 'com.careeros.app',
  appName: 'Career OS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: allowCleartext,
  },
  android: {
    allowMixedContent: allowCleartext,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#08090A',
      overlaysWebView: false,
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1500,
      backgroundColor: '#08090A',
      showSpinner: false,
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
