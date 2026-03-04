import { useState } from "react";
import { Check, Copy, Code2, Globe } from "lucide-react";
import { useEnvironments } from "../hooks/useEnvironments";
import { projectId, publicAnonKey } from "/utils/supabase/info";
import { toast } from "sonner";

export function EmbedSnippet() {
  const { selectedEnv, loading } = useEnvironments();
  const [copied, setCopied] = useState(false);

  const serverBase = `https://${projectId}.supabase.co/functions/v1/make-server-5b167842`;

  const snippet = selectedEnv
    ? `<!-- EMA Launchpad Embed -->
<script>
(function() {
  var API_TOKEN = "${selectedEnv.api_token}";
  var API_BASE = "${serverBase}";
  var API_KEY = "${publicAnonKey}";
  var LS_KEY = "sa_dismissed";
  var SS_KEY = "sa_dismissed_session";
  var VISITOR_KEY = "sa_visitor_id";

  // In-memory dismissals for "every_visit" announcements
  var memoryDismissed = [];
  var activeTrackers = [];

  function getVisitorId() {
    var id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = "v_" + Math.random().toString(36).substr(2, 12) + Date.now().toString(36);
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  }

  function getStore(freq) {
    if (freq === "once_per_session") return sessionStorage;
    if (freq === "once") return localStorage;
    return null; // every_visit — memory only
  }

  function isDismissed(annId, freq) {
    if (freq === "every_visit") {
      return memoryDismissed.indexOf(annId) !== -1;
    }
    var store = getStore(freq);
    if (!store) return false;
    try {
      var key = freq === "once_per_session" ? SS_KEY : LS_KEY;
      var list = JSON.parse(store.getItem(key) || "[]");
      return list.indexOf(annId) !== -1;
    } catch (e) { return false; }
  }

  function saveDismissal(annId, freq) {
    if (freq === "every_visit") {
      memoryDismissed.push(annId);
      return;
    }
    var store = getStore(freq);
    if (!store) return;
    var key = freq === "once_per_session" ? SS_KEY : LS_KEY;
    try {
      var list = JSON.parse(store.getItem(key) || "[]");
      list.push(annId);
      store.setItem(key, JSON.stringify(list));
    } catch (e) {}
  }

  function dismiss(annId, freq, el) {
    saveDismissal(annId, freq);
    if (el && el.parentNode) el.parentNode.removeChild(el);

    // Record dismissal on server
    fetch(API_BASE + "/api/embed/dismiss", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + API_KEY,
        "apikey": API_KEY
      },
      body: JSON.stringify({
        announcement_id: annId,
        visitor_id: getVisitorId()
      })
    }).catch(function() {});
  }

  function createBanner(ann) {
    var freq = ann.display_frequency || "once";
    var el = document.createElement("div");
    el.id = "sa-banner-" + ann.id;
    el.style.cssText = "position:fixed;" + (ann.position === "bottom" ? "bottom" : "top") +
      ":0;left:0;right:0;z-index:999999;display:flex;align-items:center;" +
      "justify-content:center;gap:12px;padding:10px 40px 10px 16px;" +
      "font-family:-apple-system,BlinkMacSystemFont,sans-serif;" +
      "font-size:14px;background:" + ann.bg_color + ";color:" + ann.text_color + ";";

    var text = document.createElement("span");
    var plain = ann.content.replace(/<[^>]*>/g, "");
    text.textContent = plain;
    text.style.cssText = "text-align:center;flex:1;";
    el.appendChild(text);

    if (ann.cta_text) {
      var btn = document.createElement("a");
      btn.textContent = ann.cta_text;
      btn.href = ann.cta_url || "#";
      btn.target = "_blank";
      btn.rel = "noopener";
      btn.style.cssText = "padding:4px 12px;border-radius:4px;font-size:12px;" +
        "font-weight:600;text-decoration:none;white-space:nowrap;" +
        "background:" + ann.text_color + "22;color:" + ann.text_color +
        ";border:1px solid " + ann.text_color + "40;";
      el.appendChild(btn);
    }

    var close = document.createElement("button");
    close.innerHTML = "&#10005;";
    close.style.cssText = "position:absolute;right:8px;top:50%;transform:translateY(-50%);" +
      "background:none;border:none;color:" + ann.text_color + ";cursor:pointer;" +
      "font-size:16px;opacity:0.7;padding:4px;line-height:1;";
    close.onclick = function() { dismiss(ann.id, freq, el); };
    el.appendChild(close);

    return el;
  }

  function createModal(ann) {
    var freq = ann.display_frequency || "once";
    var overlay = document.createElement("div");
    overlay.id = "sa-modal-" + ann.id;
    overlay.style.cssText = "position:fixed;inset:0;z-index:999999;display:flex;" +
      "align-items:center;justify-content:center;padding:24px;" +
      "background:rgba(0,0,0,0.5);box-sizing:border-box;" +
      "font-family:-apple-system,BlinkMacSystemFont,sans-serif;";

    var maxW = (ann.max_width || "480") + "px";

    var modal = document.createElement("div");
    modal.style.cssText = "position:relative;max-width:" + maxW + ";width:90%;" +
      "max-height:calc(100vh - 48px);display:flex;flex-direction:column;" +
      "border-radius:12px;background:" + ann.bg_color + ";color:" + ann.text_color +
      ";box-shadow:0 25px 50px rgba(0,0,0,0.25);";

    var textWrap = document.createElement("div");
    textWrap.style.cssText = "overflow-y:auto;padding:24px;padding-right:40px;flex:1;min-height:0;";

    var text = document.createElement("div");
    text.innerHTML = ann.content;
    text.style.cssText = "font-size:15px;line-height:1.6;";
    var style = document.createElement("style");
    style.textContent = "#sa-modal-" + ann.id + " h1{font-size:1.25em;font-weight:700;margin:0 0 8px}" +
      "#sa-modal-" + ann.id + " h2{font-size:1.1em;font-weight:600;margin:0 0 6px}" +
      "#sa-modal-" + ann.id + " p{margin:0 0 8px}" +
      "#sa-modal-" + ann.id + " ul{list-style:disc;padding-left:20px;margin:0 0 8px}" +
      "#sa-modal-" + ann.id + " ol{list-style:decimal;padding-left:20px;margin:0 0 8px}" +
      "#sa-modal-" + ann.id + " a{text-decoration:underline;color:#3b82f6}" +
      "#sa-modal-" + ann.id + " strong{font-weight:700}" +
      "#sa-modal-" + ann.id + " em{font-style:italic}" +
      "#sa-modal-" + ann.id + " u{text-decoration:underline}";
    modal.appendChild(style);
    textWrap.appendChild(text);
    modal.appendChild(textWrap);

    if (ann.cta_text) {
      var btnWrap = document.createElement("div");
      btnWrap.style.cssText = "padding:0 24px 24px;flex-shrink:0;";
      var btn = document.createElement("a");
      btn.textContent = ann.cta_text;
      btn.href = ann.cta_url || "#";
      btn.target = "_blank";
      btn.rel = "noopener";
      btn.style.cssText = "display:inline-block;padding:8px 16px;border-radius:8px;" +
        "font-size:13px;font-weight:600;text-decoration:none;" +
        "background:" + ann.text_color + ";color:" + ann.bg_color + ";";
      btnWrap.appendChild(btn);
      modal.appendChild(btnWrap);
    }

    var close = document.createElement("button");
    close.innerHTML = "&#10005;";
    close.style.cssText = "position:absolute;top:12px;right:12px;background:none;" +
      "border:none;color:" + ann.text_color + ";cursor:pointer;font-size:18px;" +
      "opacity:0.7;padding:4px;line-height:1;z-index:1;";
    close.onclick = function() { dismiss(ann.id, freq, overlay); };
    modal.appendChild(close);

    overlay.appendChild(modal);
    overlay.onclick = function(e) {
      if (e.target === overlay) dismiss(ann.id, freq, overlay);
    };

    return overlay;
  }

  function init() {
    console.log("[EMA Launchpad] Fetching config...");
    fetch(API_BASE + "/api/embed/" + API_TOKEN, {
      headers: {
        "Authorization": "Bearer " + API_KEY,
        "apikey": API_KEY
      }
    })
      .then(function(r) {
        console.log("[EMA Launchpad] Response status:", r.status);
        return r.json();
      })
      .then(function(data) {
        console.log("[EMA Launchpad] Data keys:", Object.keys(data || {}));
        // Handle both old (array) and new (object) response formats
        var announcements = Array.isArray(data) ? data : (data.announcements || []);
        activeTrackers = Array.isArray(data) ? [] : (data.trackers || []);
        var contentDrops = data.content_drops || [];
        console.log("[EMA Launchpad] Received: " + announcements.length + " announcement(s), " + activeTrackers.length + " tracker(s), " + contentDrops.length + " content drop(s)");

        var currentPath = window.location.pathname;

        announcements.forEach(function(ann) {
          var freq = ann.display_frequency || "once";
          if (isDismissed(ann.id, freq)) return;

          if (ann.target_pages && ann.target_pages.length > 0) {
            var match = ann.target_pages.some(function(p) {
              return currentPath === p || currentPath.startsWith(p + "/");
            });
            if (!match) return;
          }

          var el;
          if (ann.type === "modal") {
            el = createModal(ann);
          } else {
            el = createBanner(ann);
          }
          document.body.appendChild(el);

          // Record impression for analytics
          recordImpression(ann.id);
        });

        // Set up event tracking via delegated click listener
        if (activeTrackers.length > 0) {
          document.addEventListener("click", function(e) {
            var target = e.target;
            activeTrackers.forEach(function(tracker) {
              try {
                if (target.closest && target.closest(tracker.selector)) {
                  trackEvent(tracker.id);
                } else if (target.matches && target.matches(tracker.selector)) {
                  trackEvent(tracker.id);
                }
              } catch (err) {
                // Invalid selector — skip silently
              }
            });
          }, true);
        }

        // ─── Content Drops: inject text blocks into the DOM flow ───
        if (contentDrops.length > 0) {
          console.log("[EMA Launchpad] Content Drops: " + contentDrops.length + " drop(s) to inject");
        }
        contentDrops.forEach(function(drop) {
          try {
            // Page path optimization: skip drops not meant for this page
            if (drop.page_path) {
              var currentPath = window.location.pathname;
              var dropPath = drop.page_path;
              if (currentPath.charAt(currentPath.length - 1) === "/") currentPath = currentPath.slice(0, -1);
              if (dropPath.charAt(dropPath.length - 1) === "/") dropPath = dropPath.slice(0, -1);
              if (currentPath !== dropPath) return;
            }
            var target = document.querySelector(drop.selector);
            if (!target) {
              console.warn("[EMA Launchpad] Content Drop '" + drop.id + "': no element found for selector '" + drop.selector + "' — skipping. Check your selector in the dashboard.");
              return;
            }
            var wrapper = document.createElement("div");
            wrapper.id = "ema-drop-" + drop.id;
            wrapper.className = "ema-content-drop";
            // Apply style overrides if provided; otherwise the div inherits page styles
            var so = drop.style_overrides || {};
            var styles = ["font-family:inherit","width:100%","box-sizing:border-box"];
            if (so.font_size) styles.push("font-size:" + so.font_size);
            if (so.color) styles.push("color:" + so.color);
            if (so.font_weight) styles.push("font-weight:" + so.font_weight);
            if (so.line_height) styles.push("line-height:" + so.line_height);
            if (so.padding_top) styles.push("padding-top:" + so.padding_top);
            if (so.padding_right) styles.push("padding-right:" + so.padding_right);
            if (so.padding_bottom) styles.push("padding-bottom:" + so.padding_bottom);
            if (so.padding_left) styles.push("padding-left:" + so.padding_left);
            if (so.margin_top) styles.push("margin-top:" + so.margin_top);
            if (so.margin_right) styles.push("margin-right:" + so.margin_right);
            if (so.margin_bottom) styles.push("margin-bottom:" + so.margin_bottom);
            if (so.margin_left) styles.push("margin-left:" + so.margin_left);
            if (so.max_width) styles.push("max-width:" + so.max_width);
            if (so.text_align) styles.push("text-align:" + so.text_align);
            if (so.background_color) styles.push("background-color:" + so.background_color);
            if (so.border_radius) styles.push("border-radius:" + so.border_radius);
            if (so.border) styles.push("border:" + so.border);
            if (styles.length > 0) wrapper.style.cssText = styles.join(";") + ";";
            wrapper.innerHTML = drop.content;
            if (drop.placement === "above") {
              target.parentNode.insertBefore(wrapper, target);
            } else {
              target.parentNode.insertBefore(wrapper, target.nextSibling);
            }
            if (drop.hide_content) {
              wrapper.style.display = "none";
              console.log("[EMA Launchpad] Content Drop '" + drop.id + "': added content hidden");
            }
            if (drop.hide_target) {
              target.style.display = "none";
              console.log("[EMA Launchpad] Content Drop '" + drop.id + "': target element hidden");
            }
            console.log("[EMA Launchpad] Content Drop injected " + drop.placement + " '" + drop.selector + "'");
          } catch (err) {
            console.warn("[EMA Launchpad] Content Drop error for selector '" + drop.selector + "':", err);
          }
        });
      })
      .catch(function(err) {
        console.error("[EMA Launchpad] Error:", err);
      });
  }

  function trackEvent(trackerId) {
    fetch(API_BASE + "/api/embed/track", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + API_KEY,
        "apikey": API_KEY
      },
      body: JSON.stringify({
        tracker_id: trackerId,
        visitor_id: getVisitorId()
      })
    }).catch(function() {});
  }

  function recordImpression(annId) {
    fetch(API_BASE + "/api/embed/impression", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + API_KEY,
        "apikey": API_KEY
      },
      body: JSON.stringify({
        announcement_id: annId,
        visitor_id: getVisitorId()
      })
    }).catch(function() {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
</script>`
    : "";

  const handleCopy = async () => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      toast.success("Snippet copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for sandboxed environments / iframes
      try {
        const textarea = document.createElement("textarea");
        textarea.value = snippet;
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        textarea.style.top = "-9999px";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopied(true);
        toast.success("Snippet copied to clipboard!");
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error("Failed to copy — please select the snippet manually");
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="h-14 flex items-center px-6 border-b border-border shrink-0">
        <h1 className="text-base font-semibold text-foreground">
          Embed Snippet
        </h1>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-3xl">
          {/* Info Card */}
          <div className="bg-accent rounded-xl p-5 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                <Code2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-1">
                  How it works
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Copy the JavaScript snippet below and paste it into your
                  website's HTML, just before the closing{" "}
                  <code className="bg-muted px-1 py-0.5 rounded text-foreground">
                    &lt;/body&gt;
                  </code>{" "}
                  tag. The snippet will automatically fetch and display your
                  active announcements. No dependencies required.
                </p>
              </div>
            </div>
          </div>

          {/* Environment Info */}
          {selectedEnv && (
            <div className="flex items-center gap-4 mb-5">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg">
                <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">
                  {selectedEnv.name}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                Token:{" "}
                <code className="bg-muted px-1.5 py-0.5 rounded font-mono text-foreground">
                  {selectedEnv.api_token.substring(0, 8)}...
                </code>
              </div>
            </div>
          )}

          {/* Snippet */}
          <div className="relative">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e293b] rounded-t-xl border-b border-gray-700">
              <span className="text-xs text-gray-400 font-mono">
                embed-snippet.html
              </span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-md text-xs font-medium transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy to Clipboard
                  </>
                )}
              </button>
            </div>
            <pre className="bg-[#0f172a] rounded-b-xl p-4 overflow-x-auto max-h-[500px] overflow-y-auto">
              <code className="text-xs text-gray-300 font-mono whitespace-pre leading-relaxed">
                {snippet}
              </code>
            </pre>
          </div>

          {/* Instructions */}
          <div className="mt-6 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              Integration Steps
            </h3>
            <ol className="space-y-2 text-xs text-muted-foreground list-decimal list-inside">
              <li>
                Copy the snippet above using the "Copy to Clipboard" button
              </li>
              <li>
                Paste it into your website's HTML, just before the closing{" "}
                <code className="bg-muted px-1 py-0.5 rounded text-foreground">
                  &lt;/body&gt;
                </code>{" "}
                tag
              </li>
              <li>
                Create announcements in this dashboard and set them to
                "Active"
              </li>
              <li>
                Active announcements will automatically appear on your
                website
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}