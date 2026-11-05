import { useState, useEffect } from "react";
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
import { skillsApi } from "@/lib/api/skillsApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  Copy,
  Check,
  Target,
  FileText,
  Lightbulb,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface JobFitModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: {
    id?: number | string;
    companyName?: string;
    role?: string;
    applicationLink?: string;
  } | null;
}

interface SkillMatchItem {
  skill: string;
  candidateLevel: string;
  importance: string;
}

interface SkillGapItem {
  skill: string;
  category: string;
  suggestedLevel: string;
  importance: string;
  whyNeeded: string;
}

interface JobFitResult {
  matchScore: number;
  summary: string;
  matchedSkills: SkillMatchItem[];
  missingSkills: SkillGapItem[];
  weakSkills: string[];
  recommendedActionItems: string[];
  tailoredResumeBullets: string[];
}

export default function JobFitModal({ open, onOpenChange, placement }: JobFitModalProps) {
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<JobFitResult | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [addedSkills, setAddedSkills] = useState<Record<string, boolean>>({});

  const queryClient = useQueryClient();

  useEffect(() => {
    if (placement) {
      setCompanyName(placement.companyName || "");
      setRole(placement.role || "");
    }
  }, [placement, open]);

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      return await placementsApi.analyzeJobFit({
        placementId: placement?.id,
        companyName: companyName.trim() || undefined,
        role: role.trim() || undefined,
        jobDescription: jobDescription.trim() || undefined,
      });
    },
    onSuccess: (data: JobFitResult) => {
      setResult(data);
      toast.success("Job fit and ATS analysis generated!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to analyze job fit");
    },
  });

  const addSkillMutation = useMutation({
    mutationFn: async (skillItem: SkillGapItem) => {
      return await skillsApi.create({
        name: skillItem.skill,
        category: skillItem.category || "OTHER",
        level: skillItem.suggestedLevel || "INTERMEDIATE",
      });
    },
    onSuccess: (_, skillItem) => {
      setAddedSkills((prev) => ({ ...prev, [skillItem.skill]: true }));
      queryClient.invalidateQueries({ queryKey: ["skills"] });
      toast.success(`Added ${skillItem.skill} to your Skills Matrix!`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Could not add skill");
    },
  });

  const handleCopyBullet = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success("Copied tailored resume bullet!");
    setTimeout(() => setCopiedIndex(null), 2500);
  };

  const getScoreColor = (score: number) => {
    if (score >= 75) return "text-emerald-500 border-emerald-500/30 bg-emerald-500/10";
    if (score >= 50) return "text-amber-500 border-amber-500/30 bg-amber-500/10";
    return "text-rose-500 border-rose-500/30 bg-rose-500/10";
  };

  const getProgressColor = (score: number) => {
    if (score >= 75) return "bg-emerald-500";
    if (score >= 50) return "bg-amber-500";
    return "bg-rose-500";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                AI Job Fit & ATS Skill-Gap Analyzer
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Analyze your technical portfolio against target job descriptions to uncover missing competencies and tailored resume bullets.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form Inputs */}
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Company</Label>
              <Input
                placeholder="e.g. Google, Stripe, Uber"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Role</Label>
              <Input
                placeholder="e.g. Backend Engineer, Fullstack"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold flex items-center justify-between">
              <span>Job Description / Key Requirements</span>
              <span className="text-[10px] text-text-dim font-normal">
                Paste requirements, tech stack, or email snippet
              </span>
            </Label>
            <Textarea
              placeholder="Paste the job requirements, qualifications, and preferred tech stack here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="text-xs min-h-[90px] resize-y"
            />
          </div>

          <Button
            type="button"
            onClick={() => analyzeMutation.mutate()}
            disabled={analyzeMutation.isPending || (!jobDescription.trim() && !companyName.trim())}
            className="w-full gap-2 text-xs font-semibold"
          >
            {analyzeMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing ATS Compatibility...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Run ATS Compatibility & Skill Gap Analysis
              </>
            )}
          </Button>
        </div>

        {/* Results View */}
        {result && (
          <div className="mt-5 space-y-5 border-t border-border pt-5">
            {/* Score & Summary Banner */}
            <div className="p-4 rounded-xl border border-border bg-bg-card space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                      ATS Match Score
                    </span>
                  </div>
                  <p className="text-xs text-text-main leading-relaxed">
                    {result.summary}
                  </p>
                </div>
                <div
                  className={cn(
                    "shrink-0 px-4 py-2 rounded-xl border text-center font-bold",
                    getScoreColor(result.matchScore)
                  )}
                >
                  <div className="text-2xl">{result.matchScore}%</div>
                  <div className="text-[9px] uppercase tracking-wider">
                    {result.matchScore >= 75 ? "Strong Fit" : result.matchScore >= 50 ? "Moderate Fit" : "Needs Prep"}
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-bg-elevated h-2 rounded-full overflow-hidden">
                <div
                  className={cn("h-full transition-all duration-700", getProgressColor(result.matchScore))}
                  style={{ width: `${Math.min(100, Math.max(5, result.matchScore))}%` }}
                />
              </div>
            </div>

            {/* Matched vs Missing Skills Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Matched Skills */}
              <div className="p-3.5 rounded-xl border border-border bg-bg-card space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Matched Competencies ({result.matchedSkills?.length || 0})</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                  {result.matchedSkills && result.matchedSkills.length > 0 ? (
                    result.matchedSkills.map((m, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      >
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>{m.skill}</span>
                        {m.candidateLevel && (
                          <span className="text-[9px] opacity-75 font-normal uppercase">
                            • {m.candidateLevel}
                          </span>
                        )}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-text-dim italic">
                      No direct matching skills found in your registered skills matrix.
                    </p>
                  )}
                </div>
              </div>

              {/* Missing Skills (The Gap) */}
              <div className="p-3.5 rounded-xl border border-border bg-bg-card space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-500">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Missing Gaps & Target Skills ({result.missingSkills?.length || 0})</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {result.missingSkills && result.missingSkills.length > 0 ? (
                    result.missingSkills.map((gap, idx) => {
                      const isAdded = addedSkills[gap.skill];
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-bg-elevated border border-border/60 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-text-main flex items-center gap-1.5">
                              <span>{gap.skill}</span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded border border-border text-text-dim uppercase">
                                {gap.category || "TECH"}
                              </span>
                            </div>
                            {gap.whyNeeded && (
                              <p className="text-[10px] text-text-muted truncate max-w-[220px]">
                                {gap.whyNeeded}
                              </p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={isAdded ? "secondary" : "outline"}
                            disabled={isAdded || addSkillMutation.isPending}
                            onClick={() => addSkillMutation.mutate(gap)}
                            className="h-7 text-[10px] gap-1 shrink-0"
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                Added
                              </>
                            ) : (
                              <>
                                <PlusCircle className="w-3 h-3" />
                                Add to Skills
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-text-dim italic">
                      No critical missing gaps identified!
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Tailored Resume Impact Bullets */}
            {result.tailoredResumeBullets && result.tailoredResumeBullets.length > 0 && (
              <div className="p-4 rounded-xl border border-border bg-bg-card space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
                  <FileText className="w-4 h-4 text-primary" />
                  <span>Tailored Resume Impact Bullets (Align with this JD)</span>
                </div>
                <div className="space-y-2">
                  {result.tailoredResumeBullets.map((bullet, idx) => (
                    <div
                      key={idx}
                      className="group flex items-start justify-between gap-3 p-2.5 rounded-lg bg-bg-elevated border border-border/50 text-xs text-text-main leading-relaxed"
                    >
                      <p className="flex-1">• {bullet}</p>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleCopyBullet(bullet, idx)}
                        className="h-7 w-7 shrink-0 text-text-muted group-hover:text-primary"
                        title="Copy bullet point"
                      >
                        {copiedIndex === idx ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actionable Prep Steps */}
            {result.recommendedActionItems && result.recommendedActionItems.length > 0 && (
              <div className="p-4 rounded-xl border border-border bg-bg-card space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
                  <Lightbulb className="w-4 h-4 text-amber-400" />
                  <span>Recommended Action Items & Preparation Steps</span>
                </div>
                <ul className="space-y-1.5 text-xs text-text-muted">
                  {result.recommendedActionItems.map((action, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-primary font-bold">#{idx + 1}</span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

