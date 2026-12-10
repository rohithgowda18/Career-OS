import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/lib/api/authApi";
import axios from "axios";
import { BACKEND_URL } from "@/lib/restClient";
import { offlineStore } from "@/lib/offlineStore";
import { localEngine } from "@/lib/localEngine";
import { tokenStorage } from "@/lib/tokenStorage";

interface AuthContextType {
  user: any;
  loading: boolean;
  error: any;
  isAuthenticated: boolean;
  logout: () => void;
  refresh: () => void;
  setToken: (token: string | null) => void;
  isBackendReady: boolean;
  readinessMessage: string;
  isWakingTimeout: boolean;
  retryReadiness: () => void;
  isAuthTransientError: boolean;
  retryAuth: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [token, setTokenState] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return tokenStorage.getToken();
    }
    return null;
  });

  const [isBackendReady, setIsBackendReady] = useState(false);
  const [readinessMessage, setReadinessMessage] = useState("Preparing your workspace...");
  const [isInitializing, setIsInitializing] = useState(true);
  const [isWakingTimeout, setIsWakingTimeout] = useState(false);
  const [pollTrigger, setPollTrigger] = useState(0);

  const retryReadiness = useCallback(() => {
    console.log("[Debug Auth] Resetting readiness polling loop...");
    setIsWakingTimeout(false);
    setReadinessMessage("Preparing your workspace...");
    setPollTrigger(prev => prev + 1);
  }, []);

  const isLocalMode = localEngine.isLocalMode();

  // Centralized background backend readiness checking with fixed 3s retry polling and strict lifecycle aborts
  useEffect(() => {
    if (isLocalMode) {
      setIsBackendReady(true);
      setIsInitializing(false);
      return;
    }
    let active = true;
    let timeoutId: any;
    let inFlight = false;
    const startTime = Date.now();
    const abortController = new AbortController();

    const checkReadiness = async () => {
      if (!active || inFlight) return;
      inFlight = true;

      try {
        await axios.get(`${BACKEND_URL}/actuator/health`, { 
          timeout: 15000,
          signal: abortController.signal
        });
        if (active) {
          console.log("[Debug Auth] Backend is ready and healthy.");
          if (typeof window !== "undefined") {
            (window as any).__backendReadyFlag = true;
          }
          setIsBackendReady(true);
        }
      } catch (err: any) {
        inFlight = false;
        if (!active) return;
        if (axios.isCancel(err)) {
          console.log("[Debug Auth] Readiness check fetch request cancelled via cleanup.");
          return;
        }

        const elapsed = Date.now() - startTime;
        if (elapsed > 100000) {
          console.log("[Debug Auth] Backend readiness check timed out after 100s.");
          setIsWakingTimeout(true);
          setReadinessMessage("The server is taking longer than expected to wake up. Please check your connection and try again.");
          return;
        }

        if (elapsed > 10000) {
          setReadinessMessage("Server is waking up. This may take a moment on the first load...");
        }
        
        // Fixed short retry gap (3s) to eliminate detection gaps without exponential delay accumulation
        timeoutId = setTimeout(checkReadiness, 3000);
      }
    };

    checkReadiness();

    return () => {
      active = false;
      clearTimeout(timeoutId);
      abortController.abort();
    };
  }, [pollTrigger, isLocalMode]);

  const cachedUser = useMemo(() => {
    const cached = offlineStore.getCachedUserSync();
    return cached && typeof cached === "object" && (cached.id || cached.email) ? cached : null;
  }, []);
  const isOfflineWithSession = typeof navigator !== "undefined" && !navigator.onLine && !!token && !!cachedUser;

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.me,
    enabled: !!token && (isBackendReady || isLocalMode),
    retry: false,
    refetchOnWindowFocus: false,
    initialData: isLocalMode ? localEngine.getLocalUser() : (cachedUser ?? undefined),
  });

  const isAuthTransientError = useMemo(() => {
    if (!meQuery.isError) return false;
    const status = (meQuery.error as any)?.response?.status;
    return !status || status >= 500;
  }, [meQuery.isError, meQuery.error]);

  const retryAuth = useCallback(() => {
    meQuery.refetch();
  }, [meQuery]);

  useEffect(() => {
    if (!token) {
      offlineStore.setCachedUser(null);
      setIsInitializing(false);
    } else if (isOfflineWithSession) {
      setIsInitializing(false);
    } else if (isBackendReady) {
      if (meQuery.isSuccess) {
        offlineStore.setCachedUser(meQuery.data);
        setIsInitializing(false);
      } else if (meQuery.isError) {
        if (!isAuthTransientError) {
          tokenStorage.clearToken();
          offlineStore.setCachedUser(null);
          setTokenState(null);
          setIsInitializing(false);
        }
      }
    }
  }, [token, isOfflineWithSession, isBackendReady, meQuery.isSuccess, meQuery.isError, meQuery.data, isAuthTransientError]);

  const setToken = useCallback((newToken: string | null) => {
    tokenStorage.setToken(newToken);
    if (!newToken) {
      offlineStore.setCachedUser(null);
    }
    setTokenState(newToken);
  }, []);

  const logout = useCallback(async () => {
    localEngine.disableLocalMode();
    await tokenStorage.clearTokenAsync();
    offlineStore.setCachedUser(null);
    setTokenState(null);
    queryClient.clear();
    setLocation("/login");
  }, [queryClient, setLocation]);

  const value = useMemo(() => ({
    user: meQuery.data ?? null,
    loading: isInitializing,
    error: meQuery.error ?? null,
    isAuthenticated: !!meQuery.data,
    logout,
    refresh: () => meQuery.refetch(),
    setToken,
    isBackendReady,
    readinessMessage,
    isWakingTimeout,
    retryReadiness,
    isAuthTransientError,
    retryAuth,
  }), [
    meQuery.data,
    isInitializing,
    meQuery.error,
    logout,
    setToken,
    isBackendReady,
    readinessMessage,
    isWakingTimeout,
    retryReadiness,
    isAuthTransientError,
    retryAuth
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
