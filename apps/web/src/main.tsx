/// <reference types="vite-plugin-pwa/client" />
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import App from "./App";
import "./index.css";
import restClient from "./lib/restClient";
import { offlineStore } from "./lib/offlineStore";
import { tokenStorage } from "./lib/tokenStorage";
import { localEngine } from "./lib/localEngine";
import { initCapacitorApp } from "./lib/capacitor";

const isCapacitorRuntime =
  Capacitor.isNativePlatform() ||
  import.meta.env.VITE_CAPACITOR === "true" ||
  import.meta.env.VITE_MOBILE_STANDALONE === "true";

// Register Service Worker for PWA support only on web production builds
let updateSW: any;
if (typeof window !== "undefined" && !import.meta.env.DEV && !isCapacitorRuntime) {
  void import("virtual:pwa-register").then(({ registerSW }) => {
    updateSW = registerSW({
      onNeedRefresh() {
        window.dispatchEvent(new CustomEvent("pwa-update-available", { detail: { updateSW } }));
      },
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent("pwa-offline-ready"));
      },
    });
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 30 * 1000,
      retry: 1,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    if (import.meta.env.DEV) console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    if (import.meta.env.DEV) console.error("[API Mutation Error]", error);
  }
});

async function bootstrap() {
  await tokenStorage.init();
  await localEngine.init();
  await offlineStore.hydrateQueryCache(queryClient);
  offlineStore.startAutoSync(restClient, queryClient);

  void initCapacitorApp({
    onResume: () => {
      void offlineStore.flushOutbox(restClient, queryClient);
      void queryClient.invalidateQueries();
    },
  });

  createRoot(document.getElementById("root")!).render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

void bootstrap();
