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
          <div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-6 text-xs text-text-muted border-b border-border/40 pb-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="flex items-center gap-1.5">
                Total Opportunities: <strong className="text-text-main font-semibold">{stats.total}</strong>
              </span>
              <span className="text-text-dim/40">•</span>
              <span className="flex items-center gap-1.5">
                Applied: <strong className="text-text-main font-semibold">{stats.applied}</strong>
              </span>
              <span className="text-text-dim/40">•</span>
              <span className="flex items-center gap-1.5">
                Assessments: <strong className="text-text-main font-semibold">{stats.assessments}</strong>
              </span>
              <span className="text-text-dim/40">•</span>
              <span className="flex items-center gap-1.5">
                Interviews: <strong className="text-text-main font-semibold">{stats.interviews}</strong>
              </span>
              <span className="text-text-dim/40">•</span>
              <span className="flex items-center gap-1.5">
                Offers: <strong className="text-success font-semibold">{stats.offers} 🎉</strong>
              </span>
            </div>

            {/* Status select filter placed inline with KPIs */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-semibold text-text-muted">Status:</span>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
                className="text-[11px] bg-bg-elevated border border-border rounded-lg px-2 py-0.5 text-text-main focus:outline-none focus:border-primary/50 cursor-pointer h-7"
              >
                <option value="ALL">All</option>
                <option value="APPLIED">Applied</option>
                <option value="ASSESSMENT_SCHEDULED">Assess Scheduled</option>
                <option value="ASSESSMENT_COMPLETED">Assess Done</option>
                <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                <option value="INTERVIEW_COMPLETED">Interview Done</option>
                <option value="OFFER_RECEIVED">Offer Received</option>
                <option value="REJECTED">Rejected</option>
              </select>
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
