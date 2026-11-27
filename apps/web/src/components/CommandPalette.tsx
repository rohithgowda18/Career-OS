import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { navigateWithTransition } from "@/lib/viewTransition";
import { useLocation } from "wouter";
import {
  LayoutDashboard,
  Layers,
  Briefcase,
  Award,
  ListTodo,
  Calendar,
  UserCircle,
  Plus,
  Sparkles,
  Command as CommandIcon,
  Search
} from "lucide-react";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddPlacement: () => void;
  onAddApplication: () => void;
  onJobFit: () => void;
}

export default function CommandPalette({
  open,
  onOpenChange,
  onAddPlacement,
  onAddApplication,
  onJobFit
}: CommandPaletteProps) {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState("");

  const navigationItems = [
    { label: "Go to Dashboard", icon: LayoutDashboard, path: "/dashboard?view=dashboard", group: "Navigation" },
    { label: "Go to Applications", icon: Layers, path: "/dashboard?view=kanban", group: "Navigation" },
    { label: "Go to Placements", icon: Briefcase, path: "/placements", group: "Navigation" },
    { label: "Go to Skills", icon: Award, path: "/dashboard?view=skills", group: "Navigation" },
    { label: "Go to Daily Routine", icon: ListTodo, path: "/dashboard?view=routine", group: "Navigation" },
    { label: "Go to Calendar", icon: Calendar, path: "/dashboard?view=calendar", group: "Navigation" },
    { label: "Go to Profile Settings", icon: UserCircle, path: "/dashboard?view=profile", group: "Navigation" },
  ];

  const actionItems = [
    {
      label: "Add New Job Placement",
      icon: Plus,
      action: () => {
        onOpenChange(false);
        onAddPlacement();
      },
      group: "Actions"
    },
    {
      label: "Add New Event / Hackathon",
      icon: Plus,
      action: () => {
        onOpenChange(false);
        onAddApplication();
      },
      group: "Actions"
    },
    {
      label: "Analyze ATS Job Fit (Gemini AI)",
      icon: Sparkles,
      action: () => {
        onOpenChange(false);
        onJobFit();
      },
      group: "AI Tools"
    }
  ];

  const filteredNavigation = navigationItems.filter(item =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const filteredActions = actionItems.filter(item =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden bg-[#121316] border border-[#22262B] text-[#F7F8F8] shadow-2xl rounded-xl">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#22262B] bg-[#0E0F12]">
          <Search className="w-4 h-4 text-[#8A919E]" />
          <input
            type="text"
            placeholder="Type a command or search workspace..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-[#F7F8F8] placeholder-[#525866] focus:outline-none"
            autoFocus
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[#181A1F] border border-[#22262B] rounded text-[#8A919E]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2 space-y-4">
          {filteredActions.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A919E] px-3">
                Quick Actions
              </span>
              {filteredActions.map((action, idx) => {
                const Icon = action.icon;
                return (
                  <button
                    key={idx}
                    onClick={action.action}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F7F8F8] hover:bg-[#181A1F] hover:text-[#5E6AD2] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#8A919E] group-hover:text-[#5E6AD2]" />
                      <span>{action.label}</span>
                    </div>
                    <span className="text-[10px] text-[#525866] uppercase tracking-wider">Action</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredNavigation.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A919E] px-3">
                Navigation
              </span>
              {filteredNavigation.map((nav, idx) => {
                const Icon = nav.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      onOpenChange(false);
                      navigateWithTransition(() => setLocation(nav.path));
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F7F8F8] hover:bg-[#181A1F] hover:text-[#5E6AD2] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#8A919E] group-hover:text-[#5E6AD2]" />
                      <span>{nav.label}</span>
                    </div>
                    <span className="text-[10px] text-[#525866] uppercase tracking-wider">Jump</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredNavigation.length === 0 && filteredActions.length === 0 && (
            <div className="py-8 text-center text-xs text-[#8A919E]">
              No commands matching "{query}"
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-[#0E0F12] border-t border-[#22262B] flex items-center justify-between text-[11px] text-[#8A919E]">
          <span>Linear-style keyboard command palette</span>
          <div className="flex items-center gap-2">
            <span>Navigate</span>
            <kbd className="px-1 font-mono text-[9px] bg-[#181A1F] border border-[#22262B] rounded">↑↓</kbd>
            <span>Select</span>
            <kbd className="px-1 font-mono text-[9px] bg-[#181A1F] border border-[#22262B] rounded">↵</kbd>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
