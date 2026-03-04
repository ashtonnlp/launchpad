import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import {
  Plus,
  Search,
  Megaphone,
  MessageSquare,
  Sparkles,
  Hash,
  Users,
  ChevronDown,
} from "lucide-react";
import { motion } from "motion/react";
import type { Announcement, Environment } from "../lib/types";
import * as api from "../lib/api";
import { useEnvironments } from "../hooks/useEnvironments";
import { getEnvState, hasUnpublishedChanges } from "../lib/env-helpers";
import { toast } from "sonner";
import { getAttributeLabel, getValueLabel } from "./TargetingSection";

const statusColor = (status: "draft" | "active" | "inactive") => {
  if (status === "active") return "#00bc7d";
  if (status === "inactive") return "#94a3b8";
  return "#fe9a00";
};

const getAccentGradient = (
  envStatuses: { status: "draft" | "active" | "inactive" }[]
) => {
  if (envStatuses.length === 0) return "#1B3A8F";
  if (envStatuses.length === 1) return statusColor(envStatuses[0].status);
  const colors = envStatuses.map((e) => statusColor(e.status));
  // For 2 envs: smooth blend from ~30% to ~70% for a gentle transition
  if (colors.length === 2) {
    return `linear-gradient(to right, ${colors[0]} 25%, ${colors[1]} 75%)`;
  }
  // For 3+: distribute evenly with generous overlap
  const stops = colors
    .map((c, i) => {
      const pct = (i / (colors.length - 1)) * 100;
      return `${c} ${pct}%`;
    })
    .join(", ");
  return `linear-gradient(to right, ${stops})`;
};

const typeConfig: Record<
  string,
  { icon: typeof Megaphone }
> = {
  banner: {
    icon: Megaphone,
  },
  modal: {
    icon: MessageSquare,
  },
};

