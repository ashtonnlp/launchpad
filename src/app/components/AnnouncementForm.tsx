import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  X,
  Info,
  RotateCcw,
  ChevronDown,
  AlertTriangle,
  Trash2,
  Copy,
  Eye,
  Users,
  TrendingUp,
  BarChart3,
  Calendar,
  Download,
  RefreshCw,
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
import * as api from "../lib/api";
import { useEnvironments } from "../hooks/useEnvironments";
import { AnnouncementPreview } from "./AnnouncementPreview";
import { RichTextEditor } from "./RichTextEditor";
import { getEnvState, hasUnpublishedChanges as computeHasUnpublished } from "../lib/env-helpers";
import type { Announcement } from "../lib/types";
import { toast } from "sonner";
import { CustomSelect } from "./CustomSelect";
import { TargetingSection } from "./TargetingSection";
import type { TargetAttribute } from "../lib/types";

interface FormData {
  title: string;
  type: "banner" | "modal";
  content: string;
  cta_text: string;
  cta_url: string;
  bg_color: string;
  text_color: string;
  position: "top" | "bottom";
  max_width: string;
  display_frequency: "once" | "once_per_session" | "every_visit";
  target_pages: string[];
  starts_at: string;
  ends_at: string;
  target_attribute: TargetAttribute | null;
}

const defaultForm: FormData = {
  title: "",
  type: "banner",
  content: "",
  cta_text: "",
  cta_url: "",
  bg_color: "#4f46e5",
  text_color: "#ffffff",
  position: "top",
  max_width: "480",
  display_frequency: "once",
  target_pages: [],
  starts_at: "",
  ends_at: "",
  target_attribute: null,
};

