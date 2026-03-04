import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import {
  Plus,
  MousePointerClick,
  Hash,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import * as api from "../lib/api";
import type { EventTracker, TrackerStats, Environment } from "../lib/types";
import { getEnvState } from "../lib/env-helpers";
import { toast } from "sonner";
import { getValueLabel } from "./TargetingSection";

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
  if (colors.length === 2) {
    return `linear-gradient(to right, ${colors[0]} 25%, ${colors[1]} 75%)`;
  }
  const stops = colors
    .map((c, i) => {
      const pct = (i / (colors.length - 1)) * 100;
      return `${c} ${pct}%`;
    })
    .join(", ");
  return `linear-gradient(to right, ${stops})`;
};

export function EventTrackers() {
  const { environments, loading: envLoading } = useEnvironments();
  const [trackers, setTrackers] = useState<EventTracker[]>([]);
  const [stats, setStats] = useState<TrackerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [trackersData, statsData] = await Promise.all([
        api.getTrackers(),
        api.getTrackerStats(),
      ]);
      setTrackers(trackersData);
      setStats(statsData);
    } catch (err) {
      console.error("Failed to fetch trackers:", err);
      toast.error("Failed to load trackers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!envLoading) fetchData();
  }, [fetchData, envLoading]);

  const getStatsForTracker = (trackerId: string) =>
    stats.find((s) => s.tracker_id === trackerId) || {
      total: 0,
      unique: 0,
    };

  /** Derive per-environment statuses for a tracker */
  const getEnvStatuses = (tracker: EventTracker): { env: Environment; status: "draft" | "active" | "inactive" }[] => {
    return environments.map((env) => ({
      env,
      status: getEnvState(tracker, env.id).status,
    }));
  };

  /** Best overall status for accent bar / icon color */
  const getOverallStatus = (tracker: EventTracker): "active" | "draft" | "inactive" => {
    if (!tracker.env_states) return "draft";
    const statuses = Object.values(tracker.env_states).map((s) => s.status);
    if (statuses.includes("active")) return "active";
    if (statuses.includes("inactive")) return "inactive";
    return "draft";
  };

  if (loading || envLoading) {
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
              Tracking
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track clicks on any element without touching your code
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/trackers/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
            >
              <Plus className="w-4 h-4" />
              New Tracker
            </motion.button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-8 pb-8">
        {/* Cards Grid */}
        {trackers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="w-16 h-16 bg-card rounded-2xl flex items-center justify-center mb-4 shadow-sm border border-border">
              <MousePointerClick className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-base font-semibold text-foreground mb-1">
              No trackers yet
            </p>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              Create your first tracker to start monitoring clicks on your website elements.
            </p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/trackers/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 shadow-md shadow-primary/20"
            >
              <Plus className="w-4 h-4" />
              Create First Tracker
            </motion.button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
            {trackers.map((tracker, index) => {
              const trackerStats = getStatsForTracker(tracker.id);
              const envStatuses = getEnvStatuses(tracker);

              return (
                <motion.div
                  key={tracker.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                  onClick={() => navigate(`/trackers/${tracker.id}`)}
                  className="group bg-white relative rounded-[16px] shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)] hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden border border-[#e2e8f0]"
                >
                  {/* Gradient accent bar based on env statuses */}
                  <div
                    className="h-[6px] w-full"
                    style={{ background: getAccentGradient(envStatuses) }}
                  />

                  <div className="pt-5 px-5 pb-3.5">
                    {/* Header: icon + env status pills */}
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="w-10 h-10 rounded-[16px] bg-[rgba(27,58,143,0.1)] flex items-center justify-center shrink-0">
                        <MousePointerClick className="w-5 h-5 text-[#1B3A8F]" />
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end flex-1">
                        {envStatuses.map(({ env, status }) => {
                          const s = envBadgeStyle(status);
                          return (
                            <span
                              key={env.id}
                              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-[10px] border whitespace-nowrap ${s.bg} ${s.text} ${s.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />
                              {s.label} on {env.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-[15px] font-bold text-[#0f172a] mb-2 group-hover:text-[#1B3A8F] transition-colors line-clamp-2">
                      {tracker.name}
                    </h3>

                    {/* Description */}
                    {tracker.description ? (
                      <p className="text-xs text-[#64748b] leading-relaxed line-clamp-2">
                        {tracker.description}
                      </p>
                    ) : (
                      <p className="text-xs text-[#64748b]/50 italic">
                        No description
                      </p>
                    )}

                    {/* Targeting badge */}
                    {tracker.target_attribute && (
                      <div className="mt-2.5">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-[10px] font-semibold text-primary">
                          <Users className="w-3 h-3" />
                          {getValueLabel(tracker.target_attribute.key, tracker.target_attribute.value)}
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
                          {trackerStats.total.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-px h-4 bg-[#e2e8f0]" />
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-[#64748b]">
                          <Users className="w-3 h-3" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.5px]">Unique</span>
                        </div>
                        <span className="text-sm font-bold text-[#0f172a] tabular-nums">
                          {trackerStats.unique.toLocaleString()}
                        </span>
                      </div>
                      <span className="ml-auto text-[9px] font-medium text-[#94a3b8] uppercase tracking-wide">all time</span>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* "Add new" card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: trackers.length * 0.04 }}
              onClick={() => navigate("/trackers/create")}
              className="group border-2 border-dashed border-border/60 rounded-2xl flex flex-col items-center justify-center py-12 cursor-pointer hover:border-primary/40 hover:bg-primary/3 transition-all duration-200 min-h-[220px]"
            >
              <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center mb-3 group-hover:bg-primary/10 transition-colors">
                <Plus className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <span className="text-sm font-semibold text-muted-foreground group-hover:text-primary transition-colors">
                New Tracker
              </span>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Per-environment badge styles */
const envBadgeStyle = (status: "draft" | "active" | "inactive") => {
  if (status === "active") return { bg: "bg-[#ecfdf5]", text: "text-[#007a55]", border: "border-[#a4f4cf]", dot: "bg-[#00bc7d]", label: "Live" };
  if (status === "inactive") return { bg: "bg-gray-100", text: "text-gray-500", border: "border-gray-200", dot: "bg-gray-400", label: "Inactive" };
  return { bg: "bg-[#fffbeb]", text: "text-[#bb4d00]", border: "border-[#fee685]", dot: "bg-[#fe9a00]", label: "Draft" };
};