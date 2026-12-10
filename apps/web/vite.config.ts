import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isCapacitorBuild =
  process.env.VITE_CAPACITOR === "true" ||
  process.env.VITE_MOBILE_STANDALONE === "true" ||
  process.argv.some((arg) => arg.includes("mobile"));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    jsxLocPlugin(),
    ...(!isCapacitorBuild
      ? [
          VitePWA({
            registerType: "autoUpdate",
            devOptions: {
              enabled: false,
              type: "module",
            },
            workbox: {
              globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
            },
          }),
        ]
      : [
          {
            name: "capacitor-noop-pwa",
            resolveId(id: string) {
              if (id === "virtual:pwa-register") return id;
            },
            load(id: string) {
              if (id === "virtual:pwa-register") {
                return "export function registerSW() { return () => {}; }";
              }
            },
          },
        ]),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  optimizeDeps: {
    exclude: [],
  },
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    watch: {
      usePolling: true,
    },
    hmr: {
      clientPort: 5173,
    },
  },
});
