import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  Globe,
  Eye,
  EyeOff,
  FileText,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Save,
  Loader2,
  Palette,
  Type,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import * as api from "../lib/api";
import type { ContentDrop } from "../lib/types";
import { toast } from "sonner";
import { RichTextEditor } from "./RichTextEditor";

const LS_SITE_URL_KEY = "ema_visual_editor_site_url";

interface DropChange {
  title?: string;
  content?: string;
  hide_target?: boolean;
  hide_content?: boolean;
  style_overrides?: ContentDrop["style_overrides"];
}

export function VisualEditor() {
  const navigate = useNavigate();
  const { environments, loading: envLoading, selectedEnvId } = useEnvironments();
  const [drops, setDrops] = useState<ContentDrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [siteUrl, setSiteUrl] = useState(() => localStorage.getItem(LS_SITE_URL_KEY) || "");
  const [urlInput, setUrlInput] = useState(() => localStorage.getItem(LS_SITE_URL_KEY) || "");
  const [envId, setEnvId] = useState<string | null>(null);
  const [selectedDropId, setSelectedDropId] = useState<string | null>(null);
  const [changeset, setChangeset] = useState<Record<string, DropChange>>({});
  const [publishing, setPublishing] = useState(false);
  const [iframeReady, setIframeReady] = useState(false);
  const [showStyleOverrides, setShowStyleOverrides] = useState(false);
  const [showEnvPicker, setShowEnvPicker] = useState(false);
  const [showDropList, setShowDropList] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Resolve env
  useEffect(() => {
    if (!envId && environments.length > 0) {
      setEnvId(selectedEnvId || environments[0].id);
    }
  }, [environments, selectedEnvId, envId]);

  const currentEnv = useMemo(
    () => environments.find((e) => e.id === envId) || null,
    [environments, envId]
  );

  // Fetch drops
  const fetchDrops = useCallback(async () => {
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
    if (!envLoading) fetchDrops();
  }, [fetchDrops, envLoading]);

  // Get the "working copy" of a drop (base + changeset overlay)
  const getWorkingDrop = useCallback(
    (drop: ContentDrop): ContentDrop => {
      const changes = changeset[drop.id];
      if (!changes) return drop;
      return {
        ...drop,
        ...(changes.title !== undefined ? { title: changes.title } : {}),
        ...(changes.content !== undefined ? { content: changes.content } : {}),
        ...(changes.hide_target !== undefined ? { hide_target: changes.hide_target } : {}),
        ...(changes.hide_content !== undefined ? { hide_content: changes.hide_content } : {}),
        ...(changes.style_overrides !== undefined
          ? { style_overrides: { ...drop.style_overrides, ...changes.style_overrides } }
          : {}),
      };
    },
    [changeset]
  );

  // Selected drop (with changes applied)
  const selectedDrop = useMemo(() => {
    const base = drops.find((d) => d.id === selectedDropId);
    return base ? getWorkingDrop(base) : null;
  }, [drops, selectedDropId, getWorkingDrop]);

  // Count changes
  const changeCount = Object.keys(changeset).length;

  // ── postMessage bridge ──

  // Listen for messages from iframe
  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (!e.data || typeof e.data.type !== "string") return;
      if (e.data.type === "ema-editor-ready") {
        setIframeReady(true);
      } else if (e.data.type === "ema-editor-drop-selected") {
        setSelectedDropId(e.data.dropId);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Send init data when iframe is ready
  useEffect(() => {
    if (!iframeReady || !iframeRef.current?.contentWindow) return;
    const dropsData = drops.map((d) => {
      const wd = getWorkingDrop(d);
      return {
        id: wd.id,
        title: wd.title,
        selector: wd.selector,
        placement: wd.placement,
        content: wd.content,
        hide_target: wd.hide_target || false,
        hide_content: wd.hide_content || false,
        style_overrides: wd.style_overrides || {},
        page_path: wd.page_path || "",
      };
    });
    iframeRef.current.contentWindow.postMessage(
      { type: "ema-editor-init", drops: dropsData },
      "*"
    );
  }, [iframeReady, drops, getWorkingDrop]);

  // Send live update when changeset changes for a specific drop
  const sendDropUpdate = useCallback(
    (dropId: string, data: any) => {
      if (!iframeRef.current?.contentWindow) return;
      iframeRef.current.contentWindow.postMessage(
        { type: "ema-editor-update-drop", dropId, ...data },
        "*"
      );
    },
    []
  );

  // Send selection highlight to iframe
  useEffect(() => {
    if (!iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: "ema-editor-select-drop", dropId: selectedDropId },
      "*"
    );
  }, [selectedDropId]);

  // ── Change handlers ──

  const updateDrop = useCallback(
    (dropId: string, field: keyof DropChange, value: any) => {
      setChangeset((prev) => ({
        ...prev,
        [dropId]: { ...prev[dropId], [field]: value },
      }));

      // Build the full working drop for the iframe update
      const baseDrop = drops.find((d) => d.id === dropId);
      if (!baseDrop) return;
      const currentChanges = changeset[dropId] || {};
      const updated = {
        ...currentChanges,
        [field]: value,
      };
      const workingDrop = {
        id: baseDrop.id,
        title: updated.title ?? baseDrop.title,
        selector: baseDrop.selector,
        placement: baseDrop.placement,
        content: updated.content ?? baseDrop.content,
        hide_target: updated.hide_target ?? baseDrop.hide_target ?? false,
        hide_content: updated.hide_content ?? baseDrop.hide_content ?? false,
        style_overrides: updated.style_overrides
          ? { ...baseDrop.style_overrides, ...updated.style_overrides }
          : baseDrop.style_overrides || {},
        page_path: baseDrop.page_path || "",
      };
      sendDropUpdate(dropId, workingDrop);
    },
    [drops, changeset, sendDropUpdate]
  );

  const updateStyleOverride = useCallback(
    (dropId: string, key: string, value: string) => {
      const baseDrop = drops.find((d) => d.id === dropId);
      if (!baseDrop) return;
      const currentOverrides = changeset[dropId]?.style_overrides || {};
      const newOverrides = { ...baseDrop.style_overrides, ...currentOverrides, [key]: value || undefined };
      updateDrop(dropId, "style_overrides", newOverrides);
    },
    [drops, changeset, updateDrop]
  );

  // ── Publish ──
  const publishChanges = async () => {
    if (!envId || changeCount === 0) return;
    setPublishing(true);
    try {
      // Save each changed drop then publish
      for (const [dropId, changes] of Object.entries(changeset)) {
        const baseDrop = drops.find((d) => d.id === dropId);
        if (!baseDrop) continue;
        const payload: any = {
          ...changes,
          _action: "publish",
          _target_env: envId,
        };
        if (changes.style_overrides) {
          payload.style_overrides = { ...baseDrop.style_overrides, ...changes.style_overrides };
        }
        await api.updateContentDrop(dropId, payload);
      }
      toast.success(`Published ${changeCount} change(s) to ${currentEnv?.name || "environment"}`);
      setChangeset({});
      await fetchDrops();
    } catch (err) {
      console.error("Publish failed:", err);
      toast.error("Failed to publish changes");
    } finally {
      setPublishing(false);
    }
  };

  // ── URL handling ──
  const loadSite = () => {
    let url = urlInput.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    setSiteUrl(url);
    localStorage.setItem(LS_SITE_URL_KEY, url);
    setIframeReady(false);
  };

  const iframeSrc = siteUrl ? `${siteUrl}${siteUrl.includes("?") ? "&" : "?"}ema_visual_editor=1` : "";

  // ── Style override fields config ──
  const styleFields: { key: string; label: string; placeholder: string }[] = [
    { key: "font_size", label: "Font Size", placeholder: "e.g. 16px" },
    { key: "font_weight", label: "Font Weight", placeholder: "e.g. 600" },
    { key: "color", label: "Text Color", placeholder: "#000000" },
    { key: "line_height", label: "Line Height", placeholder: "e.g. 1.5" },
    { key: "background_color", label: "Background", placeholder: "#ffffff" },
    { key: "border_radius", label: "Border Radius", placeholder: "e.g. 8px" },
    { key: "border", label: "Border", placeholder: "e.g. 1px solid #ccc" },
    { key: "max_width", label: "Max Width", placeholder: "e.g. 600px" },
    { key: "text_align", label: "Text Align", placeholder: "left/center/right" },
  ];

  const paddingFields = [
    { key: "padding_top", label: "Top" },
    { key: "padding_right", label: "Right" },
    { key: "padding_bottom", label: "Bottom" },
    { key: "padding_left", label: "Left" },
  ];

  const marginFields = [
    { key: "margin_top", label: "Top" },
    { key: "margin_right", label: "Right" },
    { key: "margin_bottom", label: "Bottom" },
    { key: "margin_left", label: "Left" },
  ];

  if (loading || envLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white/60 text-sm flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading Visual Editor...
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#0f172a] overflow-hidden">
      {/* ── Top Toolbar ── */}
      <div className="h-14 bg-[#1e293b] border-b border-white/10 flex items-center px-4 gap-3 shrink-0 z-40">
        {/* Back */}
        <button
          onClick={() => navigate("/content-drops")}
          className="flex items-center gap-2 text-white/70 hover:text-white transition-colors text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Back</span>
        </button>

        <div className="w-px h-6 bg-white/10" />

        {/* URL bar */}
        <div className="flex items-center gap-2 flex-1 max-w-xl">
          <Globe className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadSite()}
            placeholder="Enter your website URL..."
            className="flex-1 bg-[#0f172a] text-white/90 text-sm rounded-lg px-3 py-1.5 border border-white/10 focus:outline-none focus:border-[#3b82f6] placeholder:text-white/30"
          />
          <button
            onClick={loadSite}
            className="px-3 py-1.5 bg-[#3b82f6] text-white text-xs font-semibold rounded-lg hover:bg-[#2563eb] transition-colors"
          >
            Load
          </button>
        </div>

        <div className="w-px h-6 bg-white/10" />

        {/* Environment picker */}
        <div className="relative">
          <button
            onClick={() => setShowEnvPicker(!showEnvPicker)}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#0f172a] border border-white/10 rounded-lg text-white/80 text-xs font-semibold hover:border-white/20 transition-colors"
          >
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            {currentEnv?.name || "Environment"}
            <ChevronDown className="w-3 h-3 text-white/40" />
          </button>
          {showEnvPicker && (
            <>
              <div className="fixed inset-0 z-50" onClick={() => setShowEnvPicker(false)} />
              <div className="absolute top-full mt-1 right-0 z-50 bg-[#1e293b] border border-white/10 rounded-lg py-1 min-w-[160px] shadow-xl">
                {environments.map((env) => (
                  <button
                    key={env.id}
                    onClick={() => {
                      setEnvId(env.id);
                      setShowEnvPicker(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors ${
                      env.id === envId
                        ? "text-[#3b82f6] bg-[#3b82f6]/10"
                        : "text-white/70 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {env.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="w-px h-6 bg-white/10" />

        {/* Drop list toggle */}
        <button
          onClick={() => setShowDropList(!showDropList)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            showDropList
              ? "bg-[#3b82f6]/20 text-[#3b82f6] border border-[#3b82f6]/30"
              : "bg-[#0f172a] text-white/70 border border-white/10 hover:text-white"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Drops ({drops.length})
        </button>

        {/* Changes counter + publish */}
        <div className="flex items-center gap-2 ml-auto">
          {changeCount > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2"
            >
              <span className="text-amber-400 text-xs font-semibold">
                {changeCount} unsaved change{changeCount !== 1 ? "s" : ""}
              </span>
              <button
                onClick={() => setChangeset({})}
                className="text-white/40 hover:text-white/70 transition-colors"
                title="Discard all changes"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
          <button
            onClick={publishChanges}
            disabled={changeCount === 0 || publishing}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {publishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Publish{changeCount > 0 ? ` (${changeCount})` : ""}
          </button>
        </div>
      </div>

      {/* ── Main Area ── */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Drop list sidebar */}
        <AnimatePresence>
          {showDropList && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-[#1e293b] border-r border-white/10 overflow-y-auto shrink-0"
            >
              <div className="p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/40 mb-2 px-2">
                  Content Drops
                </p>
                {drops.length === 0 ? (
                  <p className="text-xs text-white/30 px-2">No content drops found.</p>
                ) : (
                  <div className="space-y-1">
                    {drops.map((drop) => {
                      const isChanged = !!changeset[drop.id];
                      const isSelected = drop.id === selectedDropId;
                      return (
                        <button
                          key={drop.id}
                          onClick={() => setSelectedDropId(isSelected ? null : drop.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-lg transition-all text-xs ${
                            isSelected
                              ? "bg-[#3b82f6]/20 border border-[#3b82f6]/30"
                              : "hover:bg-white/5 border border-transparent"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 text-white/40 shrink-0" />
                            <span className="text-white/90 font-medium truncate flex-1">
                              {drop.title}
                            </span>
                            {isChanged && (
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 ml-5.5">
                            <code className="text-[9px] text-white/30 truncate">
                              {drop.selector}
                            </code>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* iframe area */}
        <div className="flex-1 relative">
          {!siteUrl ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center max-w-md">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
                  <Globe className="w-7 h-7 text-white/30" />
                </div>
                <h2 className="text-lg font-bold text-white/80 mb-2">
                  Enter Your Website URL
                </h2>
                <p className="text-sm text-white/40 mb-6">
                  Load your website in the editor to visually edit your Content Drops.
                  Make sure the EMA Launchpad embed snippet is installed on your site.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && loadSite()}
                    placeholder="https://yoursite.com"
                    className="flex-1 bg-[#0f172a] text-white/90 text-sm rounded-xl px-4 py-2.5 border border-white/10 focus:outline-none focus:border-[#3b82f6]"
                  />
                  <button
                    onClick={loadSite}
                    className="px-5 py-2.5 bg-[#3b82f6] text-white text-sm font-semibold rounded-xl hover:bg-[#2563eb] transition-colors"
                  >
                    Load Site
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {!iframeReady && (
                <div className="absolute inset-0 flex items-center justify-center z-10 bg-[#0f172a]/80">
                  <div className="text-center">
                    <Loader2 className="w-8 h-8 text-[#3b82f6] animate-spin mx-auto mb-3" />
                    <p className="text-sm text-white/60">
                      Loading your website...
                    </p>
                    <p className="text-xs text-white/30 mt-1">
                      Make sure the EMA embed snippet is installed
                    </p>
                  </div>
                </div>
              )}
              <iframe
                ref={iframeRef}
                src={iframeSrc}
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                title="Visual Editor Preview"
              />
            </>
          )}
        </div>

        {/* ── Right Panel — Drop Editor ── */}
        <AnimatePresence>
          {selectedDrop && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 380, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-[#1e293b] border-l border-white/10 overflow-y-auto shrink-0"
            >
              <div className="p-4 space-y-5">
                {/* Panel header */}
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white/90">
                    Edit Drop
                  </h3>
                  <button
                    onClick={() => setSelectedDropId(null)}
                    className="text-white/40 hover:text-white/70 text-xs"
                  >
                    Close
                  </button>
                </div>

                {/* Changed indicator */}
                {changeset[selectedDrop.id] && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-[11px] text-amber-400 font-medium">
                      Unsaved changes
                    </span>
                  </div>
                )}

                {/* Title */}
                <div>
                  <label className="block text-[11px] font-bold text-white/50 uppercase tracking-wider mb-1.5">
                    Title
                  </label>
                  <input
                    type="text"
                    value={selectedDrop.title}
                    onChange={(e) =>
                      updateDrop(selectedDrop.id, "title", e.target.value)
                    }
                    className="w-full bg-[#0f172a] text-white/90 text-sm rounded-lg px-3 py-2 border border-white/10 focus:outline-none focus:border-[#3b82f6]"
                  />
                </div>

                {/* Selector (read-only context) */}
                <div>
                  <label className="block text-[11px] font-bold text-white/50 uppercase tracking-wider mb-1.5">
                    Selector
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-[#0f172a] text-white/50 text-xs rounded-lg px-3 py-2 border border-white/10 truncate">
                      {selectedDrop.selector}
                    </code>
                    <span className="text-[10px] text-white/30 uppercase font-bold shrink-0">
                      {selectedDrop.placement}
                    </span>
                  </div>
                </div>

                {/* Visibility toggles */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-white/50 uppercase tracking-wider">
                    Visibility
                  </label>

                  {/* Hide Target Element */}
                  <button
                    onClick={() =>
                      updateDrop(
                        selectedDrop.id,
                        "hide_target",
                        !selectedDrop.hide_target
                      )
                    }
                    className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg border transition-all ${
                      selectedDrop.hide_target
                        ? "border-amber-500/40 bg-amber-500/10"
                        : "border-white/10 hover:border-white/20"
                    }`}
                  >
                    <EyeOff
                      className={`w-4 h-4 shrink-0 ${
                        selectedDrop.hide_target
                          ? "text-amber-400"
                          : "text-white/40"
                      }`}
                    />
                    <span
                      className={`text-xs font-medium flex-1 text-left ${
                        selectedDrop.hide_target
                          ? "text-amber-400"
                          : "text-white/60"
                      }`}
                    >
                      Hide Target Element
                    </span>
                    <div
                      className={`w-8 h-[18px] rounded-full transition-colors relative ${
                        selectedDrop.hide_target
                          ? "bg-amber-500"
                          : "bg-white/20"
                      }`}
                    >
                      <div
                        className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform ${
                          selectedDrop.hide_target
                            ? "translate-x-[16px]"
                            : "translate-x-[2px]"
                        }`}
                      />
                    </div>
                  </button>

                  {/* Hide Added Content */}
                  <button
                    onClick={() =>
                      updateDrop(
                        selectedDrop.id,
                        "hide_content",
                        !selectedDrop.hide_content
                      )
                    }
                    className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg border transition-all ${
                      selectedDrop.hide_content
                        ? "border-amber-500/40 bg-amber-500/10"
                        : "border-white/10 hover:border-white/20"
                    }`}
                  >
                    <Eye
                      className={`w-4 h-4 shrink-0 ${
                        selectedDrop.hide_content
                          ? "text-amber-400"
                          : "text-white/40"
                      }`}
                    />
                    <span
                      className={`text-xs font-medium flex-1 text-left ${
                        selectedDrop.hide_content
                          ? "text-amber-400"
                          : "text-white/60"
                      }`}
                    >
                      Hide Added Content
                    </span>
                    <div
                      className={`w-8 h-[18px] rounded-full transition-colors relative ${
                        selectedDrop.hide_content
                          ? "bg-amber-500"
                          : "bg-white/20"
                      }`}
                    >
                      <div
                        className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform ${
                          selectedDrop.hide_content
                            ? "translate-x-[16px]"
                            : "translate-x-[2px]"
                        }`}
                      />
                    </div>
                  </button>
                </div>

                {/* Rich Text Content */}
                <div>
                  <label className="block text-[11px] font-bold text-white/50 uppercase tracking-wider mb-1.5">
                    <Type className="w-3 h-3 inline mr-1" />
                    Content
                  </label>
                  <div className="ve-editor-wrapper [&_.border]:!border-white/15 [&_.bg-card]:!bg-[#0f172a] [&_.bg-muted\\/50]:!bg-[#1a2744] [&_.prose]:!text-white/90 [&_.text-muted-foreground]:!text-white/40 [&_.bg-primary\\/10]:!bg-[#3b82f6]/20 [&_.text-primary]:!text-[#3b82f6] [&_.border-border]:!border-white/15 [&_input]:!text-white/80 [&_input]:!bg-[#0f172a] [&_button]:!text-white/80 [&_button:hover]:!text-white [&_button:hover]:!bg-white/10 [&_.bg-primary\\/10]:!bg-[#3b82f6]/25 [&_.ProseMirror]:!text-white/90 [&_.ProseMirror_a]:!text-[#60a5fa]">
                    <RichTextEditor
                      content={selectedDrop.content}
                      onChange={(html) =>
                        updateDrop(selectedDrop.id, "content", html)
                      }
                      placeholder="Enter drop content..."
                    />
                  </div>
                </div>

                {/* Style Overrides */}
                <div>
                  <button
                    onClick={() => setShowStyleOverrides(!showStyleOverrides)}
                    className="flex items-center gap-2 w-full text-left"
                  >
                    {showStyleOverrides ? (
                      <ChevronDown className="w-3.5 h-3.5 text-white/40" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-white/40" />
                    )}
                    <Palette className="w-3.5 h-3.5 text-white/40" />
                    <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider">
                      Style Overrides
                    </span>
                  </button>

                  <AnimatePresence>
                    {showStyleOverrides && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 space-y-3">
                          {/* Main style fields */}
                          <div className="grid grid-cols-2 gap-2">
                            {styleFields.map((field) => (
                              <div key={field.key}>
                                <label className="block text-[10px] text-white/40 font-medium mb-1">
                                  {field.label}
                                </label>
                                <input
                                  type="text"
                                  value={
                                    (selectedDrop.style_overrides as any)?.[
                                      field.key
                                    ] || ""
                                  }
                                  onChange={(e) =>
                                    updateStyleOverride(
                                      selectedDrop.id,
                                      field.key,
                                      e.target.value
                                    )
                                  }
                                  placeholder={field.placeholder}
                                  className="w-full bg-[#0f172a] text-white/80 text-[11px] rounded px-2 py-1.5 border border-white/10 focus:outline-none focus:border-[#3b82f6] placeholder:text-white/20"
                                />
                              </div>
                            ))}
                          </div>

                          {/* Padding */}
                          <div>
                            <label className="block text-[10px] text-white/40 font-medium mb-1.5">
                              Padding
                            </label>
                            <div className="grid grid-cols-4 gap-1.5">
                              {paddingFields.map((f) => (
                                <div key={f.key}>
                                  <span className="block text-[9px] text-white/25 mb-0.5 text-center">
                                    {f.label}
                                  </span>
                                  <input
                                    type="text"
                                    value={
                                      (selectedDrop.style_overrides as any)?.[
                                        f.key
                                      ] || ""
                                    }
                                    onChange={(e) =>
                                      updateStyleOverride(
                                        selectedDrop.id,
                                        f.key,
                                        e.target.value
                                      )
                                    }
                                    placeholder="0px"
                                    className="w-full bg-[#0f172a] text-white/80 text-[10px] text-center rounded px-1 py-1 border border-white/10 focus:outline-none focus:border-[#3b82f6] placeholder:text-white/15"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Margin */}
                          <div>
                            <label className="block text-[10px] text-white/40 font-medium mb-1.5">
                              Margin
                            </label>
                            <div className="grid grid-cols-4 gap-1.5">
                              {marginFields.map((f) => (
                                <div key={f.key}>
                                  <span className="block text-[9px] text-white/25 mb-0.5 text-center">
                                    {f.label}
                                  </span>
                                  <input
                                    type="text"
                                    value={
                                      (selectedDrop.style_overrides as any)?.[
                                        f.key
                                      ] || ""
                                    }
                                    onChange={(e) =>
                                      updateStyleOverride(
                                        selectedDrop.id,
                                        f.key,
                                        e.target.value
                                      )
                                    }
                                    placeholder="0px"
                                    className="w-full bg-[#0f172a] text-white/80 text-[10px] text-center rounded px-1 py-1 border border-white/10 focus:outline-none focus:border-[#3b82f6] placeholder:text-white/15"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}