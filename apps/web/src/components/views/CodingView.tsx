import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { codingApi, type CodingSubmission } from "@/lib/api/codingApi";
import { Code2, Plus, RefreshCw, Trash2, CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function CodingView() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [topic, setTopic] = useState("Arrays");
  const [platform, setPlatform] = useState("LEETCODE");
  const [problemUrl, setProblemUrl] = useState("");
  const [leetcodeUser, setLeetcodeUser] = useState("");
  const [githubUser, setGithubUser] = useState("");
  const [showSyncPanel, setShowSyncPanel] = useState(false);

  const problemsQuery = useQuery({
    queryKey: ["coding", "problems"],
    queryFn: codingApi.listProblems,
  });

  const statsQuery = useQuery({
    queryKey: ["coding", "stats"],
    queryFn: codingApi.getStats,
  });

  const addMutation = useMutation({
    mutationFn: codingApi.createProblem,
    onSuccess: () => {
      setTitle("");
      setProblemUrl("");
      toast.success("Coding problem logged");
      queryClient.invalidateQueries({ queryKey: ["coding"] });
    },
    onError: () => toast.error("Failed to log problem"),
  });

  const deleteMutation = useMutation({
    mutationFn: codingApi.deleteProblem,
    onSuccess: () => {
      toast.success("Problem removed");
      queryClient.invalidateQueries({ queryKey: ["coding"] });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (leetcodeUser || githubUser) {
        await codingApi.updateProfile({ leetcodeUsername: leetcodeUser, githubUsername: githubUser, dailyTarget: 2 });
      }
      return codingApi.syncExternal({ leetcodeUsername: leetcodeUser, githubUsername: githubUser });
    },
    onSuccess: (res) => {
      toast.success(`Synced: ${res.leetcodeRecentCount} LeetCode recent, ${res.githubEventsToday} GitHub today`);
      queryClient.invalidateQueries({ queryKey: ["coding"] });
    },
    onError: () => toast.error("Sync failed"),
  });

  const stats = statsQuery.data && typeof statsQuery.data === "object" ? statsQuery.data : undefined;
  const problems: CodingSubmission[] = Array.isArray(problemsQuery.data) ? problemsQuery.data : [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addMutation.mutate({
      problemTitle: title.trim(),
      difficulty,
      topic: topic.trim() || "General",
      platform,
      problemUrl: problemUrl.trim() || undefined,
      status: "SOLVED",
    });
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-main tracking-tight flex items-center gap-2">
            <Code2 className="w-5 h-5 text-primary" />
            Coding Tracker
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Track DSA problems, difficulty breakdown, and LeetCode / GitHub activity.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowSyncPanel((v) => !v)}
          className="text-xs gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync Profiles
        </Button>
      </div>

      {/* Stats Grid: 2 cols mobile, 4 cols desktop */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-bg-card border border-border">
          <div className="text-[11px] text-text-muted font-medium">Total Solved</div>
          <div className="text-2xl font-bold text-text-main mt-1 tabular-nums">{stats?.totalSolved ?? 0}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-bg-card border border-border">
          <div className="text-[11px] text-emerald-500 font-medium">Easy</div>
          <div className="text-2xl font-bold text-text-main mt-1 tabular-nums">{stats?.easyCount ?? 0}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-bg-card border border-border">
          <div className="text-[11px] text-amber-500 font-medium">Medium</div>
          <div className="text-2xl font-bold text-text-main mt-1 tabular-nums">{stats?.mediumCount ?? 0}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-bg-card border border-border">
          <div className="text-[11px] text-rose-500 font-medium">Hard</div>
          <div className="text-2xl font-bold text-text-main mt-1 tabular-nums">{stats?.hardCount ?? 0}</div>
        </div>
      </div>

      {showSyncPanel && (
        <div className="p-4 rounded-xl bg-bg-card border border-border space-y-3">
          <div className="text-xs font-semibold text-text-main">External Coding Profiles</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              placeholder="LeetCode username"
              value={leetcodeUser}
              onChange={(e) => setLeetcodeUser(e.target.value)}
              className="h-9 text-xs"
            />
            <Input
              placeholder="GitHub username"
              value={githubUser}
              onChange={(e) => setGithubUser(e.target.value)}
              className="h-9 text-xs"
            />
            <Button
              size="sm"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="h-9 text-xs"
            >
              {syncMutation.isPending ? "Syncing..." : "Save & Sync Now"}
            </Button>
          </div>
        </div>
      )}

      {/* Quick Log Form */}
      <form onSubmit={handleAdd} className="p-4 rounded-xl bg-bg-card border border-border space-y-3">
        <div className="text-xs font-semibold text-text-main">Log Solved Problem</div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <Input
            placeholder="Problem title (e.g., Two Sum)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="sm:col-span-4 h-9 text-xs"
          />
          <select
            aria-label="Platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="sm:col-span-2 h-9 px-2.5 rounded-md bg-bg-elevated border border-border text-xs text-text-main"
          >
            <option value="LEETCODE">LeetCode</option>
            <option value="CODEFORCES">Codeforces</option>
            <option value="GFG">GeeksforGeeks</option>
            <option value="OTHER">Other</option>
          </select>
          <select
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="sm:col-span-2 h-9 px-2.5 rounded-md bg-bg-elevated border border-border text-xs text-text-main"
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
          <Input
            placeholder="Topic (e.g., DP, Graphs)"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="sm:col-span-2 h-9 text-xs"
          />
          <Button type="submit" size="sm" disabled={addMutation.isPending} className="sm:col-span-2 h-9 text-xs gap-1">
            <Plus className="w-3.5 h-3.5" />
            Log
          </Button>
        </div>
      </form>

      {/* Problems List */}
      <div className="space-y-2">
        {problems.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-border text-xs text-text-muted">
            No problems logged yet. Add your first solved problem above!
          </div>
        ) : (
          problems.map((p) => (
            <div
              key={p.id}
              className="p-3.5 rounded-xl bg-bg-card border border-border flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-sm font-semibold text-text-main truncate">{p.problemTitle}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-bg-elevated text-text-muted">
                    {p.difficulty}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">
                    {p.topic}
                  </span>
                </div>
                <div className="text-[11px] text-text-dim mt-1">{p.platform}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {p.problemUrl && (
                  <a
                    href={p.problemUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open problem link"
                    className="p-1.5 rounded-md hover:bg-bg-elevated text-text-muted"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Delete problem"
                  onClick={() => deleteMutation.mutate(p.id)}
                  className="p-1.5 rounded-md hover:bg-danger/10 text-text-muted hover:text-danger cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
