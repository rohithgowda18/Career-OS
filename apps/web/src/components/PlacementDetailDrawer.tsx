import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { placementsApi } from "@/lib/api/placementsApi";
import { format } from "date-fns";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Briefcase,
  MapPin,
  DollarSign,
  Calendar,
  Globe,
  Copy,
  Check,
  Sparkles,
  Brain,
  Send,
  Edit2,
  Trash2,
  Loader2,
  CheckCircle2,
} from "lucide-react";

interface PlacementDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement: any | null;
  onEdit: (placement: any) => void;
  onDelete: (id: number, companyName: string) => void;
  onAnalyzeFit: (placement: any) => void;
  onMockInterview: (placement: any) => void;
  onOutreach: (placement: any) => void;
}

const PIPELINE_STAGES = [
  { key: "APPLIED", label: "Applied" },
  { key: "ASSESSMENT_SCHEDULED", label: "OA Scheduled" },
  { key: "ASSESSMENT_COMPLETED", label: "OA Done" },
  { key: "INTERVIEW_SCHEDULED", label: "Interview" },
  { key: "INTERVIEW_COMPLETED", label: "Interview Done" },
  { key: "OFFER_RECEIVED", label: "Offer" },
  { key: "REJECTED", label: "Rejected" },
] as const;

