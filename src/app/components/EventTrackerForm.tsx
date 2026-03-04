import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Trash2,
  RotateCcw,
  Hash,
  Users,
  Info,
  ChevronDown,
  AlertTriangle,
  Copy,
  TrendingUp,
  BarChart3,
  Calendar,
  Download,
  RefreshCw,
  MousePointerClick,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, subDays, parseISO, eachDayOfInterval } from "date-fns";
import { useEnvironments } from "../hooks/useEnvironments";
import { getEnvState } from "../lib/env-helpers";
import * as api from "../lib/api";
import type { EventTracker, TrackerStats, TargetAttribute } from "../lib/types";
import { toast } from "sonner";
import { TargetingSection } from "./TargetingSection";

const SELECTOR_EXAMPLES = [
  { label: "By class", example: ".signup-btn", description: 'Elements with class "signup-btn"' },
  { label: "By ID", example: "#hero-cta", description: 'Element with id "hero-cta"' },
  { label: "By tag + class", example: "button.primary", description: 'Buttons with class "primary"' },
  { label: "By attribute", example: '[data-action="subscribe"]', description: 'Elements with data-action="subscribe"' },
  { label: "By nesting", example: ".navbar a.login", description: "Login links inside navbar" },
];

export function EventTrackerForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedEnvId, selectedEnv, environments, loading: envLoading } = useEnvironments();
  const isEditing = !!id;

  const [tracker, setTracker] = useState<EventTracker | null>(null);
  const [stats, setStats] = useState<TrackerStats>({ tracker_id: "", total: 0, unique: 0 });
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState<{
    targetEnvId: string;
    targetEnvName: string;
    isProd: boolean;
  } | null>(null);
  const [showPublishMenu, setShowPublishMenu] = useState(false);
  const [publishTargetEnvId, setPublishTargetEnvId] = useState<string | null>(null);
  const [showUnpublishConfirm, setShowUnpublishConfirm] = useState<{
    targetEnvId: string;
    targetEnvName: string;
  } | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [activeTab, setActiveTab] = useState<"edit" | "analytics">("edit");

  const [formName, setFormName] = useState("");
  const [formSelector, setFormSelector] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formTargetAttribute, setFormTargetAttribute] = useState<TargetAttribute | null>(null);

  // Analytics state
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsRefreshing, setAnalyticsRefreshing] = useState(false);
  const [startDate, setStartDate] = useState(
    format(subDays(new Date(), 29), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [activePreset, setActivePreset] = useState<number>(30);

  const fetchTracker = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [trackersData, statsData] = await Promise.all([
        api.getTrackers(),
        api.getTrackerStats(),
      ]);
      const found = trackersData.find((t: EventTracker) => t.id === id);
      if (found) {
        setTracker(found);
        setFormName(found.name);
        setFormSelector(found.selector);
        setFormDescription(found.description || "");
        setFormTargetAttribute(found.target_attribute || null);
        const trackerStats = statsData.find((s: TrackerStats) => s.tracker_id === id);
        if (trackerStats) setStats(trackerStats);
      } else {
        toast.error("Tracker not found");
        navigate("/trackers");
      }
    } catch (err) {
      console.error("Failed to fetch tracker:", err);
      toast.error("Failed to load tracker");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    if (!envLoading) fetchTracker();
  }, [fetchTracker, envLoading]);

  const validate = () => {
    if (!formName.trim()) {
      toast.error("Name is required");
      return false;
    }
    if (!formSelector.trim()) {
      toast.error("CSS selector is required");
      return false;
    }
    try {
      document.querySelector(formSelector.trim());
    } catch {
      toast.error("Invalid CSS selector. Please check the syntax.");
      return false;
    }
    return true;
  };

  // Save Draft = save without changing env_states
  const handleSaveDraft = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        selector: formSelector.trim(),
        description: formDescription.trim(),
        target_attribute: formTargetAttribute || null,
        _action: "save_draft",
      };
      if (isEditing && id) {
        await api.updateTracker(id, payload);
        toast.success(isLiveOnSelectedEnv ? "Changes saved. The live version is unchanged." : "Draft saved");
      } else {
        await api.createTracker(payload);
        toast.success("Tracker saved as draft");
      }
      navigate("/trackers");
    } catch (err) {
      console.error("Failed to save tracker:", err);
      toast.error("Failed to save tracker");
    } finally {
      setSaving(false);
    }
  };

  // Publish = save AND activate on target environment
  const initiatePublish = (envId: string) => {
    if (!validate()) return;
    const env = environments.find((e) => e.id === envId);
    if (!env) return;
    const isProd = env.name.toLowerCase().includes("prod");
    setShowPublishConfirm({ targetEnvId: envId, targetEnvName: env.name, isProd });
  };

  const executePublish = async (envId: string, envName: string) => {
    setSaving(true);
    setShowPublishConfirm(null);
    try {
      const payload = {
        name: formName.trim(),
        selector: formSelector.trim(),
        description: formDescription.trim(),
        target_attribute: formTargetAttribute || null,
        _action: "publish",
        _target_env: envId,
      };
      if (isEditing && id) {
        await api.updateTracker(id, payload);
      } else {
        await api.createTracker(payload);
      }
      toast.success(`Published to ${envName}!`);
      navigate("/trackers");
    } catch (err) {
      console.error("Failed to publish tracker:", err);
      toast.error("Failed to publish tracker");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    try {
      await api.deleteTracker(id);
      toast.success("Tracker deleted");
      navigate("/trackers");
    } catch (err) {
      console.error("Failed to delete tracker:", err);
      toast.error("Failed to delete tracker");
    }
  };

  const handleResetStats = async () => {
    if (!id) return;
    try {
      await api.resetTrackerStats(id);
      setStats({ tracker_id: id, total: 0, unique: 0 });
      setAnalytics(null);
      toast.success("Stats reset successfully");
      setShowResetConfirm(false);
    } catch (err) {
      console.error("Failed to reset stats:", err);
      toast.error("Failed to reset stats");
    }
  };

  // Unpublish = set env status to inactive
  const executeUnpublish = async (envId: string, envName: string) => {
    if (!id) return;
    setSaving(true);
    setShowUnpublishConfirm(null);
    try {
      await api.updateTracker(id, {
        _action: "set_env_status",
        _target_env: envId,
        status: "inactive",
      });
      toast.success(`Unpublished from ${envName}`);
      // Refresh tracker data to get updated env_states
      await fetchTracker();
    } catch (err) {
      console.error("Failed to unpublish tracker:", err);
      toast.error("Failed to unpublish tracker");
    } finally {
      setSaving(false);
    }
  };

  // Derive display state — same pattern as AnnouncementForm
  const displayEnvId = publishTargetEnvId || selectedEnvId;
  const displayEnv = environments.find((e) => e.id === displayEnvId) || selectedEnv;
  const displayEnvState = displayEnvId && tracker
    ? getEnvState(tracker, displayEnvId)
    : null;
  const displayEnvStatus = displayEnvState?.status || "draft";

  const envState = selectedEnvId && tracker
    ? getEnvState(tracker, selectedEnvId)
    : null;
  const currentEnvStatus = envState?.status || "draft";
  const isLiveOnSelectedEnv = currentEnvStatus === "active";

  const isLiveAnywhere = tracker
    ? Object.values(tracker.env_states || {}).some((s) => s.status === "active")
    : false;

  const draftButtonLabel = isLiveAnywhere
    ? "Save Changes"
    : isEditing
    ? "Save"
    : "Save Draft";

  if (envLoading || loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header — matches AnnouncementForm exactly */}
      <div className="px-8 py-5 flex items-center justify-between border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/trackers")}
            className="p-2 rounded-xl hover:bg-accent transition-colors text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-foreground tracking-tight">
              {isEditing ? "Edit Tracker" : "New Tracker"}
            </h1>
            {isEditing && (
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {environments.map((env) => {
                  const status = tracker ? getEnvState(tracker, env.id).status : "draft";
                  const style =
                    status === "active"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : status === "inactive"
                      ? "bg-gray-100 text-gray-500 border-gray-200"
                      : "bg-amber-50 text-amber-700 border-amber-200";
                  const dotColor =
                    status === "active" ? "bg-emerald-500" : status === "inactive" ? "bg-gray-400" : "bg-amber-500";
                  const label = status === "active" ? "Live" : status === "draft" ? "Draft" : "Inactive";
                  return (
                    <span
                      key={env.id}
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${style}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      {label} on {env.name}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {/* Save Draft / Save button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSaveDraft}
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors disabled:opacity-50"
          >
            {draftButtonLabel}
          </motion.button>

          {/* Publish split button — matches AnnouncementForm */}
          <div className="relative">
            <div className="flex">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  const targetId = publishTargetEnvId || selectedEnvId;
                  if (targetId) initiatePublish(targetId);
                }}
                disabled={saving}
                className="px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-l-xl hover:opacity-90 transition-opacity disabled:opacity-50 shadow-md shadow-primary/20"
              >
                Publish to {environments.find(e => e.id === (publishTargetEnvId || selectedEnvId))?.name || "..."}
              </motion.button>
              {environments.length > 1 && (
                <button
                  onClick={() => setShowPublishMenu(!showPublishMenu)}
                  disabled={saving}
                  className="px-2.5 py-2 text-primary-foreground bg-primary rounded-r-xl border-l border-primary-foreground/20 hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {showPublishMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowPublishMenu(false)}
                />
                <div className="absolute right-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-lg shadow-black/8 py-1.5 min-w-[220px]">
                  <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Publish to environment
                  </div>
                  {environments.map((env) => {
                    const isSelected = env.id === (publishTargetEnvId || selectedEnvId);
                    const envStatus = tracker ? getEnvState(tracker, env.id).status : "draft";
                    return (
                      <button
                        key={env.id}
                        onClick={() => {
                          setPublishTargetEnvId(env.id);
                          setShowPublishMenu(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                          isSelected
                            ? "bg-accent text-accent-foreground font-semibold"
                            : "text-foreground hover:bg-accent"
                        }`}
                      >
                        <div
                          className={`w-2 h-2 rounded-full ${
                            env.name.toLowerCase().includes("prod")
                              ? "bg-primary"
                              : env.name.toLowerCase().includes("test") ||
                                env.name.toLowerCase().includes("stag")
                              ? "bg-amber-500"
                              : "bg-blue-500"
                          }`}
                        />
                        <span className="flex-1 text-left">{env.name}</span>
                        {envStatus === "active" && (
                          <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                            Live
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Unpublish section — only show if tracker is active on any environment */}
                  {isEditing && environments.some((env) => tracker && getEnvState(tracker, env.id).status === "active") && (
                    <>
                      <div className="my-1.5 border-t border-border" />
                      <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Unpublish from
                      </div>
                      {environments
                        .filter((env) => tracker && getEnvState(tracker, env.id).status === "active")
                        .map((env) => (
                          <button
                            key={`unpublish-${env.id}`}
                            onClick={() => {
                              setShowPublishMenu(false);
                              setShowUnpublishConfirm({ targetEnvId: env.id, targetEnvName: env.name });
                            }}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <span className="flex-1 text-left">{env.name}</span>
                          </button>
                        ))}
                    </>
                  )}

                  {/* Manage section */}
                  {isEditing && (
                    <>
                      <div className="my-1.5 border-t border-border" />
                      <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Manage
                      </div>
                      <button
                        onClick={async () => {
                          setShowPublishMenu(false);
                          if (!id) return;
                          try {
                            await api.duplicateTracker(id);
                            toast.success("Tracker duplicated");
                            navigate("/trackers");
                          } catch {
                            toast.error("Failed to duplicate");
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="flex-1 text-left">Duplicate</span>
                      </button>
                      <button
                        onClick={() => { setShowPublishMenu(false); setShowResetConfirm(true); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="flex-1 text-left">Reset Stats</span>
                      </button>
                      <button
                        onClick={() => { setShowPublishMenu(false); setShowDeleteConfirm(true); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="flex-1 text-left">Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs — edit mode only */}
      {isEditing && (
        <div className="px-8 border-b border-border bg-card">
          <div className="flex items-center gap-1">
            {([
              { key: "edit" as const, label: "Edit" },
              { key: "analytics" as const, label: "Analytics" },
            ]).map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  if (tab.key === "analytics" && !analytics && id) {
                    setAnalyticsLoading(true);
                    api.getTrackerAnalytics(id, startDate, endDate)
                      .then((data: any) => setAnalytics(data))
                      .catch(() => toast.error("Failed to load analytics"))
                      .finally(() => setAnalyticsLoading(false));
                  }
                }}
                className={`px-4 py-3 text-sm font-semibold transition-colors relative ${
                  activeTab === tab.key
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
                {activeTab === tab.key && (
                  <motion.div
                    layoutId="tracker-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      {activeTab === "edit" ? (
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          <div className="max-w-xl space-y-6">
            {/* Tracker Details Form */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="space-y-6"
            >
              {/* Event Name */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Event Name
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Signup Button Click"
                  className="w-full px-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all"
                />
                <p className="text-xs text-primary/70 mt-1.5">
                  For your reference only — not shown to visitors
                </p>
              </div>

              {/* CSS Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-foreground">
                    CSS Selector
                  </label>
                  <button
                    onClick={() => setShowHelp(!showHelp)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" />
                    Selector Help
                  </button>
                </div>
                <input
                  type="text"
                  value={formSelector}
                  onChange={(e) => setFormSelector(e.target.value)}
                  placeholder='.signup-btn or #hero-cta'
                  className="w-full px-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground font-mono transition-all"
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  Clicks on the element matching this selector will be tracked.
                </p>

                {/* Inline selector help */}
                <AnimatePresence>
                  {showHelp && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-accent/50 rounded-xl p-4 mt-3 border border-border/50">
                        <p className="text-xs text-muted-foreground mb-3">
                          CSS selectors identify elements on your website. Right-click any element in your browser, choose "Inspect", and look at its classes or IDs.
                        </p>
                        <div className="space-y-2">
                          {SELECTOR_EXAMPLES.map((ex) => (
                            <div key={ex.example} className="flex items-center gap-3 text-xs">
                              <span className="text-muted-foreground w-24 shrink-0 font-semibold">{ex.label}</span>
                              <code className="bg-card px-2 py-0.5 rounded-md font-mono text-foreground border border-border text-[11px]">
                                {ex.example}
                              </code>
                              <span className="text-muted-foreground">{ex.description}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Description{" "}
                  <span className="text-muted-foreground font-normal text-xs">(optional)</span>
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="What does this button/link do? Add context for your team."
                  rows={3}
                  className="w-full px-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all resize-none"
                />
              </div>

              {/* Audience Targeting */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Target Audience
                </label>
                <p className="text-xs text-muted-foreground mb-2.5">
                  Restrict this tracker to a specific user group, or leave as "Everyone."
                </p>
                <TargetingSection
                  value={formTargetAttribute}
                  onChange={setFormTargetAttribute}
                />
              </div>
            </motion.div>


          </div>
        </div>
      </div>
      ) : (
      <div className="flex-1 overflow-auto p-8">
        <div className="max-w-5xl mx-auto">
          {/* Date Range Controls */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <div className="flex items-center gap-2">
              {([{ label: "7 days", days: 7 }, { label: "14 days", days: 14 }, { label: "30 days", days: 30 }, { label: "90 days", days: 90 }] as const).map((p) => (
                <button key={p.days} onClick={() => {
                  setActivePreset(p.days);
                  const ns = format(subDays(new Date(), p.days - 1), "yyyy-MM-dd");
                  const ne = format(new Date(), "yyyy-MM-dd");
                  setStartDate(ns); setEndDate(ne);
                  if (id) { setAnalyticsRefreshing(true); api.getTrackerAnalytics(id, ns, ne).then((d: any) => setAnalytics(d)).catch(() => toast.error("Failed to load analytics")).finally(() => setAnalyticsRefreshing(false)); }
                }} className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all ${activePreset === p.days ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" : "bg-card text-muted-foreground hover:text-foreground border border-border hover:bg-accent"}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 bg-card rounded-xl px-3.5 py-2 border border-border">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setActivePreset(0); }} className="text-xs bg-transparent text-foreground border-none focus:outline-none w-[100px]" />
                <span className="text-xs text-muted-foreground">to</span>
                <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setActivePreset(0); }} className="text-xs bg-transparent text-foreground border-none focus:outline-none w-[100px]" />
              </div>
              <button onClick={() => { if (!id) return; setAnalyticsRefreshing(true); api.getTrackerAnalytics(id, startDate, endDate).then((d: any) => setAnalytics(d)).catch(() => toast.error("Failed")).finally(() => setAnalyticsRefreshing(false)); }} disabled={analyticsRefreshing} className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent border border-border bg-card transition-colors disabled:opacity-50" title="Refresh">
                <RefreshCw className={`w-4 h-4 ${analyticsRefreshing ? "animate-spin" : ""}`} />
              </button>
              <button onClick={() => {
                if (!analytics) return;
                const cd = (() => { try { return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => { const k = format(day, "yyyy-MM-dd"); const dd = analytics.days?.[k]; return { date: k, total: dd?.total || 0, unique: dd?.unique || 0 }; }); } catch { return []; } })();
                const rows = [["Date","Total Clicks","Unique Clickers"], ...cd.map((d: any) => [d.date, d.total, d.unique])];
                const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
                const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `tracker-analytics-${formName.replace(/\s+/g, "-").toLowerCase()}.csv`; a.click(); URL.revokeObjectURL(url); toast.success("CSV exported");
              }} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-card text-foreground rounded-xl border border-border hover:bg-accent transition-colors">
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          </div>

          {analyticsLoading ? (
            <div className="flex items-center justify-center py-20"><div className="text-sm text-muted-foreground">Loading analytics...</div></div>
          ) : analytics ? (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                {[
                  { icon: MousePointerClick, iconColor: "text-blue-500", iconBg: "bg-blue-50", label: "Total Clicks", value: (analytics.summary?.total_clicks || 0).toLocaleString(), sub: "all click events" },
                  { icon: Users, iconColor: "text-emerald-500", iconBg: "bg-emerald-50", label: "Unique Clickers", value: (analytics.summary?.unique_clickers || 0).toLocaleString(), sub: "distinct visitors" },
                  { icon: TrendingUp, iconColor: "text-amber-500", iconBg: "bg-amber-50", label: "Avg / Day", value: (analytics.summary?.days_count > 0 ? Math.round(analytics.summary.total_clicks / analytics.summary.days_count) : 0).toLocaleString(), sub: "clicks per active day" },
                  { icon: BarChart3, iconColor: "text-purple-500", iconBg: "bg-purple-50", label: "Active Days", value: (analytics.summary?.days_count || 0).toString(), sub: "days with clicks" },
                ].map((card, i) => (
                  <motion.div key={card.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="p-5 bg-card border border-border rounded-2xl shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <div className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center`}><card.icon className={`w-4 h-4 ${card.iconColor}`} /></div>
                      <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{card.label}</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground tracking-tight">{card.value}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">{card.sub}</p>
                  </motion.div>
                ))}
              </div>

              {/* Chart */}
              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                <div className="mb-5">
                  <h3 className="text-sm font-bold text-foreground">Clicks Over Time</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{format(parseISO(startDate), "MMM d, yyyy")} - {format(parseISO(endDate), "MMM d, yyyy")}</p>
                </div>
                {(() => {
                  let chartData: any[] = [];
                  try { chartData = eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => { const k = format(day, "yyyy-MM-dd"); const dd = analytics.days?.[k]; return { date: k, label: format(day, "MMM d"), total: dd?.total || 0, unique: dd?.unique || 0 }; }); } catch {}
                  if (chartData.some((d) => d.total > 0 || d.unique > 0)) {
                    return (
                      <div className="h-[320px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                            <defs>
                              <linearGradient id="tcgf" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1B3A8F" stopOpacity={0.15}/><stop offset="95%" stopColor="#1B3A8F" stopOpacity={0}/></linearGradient>
                              <linearGradient id="tugf" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} interval="preserveStartEnd" />
                            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                            <Tooltip contentStyle={{ background: "white", border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }} labelStyle={{ fontWeight: 700, marginBottom: 4, color: "#0f172a" }} />
                            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }} />
                            <Area type="monotone" dataKey="total" name="Total Clicks" stroke="#1B3A8F" strokeWidth={2} fill="url(#tcgf)" />
                            <Area type="monotone" dataKey="unique" name="Unique Clickers" stroke="#10b981" strokeWidth={2} fill="url(#tugf)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    );
                  }
                  return (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-14 h-14 bg-accent rounded-2xl flex items-center justify-center mb-4"><BarChart3 className="w-6 h-6 text-muted-foreground" /></div>
                      <p className="text-sm font-semibold text-foreground mb-1">No data yet</p>
                      <p className="text-xs text-muted-foreground max-w-xs">Analytics will appear here once your tracker records click events.</p>
                    </div>
                  );
                })()}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center py-20"><div className="text-sm text-muted-foreground">No analytics data available</div></div>
          )}
        </div>
      </div>
      )}

      {/* Publish Confirmation Modal */}
      <AnimatePresence>
        {showPublishConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setShowPublishConfirm(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <h3 className="text-[15px] font-bold text-foreground mb-2">
                Publish to {showPublishConfirm.targetEnvName}
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                This will activate the tracker on{" "}
                <strong>{showPublishConfirm.targetEnvName}</strong>
                {showPublishConfirm.isProd && (
                  <span className="text-amber-600 font-semibold">
                    {" "}(production environment)
                  </span>
                )}
                . It will immediately start tracking clicks.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setShowPublishConfirm(null)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() =>
                    executePublish(
                      showPublishConfirm.targetEnvId,
                      showPublishConfirm.targetEnvName
                    )
                  }
                  className="px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
                >
                  Publish
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setShowDeleteConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-[15px] font-bold text-foreground">Delete Tracker</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure? All collected click data for <strong>"{formName}"</strong> will be permanently lost.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 text-sm font-semibold text-white bg-destructive rounded-xl hover:opacity-90 transition-opacity"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset Stats Confirmation Modal */}
      <AnimatePresence>
        {showResetConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setShowResetConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <h3 className="text-[15px] font-bold text-foreground">Reset Stats</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Reset all click data for <strong>"{formName}"</strong>? Total and unique counts will be set to zero. This cannot be undone.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResetStats}
                  className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 rounded-xl hover:opacity-90 transition-opacity"
                >
                  Reset Stats
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Unpublish Confirmation Modal */}
      <AnimatePresence>
        {showUnpublishConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setShowUnpublishConfirm(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-[15px] font-bold text-foreground">
                  Unpublish from {showUnpublishConfirm.targetEnvName}
                </h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                This will deactivate the tracker on{" "}
                <strong>{showUnpublishConfirm.targetEnvName}</strong>. It will
                immediately stop tracking clicks on that environment. Your
                configuration and stats will be preserved.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setShowUnpublishConfirm(null)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() =>
                    executeUnpublish(
                      showUnpublishConfirm.targetEnvId,
                      showUnpublishConfirm.targetEnvName
                    )
                  }
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  Unpublish
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}