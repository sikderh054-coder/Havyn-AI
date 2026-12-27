import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.havyn.ai",
  appName: "Havyn AI",
  webDir: "dist",
  plugins: {
    SplashScreen: {
      launchShowDuration: 200,
      launchAutoHide: true,
      backgroundColor: "#FFFFFF",
    },
  },
};

export default config;
