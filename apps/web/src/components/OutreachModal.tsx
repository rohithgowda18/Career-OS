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
  Send,
  Loader2,
  Copy,
  Check,
  Linkedin,
  Mail,
  Users2,
  Sparkles,
  Lightbulb,
} from "lucide-react";

interface OutreachModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: {
    id?: number | string;
    companyName?: string;
    role?: string;
  } | null;
}

interface OutreachResult {
  companyName: string;
  role: string;
  linkedinInmail: string;
  coldEmailSubject: string;
  coldEmailBody: string;
  alumniReferralMessage: string;
  personalizationTips: string[];
}

export default function OutreachModal({ open, onOpenChange, placement }: OutreachModalProps) {
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [recipientType, setRecipientType] = useState("RECRUITER");
  const [tone, setTone] = useState("PROFESSIONAL");
  const [result, setResult] = useState<OutreachResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"inmail" | "email" | "referral">("inmail");

  useEffect(() => {
    if (placement) {
      setCompanyName(placement.companyName || "");
      setRole(placement.role || "");
    }
  }, [placement, open]);

  const generateMutation = useMutation({
    mutationFn: async () => {
      return await placementsApi.generateOutreach({
        placementId: placement?.id,
        companyName: companyName.trim() || undefined,
        role: role.trim() || undefined,
        recipientType,
        tone,
      });
    },
    onSuccess: (data: OutreachResult) => {
      setResult(data);
      toast.success("Outreach and referral templates generated!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to generate outreach");
    },
  });

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedKey(null), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                AI Cold Outreach & Referral Message Generator
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Bypass the ATS queue by sending personalized LinkedIn InMails, hiring manager pitches, and alumni referral requests.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Configuration Controls */}
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                placeholder="e.g. Fullstack Engineer"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Primary Recipient</Label>
              <Select value={recipientType} onValueChange={setRecipientType}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select Recipient" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="RECRUITER">Technical Recruiter / Sourcer</SelectItem>
                  <SelectItem value="HIRING_MANAGER">Engineering Manager / Tech Lead</SelectItem>
                  <SelectItem value="ALUMNI_REFERRAL">University Alumni / Peer Engineer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Tone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PROFESSIONAL">Professional & Value-Driven</SelectItem>
                  <SelectItem value="DIRECT">Concise & Direct (Busy Executives)</SelectItem>
                  <SelectItem value="CASUAL">Warm & Collegial (Alumni)</SelectItem>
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
                Drafting Personalized Outreach Pitches...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Tailored Outreach Pitches
              </>
            )}
          </Button>
        </div>

        {/* Results View */}
        {result && (
          <div className="mt-5 space-y-4 border-t border-border pt-4">
            <div className="grid grid-cols-3 gap-1 p-1 bg-bg-elevated rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setActiveTab("inmail")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                  activeTab === "inmail"
                    ? "bg-bg-card text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Linkedin className="w-3.5 h-3.5 text-blue-400" />
                <span>LinkedIn InMail</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("email")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                  activeTab === "email"
                    ? "bg-bg-card text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>Cold Email</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("referral")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-semibold transition-all ${
                  activeTab === "referral"
                    ? "bg-bg-card text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Users2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Alumni Referral</span>
              </button>
            </div>

            {/* LinkedIn InMail Tab */}
            {activeTab === "inmail" && (
              <div className="space-y-2.5 mt-3">
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span className="font-semibold">LinkedIn Connection Request (Under 300 chars)</span>
                  <span className="text-[10px] text-text-dim">
                    {result.linkedinInmail?.length || 0} / 300 characters
                  </span>
                </div>
                <div className="relative">
                  <Textarea
                    readOnly
                    value={result.linkedinInmail}
                    className="text-xs min-h-[90px] bg-bg-card font-mono pr-12"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(result.linkedinInmail, "inmail")}
                    className="absolute top-2 right-2 h-7 px-2.5 text-[10px] gap-1"
                  >
                    {copiedKey === "inmail" ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedKey === "inmail" ? "Copied" : "Copy"}
                  </Button>
                </div>
              </div>
            )}

            {/* Cold Email Tab */}
            {activeTab === "email" && (
              <div className="space-y-3 mt-3">
                {/* Subject Line */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-text-muted">
                    <span>Subject Line</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCopy(result.coldEmailSubject, "subject")}
                      className="h-6 px-2 text-[10px] gap-1 text-primary"
                    >
                      {copiedKey === "subject" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      Copy Subject
                    </Button>
                  </div>
                  <Input
                    readOnly
                    value={result.coldEmailSubject}
                    className="h-8 text-xs font-semibold bg-bg-card"
                  />
                </div>

                {/* Email Body */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-text-muted">
                    <span>Email Body (STAR Pitch)</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCopy(result.coldEmailBody, "body")}
                      className="h-6 px-2 text-[10px] gap-1 text-primary"
                    >
                      {copiedKey === "body" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      Copy Body
                    </Button>
                  </div>
                  <Textarea
                    readOnly
                    value={result.coldEmailBody}
                    className="text-xs min-h-[160px] bg-bg-card font-mono leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* Alumni Referral Tab */}
            {activeTab === "referral" && (
              <div className="space-y-2.5 mt-3">
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span className="font-semibold">Warm Peer / Alumni Referral Note</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(result.alumniReferralMessage, "referral")}
                    className="h-7 px-2.5 text-[10px] gap-1"
                  >
                    {copiedKey === "referral" ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedKey === "referral" ? "Copied" : "Copy"}
                  </Button>
                </div>
                <Textarea
                  readOnly
                  value={result.alumniReferralMessage}
                  className="text-xs min-h-[150px] bg-bg-card font-mono leading-relaxed"
                />
              </div>
            )}

            {/* Outreach Pro Tips */}
            {result.personalizationTips && result.personalizationTips.length > 0 && (
              <div className="p-3.5 rounded-xl border border-border bg-bg-card space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Outreach Best Practices</span>
                </div>
                <ul className="space-y-1 text-xs text-text-muted">
                  {result.personalizationTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-primary">•</span>
                      <span>{tip}</span>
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
