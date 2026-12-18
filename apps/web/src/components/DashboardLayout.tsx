import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import { applicationsApi } from "@/lib/api/applicationsApi";
import { placementsApi } from "@/lib/api/placementsApi";
import { 
  Loader2, 
  LogOut, 
  LayoutDashboard, 
  Layers, 
  Briefcase, 
  Calendar as CalendarIcon, 
  UserCircle, 
  Smartphone, 
  Search, 
  Terminal,
  WifiOff,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Command,
  Plus,
  RefreshCw,
  Award,
  ListTodo,
  Code2,
  Compass,
  BarChart3,
  MoreHorizontal
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { navigateWithTransition } from "@/lib/viewTransition";
import { useLocation } from "wouter";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import AddApplicationModal from "@/components/AddApplicationModal";
import AddPlacementModal from "@/components/AddPlacementModal";
import JobFitModal from "@/components/JobFitModal";
import CommandPalette from "@/components/CommandPalette";
import InstallAppDialog from "@/components/InstallAppDialog";
import ThemeSelector from "@/components/ThemeSelector";
import ShareCaptureModal from "@/components/ShareCaptureModal";
import { clearPendingShare, getNetworkConnected, getPendingShare, isNativeApp, subscribeNetworkChange, type SharedPayload } from "@/lib/capacitor";

interface DashboardLayoutProps {
  activeTab: "dashboard" | "kanban" | "placements" | "skills" | "routine" | "coding" | "jobs" | "calendar" | "analytics" | "profile";
  children: React.ReactNode;
}

export default function DashboardLayout({ activeTab, children }: DashboardLayoutProps) {
  const { currentTheme, setTheme, themeTokens, toggleDarkMode } = useTheme();
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [showInstallDialog, setShowInstallDialog] = useState(false);
  const { isInstallable, isIOS, triggerInstall, isInstalled, installPromptEvent } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(typeof window !== "undefined" ? window.navigator.onLine : true);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsMac(navigator.platform.toUpperCase().indexOf("MAC") >= 0);
    }
    void getNetworkConnected().then(setIsOnline);
    return subscribeNetworkChange(setIsOnline);
  }, []);

  // Global modals state
  const [showAddAppModal, setShowAddAppModal] = useState(false);
  const [showAddPlacementModal, setShowAddPlacementModal] = useState(false);
  const [showJobFitModal, setShowJobFitModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [showShareCapture, setShowShareCapture] = useState(false);
  const [sharedText, setSharedText] = useState("");

  useEffect(() => {
    const consumeShare = (payload: SharedPayload | null) => {
      if (!payload?.text?.trim()) return;
      setSharedText(payload.text);
      setShowShareCapture(true);
      clearPendingShare();
    };

    consumeShare(getPendingShare());

    const handleShareEvent = (e: Event) => {
      consumeShare((e as CustomEvent<SharedPayload>).detail);
    };
    window.addEventListener("careeros-share-received", handleShareEvent);
    return () => window.removeEventListener("careeros-share-received", handleShareEvent);
  }, []);

  // Global Keyboard Listener for ⌘K and Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // PWA Experience states
  const [showInstallBanner, setShowInstallBanner] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("pwa-install-banner-dismissed") !== "true";
    }
    return true;
  });

  const handleDismissInstall = () => {
    setShowInstallBanner(false);
    localStorage.setItem("pwa-install-banner-dismissed", "true");
  };

  const queryClient = useQueryClient();
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartRef = useRef(0);
  const isPullingRef = useRef(false);
  const updateSWRef = useRef<any>(null);

  // Sync PWA update events
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      updateSWRef.current = customEvent.detail?.updateSW;
      toast.info("An app update is available. Click to reload.", {
        action: {
          label: "Update",
          onClick: () => {
            if (updateSWRef.current) {
              updateSWRef.current(true);
            } else {
              window.location.reload();
            }
          }
        },
        duration: 10000,
      });
    };

    window.addEventListener("pwa-update-available", handleUpdate);
    return () => window.removeEventListener("pwa-update-available", handleUpdate);
  }, []);

  const [checkingUpdates, setCheckingUpdates] = useState(false);

  const checkForUpdates = async () => {
    if (checkingUpdates) return;
    if (!('serviceWorker' in navigator)) {
      toast.error("PWA updates not supported on this browser.");
      return;
    }

    setCheckingUpdates(true);
    const loadingToast = toast.loading("Checking for updates...");
    
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        toast.dismiss(loadingToast);
        toast.warning("No active service worker found.");
        setCheckingUpdates(false);
        return;
      }

      let updateFound = false;
      const onUpdateFound = () => {
        updateFound = true;
      };
      window.addEventListener("pwa-update-available", onUpdateFound);

      await registration.update();

      setTimeout(() => {
        window.removeEventListener("pwa-update-available", onUpdateFound);
        toast.dismiss(loadingToast);
        setCheckingUpdates(false);
        if (!updateFound) {
          toast.success("App is already up-to-date!");
        }
      }, 2000);

    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error("Failed to check for updates.");
      setCheckingUpdates(false);
    }
  };

  // Mobile Pull-to-refresh implementation
  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (window.scrollY === 0 && !isRefreshing) {
        touchStartRef.current = e.touches[0].clientY;
        isPullingRef.current = true;
      } else {
        isPullingRef.current = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPullingRef.current || isRefreshing) return;
      const currentY = e.touches[0].clientY;
      const diff = currentY - touchStartRef.current;
      if (diff > 0) {
        const dist = Math.min(80, diff * 0.4);
        setPullDistance(dist);
        if (dist > 10 && e.cancelable) {
          e.preventDefault();
        }
      }
    };

    const handleTouchEnd = async () => {
      if (!isPullingRef.current || isRefreshing) return;
      isPullingRef.current = false;
      if (pullDistance > 50) {
        setIsRefreshing(true);
        setPullDistance(50);
        toast.info("Refreshing workspace...", { id: "pwa-refresh" });
        try {
          await queryClient.invalidateQueries();
          toast.success("Workspace updated", { id: "pwa-refresh" });
        } catch (err) {
          toast.error("Failed to refresh", { id: "pwa-refresh" });
        } finally {
          setIsRefreshing(false);
          setPullDistance(0);
        }
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: false });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [pullDistance, isRefreshing, queryClient]);

  useEffect(() => {
    if (!loading && !user) {
      setLocation("/login");
    }
  }, [loading, user, setLocation]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-main">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Primary Desktop sidebar navigation structure
  const desktopTabs = [
    { id: "dashboard", label: "Home", icon: LayoutDashboard, path: "/dashboard?view=dashboard" },
    { id: "kanban", label: "Applications", icon: Layers, path: "/dashboard?view=kanban" },
    { id: "placements", label: "Placements", icon: Briefcase, path: "/placements" },
    { id: "skills", label: "My Skills", icon: Award, path: "/dashboard?view=skills" },
    { id: "routine", label: "Daily Routine", icon: ListTodo, path: "/dashboard?view=routine" },
    { id: "coding", label: "Coding", icon: Code2, path: "/dashboard?view=coding" },
    { id: "jobs", label: "Job Feed", icon: Compass, path: "/dashboard?view=jobs" },
    { id: "calendar", label: "Calendar", icon: CalendarIcon, path: "/dashboard?view=calendar" },
    { id: "analytics", label: "Insights", icon: BarChart3, path: "/dashboard?view=analytics" },
    { id: "profile", label: "Profile", icon: UserCircle, path: "/dashboard?view=profile" },
  ] as const;

  // Primary Mobile bottom navigation structure (4 primary tabs + More sheet for full parity)
  const mobilePrimaryTabs = [
    { id: "dashboard", label: "Home", icon: LayoutDashboard, path: "/dashboard?view=dashboard" },
    { id: "kanban", label: "Apps", icon: Layers, path: "/dashboard?view=kanban" },
    { id: "placements", label: "Jobs", icon: Briefcase, path: "/placements" },
    { id: "routine", label: "Routine", icon: ListTodo, path: "/dashboard?view=routine" },
  ] as const;

  const mobileMoreDestinations = [
    { id: "skills", label: "My Skills", icon: Award, path: "/dashboard?view=skills" },
    { id: "coding", label: "Coding Tracker", icon: Code2, path: "/dashboard?view=coding" },
    { id: "jobs", label: "Job Feed", icon: Compass, path: "/dashboard?view=jobs" },
    { id: "calendar", label: "Calendar", icon: CalendarIcon, path: "/dashboard?view=calendar" },
    { id: "analytics", label: "Insights", icon: BarChart3, path: "/dashboard?view=analytics" },
    { id: "profile", label: "Profile & Settings", icon: UserCircle, path: "/dashboard?view=profile" },
  ] as const;

  const isMoreTabActive = mobileMoreDestinations.some((item) => item.id === activeTab);

  const handleTabClick = (path: string) => {
    navigateWithTransition(() => setLocation(path));
  };

  return (
    <div className={cn("min-h-screen font-sans flex flex-col pb-32 md:pb-0 relative", themeTokens.pageBg)}>
      {/* Pull to Refresh Indicator */}
      {(pullDistance > 0 || isRefreshing) && (
        <div 
          className="fixed left-1/2 -translate-x-1/2 z-50 bg-bg-card border border-border rounded-full p-2 shadow-lg flex items-center justify-center transition-all"
          style={{ 
            top: `${16 + pullDistance}px`, 
            opacity: Math.min(1, pullDistance / 50),
            transform: `translate(-50%, 0) scale(${Math.min(1, pullDistance / 40)})`
          }}
        >
          <Loader2 className={cn("w-4 h-4 text-primary", isRefreshing && "animate-spin")} style={{ transform: isRefreshing ? undefined : `rotate(${pullDistance * 5}deg)` }} />
        </div>
      )}

      {!isOnline && (
        <div className="bg-danger/10 border-b border-danger/20 text-danger text-[11px] font-semibold text-center py-1.5 w-full z-50 flex items-center justify-center gap-1.5 shrink-0 animate-in slide-in-from-top duration-300">
          <WifiOff className="w-3.5 h-3.5" />
          <span>You are currently offline.</span>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row min-w-0">
      {/* Desktop Left Sidebar */}
      <aside className={cn("hidden md:flex flex-col w-64 fixed inset-y-0 left-0 z-30 border-r border-border/60", themeTokens.sidebarBg)}>
        {/* Brand */}
        <div className="h-16 flex items-center gap-2.5 px-6 border-b border-border">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center shadow-sm">
            <Terminal className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-text-main tracking-tight text-[15px]">Career OS</span>
          
          {!isOnline && (
            <div className="ml-auto" title="Offline mode active">
              <WifiOff className="w-3.5 h-3.5 text-warning" />
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {desktopTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-all cursor-pointer",
                  isActive
                    ? themeTokens.navActive
                    : themeTokens.navInactive
                )}
              >
                <Icon className={cn("w-4.5 h-4.5 shrink-0", isActive ? "text-primary" : "text-text-dim")} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Install Prompts & Profile at Bottom */}
        <div className="p-4 border-t border-border space-y-3.5">
          {!isInstalled && !isNativeApp() && (
            <button
              onClick={() => setShowInstallDialog(true)}
              className="w-full flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary/10 border border-primary/20 hover:bg-primary/15 hover:border-primary/35 text-[12px] font-medium text-primary transition-all text-left"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Install App</span>
            </button>
          )}

          <div className="flex items-center justify-between">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 outline-none cursor-pointer group text-left min-w-0 flex-1">
                  <Avatar className="h-8 w-8 border border-border group-hover:border-text-muted transition-all">
                    <AvatarFallback className="text-xs font-semibold bg-bg-elevated text-primary">
                      {user?.displayName && user.displayName.trim() !== ""
                        ? user.displayName.charAt(0).toUpperCase()
                        : user?.email?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-text-main truncate leading-none mb-0.5">
                      {user?.displayName && user.displayName.trim() !== ""
                        ? user.displayName
                        : user?.email?.split('@')[0]}
                    </p>
                    <p className="text-[10px] text-text-dim truncate leading-none">Settings</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-52 mb-1 bg-bg-card border-border text-text-main">
                <div className="flex flex-col p-2.5 border-b border-border">
                  <p className="text-[9px] font-semibold text-text-dim uppercase tracking-wider mb-0.5">Identity</p>
                  <p className="text-xs font-medium truncate text-text-main">
                    {user?.displayName && user.displayName.trim() !== ""
                      ? `${user.displayName} (${user.email})`
                      : user?.email}
                  </p>
                </div>
                <div className="p-1">
                  <DropdownMenuItem onClick={() => setLocation("/dashboard?view=profile")} className="cursor-pointer hover:bg-bg-elevated rounded-md px-2.5 py-1.5 text-xs font-medium">
                    Profile Settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={checkForUpdates} className="cursor-pointer hover:bg-bg-elevated rounded-md px-2.5 py-1.5 text-xs font-medium flex items-center gap-2">
                    <RefreshCw className={cn("h-3.5 w-3.5 text-text-dim", checkingUpdates && "animate-spin")} />
                    <span>Check for Updates</span>
                  </DropdownMenuItem>
                </div>

                <DropdownMenuSeparator className="bg-border" />
                <div className="p-1">
                  <DropdownMenuItem
                    onClick={logout}
                    className="cursor-pointer text-danger hover:bg-danger/10 rounded-md px-2.5 py-1.5 text-xs font-medium"
                  >
                    <LogOut className="mr-2 h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className={cn("md:hidden sticky top-0 z-40 min-h-14 pt-safe flex items-center justify-between px-4", themeTokens.navbarBg)}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
            <Terminal className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-semibold text-text-main text-[14px]">Career OS</span>
          
          {!isOnline && (
            <div className="ml-1" title="Offline mode active">
              <WifiOff className="w-3 h-3 text-warning" />
            </div>
          )}
        </div>

<div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCommandPalette(true)}
            title="Quick Search"
            className="p-1.5 rounded-lg border border-border text-text-muted hover:text-text-main bg-bg-elevated/40 cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          <ThemeSelector currentTheme={currentTheme} setTheme={setTheme} variant="button" />
          
          {/* Mobile Top-Right Avatar Button (Navigates directly to Profile) */}
          <button 
            onClick={() => setLocation("/dashboard?view=profile")}
            title="Profile & Settings"
            className="p-0.5 rounded-lg border border-border/80 bg-bg-elevated/40 cursor-pointer flex items-center justify-center outline-none hover:border-primary/50 transition-all"
          >
            <Avatar className="h-6.5 w-6.5 border-none">
              <AvatarFallback className="text-[10px] font-bold bg-bg-elevated text-primary">
                {user?.displayName && user.displayName.trim() !== ""
                  ? user.displayName.charAt(0).toUpperCase()
                  : user?.email?.charAt(0).toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
          </button>

          {!isInstalled && !isNativeApp() && (
            <button 
              onClick={() => setShowInstallDialog(true)}
              className="p-1.5 rounded-lg border border-border text-text-muted hover:text-text-main bg-bg-elevated/40 cursor-pointer"
              title="Install App"
            >
              <Smartphone className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Desktop Top command bar */}
        <header className={cn("hidden md:flex sticky top-0 z-20 h-14 items-center justify-between px-8 bg-[#08090A]/90 backdrop-blur-md border-b border-border/60", themeTokens.navbarBg)}>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-semibold text-text-dim uppercase tracking-wider">Career OS</span>
            <span className="text-text-dim text-xs">/</span>
            <span className="text-xs font-semibold text-text-main capitalize">
              {activeTab === "kanban" ? "Applications" : activeTab === "routine" ? "Daily Routine" : activeTab}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCommandPalette(true)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#121316] hover:bg-[#181A1F] border border-border text-[11px] text-text-muted hover:text-text-main transition-colors cursor-pointer"
            >
              <span>Quick Search</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[#181A1F] border border-border rounded text-text-dim">⌘K</kbd>
            </button>
            <ThemeSelector currentTheme={currentTheme} setTheme={setTheme} variant="icon" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" className="bg-primary hover:bg-primary-hover text-white h-8 px-3 text-xs font-semibold cursor-pointer">
                  <Plus className="w-4 h-4 mr-1" /> Add
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-bg-card border-border text-text-main mt-1">
                <DropdownMenuItem
                  onClick={() => {
                    setSharedText("");
                    setShowShareCapture(true);
                  }}
                  className="cursor-pointer hover:bg-bg-elevated px-2.5 py-1.5 text-xs font-semibold text-primary"
                >
                  Smart Capture (AI)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowAddAppModal(true)} className="cursor-pointer hover:bg-bg-elevated px-2.5 py-1.5 text-xs font-medium">
                  Add Application
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowAddPlacementModal(true)} className="cursor-pointer hover:bg-bg-elevated px-2.5 py-1.5 text-xs font-medium">
                  Add Placement
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Content Wrapper */}
        <main
          className="flex-1 py-6 pb-28 md:pb-6 px-4 md:px-8"
          style={{ viewTransitionName: "main-content" } as React.CSSProperties}
        >
          {isInstallable && showInstallBanner && !isNativeApp() && (
            <div className="mb-6 bg-bg-card border border-primary/20 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-in fade-in duration-300 shadow-sm">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4.5 h-4.5 text-primary" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-text-main">Install Career OS</h4>
                  <p className="text-[11px] text-text-dim mt-0.5">Run in standalone window mode, enable offline capability, and get native layout sizing.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto text-xs font-semibold">
                <button 
                  onClick={handleDismissInstall} 
                  className="px-3 h-8 rounded-lg hover:bg-bg-elevated/40 text-text-dim hover:text-text-main transition-all"
                >
                  Dismiss
                </button>
                <Button 
                  onClick={() => setShowInstallDialog(true)} 
                  className="bg-primary hover:bg-primary-hover text-white px-3 h-8 rounded-lg"
                >
                  Install
                </Button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (4 Primary Tabs + More Sheet for full feature parity) */}
      <nav className={cn("md:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-3 z-50 backdrop-blur-lg border border-border/80 rounded-2xl shadow-xl px-1", themeTokens.navbarBg)}>
        <div className="grid grid-cols-5 h-16">
          {mobilePrimaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.path)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 transition-all relative py-1 rounded-xl cursor-pointer min-w-0",
                  isActive ? themeTokens.accentText : "text-text-muted hover:text-text-main"
                )}
              >
                <div className={cn(
                  "p-1.5 rounded-xl transition-all duration-300", 
                  isActive ? "bg-primary/10 text-primary scale-110" : ""
                )}>
                  <Icon className="w-4.5 h-4.5 shrink-0" />
                </div>
                <span className="text-[9px] font-semibold tracking-tight uppercase leading-none mt-0.5 truncate max-w-full px-0.5">{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-1 w-1 h-1 rounded-full bg-primary animate-pulse" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowMobileMore(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 transition-all relative py-1 rounded-xl cursor-pointer min-w-0",
              isMoreTabActive ? themeTokens.accentText : "text-text-muted hover:text-text-main"
            )}
          >
            <div className={cn(
              "p-1.5 rounded-xl transition-all duration-300",
              isMoreTabActive ? "bg-primary/10 text-primary scale-110" : ""
            )}>
              <MoreHorizontal className="w-4.5 h-4.5 shrink-0" />
            </div>
            <span className="text-[9px] font-semibold tracking-tight uppercase leading-none mt-0.5 truncate max-w-full px-0.5">More</span>
            {isMoreTabActive && (
              <span className="absolute bottom-1 w-1 h-1 rounded-full bg-primary animate-pulse" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile More Features Sheet */}
      <Sheet open={showMobileMore} onOpenChange={setShowMobileMore}>
        <SheetContent side="bottom" className="bg-bg-card border-border text-text-main rounded-t-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="pb-3 border-b border-border/60">
            <SheetTitle className="text-sm font-semibold">All Career OS Features</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2.5 pt-4">
            {mobileMoreDestinations.map((dest) => {
              const Icon = dest.icon;
              const isActive = activeTab === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => {
                    setShowMobileMore(false);
                    handleTabClick(dest.path);
                  }}
                  className={cn(
                    "flex items-center gap-2.5 p-3 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer",
                    isActive
                      ? "bg-primary/15 border-primary/40 text-primary"
                      : "bg-bg-elevated/60 border-border text-text-main hover:bg-bg-elevated"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0 text-primary" />
                  <span className="truncate">{dest.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setShowMobileMore(false);
                setSharedText("");
                setShowShareCapture(true);
              }}
              className="flex items-center gap-2.5 p-3 rounded-xl border bg-primary/10 border-primary/30 text-left text-xs font-semibold text-primary cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">Smart Capture</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMobileMore(false);
                setShowJobFitModal(true);
              }}
              className="flex items-center gap-2.5 p-3 rounded-xl border bg-bg-elevated/60 border-border text-left text-xs font-semibold text-text-main cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0 text-primary" />
              <span className="truncate">ATS Job Fit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMobileMore(false);
                setShowCommandPalette(true);
              }}
              className="flex items-center gap-2.5 p-3 rounded-xl border bg-bg-elevated/60 border-border text-left text-xs font-semibold text-text-main cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0 text-primary" />
              <span className="truncate">Quick Search</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>



      {/* Command Palette (⌘K) Modal */}
      <CommandPalette
        open={showCommandPalette}
        onOpenChange={setShowCommandPalette}
        onAddPlacement={() => setShowAddPlacementModal(true)}
        onAddApplication={() => setShowAddAppModal(true)}
        onJobFit={() => setShowJobFitModal(true)}
      />

      {/* Global Job Fit Modal */}
      <JobFitModal open={showJobFitModal} onOpenChange={setShowJobFitModal} />

      {/* PWA Install Dialog */}
      <InstallAppDialog open={showInstallDialog} onOpenChange={setShowInstallDialog} />

      {/* Mobile Global FAB */}
      <div className="md:hidden fixed bottom-24 right-4 z-40">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="w-12 h-12 rounded-full shadow-lg bg-primary hover:bg-primary-hover p-0 active:scale-95 flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-6 h-6 text-white" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-48 bg-bg-card border-border text-text-main mb-2">
            <DropdownMenuItem
              onClick={() => {
                setSharedText("");
                setShowShareCapture(true);
              }}
              className="cursor-pointer hover:bg-bg-elevated px-2.5 py-2 text-xs font-semibold text-primary"
            >
              Smart Capture (AI)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowAddAppModal(true)} className="cursor-pointer hover:bg-bg-elevated px-2.5 py-2 text-xs font-medium">
              Add Application
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowAddPlacementModal(true)} className="cursor-pointer hover:bg-bg-elevated px-2.5 py-2 text-xs font-medium">
              Add Placement
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Global Add Modals */}
      <AddApplicationModal open={showAddAppModal} onOpenChange={setShowAddAppModal} />
      <AddPlacementModal open={showAddPlacementModal} onOpenChange={setShowAddPlacementModal} />
      <ShareCaptureModal
        open={showShareCapture}
        onOpenChange={(isOpen) => {
          setShowShareCapture(isOpen);
          if (!isOpen) setSharedText("");
        }}
        initialText={sharedText}
      />
      
      </div> {/* Close the flex-1 div wrapper */}
    </div>
  );
}
