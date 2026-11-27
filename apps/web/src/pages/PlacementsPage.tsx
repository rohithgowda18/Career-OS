import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { placementsApi } from "@/lib/api/placementsApi";
import { Button } from "@/components/ui/button";
import DashboardLayout from "@/components/DashboardLayout";
import PlacementTable from "@/components/PlacementTable";
import AddPlacementModal from "@/components/AddPlacementModal";
import JobFitModal from "@/components/JobFitModal";
import { PlacementsSkeleton } from "@/components/ui/ViewSkeletons";
import { cn } from "@/lib/utils";
import {
  Plus,
  Briefcase,
  Loader2,
  TableProperties,
  Sparkles
} from "lucide-react";

export default function PlacementsPage() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showJobFitModal, setShowJobFitModal] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 10;
  const [status, setStatus] = useState<string>("ALL");

  const analyticsQuery = useQuery({
    queryKey: ["analytics", "placements"],
    queryFn: placementsApi.getAnalytics,
  });

  const stats = useMemo(() => {
    const data = analyticsQuery.data || {};
    return {
      total: data.totalPlacements || 0,
      applied: data.applied || 0,
      assessments: (data.assessmentScheduled || 0) + (data.assessmentCompleted || 0),
      interviews: (data.interviewScheduled || 0) + (data.interviewCompleted || 0),
      offers: data.offerReceived || 0,
      rejected: data.rejected || 0,
    };
  }, [analyticsQuery.data]);

  return (
    <DashboardLayout activeTab="placements">
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* Title / Action bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-bg-elevated border border-border flex items-center justify-center">
              <Briefcase className="w-4.5 h-4.5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Placements</h2>
              <p className="text-xs text-text-dim hidden sm:block mt-0.5">
                Jobs, Internship pipelines, and recruitment workflows
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <Button
              variant="outline"
              onClick={() => setShowJobFitModal(true)}
              className="h-9 px-3.5 text-xs font-semibold gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
            >
              <Sparkles className="w-4 h-4" />
              ATS Job Fit Check
            </Button>
            <Button
              onClick={() => setShowAddModal(true)}
              className="btn-primary h-9 px-4"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add Placement
            </Button>
          </div>
        </div>

        {analyticsQuery.isLoading ? (
          <PlacementsSkeleton />
        ) : (
          /* TealHQ Interactive Pipeline Funnel Bar */
          <div className="bg-[#121316] border border-[#22262B] rounded-xl p-2 shadow-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
              {[
                { label: "All Opportunities", val: "ALL", count: stats.total },
                { label: "Applied", val: "APPLIED", count: stats.applied },
                { label: "Assessments", val: "ASSESSMENT_SCHEDULED", count: stats.assessments },
                { label: "Interviews", val: "INTERVIEW_SCHEDULED", count: stats.interviews },
                { label: "Offers", val: "OFFER_RECEIVED", count: stats.offers, isOffer: true },
                { label: "Rejected", val: "REJECTED", count: stats.rejected },
              ].map((step) => {
                const isActive = status === step.val;
                return (
                  <button
                    key={step.val}
                    onClick={() => {
                      setStatus(step.val);
                      setPage(0);
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center py-2 px-3 rounded-lg text-center transition-all cursor-pointer",
                      isActive
                        ? "bg-[#5E6AD2]/15 border border-[#5E6AD2]/30 text-[#F7F8F8]"
                        : "bg-transparent hover:bg-[#181A1F] text-[#8A919E] border border-transparent"
                    )}
                  >
                    <span className="text-[11px] font-medium tracking-tight mb-0.5">{step.label}</span>
                    <span className={cn(
                      "text-xs font-bold",
                      isActive ? "text-[#5E6AD2]" : step.isOffer && step.count > 0 ? "text-emerald-400" : "text-[#F7F8F8]"
                    )}>
                      {step.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Data View */}
        <PlacementTable page={page} setPage={setPage} pageSize={PAGE_SIZE} status={status} setStatus={setStatus} />

        {/* Add Modal */}
        <AddPlacementModal open={showAddModal} onOpenChange={setShowAddModal} />

        {/* ATS Job Fit Modal */}
        <JobFitModal open={showJobFitModal} onOpenChange={setShowJobFitModal} />
      </div>
    </DashboardLayout>
  );
}
