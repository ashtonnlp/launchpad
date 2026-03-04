import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Plus, LifeBuoy, Search, Users } from "lucide-react";
import { motion } from "motion/react";
import type { SupportHub } from "../lib/types";
import * as api from "../lib/api";
import { useEnvironments } from "../hooks/useEnvironments";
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

const statusLabel: Record<string, string> = {
  active: "Live",
  draft: "Draft",
  inactive: "Inactive",
};

export function SupportHubList() {
  const { environments, loading: envLoading } = useEnvironments();
  const navigate = useNavigate();
  const [hubs, setHubs] = useState<SupportHub[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadHubs();
  }, []);

  async function loadHubs() {
    try {
      setLoading(true);
      const data = await api.getSupportHubs();
      setHubs(data);
    } catch (err: any) {
      console.error("Failed to load support docks:", err);
      toast.error("Failed to load support docks");
    } finally {
      setLoading(false);
    }
  }

  const filteredHubs = hubs.filter((h) =>
    h.title.toLowerCase().includes(search.toLowerCase())
  );

  async function handleCreate() {
    try {
      const hub = await api.createSupportHub({
        title: "Support Dock",
        welcome_message: "Welcome! How can we help you today?",
      });
      navigate(`/support-hub/${hub.id}`);
    } catch (err: any) {
      console.error("Failed to create support dock:", err);
      toast.error("Failed to create support dock");
    }
  }

  if (loading || envLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-8"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Support Dock
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create a help widget for your website visitors
          </p>
        </div>
        <button
          onClick={handleCreate}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          New Dock
        </button>
      </div>

      {/* Search */}
      {hubs.length > 0 && (
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search docks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
          />
        </div>
      )}

      {/* Empty State */}
      {hubs.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20"
        >
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-5">
            <LifeBuoy className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-2">
            No Support Dock yet
          </h3>
          <p className="text-sm text-muted-foreground mb-6 text-center max-w-sm">
            Create a support dock to give your website visitors quick access to
            helpful information, links, and contact details.
          </p>
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-md shadow-primary/20 hover:shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            Create Support Dock
          </button>
        </motion.div>
      ) : (
        /* Card Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredHubs.map((hub, i) => {
            const envStatuses = environments.map((env) =>
              getEnvState(hub, env.id)
            );

            return (
              <motion.div
                key={hub.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
                onClick={() => navigate(`/support-hub/${hub.id}`)}
                className="group bg-card rounded-2xl border border-border overflow-hidden cursor-pointer hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20 transition-all duration-300"
              >
                {/* Accent bar */}
                <div
                  className="h-1.5"
                  style={{ background: getAccentGradient(envStatuses) }}
                />
                <div className="p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: hub.accent_color + "18" }}
                    >
                      <LifeBuoy
                        className="w-5 h-5"
                        style={{ color: hub.accent_color }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-foreground truncate group-hover:text-primary transition-colors">
                        {hub.title}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {hub.sections.length} section
                        {hub.sections.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>

                  {/* Env status pills */}
                  <div className="flex gap-1.5 mt-4 flex-wrap">
                    {environments.map((env) => {
                      const state = getEnvState(hub, env.id);
                      return (
                        <span
                          key={env.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: statusColor(state.status) + "18",
                            color: statusColor(state.status),
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: statusColor(state.status),
                            }}
                          />
                          {env.name}: {statusLabel[state.status]}
                        </span>
                      );
                    })}
                    {/* Targeting badge */}
                    {hub.target_attribute && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-[10px] font-semibold text-primary">
                        <Users className="w-3 h-3" />
                        {getValueLabel(hub.target_attribute.key, hub.target_attribute.value)}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}