export function AnnouncementForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { selectedEnvId, selectedEnv, environments } = useEnvironments();
  const [form, setForm] = useState<FormData>(defaultForm);
  const [targetPageInput, setTargetPageInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingAnn, setLoadingAnn] = useState(false);

  const [loadedAnn, setLoadedAnn] = useState<Announcement | null>(null);

  const [publishModal, setPublishModal] = useState<{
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
  const [activeTab, setActiveTab] = useState<"edit" | "analytics">("edit");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Analytics state
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsRefreshing, setAnalyticsRefreshing] = useState(false);
  const [startDate, setStartDate] = useState(
    format(subDays(new Date(), 29), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [activePreset, setActivePreset] = useState<number>(30);

  useEffect(() => {
    if (isEditing && id) {
      setLoadingAnn(true);
      api
        .getAnnouncement(id)
        .then((ann) => {
          setForm({
            title: ann.title || "",
            type: ann.type || "banner",
            content: ann.content || "",
            cta_text: ann.cta_text || "",
            cta_url: ann.cta_url || "",
            bg_color: ann.bg_color || "#4f46e5",
            text_color: ann.text_color || "#ffffff",
            position: ann.position || "top",
            max_width: ann.max_width || "480",
            display_frequency: ann.display_frequency || "once",
            target_pages: ann.target_pages || [],
            starts_at: ann.starts_at ? ann.starts_at.substring(0, 16) : "",
            ends_at: ann.ends_at ? ann.ends_at.substring(0, 16) : "",
            target_attribute: ann.target_attribute || null,
          });
          setLoadedAnn(ann);
        })
        .catch((err) => {
          console.error(err);
          toast.error("Failed to load broadcast");
        })
        .finally(() => setLoadingAnn(false));
    }
  }, [id, isEditing]);

  const updateField = (field: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const addTargetPage = () => {
    const path = targetPageInput.trim();
    if (path && !form.target_pages.includes(path)) {
      updateField("target_pages", [...form.target_pages, path]);
    }
    setTargetPageInput("");
  };

  const removeTargetPage = (path: string) => {
    updateField(
      "target_pages",
      form.target_pages.filter((p) => p !== path)
    );
  };

  const buildPayload = () => ({
    ...form,
    cta_text: form.cta_text || null,
    cta_url: form.cta_url || null,
    starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
    ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    target_attribute: form.target_attribute || null,
  });

  const validate = () => {
    if (!form.title.trim()) {
      toast.error("Title is required");
      return false;
    }
    const plainText = form.content.replace(/<[^>]*>/g, "").trim();
    if (!plainText) {
      toast.error("Content is required");
      return false;
    }
    return true;
  };

  const handleSaveDraft = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload();
      if (isEditing && id) {
        await api.updateAnnouncement(id, { ...payload, _action: "save_draft" });
        toast.success(isLiveOnSelectedEnv ? "Changes saved. The live version is unchanged." : "Draft saved");
      } else {
        await api.createAnnouncement(payload);
        toast.success("Draft saved");
      }
      navigate("/broadcasts");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const initiatePublish = (envId: string) => {
    if (!validate()) return;
    const env = environments.find((e) => e.id === envId);
    if (!env) return;
    const isProd = env.name.toLowerCase().includes("prod");
    setPublishModal({ targetEnvId: envId, targetEnvName: env.name, isProd });
  };

  const executePublish = async (envId: string, envName: string) => {
    setSaving(true);
    setPublishModal(null);
    try {
      const payload = buildPayload();
      if (isEditing && id) {
        await api.updateAnnouncement(id, {
          ...payload,
          _action: "publish",
          _target_env: envId,
        });
      } else {
        await api.createAnnouncement({
          ...payload,
          _action: "publish",
          _target_env: envId,
        });
      }
      toast.success(`Published to ${envName}!`);
      navigate("/broadcasts");
    } catch (err) {
      console.error(err);
      toast.error("Failed to publish");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardChanges = async () => {
    if (!id || !selectedEnvId) return;
    setSaving(true);
    try {
      await api.updateAnnouncement(id, {
        _action: "discard_changes",
        _target_env: selectedEnvId,
      });
      toast.success(`Reverted to ${selectedEnv?.name || "live"} version`);
      const ann = await api.getAnnouncement(id);
      setForm({
        title: ann.title || "",
        type: ann.type || "banner",
        content: ann.content || "",
        cta_text: ann.cta_text || "",
        cta_url: ann.cta_url || "",
        bg_color: ann.bg_color || "#4f46e5",
        text_color: ann.text_color || "#ffffff",
        position: ann.position || "top",
        max_width: ann.max_width || "480",
        display_frequency: ann.display_frequency || "once",
        target_pages: ann.target_pages || [],
        starts_at: ann.starts_at ? ann.starts_at.substring(0, 16) : "",
        ends_at: ann.ends_at ? ann.ends_at.substring(0, 16) : "",
        target_attribute: ann.target_attribute || null,
      });
      setLoadedAnn(ann);
    } catch (err) {
      console.error(err);
      toast.error("Failed to discard changes");
    } finally {
      setSaving(false);
    }
  };

  // Unpublish = set env status to inactive
  const executeUnpublish = async (envId: string, envName: string) => {
    if (!id) return;
    setSaving(true);
    setShowUnpublishConfirm(null);
    try {
      await api.updateAnnouncement(id, {
        _action: "set_env_status",
        _env_statuses: { [envId]: "inactive" },
      });
      toast.success(`Unpublished from ${envName}`);
      // Refresh announcement data
      const ann = await api.getAnnouncement(id);
      setLoadedAnn(ann);
    } catch (err) {
      console.error(err);
      toast.error("Failed to unpublish");
    } finally {
      setSaving(false);
    }
  };

  const envState = selectedEnvId && loadedAnn
    ? getEnvState(loadedAnn, selectedEnvId)
    : null;
  const currentEnvStatus = envState?.status || "draft";
  const isLiveOnSelectedEnv = currentEnvStatus === "active";
  const unpublishedOnSelectedEnv = selectedEnvId && loadedAnn
    ? computeHasUnpublished(loadedAnn, selectedEnvId)
    : false;

  const isLiveAnywhere = loadedAnn
    ? Object.values(loadedAnn.env_states || {}).some(
        (s) => s.status === "active"
      )
    : false;

  const draftButtonLabel = isLiveAnywhere
    ? "Save Changes"
    : isEditing
    ? "Save"
    : "Save Draft";

  // The env shown in the header badge — follows the publish target when changed
  const displayEnvId = publishTargetEnvId || selectedEnvId;
  const displayEnv = environments.find((e) => e.id === displayEnvId) || selectedEnv;
  const displayEnvState = displayEnvId && loadedAnn
    ? getEnvState(loadedAnn, displayEnvId)
    : null;
  const displayEnvStatus = displayEnvState?.status || "draft";

  if (loadingAnn) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-8 py-5 flex items-center justify-between border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/broadcasts")}
            className="p-2 rounded-xl hover:bg-accent transition-colors text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-foreground tracking-tight">
              {isEditing ? "Edit Broadcast" : "New Broadcast"}
            </h1>
            {isEditing && (
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {environments.map((env) => {
                  const status = loadedAnn ? getEnvState(loadedAnn, env.id).status : "draft";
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
          {isLiveOnSelectedEnv && unpublishedOnSelectedEnv && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleDiscardChanges}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors disabled:opacity-50"
              title={`Revert to the version currently live on ${selectedEnv?.name || "this environment"}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Discard
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSaveDraft}
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors disabled:opacity-50"
          >
            {draftButtonLabel}
          </motion.button>

          {/* Publish button */}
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
                    const isActive = env.id === (publishTargetEnvId || selectedEnvId);
                    const envStatus = loadedAnn ? getEnvState(loadedAnn, env.id).status : "draft";
                    return (
                      <button
                        key={env.id}
                        onClick={() => {
                          setPublishTargetEnvId(env.id);
                          setShowPublishMenu(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                          isActive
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

                  {/* Unpublish section */}
                  {isEditing && environments.some((env) => loadedAnn && getEnvState(loadedAnn, env.id).status === "active") && (
                    <>
                      <div className="my-1.5 border-t border-border" />
                      <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Unpublish from
                      </div>
                      {environments
                        .filter((env) => loadedAnn && getEnvState(loadedAnn, env.id).status === "active")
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
                            await api.duplicateAnnouncement(id);
                            toast.success("Broadcast duplicated");
                            navigate("/broadcasts");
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
                        onClick={() => {
                          setShowPublishMenu(false);
                          setShowDeleteConfirm(true);
                        }}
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

      {/* Unpublished changes banner */}
      {isEditing && isLiveOnSelectedEnv && unpublishedOnSelectedEnv && activeTab === "edit" && (
        <div className="px-8 pt-4">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 px-5 py-3.5 rounded-xl text-xs leading-relaxed bg-amber-50 border border-amber-200 text-amber-800"
          >
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
            <span>
              <strong>
                This broadcast has unpublished changes on{" "}
                {selectedEnv?.name}.
              </strong>{" "}
              The live version is unchanged. Click{" "}
              <strong>Publish to {selectedEnv?.name}</strong> to push your
              edits live, or <strong>Discard</strong> to revert.
            </span>
          </motion.div>
        </div>
      )}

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
                    api.getAnnouncementAnalytics(id, startDate, endDate)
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
                    layoutId="ann-tab-indicator"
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
        <div className="flex h-full">
          {/* Form */}
          <div className="flex-1 p-8 overflow-auto">
            <div className="max-w-2xl space-y-0">

              {/* ─── Section: Basics ─── */}
              <div className="pb-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">Basics</h2>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Internal Title
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      For your reference only — not shown to visitors
                    </p>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      placeholder="e.g., Holiday Sale Banner"
                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Display Type
                      </label>
                      <div className="flex gap-2">
                        {(["banner", "modal"] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => updateField("type", t)}
                            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold border-2 transition-all capitalize ${
                              form.type === t
                                ? "border-primary bg-primary/5 text-primary"
                                : "border-border bg-card text-muted-foreground hover:bg-accent hover:border-border"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    {form.type === "banner" ? (
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          Position
                        </label>
                        <div className="flex gap-2">
                          {(["top", "bottom"] as const).map((p) => (
                            <button
                              key={p}
                              onClick={() => updateField("position", p)}
                              className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold border-2 transition-all capitalize ${
                                form.position === p
                                  ? "border-primary bg-primary/5 text-primary"
                                  : "border-border bg-card text-muted-foreground hover:bg-accent"
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          Modal Width
                        </label>
                        <CustomSelect
                          value={form.max_width}
                          options={[
                            { value: "360", label: "Small (360px)" },
                            { value: "480", label: "Medium (480px)" },
                            { value: "600", label: "Large (600px)" },
                            { value: "720", label: "XL (720px)" },
                          ]}
                          onChange={(v) => updateField("max_width", v)}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Content ─── */}
              <div className="py-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">Content</h2>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Message
                    </label>
                    <RichTextEditor
                      content={form.content}
                      onChange={(html) => updateField("content", html)}
                      placeholder="The message shown to your website visitors..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Button Text
                      </label>
                      <input
                        type="text"
                        value={form.cta_text}
                        onChange={(e) => updateField("cta_text", e.target.value)}
                        placeholder="e.g., Learn More"
                        className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Button Link
                      </label>
                      <input
                        type="url"
                        value={form.cta_url}
                        onChange={(e) => updateField("cta_url", e.target.value)}
                        placeholder="https://..."
                        className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Appearance ─── */}
              <div className="py-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">Appearance</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Background
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        value={form.bg_color}
                        onChange={(e) => updateField("bg_color", e.target.value)}
                        className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0 shrink-0"
                      />
                      <input
                        type="text"
                        value={form.bg_color}
                        onChange={(e) => updateField("bg_color", e.target.value)}
                        className="flex-1 px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 font-mono transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Text Color
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        value={form.text_color}
                        onChange={(e) =>
                          updateField("text_color", e.target.value)
                        }
                        className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0 shrink-0"
                      />
                      <input
                        type="text"
                        value={form.text_color}
                        onChange={(e) =>
                          updateField("text_color", e.target.value)
                        }
                        className="flex-1 px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 font-mono transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Targeting & Schedule ─── */}
              <div className="pt-7 pb-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">Targeting & Schedule</h2>
                <div className="space-y-5">
                  {/* Audience Targeting */}
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Target Audience
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2.5">
                      Restrict this broadcast to a specific user group, or leave as "Everyone" to show to all visitors.
                    </p>
                    <TargetingSection
                      value={form.target_attribute}
                      onChange={(attr) => updateField("target_attribute", attr)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Display Frequency
                    </label>
                    <CustomSelect
                      value={form.display_frequency}
                      options={[
                        { value: "once", label: "Once per browser — visitor sees it once, never again" },
                        { value: "once_per_session", label: "Once per session — resets when the tab closes" },
                        { value: "every_visit", label: "Every page load — shows every time" },
                      ]}
                      onChange={(v) => updateField("display_frequency", v)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Target Pages
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      Leave empty to show on all pages, or add specific paths.
                    </p>
                    <div className="flex gap-2.5 mb-2.5">
                      <input
                        type="text"
                        value={targetPageInput}
                        onChange={(e) => setTargetPageInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addTargetPage();
                          }
                        }}
                        placeholder="/pricing, /about, etc."
                        className="flex-1 px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                      />
                      <button
                        onClick={addTargetPage}
                        className="px-4 py-2.5 text-sm font-semibold bg-accent text-foreground rounded-xl hover:bg-muted transition-colors"
                      >
                        Add
                      </button>
                    </div>
                    {form.target_pages.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {form.target_pages.map((page) => (
                          <span
                            key={page}
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-accent rounded-lg text-xs font-medium text-foreground"
                          >
                            {page}
                            <button
                              onClick={() => removeTargetPage(page)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Starts At
                      </label>
                      <input
                        type="datetime-local"
                        value={form.starts_at}
                        onChange={(e) => updateField("starts_at", e.target.value)}
                        className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Ends At
                      </label>
                      <input
                        type="datetime-local"
                        value={form.ends_at}
                        onChange={(e) => updateField("ends_at", e.target.value)}
                        className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Live Preview */}
          <div className="w-[380px] shrink-0 p-6 overflow-auto border-l border-border bg-accent/30">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-foreground">
                Live Preview
              </h3>
            </div>
            <AnnouncementPreview
              type={form.type}
              content={form.content}
              cta_text={form.cta_text || null}
              cta_url={form.cta_url || null}
              bg_color={form.bg_color}
              text_color={form.text_color}
              position={form.position}
              max_width={form.max_width}
            />
          </div>
        </div>
      </div>
      ) : (
        /* Analytics Tab */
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
                    if (id) { setAnalyticsRefreshing(true); api.getAnnouncementAnalytics(id, ns, ne).then((d: any) => setAnalytics(d)).catch(() => toast.error("Failed to load analytics")).finally(() => setAnalyticsRefreshing(false)); }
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
                <button onClick={() => { if (!id) return; setAnalyticsRefreshing(true); api.getAnnouncementAnalytics(id, startDate, endDate).then((d: any) => setAnalytics(d)).catch(() => toast.error("Failed")).finally(() => setAnalyticsRefreshing(false)); }} disabled={analyticsRefreshing} className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent border border-border bg-card transition-colors disabled:opacity-50" title="Refresh">
                  <RefreshCw className={`w-4 h-4 ${analyticsRefreshing ? "animate-spin" : ""}`} />
                </button>
                <button onClick={() => {
                  if (!analytics) return;
                  const cd = (() => { try { return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => { const k = format(day, "yyyy-MM-dd"); const dd = analytics.days?.[k]; return { date: k, total: dd?.total || 0, unique: dd?.unique || 0 }; }); } catch { return []; } })();
                  const rows = [["Date","Total Views","Unique Visitors"], ...cd.map((d: any) => [d.date, d.total, d.unique])];
                  const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
                  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `analytics-${form.title.replace(/\s+/g, "-").toLowerCase()}.csv`; a.click(); URL.revokeObjectURL(url); toast.success("CSV exported");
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
                    { icon: Eye, iconColor: "text-blue-500", iconBg: "bg-blue-50", label: "Total Views", value: (analytics.summary?.total_views || 0).toLocaleString(), sub: "all impressions" },
                    { icon: Users, iconColor: "text-emerald-500", iconBg: "bg-emerald-50", label: "Unique Visitors", value: (analytics.summary?.unique_visitors || 0).toLocaleString(), sub: "distinct visitors" },
                    { icon: TrendingUp, iconColor: "text-amber-500", iconBg: "bg-amber-50", label: "Avg / Day", value: (analytics.summary?.days_count > 0 ? Math.round(analytics.summary.total_views / analytics.summary.days_count) : 0).toLocaleString(), sub: "views per active day" },
                    { icon: BarChart3, iconColor: "text-purple-500", iconBg: "bg-purple-50", label: "Active Days", value: (analytics.summary?.days_count || 0).toString(), sub: "days with views" },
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
                    <h3 className="text-sm font-bold text-foreground">Views Over Time</h3>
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
                                <linearGradient id="tgf" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1B3A8F" stopOpacity={0.15}/><stop offset="95%" stopColor="#1B3A8F" stopOpacity={0}/></linearGradient>
                                <linearGradient id="ugf" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} interval="preserveStartEnd" />
                              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                              <Tooltip contentStyle={{ background: "white", border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }} labelStyle={{ fontWeight: 700, marginBottom: 4, color: "#0f172a" }} />
                              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }} />
                              <Area type="monotone" dataKey="total" name="Total Views" stroke="#1B3A8F" strokeWidth={2} fill="url(#tgf)" />
                              <Area type="monotone" dataKey="unique" name="Unique Visitors" stroke="#10b981" strokeWidth={2} fill="url(#ugf)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      );
                    }
                    return (
                      <div className="flex flex-col items-center justify-center py-16 text-center">
                        <div className="w-14 h-14 bg-accent rounded-2xl flex items-center justify-center mb-4"><BarChart3 className="w-6 h-6 text-muted-foreground" /></div>
                        <p className="text-sm font-semibold text-foreground mb-1">No data yet</p>
                        <p className="text-xs text-muted-foreground max-w-xs">Analytics will appear here once your announcement receives impressions.</p>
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

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: "spring", duration: 0.4, bounce: 0.15 }} className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-600" /></div>
                <h3 className="text-[15px] font-bold text-foreground">Delete Broadcast</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">Are you sure? This will remove <strong>"{form.title}"</strong> from all environments. This action cannot be undone.</p>
              <div className="flex justify-end gap-2.5">
                <button onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors">Cancel</button>
                <button onClick={async () => { if (!id) return; try { await api.deleteAnnouncement(id); toast.success("Broadcast deleted"); navigate("/broadcasts"); } catch { toast.error("Failed to delete"); } }} className="px-4 py-2 text-sm font-semibold text-white bg-destructive rounded-xl hover:opacity-90 transition-opacity">Delete</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Publish Confirmation Modal */}
      <AnimatePresence>
        {publishModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setPublishModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${publishModal.isProd ? "bg-red-100" : "bg-primary/10"}`}>
                  <AlertTriangle className={`w-5 h-5 ${publishModal.isProd ? "text-red-600" : "text-primary"}`} />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-foreground">
                    Publish to {publishModal.targetEnvName}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                You are about to publish this announcement to{" "}
                <strong className="text-foreground">
                  {publishModal.targetEnvName}
                </strong>
                .
              </p>
              <div className={`flex items-start gap-2.5 px-4 py-3 mb-6 rounded-xl text-xs ${publishModal.isProd ? "bg-red-50 border border-red-200 text-red-800" : "bg-primary/5 border border-primary/20 text-foreground"}`}>
                <Info className={`w-4 h-4 mt-0.5 shrink-0 ${publishModal.isProd ? "text-red-500" : "text-primary"}`} />
                <span>
                  {publishModal.isProd ? (
                    <>
                      This will <strong>immediately go live</strong> on your
                      production website and be visible to all visitors.
                    </>
                  ) : (
                    <>
                      This will make the announcement <strong>active</strong> on
                      your {publishModal.targetEnvName} environment immediately.
                    </>
                  )}
                </span>
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setPublishModal(null)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() =>
                    executePublish(
                      publishModal.targetEnvId,
                      publishModal.targetEnvName
                    )
                  }
                  className="px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
                >
                  Publish to {publishModal.targetEnvName}
                </motion.button>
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
                This will deactivate the announcement on{" "}
                <strong>{showUnpublishConfirm.targetEnvName}</strong>. It will
                immediately stop showing to visitors on that environment. Your
                draft and configuration will be preserved.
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