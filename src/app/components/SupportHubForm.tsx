import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  ChevronDown,
  Trash2,
  Copy,
  Plus,
  ChevronRight,
  X,
  AlertTriangle,
  HelpCircle,
  BookOpen,
  Link,
  Phone,
  Mail,
  MessageCircle,
  FileText,
  Users,
  Shield,
  Heart,
  Star,
  Zap,
  Globe,
  Clock,
  MapPin,
  Bell,
  Gift,
  Lightbulb,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Headphones,
  Video,
  Settings,
  LifeBuoy,
  Compass,
  BookMarked,
  Megaphone,
  Bot,
  Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import { getEnvState } from "../lib/env-helpers";
import { RichTextEditor } from "./RichTextEditor";
import * as api from "../lib/api";
import type { SupportHub, SupportHubSection, TargetAttribute } from "../lib/types";
import { toast } from "sonner";
import { CustomSelect } from "./CustomSelect";
import { TargetingSection } from "./TargetingSection";

// ─── Font Options ───
const FONT_OPTIONS = [
  { label: "System Default", value: "system" },
  { label: "Inter", value: "Inter" },
  { label: "Roboto", value: "Roboto" },
  { label: "DM Sans", value: "DM Sans" },
  { label: "Plus Jakarta Sans", value: "Plus Jakarta Sans" },
  { label: "Lato", value: "Lato" },
  { label: "Open Sans", value: "Open Sans" },
  { label: "Nunito", value: "Nunito" },
];

const FONT_STACKS: Record<string, string> = {
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  Inter: "'Inter', sans-serif",
  Roboto: "'Roboto', sans-serif",
  "DM Sans": "'DM Sans', sans-serif",
  "Plus Jakarta Sans": "'Plus Jakarta Sans', sans-serif",
  Lato: "'Lato', sans-serif",
  "Open Sans": "'Open Sans', sans-serif",
  Nunito: "'Nunito', sans-serif",
};

function getFontStack(font: string): string {
  return FONT_STACKS[font] || FONT_STACKS.system;
}

// ─── Icon Registry ───
const ICON_MAP: Record<string, LucideIcon> = {
  HelpCircle,
  BookOpen,
  Link,
  Phone,
  Mail,
  MessageCircle,
  FileText,
  Users,
  Shield,
  Heart,
  Star,
  Zap,
  Globe,
  Clock,
  MapPin,
  Bell,
  Gift,
  Lightbulb,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Headphones,
  Video,
  Settings,
  LifeBuoy,
  Compass,
  BookMarked,
  Megaphone,
  Bot,
};

const ICON_NAMES = Object.keys(ICON_MAP);

function getIcon(name: string): LucideIcon {
  return ICON_MAP[name] || HelpCircle;
}

// ─── Bubble icon choices (subset) ───
const BUBBLE_ICONS = [
  "HelpCircle",
  "LifeBuoy",
  "MessageCircle",
  "Headphones",
  "BookOpen",
  "Compass",
  "Lightbulb",
  "Heart",
];

interface FormData {
  title: string;
  header_title: string;
  welcome_message: string;
  accent_color: string;
  text_color: string;
  font_family: string;
  section_title_font_family: string;
  section_title_color: string;
  bubble_icon: string;
  bubble_style: "icon" | "image";
  bubble_image_url: string;
  bubble_position: "bottom-right" | "bottom-left";
  bubble_margin_bottom: number;
  sections: SupportHubSection[];
  target_attribute: TargetAttribute | null;
}

const defaultForm: FormData = {
  title: "Support Dock",
  header_title: "Support Dock",
  welcome_message: "Welcome! How can we help you today?",
  accent_color: "#1B3A8F",
  text_color: "#ffffff",
  font_family: "system",
  section_title_font_family: "system",
  section_title_color: "#1f2937",
  bubble_icon: "HelpCircle",
  bubble_style: "icon",
  bubble_image_url: "",
  bubble_position: "bottom-right",
  bubble_margin_bottom: 24,
  sections: [],
  target_attribute: null,
};

