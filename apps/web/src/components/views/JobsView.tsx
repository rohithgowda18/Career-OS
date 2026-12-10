import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { jobsApi, type JobFeedItem, type SavedJob } from "@/lib/api/jobsApi";
import { Compass, BookmarkPlus, Search, ExternalLink, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function JobsView() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("software engineer");
  const [activeQuery, setActiveQuery] = useState("software engineer");
  const [tab, setTab] = useState<"saved" | "discover">("saved");

  const savedQuery = useQuery({
    queryKey: ["jobs", "saved"],
    queryFn: () => jobsApi.list(),
  });

  const feedQuery = useQuery({
    queryKey: ["jobs", "feed", activeQuery],
    queryFn: () => jobsApi.feed(activeQuery),
    enabled: tab === "discover",
  });

  const saveMutation = useMutation({
    mutationFn: jobsApi.save,
    onSuccess: () => {
      toast.success("Job saved to your tracker");
      queryClient.invalidateQueries({ queryKey: ["jobs", "saved"] });
    },
    onError: () => toast.error("Failed to save job"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => jobsApi.update(id, { status }),
    onSuccess: () => {
      toast.success("Job status updated");
      queryClient.invalidateQueries({ queryKey: ["jobs", "saved"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: jobsApi.delete,
    onSuccess: () => {
      toast.success("Job removed");
      queryClient.invalidateQueries({ queryKey: ["jobs", "saved"] });
    },
  });

  const savedJobs: SavedJob[] = Array.isArray(savedQuery.data) ? savedQuery.data : [];
  const feedJobs: JobFeedItem[] = Array.isArray(feedQuery.data) ? feedQuery.data : [];

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-main tracking-tight flex items-center gap-2">
            <Compass className="w-5 h-5 text-primary" />
            Job Discovery & Saved Roles
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Discover remote software roles and track saved opportunities.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-bg-card border border-border p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setTab("saved")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === "saved" ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
            }`}
          >
            Saved ({savedJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("discover")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === "discover" ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
            }`}
          >
            Discover Feed
          </button>
        </div>
      </div>

      {tab === "discover" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveQuery(searchTerm.trim() || "software engineer");
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="Search roles (e.g., backend java, react, intern)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" className="h-9 text-xs gap-1.5 shrink-0">
              <Search className="w-3.5 h-3.5" />
              Search
            </Button>
          </form>

          {feedQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-text-muted">Loading live job feed...</div>
          ) : feedJobs.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-border text-xs text-text-muted">
              No feed results right now (live discovery requires internet access).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {feedJobs.map((job, idx) => (
                <div key={job.externalId || idx} className="p-4 rounded-xl bg-bg-card border border-border flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-text-main">{job.title}</div>
                    <div className="text-xs text-text-muted mt-0.5">
                      {job.company} • {job.location || "Remote"}
                    </div>
                    {job.salaryRange && (
                      <div className="text-[11px] text-emerald-500 font-medium mt-1">{job.salaryRange}</div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        saveMutation.mutate({
                          company: job.company,
                          title: job.title,
                          location: job.location,
                          jobType: job.jobType,
                          salaryRange: job.salaryRange,
                          applyUrl: job.applyUrl,
                          source: job.source || "REMOTIVE",
                          tags: job.tags,
                          status: "SAVED",
                        })
                      }
                      className="h-8 text-xs gap-1.5"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      Save
                    </Button>
                    {job.applyUrl && (
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        Apply <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "saved" && (
        <div className="space-y-2.5">
          {savedJobs.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-border text-xs text-text-muted">
              No saved jobs yet. Switch to "Discover Feed" to browse and save roles!
            </div>
          ) : (
            savedJobs.map((job) => (
              <div
                key={job.id}
                className="p-4 rounded-xl bg-bg-card border border-border flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-text-main">{job.title}</div>
                  <div className="text-xs text-text-muted mt-0.5">
                    {job.company} • {job.location || "Remote"} •{" "}
                    <span className="font-semibold text-primary">{job.status}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {job.status !== "APPLIED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMutation.mutate({ id: job.id, status: "APPLIED" })}
                      className="h-8 text-xs gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Applied
                    </Button>
                  )}
                  {job.applyUrl && (
                    <a
                      href={job.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open job link"
                      className="p-1.5 rounded-md hover:bg-bg-elevated text-text-muted"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label="Delete saved job"
                    onClick={() => deleteMutation.mutate(job.id)}
                    className="p-1.5 rounded-md hover:bg-danger/10 text-text-muted hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
