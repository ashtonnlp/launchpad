import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { Plus, FileText, Users, ArrowDownToLine, ArrowUpFromLine, Globe, ChevronDown, Zap, MonitorPlay } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import * as api from "../lib/api";
import type { ContentDrop, Environment } from "../lib/types";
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
  if (colors.length === 2)
    return `linear-gradient(to right, ${colors[0]} 25%, ${colors[1]} 75%)`;
  const stops = colors
    .map((c, i) => `${c} ${(i / (colors.length - 1)) * 100}%`)
    .join(", ");
  return `linear-gradient(to right, ${stops})`;
};

const envBadgeStyle = (status: "draft" | "active" | "inactive") => {
  if (status === "active")
    return {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200",
      dot: "bg-emerald-500",
      label: "Live",
    };
  if (status === "inactive")
    return {
      bg: "bg-gray-50",
      text: "text-gray-500",
      border: "border-gray-200",
      dot: "bg-gray-400",
      label: "Inactive",
    };
  return {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    dot: "bg-amber-500",
    label: "Draft",
  };
};

export function ContentDropList() {
  const { environments, loading: envLoading, selectedEnvId } = useEnvironments();
  const [drops, setDrops] = useState<ContentDrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPage, setFilterPage] = useState<string>("all");
  const [bulkModal, setBulkModal] = useState<{
    action: "publish" | "unpublish";
    envId: string;
    envName: string;
  } | null>(null);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkOverrideHideTarget, setBulkOverrideHideTarget] = useState<boolean | null>(null);
  const [bulkOverrideHideContent, setBulkOverrideHideContent] = useState<boolean | null>(null);
  const [showBulkMenu, setShowBulkMenu] = useState(false);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getContentDrops();
      setDrops(data);
    } catch (err) {
      console.error("Failed to fetch content drops:", err);
      toast.error("Failed to load content drops");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!envLoading) fetchData();
  }, [fetchData, envLoading]);

  // Unique page paths for filter
  const pageOptions = useMemo(() => {
    const pages = new Set<string>();
    drops.forEach((d) => {
      if (d.page_path) pages.add(d.page_path);
    });
    return Array.from(pages).sort();
  }, [drops]);

  // Filtered drops
  const filteredDrops = useMemo(() => {
    if (filterPage === "all") return drops;
    if (filterPage === "unassigned") return drops.filter((d) => !d.page_path);
    return drops.filter((d) => d.page_path === filterPage);
  }, [drops, filterPage]);

  const getEnvStatuses = (drop: ContentDrop) =>
    environments.map((env) => ({
      env,
      status: getEnvState(drop, env.id).status,
    }));

  // Bulk action helpers
  const openBulkModal = (action: "publish" | "unpublish") => {
    const envId = selectedEnvId || environments[0]?.id;
    const envName = environments.find((e) => e.id === envId)?.name || "—";
    if (!envId) return;
    // Pre-select all filtered drops
    const ids = new Set(filteredDrops.map((d) => d.id));
    setBulkSelectedIds(ids);
    setBulkOverrideHideTarget(null);
    setBulkOverrideHideContent(null);
    setBulkModal({ action, envId, envName });
  };

  const executeBulkAction = async () => {
    if (!bulkModal || bulkSelectedIds.size === 0) return;
    setBulkProcessing(true);
    try {
      const payload: Parameters<typeof api.bulkActionContentDrops>[0] = {
        ids: Array.from(bulkSelectedIds),
        action: bulkModal.action,
        target_env: bulkModal.envId,
      };
      if (bulkOverrideHideTarget !== null) payload.override_hide_target = bulkOverrideHideTarget;
      if (bulkOverrideHideContent !== null) payload.override_hide_content = bulkOverrideHideContent;
      const res = await api.bulkActionContentDrops(payload);
      const verb = bulkModal.action === "publish" ? "Published" : "Unpublished";
      toast.success(`${verb} ${res.count} content drop(s) on ${bulkModal.envName}`);
      setBulkModal(null);
      await fetchData();
    } catch (err) {
      console.error("Bulk action failed:", err);
      toast.error("Bulk action failed");
    } finally {
      setBulkProcessing(false);
    }
  };

  const toggleBulkId = (id: string) => {
    setBulkSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
              Content Drops
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Insert text blocks into your live site without code deployments
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {/* Bulk actions */}
            {filteredDrops.length > 0 && (
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowBulkMenu(!showBulkMenu)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-accent text-foreground rounded-xl text-sm font-semibold hover:bg-muted transition-colors"
                >
                  <Zap className="w-4 h-4" />
                  Bulk Action
                  <ChevronDown className="w-3.5 h-3.5" />
                </motion.button>
                {showBulkMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowBulkMenu(false)} />
                    <div className="absolute right-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-lg shadow-black/8 py-1.5 min-w-[200px]">
                      <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Filtered Drops ({filteredDrops.length})
                      </div>
                      <button
                        onClick={() => {
                          setShowBulkMenu(false);
                          openBulkModal("publish");
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Publish All
                      </button>
                      <button
                        onClick={() => {
                          setShowBulkMenu(false);
                          openBulkModal("unpublish");
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        Unpublish All
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/content-drops/visual-editor")}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0f172a] text-white rounded-xl text-sm font-semibold hover:bg-[#1e293b] transition-colors"
            >
              <MonitorPlay className="w-4 h-4" />
              Visual Editor
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/content-drops/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
            >
              <Plus className="w-4 h-4" />
              New Content Drop
            </motion.button>
          </div>
        </div>

        {/* Page filter bar */}
        {(pageOptions.length > 0 || drops.some((d) => !d.page_path)) && (
          <div className="mt-5 flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Globe className="w-3.5 h-3.5" />
              Filter by Page:
            </div>
            <div className="flex gap-1.5 flex-wrap">
              <button
                onClick={() => setFilterPage("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filterPage === "all"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-accent text-foreground hover:bg-muted"
                }`}
              >
                All ({drops.length})
              </button>
              {pageOptions.map((page) => {
                const count = drops.filter((d) => d.page_path === page).length;
                return (
                  <button
                    key={page}
                    onClick={() => setFilterPage(page)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all ${
                      filterPage === page
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-accent text-foreground hover:bg-muted"
                    }`}
                  >
                    {page} ({count})
                  </button>
                );
              })}
              {drops.some((d) => !d.page_path) && (
                <button
                  onClick={() => setFilterPage("unassigned")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    filterPage === "unassigned"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-accent text-foreground hover:bg-muted"
                  }`}
                >
                  All Pages ({drops.filter((d) => !d.page_path).length})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto px-8 pb-8">
        {filteredDrops.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="w-16 h-16 bg-card rounded-2xl flex items-center justify-center mb-4 shadow-sm border border-border">
              <FileText className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-base font-semibold text-foreground mb-1">
              {filterPage !== "all" ? "No drops on this page" : "No content drops yet"}
            </p>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              {filterPage !== "all"
                ? "Try a different page filter, or create a new content drop for this page."
                : "Create your first content drop to insert text blocks directly into your website — no code deployment needed."}
            </p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/content-drops/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 shadow-md shadow-primary/20"
            >
              <Plus className="w-4 h-4" />
              Create Content Drop
            </motion.button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDrops.map((drop, index) => {
              const envStatuses = getEnvStatuses(drop);
              const plainContent = drop.content
                .replace(/<[^>]*>/g, "")
                .slice(0, 120);
              return (
                <motion.div
                  key={drop.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                  onClick={() => navigate(`/content-drops/${drop.id}`)}
                  className="group bg-white relative rounded-[16px] shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)] hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden border border-[#e2e8f0]"
                >
                  {/* Gradient accent bar */}
                  <div
                    className="h-[6px] w-full"
                    style={{ background: getAccentGradient(envStatuses) }}
                  />
                  <div className="p-5">
                    {/* Header: icon + env pills */}
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="w-10 h-10 rounded-[16px] bg-[rgba(27,58,143,0.1)] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-[#1B3A8F]" />
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end flex-1">
                        {envStatuses.map(({ env, status }) => {
                          const s = envBadgeStyle(status);
                          return (
                            <span
                              key={env.id}
                              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-[10px] border whitespace-nowrap ${s.bg} ${s.text} ${s.border}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`}
                              />
                              {s.label} on {env.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-[15px] font-bold text-[#0f172a] mb-2 group-hover:text-[#1B3A8F] transition-colors line-clamp-2">
                      {drop.title}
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
                    {drop.target_attribute && (
                      <div className="mt-2.5">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-[10px] font-semibold text-primary">
                          <Users className="w-3 h-3" />
                          {getValueLabel(
                            drop.target_attribute.key,
                            drop.target_attribute.value
                          )}
                        </span>
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center gap-4 pt-3 mt-3 border-t border-[rgba(226,232,240,0.5)]">
                      {/* Page path badge */}
                      {drop.page_path && (
                        <>
                          <div className="flex items-center gap-1.5 text-[#64748b]">
                            <Globe className="w-3 h-3" />
                            <code className="text-[10px] font-mono truncate max-w-[100px]">
                              {drop.page_path}
                            </code>
                          </div>
                          <div className="w-px h-4 bg-[#e2e8f0]" />
                        </>
                      )}
                      <div className="flex items-center gap-1.5 text-[#64748b]">
                        {drop.placement === "above" ? (
                          <ArrowUpFromLine className="w-3 h-3" />
                        ) : (
                          <ArrowDownToLine className="w-3 h-3" />
                        )}
                        <span className="text-[10px] font-bold uppercase tracking-[0.5px]">
                          Insert{" "}
                          {drop.placement === "above" ? "Above" : "Below"}
                        </span>
                      </div>
                      <div className="w-px h-4 bg-[#e2e8f0]" />
                      <code className="text-[10px] font-mono text-[#64748b] truncate max-w-[160px]">
                        {drop.selector || "—"}
                      </code>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Add new card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: filteredDrops.length * 0.04 }}
              onClick={() => navigate("/content-drops/create")}
              className="bg-white/50 rounded-[16px] border-2 border-dashed border-[#e2e8f0] hover:border-primary/30 hover:bg-primary/[0.02] flex flex-col items-center justify-center min-h-[200px] cursor-pointer transition-all duration-200 group"
            >
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3 group-hover:bg-primary/10 transition-colors">
                <Plus className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <span className="text-sm font-semibold text-muted-foreground group-hover:text-primary transition-colors">
                New Content Drop
              </span>
            </motion.div>
          </div>
        )}
      </div>

      {/* Bulk Action Modal */}
      <AnimatePresence>
        {bulkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setBulkModal(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-2xl p-6 max-w-md w-full shadow-xl border border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-foreground mb-1">
                {bulkModal.action === "publish" ? "Publish" : "Unpublish"} Content Drops
              </h3>
              <p className="text-sm text-muted-foreground mb-1">
                {bulkModal.action === "publish"
                  ? `Publish the selected drops to ${bulkModal.envName}. They'll go live immediately.`
                  : `Unpublish the selected drops from ${bulkModal.envName}. Visitors will no longer see them.`}
              </p>

              {/* Environment picker */}
              {environments.length > 1 && (
                <div className="mt-3 mb-3">
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                    Environment
                  </label>
                  <div className="flex gap-1.5 flex-wrap">
                    {environments.map((env) => (
                      <button
                        key={env.id}
                        onClick={() =>
                          setBulkModal({ ...bulkModal, envId: env.id, envName: env.name })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          bulkModal.envId === env.id
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-accent text-foreground hover:bg-muted"
                        }`}
                      >
                        {env.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Drop checklist */}
              <div className="mt-3 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    Select Drops ({bulkSelectedIds.size} of {filteredDrops.length})
                  </label>
                  <button
                    onClick={() => {
                      if (bulkSelectedIds.size === filteredDrops.length) {
                        setBulkSelectedIds(new Set());
                      } else {
                        setBulkSelectedIds(new Set(filteredDrops.map((d) => d.id)));
                      }
                    }}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    {bulkSelectedIds.size === filteredDrops.length ? "Deselect All" : "Select All"}
                  </button>
                </div>
                <div className="max-h-[250px] overflow-y-auto space-y-1 border border-border rounded-xl p-2">
                  {filteredDrops.map((drop) => {
                    const isSelected = bulkSelectedIds.has(drop.id);
                    const envStatus = getEnvState(drop, bulkModal.envId).status;
                    const statusBadge = envBadgeStyle(envStatus);
                    return (
                      <label
                        key={drop.id}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                          isSelected ? "bg-primary/5" : "hover:bg-accent/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleBulkId(drop.id)}
                          className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {drop.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {drop.page_path && (
                              <code className="text-[10px] font-mono text-muted-foreground">
                                {drop.page_path}
                              </code>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                            >
                              <span className={`w-1 h-1 rounded-full ${statusBadge.dot}`} />
                              {statusBadge.label}
                            </span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Visibility overrides — publish only */}
              {bulkModal.action === "publish" && (
                <div className="mb-4 space-y-3">
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    Visibility Overrides
                  </label>
                  <p className="text-[11px] text-muted-foreground -mt-1.5">
                    Override hide settings for all selected drops. "Per Drop" uses each drop's own setting.
                  </p>

                  {/* Hide Target Element */}
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-1.5">Hide Target Element</p>
                    <div className="flex gap-1.5">
                      {([
                        { value: null, label: "Per Drop" },
                        { value: true, label: "All Hidden" },
                        { value: false, label: "All Visible" },
                      ] as { value: boolean | null; label: string }[]).map((opt) => (
                        <button
                          key={String(opt.value)}
                          onClick={() => setBulkOverrideHideTarget(opt.value)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            bulkOverrideHideTarget === opt.value
                              ? opt.value === true
                                ? "bg-amber-500 text-white shadow-sm"
                                : opt.value === false
                                ? "bg-emerald-500 text-white shadow-sm"
                                : "bg-primary text-primary-foreground shadow-sm"
                              : "bg-accent text-foreground hover:bg-muted"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Hide Added Content */}
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-1.5">Hide Added Content</p>
                    <div className="flex gap-1.5">
                      {([
                        { value: null, label: "Per Drop" },
                        { value: true, label: "All Hidden" },
                        { value: false, label: "All Visible" },
                      ] as { value: boolean | null; label: string }[]).map((opt) => (
                        <button
                          key={String(opt.value)}
                          onClick={() => setBulkOverrideHideContent(opt.value)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            bulkOverrideHideContent === opt.value
                              ? opt.value === true
                                ? "bg-amber-500 text-white shadow-sm"
                                : opt.value === false
                                ? "bg-emerald-500 text-white shadow-sm"
                                : "bg-primary text-primary-foreground shadow-sm"
                              : "bg-accent text-foreground hover:bg-muted"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 justify-end">
                <button
                  onClick={() => setBulkModal(null)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={executeBulkAction}
                  disabled={bulkProcessing || bulkSelectedIds.size === 0}
                  className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all disabled:opacity-50 ${
                    bulkModal.action === "publish"
                      ? "text-primary-foreground bg-primary hover:opacity-90 shadow-md shadow-primary/20"
                      : "text-white bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {bulkProcessing
                    ? "Processing..."
                    : `${bulkModal.action === "publish" ? "Publish" : "Unpublish"} ${bulkSelectedIds.size} Drop${bulkSelectedIds.size !== 1 ? "s" : ""}`}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}