export function SupportHubForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { selectedEnvId, selectedEnv, environments } = useEnvironments();

  const [form, setForm] = useState<FormData>(defaultForm);
  const [loadedHub, setLoadedHub] = useState<SupportHub | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!id);

  // Publish menu state
  const [showPublishMenu, setShowPublishMenu] = useState(false);
  const [publishModal, setPublishModal] = useState<{
    targetEnvId: string;
    targetEnvName: string;
    isProd: boolean;
  } | null>(null);
  const [showUnpublishConfirm, setShowUnpublishConfirm] = useState<{
    targetEnvId: string;
    targetEnvName: string;
  } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Section editing
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [showIconPicker, setShowIconPicker] = useState<string | null>(null);

  // Add section menu
  const [showAddMenu, setShowAddMenu] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showAddMenu) return;
    const handler = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showAddMenu]);

  // Widget preview
  const [widgetOpen, setWidgetOpen] = useState(true);
  const [previewSection, setPreviewSection] = useState<string | null>(null);

  useEffect(() => {
    if (id) loadHub(id);
  }, [id]);

  async function loadHub(hubId: string) {
    try {
      setLoading(true);
      const hub = await api.getSupportHub(hubId);
      setLoadedHub(hub);
      setForm({
        title: hub.title,
        header_title: hub.header_title || hub.title,
        welcome_message: hub.welcome_message,
        accent_color: hub.accent_color,
        text_color: hub.text_color,
        font_family: hub.font_family || "system",
        section_title_font_family: hub.section_title_font_family || "system",
        section_title_color: hub.section_title_color || "#1f2937",
        bubble_icon: hub.bubble_icon,
        bubble_style: hub.bubble_style || "icon",
        bubble_image_url: hub.bubble_image_url || "",
        bubble_position: hub.bubble_position,
        bubble_margin_bottom: hub.bubble_margin_bottom ?? 24,
        sections: hub.sections || [],
        target_attribute: hub.target_attribute || null,
      });
    } catch (err: any) {
      console.error("Failed to load support hub:", err);
      toast.error("Failed to load support dock");
    } finally {
      setLoading(false);
    }
  }

  function updateField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function addSection(type: "content" | "chatbot" = "content") {
    const newSection: SupportHubSection = {
      id: crypto.randomUUID(),
      icon: type === "chatbot" ? "Bot" : "FileText",
      title: type === "chatbot" ? "Chat with AI Assistant" : "",
      content: "",
      section_type: type,
      ...(type === "chatbot"
        ? {
            chatbot_script_url: "https://cdn.platform.openai.com/deployments/chatkit/chatkit.js",
            chatbot_api_endpoint: "",
            chatbot_greeting: "How can I help?",
            chatbot_placeholder: "Type a message...",
            chatbot_header_title: "AI Assistant",
            chatbot_header_color: form.accent_color,
          }
        : {}),
    };
    updateField("sections", [...form.sections, newSection]);
    setEditingSectionId(newSection.id);
  }

  function updateSection(sectionId: string, updates: Partial<SupportHubSection>) {
    updateField(
      "sections",
      form.sections.map((s) =>
        s.id === sectionId ? { ...s, ...updates } : s
      )
    );
  }

  function removeSection(sectionId: string) {
    updateField(
      "sections",
      form.sections.filter((s) => s.id !== sectionId)
    );
    if (editingSectionId === sectionId) setEditingSectionId(null);
  }

  function moveSection(fromIdx: number, toIdx: number) {
    if (toIdx < 0 || toIdx >= form.sections.length) return;
    const newSections = [...form.sections];
    const [moved] = newSections.splice(fromIdx, 1);
    newSections.splice(toIdx, 0, moved);
    updateField("sections", newSections);
  }

  // ─── Save / Publish ───
  async function handleSave(action: string, targetEnvId?: string) {
    if (!form.title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    try {
      setSaving(true);
      const payload: any = {
        ...form,
        _action: action,
        ...(targetEnvId ? { _target_env: targetEnvId } : {}),
      };

      let result: any;
      if (isEditing && id) {
        result = await api.updateSupportHub(id, payload);
      } else {
        result = await api.createSupportHub(payload);
      }
      setLoadedHub(result);

      if (action === "publish") {
        toast.success("Published successfully!");
      } else {
        toast.success("Saved as draft");
      }

      if (!isEditing) {
        navigate(`/support-hub/${result.id}`, { replace: true });
      }
    } catch (err: any) {
      console.error("Save failed:", err);
      toast.error(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!id) return;
    try {
      await api.deleteSupportHub(id);
      toast.success("Support dock deleted");
      navigate("/support-hub");
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  }

  async function handleDuplicate() {
    if (!id) return;
    try {
      const dup = await api.duplicateSupportHub(id);
      toast.success("Duplicated!");
      navigate(`/support-hub/${dup.id}`);
    } catch (err: any) {
      toast.error("Failed to duplicate");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  const editingSection = form.sections.find((s) => s.id === editingSectionId);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* ─── Header ─── */}
      <div className="shrink-0 border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/support-hub")}
              className="p-2 rounded-xl hover:bg-accent transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-muted-foreground" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-foreground">
                {isEditing ? form.title || "Edit Dock" : "New Support Dock"}
              </h1>
              {isEditing && loadedHub && (
                <div className="flex gap-1.5 mt-1">
                  {environments.map((env) => {
                    const state = getEnvState(loadedHub, env.id);
                    const color =
                      state.status === "active"
                        ? "#00bc7d"
                        : state.status === "inactive"
                        ? "#94a3b8"
                        : "#fe9a00";
                    return (
                      <span
                        key={env.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider"
                        style={{
                          backgroundColor: color + "18",
                          color,
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {env.name}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Save / Publish */}
          <div className="flex items-center gap-2.5 relative">
            <button
              onClick={() => handleSave("save_draft")}
              disabled={saving}
              className="px-4 py-2.5 text-sm font-semibold bg-accent text-foreground rounded-xl hover:bg-muted transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>
            <div className="relative">
              <button
                onClick={() => setShowPublishMenu(!showPublishMenu)}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-md shadow-primary/20 hover:shadow-lg transition-all"
              >
                Publish
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <AnimatePresence>
                {showPublishMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowPublishMenu(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-64 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-border">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Publish To
                        </span>
                      </div>
                      {environments.map((env) => {
                        const state = loadedHub
                          ? getEnvState(loadedHub, env.id)
                          : { status: "draft" as const, published_snapshot: null };
                        const isLive = state.status === "active";
                        const isProd =
                          env.name.toLowerCase().includes("prod") ||
                          env.name.toLowerCase().includes("live");

                        return (
                          <button
                            key={env.id}
                            onClick={() => {
                              setShowPublishMenu(false);
                              if (isProd) {
                                setPublishModal({
                                  targetEnvId: env.id,
                                  targetEnvName: env.name,
                                  isProd: true,
                                });
                              } else {
                                handleSave("publish", env.id);
                              }
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-accent transition-colors flex items-center justify-between"
                          >
                            <span className="text-sm font-medium text-foreground">
                              {env.name}
                            </span>
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                              style={{
                                backgroundColor: isLive
                                  ? "#00bc7d18"
                                  : "#fe9a0018",
                                color: isLive ? "#00bc7d" : "#fe9a00",
                              }}
                            >
                              {isLive ? "Live" : "Draft"}
                            </span>
                          </button>
                        );
                      })}

                      {/* Unpublish section */}
                      {isEditing && loadedHub && environments.some((env) => getEnvState(loadedHub, env.id).status === "active") && (
                        <>
                          <div className="border-t border-border">
                            <div className="px-4 py-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Unpublish From
                              </span>
                            </div>
                            {environments
                              .filter((env) => loadedHub && getEnvState(loadedHub, env.id).status === "active")
                              .map((env) => (
                                <button
                                  key={`unpublish-${env.id}`}
                                  onClick={() => {
                                    setShowPublishMenu(false);
                                    setShowUnpublishConfirm({
                                      targetEnvId: env.id,
                                      targetEnvName: env.name,
                                    });
                                  }}
                                  className="w-full text-left px-4 py-2.5 hover:bg-red-50 transition-colors flex items-center gap-2.5 text-sm text-red-600"
                                >
                                  <span className="flex-1 text-left">{env.name}</span>
                                </button>
                              ))}
                          </div>
                        </>
                      )}

                      {/* Manage section */}
                      {isEditing && (
                        <>
                          <div className="border-t border-border">
                            <div className="px-4 py-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Manage
                              </span>
                            </div>
                            <button
                              onClick={() => {
                                setShowPublishMenu(false);
                                handleDuplicate();
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-accent transition-colors flex items-center gap-2.5 text-sm text-foreground"
                            >
                              <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                              Duplicate
                            </button>
                            <button
                              onClick={() => {
                                setShowPublishMenu(false);
                                setShowDeleteConfirm(true);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-red-50 transition-colors flex items-center gap-2.5 text-sm text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Body: Form + Preview ─── */}
      <div className="flex-1 overflow-auto">
        <div className="flex h-full">
          {/* Form Panel */}
          <div className="flex-1 p-8 overflow-auto">
            <div className="max-w-2xl space-y-0">
              {/* ─── Section: Hub Settings ─── */}
              <div className="pb-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">
                  Hub Settings
                </h2>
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
                      placeholder="e.g., Main Support Dock"
                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Header Title
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      Displayed in the accent-colored header bar of the widget
                    </p>
                    <input
                      type="text"
                      value={form.header_title}
                      onChange={(e) =>
                        updateField("header_title", e.target.value)
                      }
                      placeholder="e.g., Support Dock"
                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Welcome Message
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      Shown below the header in the white body area
                    </p>
                    <input
                      type="text"
                      value={form.welcome_message}
                      onChange={(e) =>
                        updateField("welcome_message", e.target.value)
                      }
                      placeholder="Welcome! How can we help?"
                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Target Audience ─── */}
              <div className="py-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">
                  Target Audience
                </h2>
                <p className="text-[11px] text-muted-foreground mb-3">
                  Restrict this support dock to a specific user group.
                  Only one support dock per account type is allowed per environment.
                </p>
                <TargetingSection
                  value={form.target_attribute}
                  onChange={(attr) => updateField("target_attribute", attr)}
                />
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Appearance ─── */}
              <div className="py-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">
                  Appearance
                </h2>
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Accent Color
                      </label>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={form.accent_color}
                          onChange={(e) =>
                            updateField("accent_color", e.target.value)
                          }
                          className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0 shrink-0"
                        />
                        <input
                          type="text"
                          value={form.accent_color}
                          onChange={(e) =>
                            updateField("accent_color", e.target.value)
                          }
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

                  {/* Bubble Appearance Style Toggle */}
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Bubble Style
                    </label>
                    <div className="flex gap-2 mb-3">
                      {([
                        { value: "icon" as const, label: "Icon", icon: HelpCircle },
                        { value: "image" as const, label: "Custom Image", icon: ImageIcon },
                      ]).map(({ value, label, icon: TabIcon }) => (
                        <button
                          key={value}
                          onClick={() => updateField("bubble_style", value)}
                          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border-2 transition-all ${
                            form.bubble_style === value
                              ? "border-primary bg-primary/5 text-primary"
                              : "border-border bg-card text-muted-foreground hover:bg-accent"
                          }`}
                        >
                          <TabIcon className="w-4 h-4" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bubble Icon (only when style is "icon") */}
                  {form.bubble_style === "icon" && (
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Bubble Icon
                    </label>
                    <div className="flex gap-2 flex-wrap">
                      {BUBBLE_ICONS.map((iconName) => {
                        const Icon = getIcon(iconName);
                        return (
                          <button
                            key={iconName}
                            onClick={() => updateField("bubble_icon", iconName)}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 transition-all ${
                              form.bubble_icon === iconName
                                ? "border-primary bg-primary/5"
                                : "border-border bg-card hover:bg-accent"
                            }`}
                          >
                            <Icon
                              className="w-5 h-5"
                              style={{
                                color:
                                  form.bubble_icon === iconName
                                    ? form.accent_color
                                    : undefined,
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  )}

                  {/* Bubble Image URL (only when style is "image") */}
                  {form.bubble_style === "image" && (
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Image URL
                    </label>
                    <input
                      type="url"
                      value={form.bubble_image_url}
                      onChange={(e) => updateField("bubble_image_url", e.target.value)}
                      placeholder="https://example.com/my-icon.png"
                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      Paste a direct URL to a PNG, SVG, or WebP image. Square images work best.
                    </p>
                    {form.bubble_image_url && (
                      <div className="mt-3 flex items-center gap-3">
                        <div
                          className="w-14 h-14 rounded-full overflow-hidden border-2 border-border flex items-center justify-center bg-muted"
                        >
                          <img
                            src={form.bubble_image_url}
                            alt="Bubble preview"
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = "none";
                            }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">Preview</span>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Position + Margin */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Position
                      </label>
                      <div className="flex gap-2">
                        {(["bottom-right", "bottom-left"] as const).map((p) => (
                          <button
                            key={p}
                            onClick={() =>
                              updateField("bubble_position", p)
                            }
                            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border-2 transition-all ${
                              form.bubble_position === p
                                ? "border-primary bg-primary/5 text-primary"
                                : "border-border bg-card text-muted-foreground hover:bg-accent"
                            }`}
                          >
                            {p === "bottom-right" ? "Bottom Right" : "Bottom Left"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Bottom Margin
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0"
                          max="200"
                          step="4"
                          value={form.bubble_margin_bottom}
                          onChange={(e) =>
                            updateField(
                              "bubble_margin_bottom",
                              Number(e.target.value)
                            )
                          }
                          className="flex-1 accent-primary"
                        />
                        <span className="text-xs font-mono text-muted-foreground w-12 text-right">
                          {form.bubble_margin_bottom}px
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Increase to avoid overlapping other widgets
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Typography ─── */}
              <div className="py-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">
                  Typography
                </h2>
                <div className="space-y-5">
                  {/* Widget Font */}
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-1.5">
                      Widget Font
                    </label>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      The main font used throughout the widget
                    </p>
                    <CustomSelect
                      value={form.font_family}
                      options={FONT_OPTIONS}
                      onChange={(v) => updateField("font_family", v)}
                      getOptionStyle={(v) => ({ fontFamily: getFontStack(v) })}
                    />
                  </div>

                  {/* Section Title Styling */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Section Title Font
                      </label>
                      <CustomSelect
                        value={form.section_title_font_family}
                        options={FONT_OPTIONS}
                        onChange={(v) => updateField("section_title_font_family", v)}
                        getOptionStyle={(v) => ({ fontFamily: getFontStack(v) })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5">
                        Section Title Color
                      </label>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={form.section_title_color}
                          onChange={(e) =>
                            updateField("section_title_color", e.target.value)
                          }
                          className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0 shrink-0"
                        />
                        <input
                          type="text"
                          value={form.section_title_color}
                          onChange={(e) =>
                            updateField("section_title_color", e.target.value)
                          }
                          className="flex-1 px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 font-mono transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Font Preview */}
                  <div className="p-4 bg-accent/50 rounded-xl">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                      Preview
                    </p>
                    <p
                      className="text-sm mb-1"
                      style={{
                        fontFamily: getFontStack(form.font_family),
                        color: form.section_title_color,
                      }}
                    >
                      {form.header_title || "Support Dock"} — Widget Font
                    </p>
                    <p
                      className="text-xs font-medium"
                      style={{
                        fontFamily: getFontStack(form.section_title_font_family),
                        color: form.section_title_color,
                      }}
                    >
                      Section Title — Title Font
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* ─── Section: Content Sections ─── */}
              <div className="pt-7 pb-4">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Sections
                  </h2>
                  <div className="relative" ref={addMenuRef}>
                    <button
                      onClick={() => setShowAddMenu(!showAddMenu)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-primary/10 text-primary rounded-lg hover:bg-primary/15 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Section
                      <ChevronDown className={`w-3 h-3 transition-transform ${showAddMenu ? "rotate-180" : ""}`} />
                    </button>
                    <AnimatePresence>
                      {showAddMenu && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.97 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 top-full mt-1.5 bg-card border border-border rounded-xl shadow-lg z-20 overflow-hidden w-52"
                        >
                          <button
                            onClick={() => {
                              addSection("content");
                              setShowAddMenu(false);
                            }}
                            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-accent transition-colors"
                          >
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-foreground">Content Section</p>
                              <p className="text-[10px] text-muted-foreground">Links, FAQ, contact info</p>
                            </div>
                          </button>
                          <div className="border-t border-border" />
                          <button
                            onClick={() => {
                              addSection("chatbot");
                              setShowAddMenu(false);
                            }}
                            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-accent transition-colors"
                          >
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                              <Bot className="w-4 h-4 text-blue-500" />
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-foreground">AI Chatbot</p>
                              <p className="text-[10px] text-muted-foreground">Embed a chat interface</p>
                            </div>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {form.sections.length === 0 ? (
                  <div className="text-center py-10 border-2 border-dashed border-border rounded-2xl">
                    <LifeBuoy className="w-8 h-8 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">
                      No sections yet
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      Add sections like "Helpful Links", "Contact", "FAQ", or an AI Chatbot
                    </p>
                    <div className="flex items-center gap-2 justify-center mt-4">
                      <button
                        onClick={() => addSection("content")}
                        className="px-4 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
                      >
                        Add Content Section
                      </button>
                      <button
                        onClick={() => addSection("chatbot")}
                        className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-500/10 text-blue-600 rounded-xl hover:bg-blue-500/15 transition-colors"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        Add AI Chatbot
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {form.sections.map((section, idx) => {
                      const SectionIcon = getIcon(section.icon);
                      const isExpanded = editingSectionId === section.id;

                      return (
                        <div
                          key={section.id}
                          className={`border rounded-2xl transition-all ${
                            isExpanded
                              ? "border-primary/30 bg-primary/[0.02] shadow-sm"
                              : "border-border bg-card hover:border-primary/20"
                          }`}
                        >
                          {/* Section Header */}
                          <div
                            className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                            onClick={() =>
                              setEditingSectionId(
                                isExpanded ? null : section.id
                              )
                            }
                          >
                            <div className="flex flex-col gap-0.5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveSection(idx, idx - 1);
                                }}
                                className="text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                                disabled={idx === 0}
                              >
                                <ChevronDown className="w-3 h-3 rotate-180" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveSection(idx, idx + 1);
                                }}
                                className="text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                                disabled={idx === form.sections.length - 1}
                              >
                                <ChevronDown className="w-3 h-3" />
                              </button>
                            </div>
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: form.accent_color + "18",
                              }}
                            >
                              <SectionIcon
                                className="w-4 h-4"
                                style={{ color: form.accent_color }}
                              />
                            </div>
                            <span className="flex-1 text-sm font-semibold text-foreground truncate">
                              {section.title || "Untitled Section"}
                            </span>
                            {section.section_type === "chatbot" && (
                              <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 rounded-md shrink-0">
                                <Bot className="w-3 h-3" />
                                AI
                              </span>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSection(section.id);
                              }}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <ChevronRight
                              className={`w-4 h-4 text-muted-foreground transition-transform ${
                                isExpanded ? "rotate-90" : ""
                              }`}
                            />
                          </div>

                          {/* Expanded Editor */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="px-4 pb-4 space-y-4 border-t border-border/50 pt-4">
                                  {/* Section Type Toggle */}
                                  <div>
                                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                                      Section Type
                                    </label>
                                    <div className="flex gap-1.5 p-1 bg-accent/50 rounded-xl w-fit">
                                      {(
                                        [
                                          { value: "content", label: "Content", icon: FileText },
                                          { value: "chatbot", label: "AI Chatbot", icon: Bot },
                                        ] as const
                                      ).map((opt) => {
                                        const isActive =
                                          (section.section_type || "content") ===
                                          opt.value;
                                        const OptIcon = opt.icon;
                                        return (
                                          <button
                                            key={opt.value}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              updateSection(section.id, {
                                                section_type: opt.value,
                                                icon:
                                                  opt.value === "chatbot"
                                                    ? "Bot"
                                                    : section.icon === "Bot"
                                                    ? "FileText"
                                                    : section.icon,
                                                ...(opt.value === "chatbot"
                                                  ? {
                                                      title:
                                                        section.title ||
                                                        "Chat with AI Assistant",
                                                      chatbot_script_url:
                                                        section.chatbot_script_url ||
                                                        "https://cdn.platform.openai.com/deployments/chatkit/chatkit.js",
                                                      chatbot_api_endpoint:
                                                        section.chatbot_api_endpoint ||
                                                        "",
                                                      chatbot_greeting:
                                                        section.chatbot_greeting ||
                                                        "How can I help?",
                                                      chatbot_placeholder:
                                                        section.chatbot_placeholder ||
                                                        "Type a message...",
                                                      chatbot_header_title:
                                                        section.chatbot_header_title ||
                                                        "AI Assistant",
                                                      chatbot_header_color:
                                                        section.chatbot_header_color ||
                                                        form.accent_color,
                                                    }
                                                  : {}),
                                              });
                                            }}
                                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                              isActive
                                                ? "bg-card text-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground"
                                            }`}
                                          >
                                            <OptIcon className="w-3.5 h-3.5" />
                                            {opt.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Icon picker */}
                                  <div>
                                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                                      Icon
                                    </label>
                                    <div className="relative">
                                      <button
                                        onClick={() =>
                                          setShowIconPicker(
                                            showIconPicker === section.id
                                              ? null
                                              : section.id
                                          )
                                        }
                                        className="flex items-center gap-2 px-3 py-2 border border-border rounded-xl bg-card hover:bg-accent transition-colors"
                                      >
                                        <SectionIcon
                                          className="w-4 h-4"
                                          style={{ color: form.accent_color }}
                                        />
                                        <span className="text-xs text-muted-foreground">
                                          {section.icon}
                                        </span>
                                        <ChevronDown className="w-3 h-3 text-muted-foreground ml-1" />
                                      </button>
                                      <AnimatePresence>
                                        {showIconPicker === section.id && (
                                          <motion.div
                                            initial={{
                                              opacity: 0,
                                              y: -4,
                                              scale: 0.97,
                                            }}
                                            animate={{
                                              opacity: 1,
                                              y: 0,
                                              scale: 1,
                                            }}
                                            exit={{
                                              opacity: 0,
                                              y: -4,
                                              scale: 0.97,
                                            }}
                                            className="absolute left-0 top-full mt-1 bg-card border border-border rounded-xl shadow-lg z-20 p-2 grid grid-cols-7 gap-1 w-[260px]"
                                          >
                                            {ICON_NAMES.map((iconName) => {
                                              const IC = getIcon(iconName);
                                              return (
                                                <button
                                                  key={iconName}
                                                  onClick={() => {
                                                    updateSection(section.id, {
                                                      icon: iconName,
                                                    });
                                                    setShowIconPicker(null);
                                                  }}
                                                  title={iconName}
                                                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                                    section.icon === iconName
                                                      ? "bg-primary/10 text-primary"
                                                      : "hover:bg-accent text-muted-foreground"
                                                  }`}
                                                >
                                                  <IC className="w-4 h-4" />
                                                </button>
                                              );
                                            })}
                                          </motion.div>
                                        )}
                                      </AnimatePresence>
                                    </div>
                                  </div>

                                  {/* Title */}
                                  <div>
                                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                                      Section Title
                                    </label>
                                    <input
                                      type="text"
                                      value={section.title}
                                      onChange={(e) =>
                                        updateSection(section.id, {
                                          title: e.target.value,
                                        })
                                      }
                                      placeholder="e.g., Helpful Links"
                                      className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                                    />
                                  </div>

                                  {/* Content (for regular sections) */}
                                  {(section.section_type || "content") === "content" && (
                                    <div>
                                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                                        Content
                                      </label>
                                      <RichTextEditor
                                        content={section.content}
                                        onChange={(html) =>
                                          updateSection(section.id, {
                                            content: html,
                                          })
                                        }
                                        placeholder="Add helpful info, links, contact details..."
                                      />
                                    </div>
                                  )}

                                  {/* Chatbot Config (for chatbot sections) */}
                                  {section.section_type === "chatbot" && (
                                    <div className="space-y-4">
                                      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                                        <p className="text-xs text-blue-700 leading-relaxed">
                                          <strong>AI Chatbot Section</strong> — When visitors click this section, an embedded chatbot interface will open inside the Support Dock panel. Configure the connection to your chatbot provider below.
                                        </p>
                                      </div>

                                      <div>
                                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                                          Chatbot Script URL
                                        </label>
                                        <input
                                          type="url"
                                          value={section.chatbot_script_url || ""}
                                          onChange={(e) =>
                                            updateSection(section.id, {
                                              chatbot_script_url: e.target.value,
                                            })
                                          }
                                          placeholder="https://cdn.platform.openai.com/deployments/chatkit/chatkit.js"
                                          className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all font-mono text-xs"
                                        />
                                        <p className="text-[10px] text-muted-foreground mt-1">
                                          The CDN URL for the chatbot script (e.g., OpenAI ChatKit)
                                        </p>
                                      </div>

                                      <div>
                                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                                          Session API Endpoint
                                        </label>
                                        <input
                                          type="url"
                                          value={section.chatbot_api_endpoint || ""}
                                          onChange={(e) =>
                                            updateSection(section.id, {
                                              chatbot_api_endpoint: e.target.value,
                                            })
                                          }
                                          placeholder="https://your-backend.com/api/chatkit/session"
                                          className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all font-mono text-xs"
                                        />
                                        <p className="text-[10px] text-muted-foreground mt-1">
                                          Your backend endpoint that returns a client_secret for chat sessions
                                        </p>
                                      </div>

                                      <div className="grid grid-cols-2 gap-4">
                                        <div>
                                          <label className="block text-xs font-semibold text-foreground mb-1.5">
                                            Chat Header Title
                                          </label>
                                          <input
                                            type="text"
                                            value={section.chatbot_header_title || ""}
                                            onChange={(e) =>
                                              updateSection(section.id, {
                                                chatbot_header_title: e.target.value,
                                              })
                                            }
                                            placeholder="AI Assistant"
                                            className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-xs font-semibold text-foreground mb-1.5">
                                            Header Color
                                          </label>
                                          <div className="flex items-center gap-2.5">
                                            <input
                                              type="color"
                                              value={section.chatbot_header_color || form.accent_color}
                                              onChange={(e) =>
                                                updateSection(section.id, {
                                                  chatbot_header_color: e.target.value,
                                                })
                                              }
                                              className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0 shrink-0"
                                            />
                                            <input
                                              type="text"
                                              value={section.chatbot_header_color || form.accent_color}
                                              onChange={(e) =>
                                                updateSection(section.id, {
                                                  chatbot_header_color: e.target.value,
                                                })
                                              }
                                              className="flex-1 px-3 py-2 text-xs font-mono bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                                            />
                                          </div>
                                        </div>
                                      </div>

                                      <div>
                                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                                          Greeting Message
                                        </label>
                                        <input
                                          type="text"
                                          value={section.chatbot_greeting || ""}
                                          onChange={(e) =>
                                            updateSection(section.id, {
                                              chatbot_greeting: e.target.value,
                                            })
                                          }
                                          placeholder="How can I help?"
                                          className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                                          Input Placeholder
                                        </label>
                                        <input
                                          type="text"
                                          value={section.chatbot_placeholder || ""}
                                          onChange={(e) =>
                                            updateSection(section.id, {
                                              chatbot_placeholder: e.target.value,
                                            })
                                          }
                                          placeholder="Type a message..."
                                          className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ─── Live Widget Preview ─── */}
          <div className="w-[380px] shrink-0 p-6 overflow-auto border-l border-border bg-accent/30">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-foreground">
                Widget Preview
              </h3>
            </div>

            {/* Preview Container */}
            <div className="relative bg-white rounded-2xl border border-border min-h-[480px] overflow-hidden">
              {/* Simulated page */}
              <div className="p-5">
                <div className="space-y-3">
                  <div className="h-5 bg-gray-100 rounded w-40" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                  <div className="h-3 bg-gray-100 rounded w-5/6" />
                  <div className="h-3 bg-gray-100 rounded w-3/4" />
                  <div className="mt-4 h-20 bg-gray-50 rounded-lg border border-gray-100" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                  <div className="h-3 bg-gray-100 rounded w-2/3" />
                </div>
              </div>

              {/* Floating bubble */}
              <div
                className="absolute"
                style={{
                  [form.bubble_position === "bottom-right"
                    ? "right"
                    : "left"]: 16,
                  bottom: 16 + Math.min(form.bubble_margin_bottom / 4, 20),
                }}
              >
                {!widgetOpen && (
                  <motion.button
                    initial={{ scale: 0.8 }}
                    animate={{ scale: 1 }}
                    onClick={() => setWidgetOpen(true)}
                    className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform hover:scale-105 ${
                      form.bubble_style === "image" ? "p-0 overflow-hidden" : ""
                    }`}
                    style={{
                      backgroundColor: form.bubble_style === "image" ? "transparent" : form.accent_color,
                    }}
                  >
                    {form.bubble_style === "image" && form.bubble_image_url ? (
                      <img
                        src={form.bubble_image_url}
                        alt="Support"
                        className="w-full h-full object-contain"
                        style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.15))" }}
                      />
                    ) : (() => {
                      const BubbleIcon = getIcon(form.bubble_icon);
                      return (
                        <BubbleIcon
                          className="w-5 h-5"
                          style={{ color: form.text_color }}
                        />
                      );
                    })()}
                  </motion.button>
                )}
              </div>

              {/* Expanded widget panel */}
              <AnimatePresence>
                {widgetOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 20, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="absolute shadow-2xl rounded-2xl overflow-hidden"
                    style={{
                      width: 280,
                      [form.bubble_position === "bottom-right"
                        ? "right"
                        : "left"]: 12,
                      bottom: 12,
                    }}
                  >
                    {/* Widget Header — accent bar with title */}
                    {(() => {
                      const previewSec = previewSection
                        ? form.sections.find((s) => s.id === previewSection)
                        : null;
                      const isChatbotPreview = previewSec?.section_type === "chatbot";
                      const headerBg = isChatbotPreview
                        ? previewSec?.chatbot_header_color || form.accent_color
                        : form.accent_color;
                      return (
                    <div
                      className="px-4 py-3 relative flex items-center justify-between"
                      style={{
                        backgroundColor: headerBg,
                        fontFamily: getFontStack(form.font_family),
                      }}
                    >
                      {previewSection ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPreviewSection(null)}
                            className="flex items-center gap-1 opacity-80 hover:opacity-100 transition-opacity"
                            style={{ color: form.text_color }}
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          {isChatbotPreview ? (
                            <div className="flex items-center gap-1.5" style={{ color: form.text_color }}>
                              <Bot className="w-3.5 h-3.5" />
                              <span className="text-[11px] font-bold">
                                {previewSec?.chatbot_header_title || "AI Assistant"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold" style={{ color: form.text_color }}>
                              Back
                            </span>
                          )}
                        </div>
                      ) : (
                        <p
                          className="text-[11px] font-bold tracking-wide"
                          style={{ color: form.text_color }}
                        >
                          {form.header_title || "Support Dock"}
                        </p>
                      )}
                      <button
                        onClick={() => {
                          setWidgetOpen(false);
                          setPreviewSection(null);
                        }}
                        className="opacity-70 hover:opacity-100"
                      >
                        <X
                          className="w-3.5 h-3.5"
                          style={{ color: form.text_color }}
                        />
                      </button>
                    </div>
                      );
                    })()}

                    {/* Widget Body */}
                    <div
                      className="bg-white max-h-[280px] overflow-y-auto"
                      style={{ fontFamily: getFontStack(form.font_family) }}
                    >
                      {previewSection ? (
                        /* Section detail view */
                        (() => {
                          const previewSec = form.sections.find((s) => s.id === previewSection);
                          if (previewSec?.section_type === "chatbot") {
                            // Chatbot preview
                            return (
                              <div className="flex flex-col h-[280px]">
                                {/* Chat header */}
                                <div
                                  className="px-3 py-2.5 flex items-center gap-2"
                                  style={{
                                    backgroundColor: previewSec.chatbot_header_color || form.accent_color,
                                  }}
                                >
                                  <Bot className="w-3.5 h-3.5 text-white" />
                                  <span className="text-[11px] font-bold text-white">
                                    {previewSec.chatbot_header_title || "AI Assistant"}
                                  </span>
                                </div>
                                {/* Chat body mock */}
                                <div className="flex-1 flex flex-col justify-between bg-gray-50 p-3">
                                  <div className="space-y-2">
                                    <div className="flex gap-2 items-start">
                                      <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: previewSec.chatbot_header_color || form.accent_color }}>
                                        <Bot className="w-3 h-3 text-white" />
                                      </div>
                                      <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-gray-100 max-w-[85%]">
                                        <p className="text-[10px] text-gray-700 leading-relaxed">
                                          {previewSec.chatbot_greeting || "How can I help?"}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 mt-2">
                                    <div className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-2">
                                      <p className="text-[10px] text-gray-400">
                                        {previewSec.chatbot_placeholder || "Type a message..."}
                                      </p>
                                    </div>
                                    <div
                                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                                      style={{ backgroundColor: previewSec.chatbot_header_color || form.accent_color }}
                                    >
                                      <ChevronRight className="w-3 h-3 text-white" />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          // Regular content section
                          return (
                            <div className="px-5 py-4">
                              <p
                                className="text-[11px] font-bold mb-2"
                                style={{
                                  fontFamily: getFontStack(form.section_title_font_family),
                                  color: form.section_title_color,
                                }}
                              >
                                {previewSec?.title || "Section"}
                              </p>
                              <div
                                className="text-xs leading-relaxed text-gray-700 [&_a]:text-blue-600 [&_a]:underline [&_h1]:text-sm [&_h1]:font-bold [&_h1]:mb-1 [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:mb-1 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:mb-2 [&_strong]:font-bold [&_hr]:my-3 [&_hr]:border-gray-200"
                                dangerouslySetInnerHTML={{
                                  __html: previewSec?.content || "<p>No content yet</p>",
                                }}
                              />
                            </div>
                          );
                        })()
                      ) : (
                        /* Welcome + Section list */
                        <div>
                          {/* Welcome message area */}
                          {form.welcome_message && (
                            <div className="px-5 pt-4 pb-2">
                              <p className="text-[11px] text-gray-600 leading-relaxed">
                                {form.welcome_message}
                              </p>
                            </div>
                          )}
                          <div className="py-1">
                            {form.sections.length === 0 ? (
                              <div className="px-5 py-6 text-center">
                                <p className="text-xs text-gray-400">
                                  Add sections to see them here
                                </p>
                              </div>
                            ) : (
                              form.sections.map((section) => {
                                const SIcon = getIcon(section.icon);
                                return (
                                  <button
                                    key={section.id}
                                    onClick={() =>
                                      setPreviewSection(section.id)
                                    }
                                    className="w-full px-5 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors text-left"
                                  >
                                    <div
                                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                      style={{
                                        backgroundColor:
                                          form.accent_color + "14",
                                      }}
                                    >
                                      <SIcon
                                        className="w-4 h-4"
                                        style={{ color: form.accent_color }}
                                      />
                                    </div>
                                    <span
                                      className="text-xs font-medium flex-1 truncate"
                                      style={{
                                        fontFamily: getFontStack(form.section_title_font_family),
                                        color: form.section_title_color,
                                      }}
                                    >
                                      {section.title || "Untitled"}
                                    </span>
                                    <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Confirmation Modals ─── */}
      <AnimatePresence>
        {publishModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card rounded-2xl p-6 w-full max-w-sm shadow-xl border border-border"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  Publish to {publishModal.targetEnvName}?
                </h3>
              </div>
              <p className="text-xs text-muted-foreground mb-5">
                This will make the support dock live on your{" "}
                {publishModal.targetEnvName} environment immediately.
              </p>
              <div className="flex gap-2.5 justify-end">
                <button
                  onClick={() => setPublishModal(null)}
                  className="px-4 py-2 text-sm font-semibold bg-accent text-foreground rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    handleSave("publish", publishModal.targetEnvId);
                    setPublishModal(null);
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-xl"
                >
                  Publish
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUnpublishConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card rounded-2xl p-6 w-full max-w-sm shadow-xl border border-border"
            >
              <h3 className="text-sm font-bold text-foreground mb-2">
                Unpublish from {showUnpublishConfirm.targetEnvName}?
              </h3>
              <p className="text-xs text-muted-foreground mb-5">
                The widget will stop appearing on your{" "}
                {showUnpublishConfirm.targetEnvName} site.
              </p>
              <div className="flex gap-2.5 justify-end">
                <button
                  onClick={() => setShowUnpublishConfirm(null)}
                  className="px-4 py-2 text-sm font-semibold bg-accent text-foreground rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    handleSave("unpublish", showUnpublishConfirm.targetEnvId);
                    setShowUnpublishConfirm(null);
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl"
                >
                  Unpublish
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card rounded-2xl p-6 w-full max-w-sm shadow-xl border border-border"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  Delete this support dock?
                </h3>
              </div>
              <p className="text-xs text-muted-foreground mb-5">
                This action cannot be undone. The support dock and all its
                sections will be permanently removed.
              </p>
              <div className="flex gap-2.5 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-sm font-semibold bg-accent text-foreground rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    handleDelete();
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}