export function AnnouncementsList() {
  const {
    environments,
    loading: envLoading,
  } = useEnvironments();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annStats, setAnnStats] = useState<Record<string, { total_views: number; unique_visitors: number }>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const navigate = useNavigate();

  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const [data, statsData] = await Promise.all([
        api.getAnnouncements(),
        api.getAnnouncementStats(),
      ]);
      setAnnouncements(data);
      const statsMap: Record<string, { total_views: number; unique_visitors: number }> = {};
      for (const s of statsData) {
        statsMap[s.announcement_id] = { total_views: s.total_views, unique_visitors: s.unique_visitors };
      }
      setAnnStats(statsMap);
    } catch (err) {
      console.error("Failed to fetch announcements:", err);
      toast.error("Failed to fetch broadcasts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!envLoading) {
      fetchAnnouncements();
    }
  }, [fetchAnnouncements, envLoading]);

  // ── Helpers ──

  const getEnvStatuses = (ann: Announcement): { env: Environment; status: "draft" | "active" | "inactive" }[] => {
    return environments.map((env) => ({
      env,
      status: getEnvState(ann, env.id).status,
    }));
  };

  const envBadgeStyle = (status: "draft" | "active" | "inactive") => {
    if (status === "active") return { bg: "bg-[#ecfdf5]", text: "text-[#007a55]", border: "border-[#a4f4cf]", dot: "bg-[#00bc7d]", label: "Live" };
    if (status === "inactive") return { bg: "bg-gray-100", text: "text-gray-500", border: "border-gray-200", dot: "bg-gray-400", label: "Inactive" };
    return { bg: "bg-[#fffbeb]", text: "text-[#bb4d00]", border: "border-[#fee685]", dot: "bg-[#fe9a00]", label: "Draft" };
  };

  const filtered = announcements.filter((a) => {
    if (filterStatus !== "all") {
      const matchesAnyEnv = environments.some(
        (env) => getEnvState(a, env.id).status === filterStatus
      );
      if (!matchesAnyEnv) return false;
    }
    if (filterType !== "all" && a.type !== filterType) return false;
    if (
      searchQuery &&
      !a.title.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return false;
    return true;
  });

  if (envLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-8 pt-8 pb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              Broadcasts
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create, manage, and publish broadcasts across your environments
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/broadcasts/create")}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
          >
            <Plus className="w-4 h-4" />
            New Broadcast
          </motion.button>
        </div>
      </div>

      {/* Filters */}
      <div className="px-8 pb-5 flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search broadcasts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-card rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 placeholder:text-muted-foreground transition-all"
          />
        </div>
        {/* Status filter dropdown */}
        <div className="relative">
          <button
            onClick={() => { setShowStatusDropdown(!showStatusDropdown); setShowTypeDropdown(false); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm bg-card rounded-xl border border-border text-foreground cursor-pointer font-medium hover:bg-accent transition-colors"
          >
            {{ all: "All Status", active: "Live", draft: "Draft", inactive: "Inactive" }[filterStatus]}
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          {showStatusDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowStatusDropdown(false)} />
              <div className="absolute left-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-lg shadow-black/8 py-1.5 min-w-[160px]">
                {([
                  { value: "all", label: "All Status" },
                  { value: "active", label: "Live" },
                  { value: "draft", label: "Draft" },
                  { value: "inactive", label: "Inactive" },
                ]).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => { setFilterStatus(opt.value); setShowStatusDropdown(false); }}
                    className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                      filterStatus === opt.value
                        ? "bg-accent text-accent-foreground font-semibold"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Type filter dropdown */}
        <div className="relative">
          <button
            onClick={() => { setShowTypeDropdown(!showTypeDropdown); setShowStatusDropdown(false); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm bg-card rounded-xl border border-border text-foreground cursor-pointer font-medium hover:bg-accent transition-colors"
          >
            {{ all: "All Types", banner: "Banner", modal: "Modal" }[filterType]}
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          {showTypeDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowTypeDropdown(false)} />
              <div className="absolute left-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-lg shadow-black/8 py-1.5 min-w-[160px]">
                {([
                  { value: "all", label: "All Types" },
                  { value: "banner", label: "Banner" },
                  { value: "modal", label: "Modal" },
                ]).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => { setFilterType(opt.value); setShowTypeDropdown(false); }}
                    className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                      filterType === opt.value
                        ? "bg-accent text-accent-foreground font-semibold"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-8 pb-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-sm text-muted-foreground">
              Loading broadcasts...
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="w-16 h-16 bg-card rounded-2xl flex items-center justify-center mb-4 shadow-sm border border-border">
              <Sparkles className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-base font-semibold text-foreground mb-1">
              {announcements.length === 0
                ? "Launch your first broadcast"
                : "No results found"}
            </p>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              {announcements.length === 0
                ? "Create banners and modals to engage your website visitors"
                : "Try adjusting your search or filters"}
            </p>
            {announcements.length === 0 && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate("/broadcasts/create")}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 shadow-md shadow-primary/20"
              >
                <Plus className="w-4 h-4" />
                Create Broadcast
              </motion.button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((ann, index) => {
              const config = typeConfig[ann.type] || typeConfig.banner;
              const TypeIcon = config.icon;
              const envStatuses = getEnvStatuses(ann);

              const plainContent = ann.content.replace(/<[^>]*>/g, "").trim();
              const stats = annStats[ann.id];

              return (
                <motion.div
                  key={ann.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                  onClick={() => navigate(`/broadcasts/edit/${ann.id}`)}
                  className="group bg-white relative rounded-[16px] shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)] hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden border border-[#e2e8f0]"
                >
                  {/* Gradient accent bar based on env statuses */}
                  <div
                    className="h-[6px] w-full"
                    style={{ background: getAccentGradient(envStatuses) }}
                  />

                  <div className="p-5">
                    {/* Header: icon + env status pills */}
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="w-10 h-10 rounded-[16px] bg-[rgba(27,58,143,0.1)] flex items-center justify-center shrink-0">
                        <TypeIcon className="w-5 h-5 text-[#1B3A8F]" />
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end flex-1">
                        {envStatuses.map(({ env, status }) => {
                          const s = envBadgeStyle(status);
                          const unpub = status === "active" && hasUnpublishedChanges(ann, env.id);
                          return (
                            <span
                              key={env.id}
                              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-[10px] border whitespace-nowrap ${s.bg} ${s.text} ${s.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot} ${unpub ? "animate-pulse" : ""}`} />
                              {s.label} on {env.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-[15px] font-bold text-[#0f172a] mb-2 group-hover:text-[#1B3A8F] transition-colors line-clamp-2">
                      {ann.title}
                    </h3>

                    {/* Content preview */}
                    {plainContent ? (
                      <p className="text-xs text-[#64748b] leading-relaxed line-clamp-2">
                        {plainContent}
                      </p>
                    ) : (
                      <p className="text-xs text-[#64748b]/50 italic">
                        No content yet
                      </p>
                    )}

                    {/* Targeting badge */}
                    {ann.target_attribute && (
                      <div className="mt-2.5">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-[10px] font-semibold text-primary">
                          <Users className="w-3 h-3" />
                          {getValueLabel(ann.target_attribute.key, ann.target_attribute.value)}
                        </span>
                      </div>
                    )}

                    {/* Stats footer */}
                    <div className="flex items-center gap-4 pt-3 mt-3 border-t border-[rgba(226,232,240,0.5)]">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-[#64748b]">
                          <Hash className="w-3 h-3" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.5px]">Total</span>
                        </div>
                        <span className="text-sm font-bold text-[#0f172a] tabular-nums">
                          {(stats?.total_views || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="w-px h-4 bg-[#e2e8f0]" />
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-[#64748b]">
                          <Users className="w-3 h-3" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.5px]">Unique</span>
                        </div>
                        <span className="text-sm font-bold text-[#0f172a] tabular-nums">
                          {(stats?.unique_visitors || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}