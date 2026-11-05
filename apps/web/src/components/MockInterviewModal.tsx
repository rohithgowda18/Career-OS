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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { placementsApi } from "@/lib/api/placementsApi";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Brain,
  Loader2,
  Code2,
  Server,
  Users,
  Cpu,
  ChevronDown,
  ChevronUp,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MockInterviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: {
    id?: number | string;
    companyName?: string;
    role?: string;
  } | null;
}

interface InterviewQuestion {
  id: string;
  roundType: string;
  title: string;
  question: string;
  difficulty: string;
  keyTalkingPoints: string;
  sampleAnswerSummary: string;
}

interface MockInterviewResult {
  companyName: string;
  role: string;
  overview: string;
  questions: InterviewQuestion[];
}

export default function MockInterviewModal({ open, onOpenChange, placement }: MockInterviewModalProps) {
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [roundType, setRoundType] = useState("ALL");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<MockInterviewResult | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [userNotes, setUserNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (placement) {
      setCompanyName(placement.companyName || "");
      setRole(placement.role || "");
    }
  }, [placement, open]);

  const generateMutation = useMutation({
    mutationFn: async () => {
      return await placementsApi.generateMockInterview({
        placementId: placement?.id,
        companyName: companyName.trim() || undefined,
        role: role.trim() || undefined,
        roundType,
        jobDescription: jobDescription.trim() || undefined,
      });
    },
    onSuccess: (data: MockInterviewResult) => {
      setResult(data);
      if (data.questions && data.questions.length > 0) {
        setExpandedId(data.questions[0].id);
      }
      toast.success("Tailored interview questions generated!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to generate questions");
    },
  });

  const getRoundIcon = (type: string) => {
    switch (type?.toUpperCase()) {
      case "CODING":
        return <Code2 className="w-3.5 h-3.5 text-blue-400" />;
      case "SYSTEM_DESIGN":
        return <Server className="w-3.5 h-3.5 text-purple-400" />;
      case "BEHAVIORAL":
        return <Users className="w-3.5 h-3.5 text-amber-400" />;
      default:
        return <Cpu className="w-3.5 h-3.5 text-emerald-400" />;
    }
  };

  const getDifficultyBadge = (diff: string) => {
    switch (diff?.toUpperCase()) {
      case "HARD":
        return "bg-rose-500/10 text-rose-400 border-rose-500/20";
      case "MEDIUM":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      default:
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                AI Role-Specific Mock Interview & Prep Copilot
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Practice realistic interview questions calibrated to the company's hiring loops, complete with evaluation rubrics and sample architectures.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form Controls */}
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Company</Label>
              <Input
                placeholder="e.g. Google, Stripe"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Role</Label>
              <Input
                placeholder="e.g. Backend Engineer L4"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Round Focus</Label>
              <Select value={roundType} onValueChange={setRoundType}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="All Rounds" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Rounds (Comprehensive)</SelectItem>
                  <SelectItem value="CODING">Algorithms & Coding (DSA)</SelectItem>
                  <SelectItem value="SYSTEM_DESIGN">System Design & Architecture</SelectItem>
                  <SelectItem value="BEHAVIORAL">Behavioral & Leadership</SelectItem>
                  <SelectItem value="TECHNICAL">Deep Technical Concepts</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending || (!companyName.trim() && !role.trim())}
            className="w-full gap-2 text-xs font-semibold"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Simulating Interview Loop Questions...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Interview Questions & Rubrics
              </>
            )}
          </Button>
        </div>

        {/* Results View */}
        {result && (
          <div className="mt-5 space-y-4 border-t border-border pt-4">
            {/* Overview Banner */}
            <div className="p-3.5 rounded-xl border border-border bg-bg-card space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-text-main">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <span>{result.companyName} Interview Focus for {result.role}</span>
              </div>
              <p className="text-xs text-text-muted leading-relaxed">
                {result.overview}
              </p>
            </div>

            {/* Questions List */}
            <div className="space-y-3">
              {result.questions?.map((q, idx) => {
                const isExpanded = expandedId === q.id;
                return (
                  <div
                    key={q.id || idx}
                    className="border border-border rounded-xl bg-bg-card overflow-hidden transition-all"
                  >
                    {/* Header */}
                    <div
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                      className="p-3.5 flex items-start justify-between gap-3 cursor-pointer hover:bg-bg-elevated/40 transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-bg-elevated text-text-muted flex items-center gap-1">
                            {getRoundIcon(q.roundType)}
                            <span>{q.roundType}</span>
                          </span>
                          <span
                            className={cn(
                              "text-[9px] font-semibold px-2 py-0.5 rounded-full border uppercase tracking-wider",
                              getDifficultyBadge(q.difficulty)
                            )}
                          >
                            {q.difficulty}
                          </span>
                          <span className="text-xs font-bold text-text-main truncate">
                            #{idx + 1}. {q.title}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                          {q.question}
                        </p>
                      </div>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-text-dim hover:text-text-main"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                    </div>

                    {/* Expandable Solution / Rubric */}
                    {isExpanded && (
                      <div className="p-4 border-t border-border/60 bg-bg-elevated/20 space-y-3">
                        {/* Interactive Practice Box */}
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-semibold text-text-muted">
                            Your Notes / Solution Outline
                          </Label>
                          <Textarea
                            placeholder="Draft your thoughts or key architecture points before checking the rubric..."
                            value={userNotes[q.id] || ""}
                            onChange={(e) =>
                              setUserNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            className="text-xs min-h-[60px] bg-bg-main"
                          />
                        </div>

                        {/* Evaluation Criteria */}
                        <div className="p-3 rounded-lg border border-border/50 bg-bg-card space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>What the Interviewer Looks For</span>
                          </div>
                          <p className="text-xs text-text-main leading-relaxed">
                            {q.keyTalkingPoints}
                          </p>
                        </div>

                        {/* Model Answer Summary */}
                        <div className="p-3 rounded-lg border border-border/50 bg-bg-card space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Recommended Approach / Architecture</span>
                          </div>
                          <p className="text-xs text-text-main leading-relaxed">
                            {q.sampleAnswerSummary}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

