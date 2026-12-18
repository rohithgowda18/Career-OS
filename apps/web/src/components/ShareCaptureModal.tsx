import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { placementsApi } from "@/lib/api/placementsApi";
import { applicationsApi } from "@/lib/api/applicationsApi";
import { routineApi } from "@/lib/api/routineApi";
import { skillsApi } from "@/lib/api/skillsApi";
import { formatDateForBackend, parseSafeDate } from "@/lib/utils";
import { scheduleDeadlineReminders } from "@/lib/capacitor";
import { toast } from "sonner";
import {
  Sparkles,
  Loader2,
  Briefcase,
  Calendar,
  Bell,
  CheckCircle2,
  Plus,
  ListTodo,
} from "lucide-react";

interface ShareCaptureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialText?: string;
}

function detectKind(text: string): "placement" | "application" {
  const lower = text.toLowerCase();
  if (
    lower.includes("hackathon") ||
    lower.includes("workshop") ||
    lower.includes("conference") ||
    lower.includes("unstop.com/hackathons")
  ) {
    return "application";
  }
  return "placement";
}

export default function ShareCaptureModal({
  open,
  onOpenChange,
  initialText = "",
}: ShareCaptureModalProps) {
  const queryClient = useQueryClient();
  const [rawText, setRawText] = useState(initialText);
  const [kind, setKind] = useState<"placement" | "application">(() => detectKind(initialText));
  const [isExtracting, setIsExtracting] = useState(false);
  const [addPrepTasks, setAddPrepTasks] = useState(true);
  const [fitScore, setFitScore] = useState<number | null>(null);
  const [missingSkills, setMissingSkills] = useState<string[]>([]);

  const [companyOrEvent, setCompanyOrEvent] = useState("");
  const [roleOrType, setRoleOrType] = useState("");
  const [stipendOrCtc, setStipendOrCtc] = useState("");
  const [link, setLink] = useState("");
  const [deadlineStr, setDeadlineStr] = useState("");

  const runExtraction = async (textToParse: string, targetKind: "placement" | "application") => {
    if (!textToParse.trim()) return;
    setIsExtracting(true);
    try {
      if (targetKind === "placement") {
        const [extracted, fit] = await Promise.all([
          placementsApi.extract(textToParse).catch(() => null),
          placementsApi
            .analyzeJobFit({ jobDescription: textToParse })
            .catch(() => null),
        ]);

        if (extracted) {
          setCompanyOrEvent(extracted.companyName || "");
          setRoleOrType(extracted.role || "");
          setStipendOrCtc(extracted.ctc || extracted.stipend || "");
          setLink(extracted.applicationLink || textToParse.match(/https?:\/\/[^\s)>]+/i)?.[0] || "");
          const dt = parseSafeDate(extracted.assessmentDate || extracted.interviewDate);
          if (dt) setDeadlineStr(dt.toISOString().slice(0, 10));
        }

        if (fit && typeof fit.matchScore === "number") {
          setFitScore(fit.matchScore);
          const missing = Array.isArray(fit.missingSkills)
            ? fit.missingSkills.map((m: any) => m?.skill).filter(Boolean)
            : [];
          setMissingSkills(missing);
        }
      } else {
        const extracted = await applicationsApi.extract(textToParse).catch(() => null);
        if (extracted) {
          setCompanyOrEvent(extracted.eventName || "");
          setRoleOrType(extracted.eventType || "Hackathon");
          setLink(extracted.url || textToParse.match(/https?:\/\/[^\s)>]+/i)?.[0] || "");
          const dt = parseSafeDate(extracted.deadline);
          if (dt) setDeadlineStr(dt.toISOString().slice(0, 10));
        }
        setFitScore(null);
        setMissingSkills([]);
      }
    } finally {
      setIsExtracting(false);
    }
  };

  useEffect(() => {
    if (open && initialText) {
      const detected = detectKind(initialText);
      setRawText(initialText);
      setKind(detected);
      setFitScore(null);
      setMissingSkills([]);
      void runExtraction(initialText, detected);
    }
  }, [open, initialText]);

  const addSkillMutation = useMutation({
    mutationFn: (skillName: string) =>
      skillsApi.create({ name: skillName, category: "OTHER", level: "BEGINNER" }),
    onSuccess: (_data, skillName) => {
      setMissingSkills((prev) => prev.filter((s) => s !== skillName));
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
      toast.success(`Added "${skillName}" to your Skills`);
    },
    onError: (err: any) => toast.error(err?.message || "Failed to add skill"),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const title = companyOrEvent.trim();
      if (!title) {
        throw new Error(kind === "placement" ? "Company name is required" : "Event name is required");
      }

      const parsedDeadline = parseSafeDate(deadlineStr);
      let createdId = Date.now();

      if (kind === "placement") {
        const created = await placementsApi.create({
          companyName: title,
          role: roleOrType.trim() || "Software Engineer",
          ctc: stipendOrCtc.trim() || undefined,
          applicationLink: link.trim() || undefined,
          assessmentDate: parsedDeadline ? formatDateForBackend(parsedDeadline) : undefined,
          status: "APPLIED",
        });
        createdId = Number(created?.id) || createdId;
        void queryClient.invalidateQueries({ queryKey: ["placements"] });
        void queryClient.invalidateQueries({ queryKey: ["analytics", "placements"] });
      } else {
        const created = await applicationsApi.create({
          eventName: title,
          eventType: roleOrType.trim() || "Hackathon",
          status: "Interested",
          url: link.trim() || undefined,
          deadline: parsedDeadline ? formatDateForBackend(parsedDeadline) : undefined,
          notes: rawText.slice(0, 500),
        });
        createdId = Number(created?.id) || createdId;
        void queryClient.invalidateQueries({ queryKey: ["applications"] });
        void queryClient.invalidateQueries({ queryKey: ["analytics", "dashboard"] });
        void queryClient.invalidateQueries({ queryKey: ["analytics", "applications"] });
      }

      let reminderCount = 0;
      if (parsedDeadline) {
        // Default reminder at 9:00 AM if date-only input
        const reminderTarget = new Date(parsedDeadline);
        reminderTarget.setHours(9, 0, 0, 0);
        reminderCount = await scheduleDeadlineReminders({
          seedId: createdId,
          title: `${title}${roleOrType ? ` (${roleOrType})` : ""}`,
          targetDate: reminderTarget,
        });
      }

      if (addPrepTasks) {
        await routineApi
          .create(`Prep for ${title}${roleOrType ? ` - ${roleOrType}` : ""}`, 0)
          .catch(() => {});
        if (missingSkills.length > 0) {
          await routineApi
            .create(`Review ${missingSkills.slice(0, 2).join(" & ")} for ${title}`, 1)
            .catch(() => {});
        }
        void queryClient.invalidateQueries({ queryKey: ["routines"] });
      }

      return { reminderCount, title };
    },
    onSuccess: ({ reminderCount, title }) => {
      toast.success(
        reminderCount > 0
          ? `Saved ${title} + scheduled ${reminderCount} deadline reminder${reminderCount > 1 ? "s" : ""}!`
          : `Saved ${title} to your pipeline!`
      );
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to save captured opportunity");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-bg-card border-border text-text-main p-0 overflow-y-auto max-h-[90vh] rounded-2xl shadow-2xl">
        <DialogHeader className="p-5 border-b border-border bg-bg-elevated/30">
          <DialogTitle className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>1-Tap Smart Capture</span>
          </DialogTitle>
          <DialogDescription className="text-[11px] text-text-muted">
            Paste or share any WhatsApp, Telegram, LinkedIn, or Unstop post to extract, score fit, and set reminders.
          </DialogDescription>
        </DialogHeader>

        <div className="p-5 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-bg-main border border-border">
            <button
              type="button"
              onClick={() => setKind("placement")}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                kind === "placement" ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" /> Job / Internship
            </button>
            <button
              type="button"
              onClick={() => setKind("application")}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                kind === "application" ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Hackathon / Event
            </button>
          </div>

          {/* Raw Text Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold text-text-muted">Shared Message / Link</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isExtracting || !rawText.trim()}
                onClick={() => void runExtraction(rawText, kind)}
                className="h-6 px-2 text-[11px] text-primary hover:bg-primary/10"
              >
                {isExtracting ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                Re-Extract
              </Button>
            </div>
            <Textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste job message, Unstop link, or OA email..."
              className="min-h-[84px] text-xs bg-bg-elevated border-border resize-none"
            />
          </div>

          {/* ATS Match Badge */}
          {fitScore !== null && (
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-main flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                  Skill Match Score
                </span>
                <span className="text-sm font-bold text-primary">{fitScore}%</span>
              </div>
              {missingSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {missingSkills.slice(0, 4).map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => addSkillMutation.mutate(skill)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-400 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" /> {skill}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Extracted Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-text-muted">
                {kind === "placement" ? "Company *" : "Event Name *"}
              </Label>
              <Input
                value={companyOrEvent}
                onChange={(e) => setCompanyOrEvent(e.target.value)}
                placeholder={kind === "placement" ? "e.g. Stripe" : "e.g. Smart India Hackathon"}
                className="h-9 text-xs bg-bg-elevated border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-text-muted">
                {kind === "placement" ? "Role" : "Category"}
              </Label>
              <Input
                value={roleOrType}
                onChange={(e) => setRoleOrType(e.target.value)}
                placeholder={kind === "placement" ? "e.g. SDE Intern" : "Hackathon"}
                className="h-9 text-xs bg-bg-elevated border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-text-muted">
                {kind === "placement" ? "OA / Deadline Date" : "Deadline Date"}
              </Label>
              <Input
                type="date"
                value={deadlineStr}
                onChange={(e) => setDeadlineStr(e.target.value)}
                className="h-9 text-xs bg-bg-elevated border-border"
              />
            </div>
            {kind === "placement" && (
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-text-muted">Stipend / CTC</Label>
                <Input
                  value={stipendOrCtc}
                  onChange={(e) => setStipendOrCtc(e.target.value)}
                  placeholder="e.g. 50k/mo or 18 LPA"
                  className="h-9 text-xs bg-bg-elevated border-border"
                />
              </div>
            )}
            <div className={kind === "placement" ? "sm:col-span-2 space-y-1" : "space-y-1"}>
              <Label className="text-[11px] font-semibold text-text-muted">Application Link</Label>
              <Input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
                className="h-9 text-xs bg-bg-elevated border-border"
              />
            </div>
          </div>

          {/* Automation Toggles */}
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-bg-elevated/50 border border-border/80 cursor-pointer text-xs text-text-main">
            <input
              type="checkbox"
              checked={addPrepTasks}
              onChange={(e) => setAddPrepTasks(e.target.checked)}
              className="w-4 h-4 accent-primary rounded"
            />
            <ListTodo className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-[11px] font-medium">
              Auto-add prep checklist to Daily Routine {deadlineStr ? "+ schedule 24h & 3h reminders" : ""}
            </span>
            {deadlineStr && <Bell className="w-3 h-3 text-warning ml-auto shrink-0" />}
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending || isExtracting}
              onClick={() => saveMutation.mutate()}
              className="h-9 px-5 text-xs font-semibold bg-primary hover:bg-primary-hover text-white"
            >
              {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              Save to Pipeline
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