export default function PlacementDetailDrawer({
  open,
  onOpenChange,
  placement,
  onEdit,
  onDelete,
  onAnalyzeFit,
  onMockInterview,
  onOutreach,
}: PlacementDetailDrawerProps) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const statusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      if (!placement) return;
      return placementsApi.update({
        id: placement.id,
        companyName: placement.companyName,
        role: placement.role,
        location: placement.location,
        stipend: placement.stipend,
        ctc: placement.ctc,
        applicationLink: placement.applicationLink,
        assessmentDate: placement.assessmentDate,
        interviewDate: placement.interviewDate,
        status: newStatus,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["placements"] });
      queryClient.invalidateQueries({ queryKey: ["analytics", "placements"] });
      toast.success("Pipeline stage updated");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update status");
    },
  });

  if (!placement) return null;

  const handleCopy = () => {
    if (!placement.applicationLink) return;
    navigator.clipboard
      .writeText(placement.applicationLink)
      .then(() => {
        setCopied(true);
        toast.success("Application link copied");
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => toast.error("Failed to copy link"));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="p-0 overflow-hidden">
        <SheetHeader className="bg-[#0E0F12] pr-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#181A1F] border border-[#22262B] flex items-center justify-center text-sm font-bold text-[#F7F8F8] shrink-0">
              {placement.companyName?.charAt(0)?.toUpperCase() || "C"}
            </div>
            <div className="min-w-0">
              <SheetTitle className="truncate">{placement.companyName}</SheetTitle>
              <SheetDescription className="flex items-center gap-1.5 mt-0.5 truncate">
                <Briefcase className="w-3 h-3 text-[#5E6AD2] shrink-0" />
                <span className="truncate">{placement.role}</span>
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Interactive Pipeline Stage Stepper */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A919E]">
                Pipeline Stage
              </span>
              {statusMutation.isPending && (
                <span className="text-[11px] text-[#5E6AD2] flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Updating...
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PIPELINE_STAGES.map((stage) => {
                const isCurrent = placement.status === stage.key;
                const isRejected = stage.key === "REJECTED";
                const isOffer = stage.key === "OFFER_RECEIVED";

                return (
                  <button
                    key={stage.key}
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => {
                      if (!isCurrent) statusMutation.mutate(stage.key);
                    }}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer flex items-center gap-1.5",
                      isCurrent
                        ? isRejected
                          ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                          : isOffer
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : "bg-[#5E6AD2]/20 text-[#F7F8F8] border-[#5E6AD2]/50"
                        : "bg-[#181A1F]/60 text-[#8A919E] border-[#22262B] hover:border-[#383F46] hover:text-[#F7F8F8]"
                    )}
                  >
                    {isCurrent && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                    <span>{stage.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opportunity Metadata Grid */}
          <div className="space-y-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A919E]">
              Details & Compensation
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#0E0F12] border border-[#22262B] space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[#8A919E] flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Location
                </span>
                <p className="text-xs font-medium text-[#F7F8F8] truncate">
                  {placement.location || "Not specified"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0E0F12] border border-[#22262B] space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[#8A919E] flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Stipend / CTC
                </span>
                <p className="text-xs font-medium text-[#F7F8F8] truncate">
                  {placement.ctc || placement.stipend || "Not specified"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0E0F12] border border-[#22262B] space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[#8A919E] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" /> Assessment
                </span>
                <p className="text-xs font-medium text-[#F7F8F8]">
                  {placement.assessmentDate
                    ? format(new Date(placement.assessmentDate), "MMM dd, yyyy")
                    : "Not scheduled"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0E0F12] border border-[#22262B] space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[#8A919E] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-emerald-400" /> Interview
                </span>
                <p className="text-xs font-medium text-[#F7F8F8]">
                  {placement.interviewDate
                    ? format(new Date(placement.interviewDate), "MMM dd, yyyy")
                    : "Not scheduled"}
                </p>
              </div>
            </div>
          </div>

          {/* Application Link */}
          {placement.applicationLink && (
            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A919E]">
                Application Portal
              </span>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0E0F12] border border-[#22262B]">
                <span className="text-xs text-[#8A919E] truncate flex-1">
                  {placement.applicationLink}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleCopy}
                    className="h-7 w-7 text-[#8A919E] hover:text-[#F7F8F8]"
                    title="Copy link"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </Button>
                  <a
                    href={placement.applicationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-7 w-7 flex items-center justify-center rounded-md text-[#8A919E] hover:text-[#5E6AD2] hover:bg-[#181A1F]"
                    title="Open portal"
                  >
                    <Globe className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Gemini AI Copilot Actions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A919E]">
                AI Career Copilot
              </span>
              <Badge className="text-[10px] bg-[#5E6AD2]/15 text-[#5E6AD2] border-[#5E6AD2]/30">
                Gemini AI
              </Badge>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onAnalyzeFit(placement);
                }}
                className="w-full p-3 rounded-xl bg-[#181A1F]/70 hover:bg-[#181A1F] border border-[#22262B] hover:border-[#5E6AD2]/50 flex items-center justify-between transition-all cursor-pointer group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#5E6AD2]/15 flex items-center justify-center text-[#5E6AD2]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#F7F8F8]">
                      ATS Job Fit & Skill Gap Check
                    </p>
                    <p className="text-[11px] text-[#8A919E]">
                      Compare your skills portfolio against this role
                    </p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onMockInterview(placement);
                }}
                className="w-full p-3 rounded-xl bg-[#181A1F]/70 hover:bg-[#181A1F] border border-[#22262B] hover:border-indigo-500/50 flex items-center justify-between transition-all cursor-pointer group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 flex items-center justify-center text-indigo-400">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#F7F8F8]">
                      Mock Interview Copilot
                    </p>
                    <p className="text-[11px] text-[#8A919E]">
                      Generate tailored technical & behavioral questions
                    </p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOutreach(placement);
                }}
                className="w-full p-3 rounded-xl bg-[#181A1F]/70 hover:bg-[#181A1F] border border-[#22262B] hover:border-cyan-500/50 flex items-center justify-between transition-all cursor-pointer group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/15 flex items-center justify-center text-cyan-400">
                    <Send className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#F7F8F8]">
                      Cold Outreach & Referral Pitch
                    </p>
                    <p className="text-[11px] text-[#8A919E]">
                      Draft recruiter LinkedIn or email messages
                    </p>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="p-4 border-t border-[#22262B] bg-[#0E0F12] flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onOpenChange(false);
              onDelete(placement.id, placement.companyName);
            }}
            className="text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 h-9 px-3 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            Delete
          </Button>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onEdit(placement);
            }}
            className="bg-[#5E6AD2] hover:bg-[#717DE3] text-white text-xs font-semibold h-9 px-4 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5 mr-1.5" />
            Edit Details
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
