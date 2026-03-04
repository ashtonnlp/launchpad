import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Trash2,
  Info,
  ChevronDown,
  Copy,
  ArrowDownToLine,
  ArrowUpFromLine,
  Paintbrush,
  RotateCcw,
  FileText,
  EyeOff,
  Globe,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import { getEnvState } from "../lib/env-helpers";
import * as api from "../lib/api";
import type { ContentDrop, TargetAttribute } from "../lib/types";
import { toast } from "sonner";
import { TargetingSection } from "./TargetingSection";
import { RichTextEditor } from "./RichTextEditor";

const SELECTOR_EXAMPLES = [
  { label: "By class", example: ".hero-section", description: 'Elements with class "hero-section"' },
  { label: "By ID", example: "#pricing-intro", description: 'Element with id "pricing-intro"' },
  { label: "By tag + class", example: "section.features", description: 'Section with class "features"' },
  { label: "By attribute", example: '[data-section="about"]', description: 'Elements with data-section="about"' },
  { label: "By nesting", example: ".main-content > .card:first-child", description: "First card inside main-content" },
];

export function ContentDropForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedEnvId, selectedEnv, environments, loading: envLoading } = useEnvironments();
  const isEditing = !!id;

  const [drop, setDrop] = useState<ContentDrop | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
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
  const [showStyleOverrides, setShowStyleOverrides] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formSelector, setFormSelector] = useState("");
  const [formPlacement, setFormPlacement] = useState<"above" | "below">("below");
  const [formContent, setFormContent] = useState("");
  const [formHideTarget, setFormHideTarget] = useState(false);
  const [formHideContent, setFormHideContent] = useState(false);
  const [formTargetAttribute, setFormTargetAttribute] = useState<TargetAttribute | null>(null);
  const [formStyleOverrides, setFormStyleOverrides] = useState<ContentDrop["style_overrides"]>({});
  const [formPagePath, setFormPagePath] = useState("");

  const fetchDrop = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const allDrops = await api.getContentDrops();
      const found = allDrops.find((d: ContentDrop) => d.id === id);
      if (found) {
        setDrop(found);
        setFormTitle(found.title);
        setFormSelector(found.selector);
        setFormPlacement(found.placement || "below");
        setFormContent(found.content || "");
        setFormHideTarget(found.hide_target || false);
        setFormHideContent(found.hide_content || false);
        setFormTargetAttribute(found.target_attribute || null);
        setFormStyleOverrides(found.style_overrides || {});
        setFormPagePath(found.page_path || "");
        // Auto-expand style overrides if any are set
        if (found.style_overrides && Object.values(found.style_overrides).some(v => v)) {
          setShowStyleOverrides(true);
        }
      } else {
        toast.error("Content Drop not found");
        navigate("/content-drops");
      }
    } catch (err) {
      console.error("Failed to fetch content drop:", err);
      toast.error("Failed to load content drop");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    if (!envLoading) fetchDrop();
  }, [fetchDrop, envLoading]);

  const validate = () => {
    if (!formTitle.trim()) {
      toast.error("Title is required");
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
    if (!formContent.trim() || formContent.trim() === "<p></p>") {
      if (!formHideTarget) {
        toast.error("Content is required unless 'Hide Target Element' is enabled");
        return false;
      }
    }
    return true;
  };

  const buildPayload = (extras: Record<string, any> = {}) => ({
    title: formTitle.trim(),
    selector: formSelector.trim(),
    placement: formPlacement,
    content: formContent,
    hide_target: formHideTarget,
    hide_content: formHideContent,
    style_overrides: formStyleOverrides,
    target_attribute: formTargetAttribute || null,
    page_path: formPagePath,
    ...extras,
  });

  const handleSaveDraft = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (isEditing && id) {
        await api.updateContentDrop(id, buildPayload({ _action: "save_draft" }));
        toast.success(isLiveOnSelectedEnv ? "Changes saved. The live version is unchanged." : "Draft saved");
      } else {
        await api.createContentDrop(buildPayload({ _action: "save_draft" }));
        toast.success("Content Drop saved as draft");
      }
      navigate("/content-drops");
    } catch (err) {
      console.error("Failed to save:", err);
      toast.error("Failed to save content drop");
    } finally {
      setSaving(false);
    }
  };

  const initiatePublish = (envId: string) => {
    if (!validate()) return;
    const env = environments.find((e) => e.id === envId);
    if (!env) return;
    setShowPublishConfirm({
      targetEnvId: envId,
      targetEnvName: env.name,
      isProd: env.name.toLowerCase().includes("prod"),
    });
  };

  const executePublish = async (envId: string, envName: string) => {
    setSaving(true);
    setShowPublishConfirm(null);
    try {
      const payload = buildPayload({ _action: "publish", _target_env: envId });
      if (isEditing && id) {
        await api.updateContentDrop(id, payload);
      } else {
        await api.createContentDrop(payload);
      }
      toast.success(`Published to ${envName}!`);
      navigate("/content-drops");
    } catch (err) {
      console.error("Failed to publish:", err);
      toast.error("Failed to publish content drop");
    } finally {
      setSaving(false);
    }
  };

  const executeUnpublish = async (envId: string, envName: string) => {
    if (!id) return;
    setSaving(true);
    setShowUnpublishConfirm(null);
    try {
      await api.updateContentDrop(id, {
        _action: "set_env_status",
        _target_env: envId,
        status: "inactive",
      });
      toast.success(`Unpublished from ${envName}`);
      await fetchDrop();
    } catch (err) {
      console.error("Failed to unpublish:", err);
      toast.error("Failed to unpublish");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    try {
      await api.deleteContentDrop(id);
      toast.success("Content Drop deleted");
      navigate("/content-drops");
    } catch (err) {
      console.error("Failed to delete:", err);
      toast.error("Failed to delete content drop");
    }
  };

  const updateStyleOverride = (key: string, value: string) => {
    setFormStyleOverrides((prev) => ({
      ...prev,
      [key]: value || undefined,
    }));
  };

  const clearStyleOverrides = () => {
    setFormStyleOverrides({});
  };

  // Derived state
  const envState = selectedEnvId && drop ? getEnvState(drop, selectedEnvId) : null;
  const currentEnvStatus = envState?.status || "draft";
  const isLiveOnSelectedEnv = currentEnvStatus === "active";
  const isLiveAnywhere = drop
    ? Object.values(drop.env_states || {}).some((s) => s.status === "active")
    : false;
  const draftButtonLabel = isLiveAnywhere ? "Save Changes" : isEditing ? "Save" : "Save Draft";

  if (envLoading || loading) {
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
            onClick={() => navigate("/content-drops")}
            className="p-2 rounded-xl hover:bg-accent transition-colors text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-foreground tracking-tight">
              {isEditing ? "Edit Content Drop" : "New Content Drop"}
            </h1>
            {isEditing && (
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {environments.map((env) => {
                  const status = drop ? getEnvState(drop, env.id).status : "draft";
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

        {/* Action buttons */}
        <div className="flex items-center gap-2.5">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSaveDraft}
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors disabled:opacity-50"
          >
            {draftButtonLabel}
          </motion.button>

          {/* Publish split button */}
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
                Publish to {environments.find((e) => e.id === (publishTargetEnvId || selectedEnvId))?.name || "..."}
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
                <div className="fixed inset-0 z-40" onClick={() => setShowPublishMenu(false)} />
                <div className="absolute right-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-lg shadow-black/8 py-1.5 min-w-[220px]">
                  <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Publish to environment
                  </div>
                  {environments.map((env) => {
                    const isSelected = env.id === (publishTargetEnvId || selectedEnvId);
                    const envStatus = drop ? getEnvState(drop, env.id).status : "draft";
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
                              : env.name.toLowerCase().includes("test") || env.name.toLowerCase().includes("stag")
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

                  {/* Unpublish */}
                  {isEditing &&
                    environments.some((env) => drop && getEnvState(drop, env.id).status === "active") && (
                      <>
                        <div className="my-1.5 border-t border-border" />
                        <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Unpublish from
                        </div>
                        {environments
                          .filter((env) => drop && getEnvState(drop, env.id).status === "active")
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
                            await api.duplicateContentDrop(id);
                            toast.success("Content Drop duplicated");
                            navigate("/content-drops");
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

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          <div className="max-w-2xl space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="space-y-6"
            >
              {/* Title */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Updated Pricing Note, Holiday Hours Notice"
                  className="w-full px-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all"
                />
                <p className="text-xs text-primary/70 mt-1.5">
                  For your reference only — not shown to visitors
                </p>
              </div>

              {/* Page Path */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Page Path
                  <span className="text-[10px] font-medium text-muted-foreground ml-2">(optional)</span>
                </label>
                <div className="relative">
                  <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    value={formPagePath}
                    onChange={(e) => setFormPagePath(e.target.value)}
                    placeholder="e.g., /scholarships or /about/team"
                    className="w-full pl-10 pr-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground font-mono transition-all"
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  Restrict this drop to a specific page. The snippet will skip DOM queries on other pages, improving performance. Leave blank to run on all pages.
                </p>
              </div>

              {/* CSS Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-foreground">
                    Target Element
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
                  placeholder='.hero-section or #pricing-intro'
                  className="w-full px-4 py-3 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground font-mono transition-all"
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  Your content will be inserted relative to this element on the page.
                </p>

                {formSelector.trim() && (
                  <div className="mt-2 p-2.5 bg-accent/50 rounded-lg border border-border/50">
                    <p className="text-[11px] text-muted-foreground mb-1.5 font-medium">
                      Test in your browser console:
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[11px] font-mono bg-card px-2.5 py-1.5 rounded-md border border-border text-foreground select-all">
                        {`document.querySelector('${formSelector.trim()}')`}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          const cmd = `document.querySelector('${formSelector.trim().replace(/'/g, "\\'")}')`;
                          navigator.clipboard.writeText(cmd).then(() => toast.success("Copied to clipboard — paste in your site's browser console"));
                        }}
                        className="shrink-0 p-1.5 rounded-md bg-card border border-border hover:bg-accent transition-colors"
                        title="Copy to clipboard"
                      >
                        <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1.5">
                      Open DevTools on your target site, paste this in the Console tab — if it returns <code className="bg-card px-1 rounded text-foreground">null</code>, the selector won't match.
                    </p>
                  </div>
                )}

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

              {/* Placement */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Placement
                </label>
                <div className="flex gap-3">
                  {[
                    { value: "above" as const, label: "Insert Above", icon: ArrowUpFromLine, desc: "Content appears before the target element" },
                    { value: "below" as const, label: "Insert Below", icon: ArrowDownToLine, desc: "Content appears after the target element" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setFormPlacement(opt.value)}
                      className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                        formPlacement === opt.value
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "border-border hover:border-primary/30 bg-card"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          formPlacement === opt.value ? "bg-primary/10" : "bg-muted"
                        }`}
                      >
                        <opt.icon
                          className={`w-5 h-5 ${
                            formPlacement === opt.value ? "text-primary" : "text-muted-foreground"
                          }`}
                        />
                      </div>
                      <div className="text-left">
                        <p
                          className={`text-sm font-semibold ${
                            formPlacement === opt.value ? "text-primary" : "text-foreground"
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{opt.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rich Text Content */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Content
                </label>
                <p className="text-xs text-muted-foreground mb-3">
                  This content will inherit your website's typography by default — headings, paragraphs, and lists will match your site's styles.
                </p>
                <div>
                  <RichTextEditor
                    content={formContent}
                    onChange={setFormContent}
                    placeholder="Write your content here... Use headings, bold text, lists, and links."
                  />
                </div>
              </div>

              {/* Style Overrides (collapsible) */}
              <div>
                <button
                  onClick={() => setShowStyleOverrides(!showStyleOverrides)}
                  className="flex items-center gap-2 text-sm font-bold text-foreground hover:text-primary transition-colors"
                >
                  <Paintbrush className="w-4 h-4" />
                  Style Overrides
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showStyleOverrides ? "rotate-180" : ""}`}
                  />
                  <span className="text-[10px] font-medium text-muted-foreground ml-1">(optional)</span>
                </button>
                <p className="text-xs text-muted-foreground mt-1">
                  By default, your content inherits the host site's styles. Use overrides to customize.
                </p>

                <AnimatePresence>
                  {showStyleOverrides && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 space-y-4 p-4 bg-accent/30 rounded-xl border border-border/50">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Override Values
                          </p>
                          {Object.values(formStyleOverrides).some((v) => v) && (
                            <button
                              onClick={clearStyleOverrides}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Clear All
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { key: "font_size", label: "Font Size", placeholder: "e.g., 16px, 1rem", hint: "Base font size for the content block" },
                            { key: "color", label: "Text Color", placeholder: "e.g., #333333, inherit", hint: "Override the text color" },
                            { key: "line_height", label: "Line Height", placeholder: "e.g., 1.6, 24px", hint: "Spacing between lines" },
                            { key: "font_weight", label: "Font Weight", placeholder: "e.g., 400, 600, bold", hint: "Override font weight" },
                            { key: "background_color", label: "Background Color", placeholder: "e.g., #fef3c7, transparent", hint: "Background color of the block" },
                            { key: "border_radius", label: "Border Radius", placeholder: "e.g., 8px, 0.5rem", hint: "Rounded corners on the block" },
                            { key: "border", label: "Border", placeholder: "e.g., 1px solid #e5e7eb", hint: "Border around the block" },
                            { key: "max_width", label: "Max Width", placeholder: "e.g., 800px, 100%", hint: "Limit content width" },
                            { key: "text_align", label: "Text Align", placeholder: "e.g., left, center", hint: "Text alignment" },
                          ].map((field) => (
                            <div key={field.key}>
                              <label className="block text-[11px] font-semibold text-foreground mb-1">
                                {field.label}
                              </label>
                              <input
                                type="text"
                                value={(formStyleOverrides as any)[field.key] || ""}
                                onChange={(e) => updateStyleOverride(field.key, e.target.value)}
                                placeholder={field.placeholder}
                                className="w-full px-3 py-2 text-xs bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all font-mono"
                              />
                              <p className="text-[10px] text-muted-foreground mt-0.5">{field.hint}</p>
                            </div>
                          ))}
                        </div>

                        {/* Directional Padding */}
                        <div>
                          <p className="text-[11px] font-semibold text-foreground mb-2">Padding</p>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { key: "padding_top", label: "Top", placeholder: "0" },
                              { key: "padding_right", label: "Right", placeholder: "0" },
                              { key: "padding_bottom", label: "Bottom", placeholder: "0" },
                              { key: "padding_left", label: "Left", placeholder: "0" },
                            ].map((field) => (
                              <div key={field.key}>
                                <label className="block text-[10px] text-muted-foreground mb-0.5">{field.label}</label>
                                <input
                                  type="text"
                                  value={(formStyleOverrides as any)[field.key] || ""}
                                  onChange={(e) => updateStyleOverride(field.key, e.target.value)}
                                  placeholder={field.placeholder}
                                  className="w-full px-2.5 py-1.5 text-xs bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all font-mono"
                                />
                              </div>
                            ))}
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-1">Inner spacing — e.g., 16px, 1rem. Set individual sides.</p>
                        </div>

                        {/* Directional Margin */}
                        <div>
                          <p className="text-[11px] font-semibold text-foreground mb-2">Margin</p>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { key: "margin_top", label: "Top", placeholder: "0" },
                              { key: "margin_right", label: "Right", placeholder: "0" },
                              { key: "margin_bottom", label: "Bottom", placeholder: "0" },
                              { key: "margin_left", label: "Left", placeholder: "0" },
                            ].map((field) => (
                              <div key={field.key}>
                                <label className="block text-[10px] text-muted-foreground mb-0.5">{field.label}</label>
                                <input
                                  type="text"
                                  value={(formStyleOverrides as any)[field.key] || ""}
                                  onChange={(e) => updateStyleOverride(field.key, e.target.value)}
                                  placeholder={field.placeholder}
                                  className="w-full px-2.5 py-1.5 text-xs bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 text-foreground placeholder:text-muted-foreground transition-all font-mono"
                                />
                              </div>
                            ))}
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-1">Outer spacing — e.g., 16px, 1rem. Set individual sides.</p>
                        </div>

                        {/* Color preview swatches */}
                        {(formStyleOverrides.color || formStyleOverrides.background_color) && (
                          <div className="flex items-center gap-4">
                            {formStyleOverrides.color && (
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-6 h-6 rounded-md border border-border"
                                  style={{ background: formStyleOverrides.color }}
                                />
                                <span className="text-[10px] text-muted-foreground">
                                  Text: <span className="font-mono">{formStyleOverrides.color}</span>
                                </span>
                              </div>
                            )}
                            {formStyleOverrides.background_color && (
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-6 h-6 rounded-md border border-border"
                                  style={{ background: formStyleOverrides.background_color }}
                                />
                                <span className="text-[10px] text-muted-foreground">
                                  BG: <span className="font-mono">{formStyleOverrides.background_color}</span>
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Audience Targeting */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Target Audience
                </label>
                <p className="text-xs text-muted-foreground mb-2.5">
                  Restrict this content drop to a specific user group, or leave as "Everyone."
                </p>
                <TargetingSection value={formTargetAttribute} onChange={setFormTargetAttribute} />
              </div>

              {/* Hide Target */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Hide Target Element
                </label>
                <button
                  type="button"
                  onClick={() => setFormHideTarget(!formHideTarget)}
                  className={`flex items-center gap-3 w-full p-4 rounded-xl border-2 transition-all ${
                    formHideTarget
                      ? "border-amber-400 bg-amber-50 shadow-sm"
                      : "border-border hover:border-primary/30 bg-card"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      formHideTarget ? "bg-amber-100" : "bg-muted"
                    }`}
                  >
                    <EyeOff
                      className={`w-5 h-5 ${
                        formHideTarget ? "text-amber-600" : "text-muted-foreground"
                      }`}
                    />
                  </div>
                  <div className="flex-1 text-left">
                    <p
                      className={`text-sm font-semibold ${
                        formHideTarget ? "text-amber-700" : "text-foreground"
                      }`}
                    >
                      Hide original element
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      The targeted element will be hidden when this drop is active
                    </p>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                      formHideTarget ? "bg-amber-500" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        formHideTarget ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </div>
                </button>
              </div>

              {/* Hide Content */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Hide Content
                </label>
                <button
                  type="button"
                  onClick={() => setFormHideContent(!formHideContent)}
                  className={`flex items-center gap-3 w-full p-4 rounded-xl border-2 transition-all ${
                    formHideContent
                      ? "border-amber-400 bg-amber-50 shadow-sm"
                      : "border-border hover:border-primary/30 bg-card"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      formHideContent ? "bg-amber-100" : "bg-muted"
                    }`}
                  >
                    <EyeOff
                      className={`w-5 h-5 ${
                        formHideContent ? "text-amber-600" : "text-muted-foreground"
                      }`}
                    />
                  </div>
                  <div className="flex-1 text-left">
                    <p
                      className={`text-sm font-semibold ${
                        formHideContent ? "text-amber-700" : "text-foreground"
                      }`}
                    >
                      Hide content
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      The content will be hidden when this drop is active
                    </p>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                      formHideContent ? "bg-amber-500" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        formHideContent ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </div>
                </button>
              </div>

              {/* Preview hint */}
              <div className="bg-primary/5 border border-primary/10 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <FileText className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-foreground mb-1">How it works</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      When published, the embed snippet will find the element matching{" "}
                      <code className="bg-muted px-1 py-0.5 rounded text-foreground font-mono text-[11px]">
                        {formSelector || "your selector"}
                      </code>{" "}
                      on the page
                      {formHideTarget && <span className="font-semibold text-amber-600">, hide it</span>}
                      , and insert your content{" "}
                      <strong>{formPlacement === "above" ? "above" : "below"}</strong> it.
                      The content renders as a normal <code className="bg-muted px-1 py-0.5 rounded text-foreground font-mono text-[11px]">&lt;div&gt;</code> in the document flow — it inherits the site's CSS and pushes surrounding content naturally.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-xl border border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-foreground mb-2">Delete Content Drop?</h3>
              <p className="text-sm text-muted-foreground mb-6">
                This will permanently remove this content drop and unpublish it from all environments.
              </p>
              <div className="flex items-center gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Publish Confirmation Modal */}
      <AnimatePresence>
        {showPublishConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowPublishConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-xl border border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-foreground mb-2">
                Publish to {showPublishConfirm.targetEnvName}?
              </h3>
              <p className="text-sm text-muted-foreground mb-2">
                This content will be inserted into your live website immediately.
              </p>
              {showPublishConfirm.isProd && (
                <div className="bg-amber-50 text-amber-700 text-xs font-medium px-3 py-2 rounded-lg mb-4">
                  You're publishing to Production — visitors will see this content right away.
                </div>
              )}
              <div className="flex items-center gap-3 justify-end">
                <button
                  onClick={() => setShowPublishConfirm(null)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() =>
                    executePublish(showPublishConfirm.targetEnvId, showPublishConfirm.targetEnvName)
                  }
                  className="px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
                >
                  Publish
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unpublish Confirmation Modal */}
      <AnimatePresence>
        {showUnpublishConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowUnpublishConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-xl border border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-foreground mb-2">
                Unpublish from {showUnpublishConfirm.targetEnvName}?
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                This content will be removed from {showUnpublishConfirm.targetEnvName} immediately. Visitors will no longer see it.
              </p>
              <div className="flex items-center gap-3 justify-end">
                <button
                  onClick={() => setShowUnpublishConfirm(null)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() =>
                    executeUnpublish(showUnpublishConfirm.targetEnvId, showUnpublishConfirm.targetEnvName)
                  }
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors"
                >
                  Unpublish
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}