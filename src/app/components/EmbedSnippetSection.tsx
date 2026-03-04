import { useState } from "react";
import { Check, Copy, Code2, Globe, ChevronDown, ChevronRight } from "lucide-react";
import { useEnvironments } from "../hooks/useEnvironments";
import { projectId, publicAnonKey } from "/utils/supabase/info";
import { toast } from "sonner";
import type { Environment } from "../lib/types";

function buildSnippet(env: Environment): string {
  const serverBase = `https://${projectId}.supabase.co/functions/v1/make-server-5b167842`;
  return `<!-- EMA Launchpad Embed — ${env.name} -->
<script>
(function() {
  // ── Visual Editor Mode ──
  if (window.location.search.indexOf("ema_visual_editor=1") !== -1) {
    var editorDrops = [];
    var selectedId = null;

    var editorCSS = document.createElement("style");
    editorCSS.textContent = [
      ".ema-ve-overlay{position:relative;outline:2px solid #3b82f6;outline-offset:2px;cursor:pointer;transition:outline-color 0.15s,outline-width 0.15s;border-radius:2px}",
      ".ema-ve-overlay:hover{outline-color:#60a5fa;outline-width:3px}",
      ".ema-ve-overlay.ema-ve-selected{outline-color:#f59e0b;outline-width:3px}",
      ".ema-ve-label{position:absolute;top:-22px;left:0;background:#1e293b;color:#f8fafc;font-size:10px;font-weight:600;padding:2px 8px;border-radius:4px 4px 0 0;font-family:-apple-system,BlinkMacSystemFont,sans-serif;z-index:99999;white-space:nowrap;pointer-events:none;line-height:16px}",
      ".ema-ve-label .ema-ve-badge{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:4px;vertical-align:middle}",
      ".ema-ve-target-outline{outline:2px dashed #94a3b8;outline-offset:2px}",
      ".ema-ve-hidden-indicator{position:absolute;top:-22px;right:0;background:#f59e0b;color:#1e293b;font-size:9px;font-weight:700;padding:2px 6px;border-radius:4px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;z-index:99999;pointer-events:none}"
    ].join("");
    document.head.appendChild(editorCSS);

    function buildDropElement(drop) {
      var target = document.querySelector(drop.selector);
      if (!target) return null;
      var existingW = document.getElementById("ema-drop-" + drop.id);
      if (existingW && existingW.parentNode) existingW.parentNode.removeChild(existingW);
      target.classList.remove("ema-ve-target-outline");
      var wrapper = document.createElement("div");
      wrapper.id = "ema-drop-" + drop.id;
      wrapper.className = "ema-content-drop ema-ve-overlay";
      wrapper.setAttribute("data-ema-ve-drop", drop.id);
      var so = drop.style_overrides || {};
      var styles = ["font-family:inherit","width:100%","box-sizing:border-box","position:relative"];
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
      if (drop.hide_content) styles.push("opacity:0.25;outline-style:dashed");
      wrapper.style.cssText = styles.join(";") + ";";
      var label = document.createElement("div");
      label.className = "ema-ve-label";
      var badgeColor = drop.hide_content ? "#f59e0b" : "#22c55e";
      label.innerHTML = '<span class="ema-ve-badge" style="background:' + badgeColor + '"></span>' + (drop.title || "Untitled");
      wrapper.appendChild(label);
      if (!drop.hide_content && drop.content) {
        var contentDiv = document.createElement("div");
        contentDiv.innerHTML = drop.content;
        wrapper.appendChild(contentDiv);
      } else if (drop.hide_content) {
        var placeholder = document.createElement("div");
        placeholder.style.cssText = "padding:12px;text-align:center;font-size:11px;color:#94a3b8;font-family:-apple-system,sans-serif;";
        placeholder.textContent = "Content hidden";
        wrapper.appendChild(placeholder);
      } else {
        var empty = document.createElement("div");
        empty.style.cssText = "padding:8px;text-align:center;font-size:11px;color:#94a3b8;font-style:italic;font-family:-apple-system,sans-serif;";
        empty.textContent = "Empty content drop";
        wrapper.appendChild(empty);
      }
      if (drop.hide_target) {
        var hiddenBadge = document.createElement("div");
        hiddenBadge.className = "ema-ve-hidden-indicator";
        hiddenBadge.textContent = "TARGET HIDDEN";
        wrapper.appendChild(hiddenBadge);
        target.classList.add("ema-ve-target-outline");
        target.style.opacity = "0.3";
      } else {
        target.style.opacity = "";
        target.classList.add("ema-ve-target-outline");
      }
      if (drop.placement === "above") {
        target.parentNode.insertBefore(wrapper, target);
      } else {
        target.parentNode.insertBefore(wrapper, target.nextSibling);
      }
      wrapper.addEventListener("click", function(e) {
        e.preventDefault();
        e.stopPropagation();
        selectDrop(drop.id);
        window.parent.postMessage({ type: "ema-editor-drop-selected", dropId: drop.id }, "*");
      });
      if (selectedId === drop.id) {
        wrapper.classList.add("ema-ve-selected");
      }
      return wrapper;
    }

    function selectDrop(id) {
      selectedId = id;
      var allOverlays = document.querySelectorAll(".ema-ve-overlay");
      for (var i = 0; i < allOverlays.length; i++) {
        allOverlays[i].classList.remove("ema-ve-selected");
      }
      var el = document.querySelector('[data-ema-ve-drop="' + id + '"]');
      if (el) {
        el.classList.add("ema-ve-selected");
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    function renderAllDrops(drops) {
      var existing = document.querySelectorAll("[data-ema-ve-drop]");
      for (var i = 0; i < existing.length; i++) {
        if (existing[i].parentNode) existing[i].parentNode.removeChild(existing[i]);
      }
      var targets = document.querySelectorAll(".ema-ve-target-outline");
      for (var j = 0; j < targets.length; j++) {
        targets[j].classList.remove("ema-ve-target-outline");
        targets[j].style.opacity = "";
      }
      editorDrops = drops;
      var currentPath = window.location.pathname;
      drops.forEach(function(drop) {
        if (drop.page_path) {
          var dp = drop.page_path;
          var cp = currentPath;
          if (cp.charAt(cp.length - 1) === "/") cp = cp.slice(0, -1);
          if (dp.charAt(dp.length - 1) === "/") dp = dp.slice(0, -1);
          if (cp !== dp) return;
        }
        buildDropElement(drop);
      });
    }

    window.addEventListener("message", function(e) {
      if (!e.data || !e.data.type) return;
      if (e.data.type === "ema-editor-init") {
        renderAllDrops(e.data.drops || []);
      } else if (e.data.type === "ema-editor-update-drop") {
        var dropData = e.data;
        for (var i = 0; i < editorDrops.length; i++) {
          if (editorDrops[i].id === dropData.dropId || editorDrops[i].id === dropData.id) {
            editorDrops[i] = {
              id: dropData.id || dropData.dropId,
              title: dropData.title || editorDrops[i].title,
              selector: dropData.selector || editorDrops[i].selector,
              placement: dropData.placement || editorDrops[i].placement,
              content: dropData.content !== undefined ? dropData.content : editorDrops[i].content,
              hide_target: dropData.hide_target !== undefined ? dropData.hide_target : editorDrops[i].hide_target,
              hide_content: dropData.hide_content !== undefined ? dropData.hide_content : editorDrops[i].hide_content,
              style_overrides: dropData.style_overrides || editorDrops[i].style_overrides,
              page_path: dropData.page_path !== undefined ? dropData.page_path : editorDrops[i].page_path
            };
            buildDropElement(editorDrops[i]);
            break;
          }
        }
      } else if (e.data.type === "ema-editor-select-drop") {
        if (e.data.dropId) {
          selectDrop(e.data.dropId);
        } else {
          selectedId = null;
          var all = document.querySelectorAll(".ema-ve-overlay");
          for (var k = 0; k < all.length; k++) all[k].classList.remove("ema-ve-selected");
        }
      }
    });

    document.addEventListener("click", function(e) {
      var link = e.target.closest ? e.target.closest("a[href]") : null;
      if (link) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    function editorReady() {
      window.parent.postMessage({ type: "ema-editor-ready" }, "*");
      console.log("[EMA Launchpad] Visual Editor mode active");
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", editorReady);
    } else {
      editorReady();
    }
    return;
  }

  var API_TOKEN = "${env.api_token}";
  var API_BASE = "${serverBase}";
  var API_KEY = "${publicAnonKey}";
  var LS_KEY = "sa_dismissed";
  var SS_KEY = "sa_dismissed_session";
  var VISITOR_KEY = "sa_visitor_id";

  var memoryDismissed = [];
  var activeTrackers = [];
  var userAttributes = {};
  var initialized = false;

  // SVG icon paths for Support Hub (Lucide 24x24 viewBox)
  var ICON_SVGS = {
    HelpCircle: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    BookOpen: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    Link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    Phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    Mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    MessageCircle: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    FileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
    Users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    Shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    Heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
    Star: '<polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>',
    Zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    Globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    Clock: '<circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/>',
    MapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    Bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    Gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    Lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    AlertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    CheckCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    ExternalLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    Headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    Video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    Settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    LifeBuoy: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>',
    Compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24,7.76 14.12,14.12 7.76,16.24 9.88,9.88"/>',
    BookMarked: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><polyline points="10,2 10,10 13,7 16,10 16,2"/>',
    Megaphone: '<path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    Bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>'
  };

  function svgIcon(name, size, color) {
    var paths = ICON_SVGS[name] || ICON_SVGS.HelpCircle;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }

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
    return null;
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
    // Build URL with user attributes as query params for server-side filtering
    var url = API_BASE + "/api/embed/" + API_TOKEN;
    var params = [];
    for (var k in userAttributes) {
      if (userAttributes.hasOwnProperty(k)) {
        params.push(encodeURIComponent(k) + "=" + encodeURIComponent(userAttributes[k]));
      }
    }
    if (params.length > 0) url += "?" + params.join("&");

    fetch(url, {
      headers: {
        "Authorization": "Bearer " + API_KEY,
        "apikey": API_KEY
      }
    })
      .then(function(r) { return r.json(); })
      .then(function(data) {
        console.log("[EMA Launchpad] Received:", JSON.stringify(Object.keys(data || {})));
        var announcements = Array.isArray(data) ? data : (data.announcements || []);
        activeTrackers = Array.isArray(data) ? [] : (data.trackers || []);
        var contentDrops = data.content_drops || [];
        console.log("[EMA Launchpad] " + announcements.length + " announcement(s), " + activeTrackers.length + " tracker(s), " + contentDrops.length + " content drop(s)");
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
          recordImpression(ann.id);
        });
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
              } catch (err) {}
            });
          }, true);
        }
        // Content Drops — inject text blocks into the DOM flow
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
              console.warn("[EMA Launchpad] Content Drop '" + drop.id + "': no element found for selector '" + drop.selector + "'");
              return;
            }
            var wrapper = document.createElement("div");
            wrapper.id = "ema-drop-" + drop.id;
            wrapper.className = "ema-content-drop";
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
            // Ensure all child elements also inherit the host page font
            var dropStyle = document.createElement("style");
            dropStyle.textContent = "#ema-drop-" + drop.id + " *{font-family:inherit}";
            wrapper.appendChild(dropStyle);
            wrapper.innerHTML += drop.content;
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
              target.setAttribute("data-ema-hidden", "true");
              target.style.display = "none";
              console.log("[EMA Launchpad] Content Drop '" + drop.id + "': target element hidden");
            }
            console.log("[EMA Launchpad] Content Drop injected " + drop.placement + " '" + drop.selector + "'" + (drop.hide_target ? " (target hidden)" : ""));
          } catch (err) {
            console.warn("[EMA Launchpad] Content Drop error for '" + drop.selector + "':", err);
          }
        });
        // Support Hub
        var supportHub = data.support_hub || null;
        if (supportHub) {
          createSupportHub(supportHub);
        }
      })
      .catch(function(err) {
        console.error("[EMA Launchpad] Error:", err);
      });
  }

  function createSupportHub(hub) {
    var isRight = hub.bubble_position !== "bottom-left";
    var marginB = (hub.bubble_margin_bottom || 24) + "px";
    var accent = hub.accent_color || "#1B3A8F";
    var textCol = hub.text_color || "#ffffff";
    var sections = hub.sections || [];
    var headerTitle = hub.header_title || "Support Dock";
    var fontFamily = hub.font_family || "system";
    var secTitleFont = hub.section_title_font_family || "system";
    var secTitleColor = hub.section_title_color || "#1f2937";

    // Font stacks
    var FONT_MAP = {
      system: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
      Inter: "'Inter',sans-serif",
      Roboto: "'Roboto',sans-serif",
      "DM Sans": "'DM Sans',sans-serif",
      "Plus Jakarta Sans": "'Plus Jakarta Sans',sans-serif",
      Lato: "'Lato',sans-serif",
      "Open Sans": "'Open Sans',sans-serif",
      Nunito: "'Nunito',sans-serif"
    };
    var fontStack = FONT_MAP[fontFamily] || FONT_MAP.system;
    var secFontStack = FONT_MAP[secTitleFont] || fontStack;

    // Load Google Fonts if needed
    var fontsToLoad = [];
    if (fontFamily !== "system") fontsToLoad.push(fontFamily);
    if (secTitleFont !== "system" && secTitleFont !== fontFamily) fontsToLoad.push(secTitleFont);
    if (fontsToLoad.length > 0) {
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=" +
        fontsToLoad.map(function(f) { return f.replace(/ /g, "+") + ":wght@400;500;600;700"; }).join("&family=") +
        "&display=swap";
      document.head.appendChild(link);
    }

    // Inject styles
    var style = document.createElement("style");
    style.textContent = "#ema-hub-panel a{color:#3b82f6;text-decoration:underline}" +
      "#ema-hub-panel h1{font-size:1.1em;font-weight:700;margin:0 0 6px}" +
      "#ema-hub-panel h2{font-size:1em;font-weight:600;margin:0 0 4px}" +
      "#ema-hub-panel p{margin:0 0 8px}" +
      "#ema-hub-panel ul{list-style:disc;padding-left:18px;margin:0 0 8px}" +
      "#ema-hub-panel ol{list-style:decimal;padding-left:18px;margin:0 0 8px}" +
      "#ema-hub-panel strong{font-weight:700}" +
      "#ema-hub-panel em{font-style:italic}" +
      "#ema-hub-panel hr{border:none;border-top:1px solid #e5e7eb;margin:12px 0}" +
      "#ema-hub-btn{transition:transform 0.2s,box-shadow 0.2s}" +
      "#ema-hub-btn:hover{transform:scale(1.08);box-shadow:0 8px 25px rgba(0,0,0,0.25)}" +
      "#ema-hub-panel{transition:opacity 0.2s,transform 0.2s}" +
      ".ema-hub-row{transition:background 0.15s}" +
      ".ema-hub-row:hover{background:#f3f4f6}";
    document.head.appendChild(style);

    // Bubble button
    var bubbleStyle = hub.bubble_style || "icon";
    var bubbleImageUrl = hub.bubble_image_url || "";
    var bubble = document.createElement("button");
    bubble.id = "ema-hub-btn";
    if (bubbleStyle === "image" && bubbleImageUrl) {
      bubble.style.cssText = "position:fixed;z-index:999998;width:68px;height:68px;border-radius:0;" +
        "border:none;cursor:pointer;padding:0;overflow:visible;" +
        "background:transparent;box-shadow:none;" +
        "bottom:" + marginB + ";" + (isRight ? "right:20px;" : "left:20px;");
      bubble.innerHTML = '<img src="' + bubbleImageUrl + '" alt="Support" style="display:block;width:100%;height:100%;object-fit:contain;" />';
    } else {
      bubble.style.cssText = "position:fixed;z-index:999998;width:56px;height:56px;border-radius:50%;" +
        "border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;" +
        "box-shadow:0 4px 15px rgba(0,0,0,0.2);background:" + accent + ";" +
        "bottom:" + marginB + ";" + (isRight ? "right:24px;" : "left:24px;");
      bubble.innerHTML = svgIcon(hub.bubble_icon || "HelpCircle", 24, textCol);
    }
    var defaultBubbleHtml = bubble.innerHTML;

    // Panel
    var panel = document.createElement("div");
    panel.id = "ema-hub-panel";
    panel.style.cssText = "position:fixed;z-index:999999;width:360px;max-height:500px;" +
      "border-radius:16px;overflow:hidden;display:none;flex-direction:column;" +
      "box-shadow:0 25px 50px rgba(0,0,0,0.2);font-family:" + fontStack + ";" +
      "bottom:calc(" + marginB + " + 68px);" + (isRight ? "right:24px;" : "left:24px;");

    var currentSection = null;
    var chatbotLoaded = {};
    var chatEl = null;

    // Dynamically load a script if not already loaded
    function loadScript(src, cb) {
      if (document.querySelector('script[src="' + src + '"]')) { if (cb) cb(); return; }
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function() { if (cb) cb(); };
      s.onerror = function() { console.error("EMA: Failed to load chatbot script: " + src); };
      document.head.appendChild(s);
    }

    function renderChatbotView(sec) {
      var chatHeader = document.createElement("div");
      chatHeader.style.cssText = "padding:10px 16px;display:flex;align-items:center;gap:8px;" +
        "background:" + (sec.chatbot_header_color || accent) + ";";
      chatHeader.innerHTML = svgIcon("Bot", 16, "#ffffff");
      var chatTitle = document.createElement("span");
      chatTitle.textContent = sec.chatbot_header_title || "AI Assistant";
      chatTitle.style.cssText = "font-size:13px;font-weight:700;color:#ffffff;flex:1;";
      chatHeader.appendChild(chatTitle);

      var chatBody = document.createElement("div");
      chatBody.style.cssText = "flex:1;display:flex;flex-direction:column;min-height:0;background:#ffffff;position:relative;overflow:hidden;";

      // Create or reuse openai-chatkit element
      var chatContainer = document.createElement("div");
      chatContainer.style.cssText = "flex:1;display:flex;flex-direction:column;min-height:0;position:relative;";

      // Show loading state initially
      chatContainer.innerHTML = '<div style="flex:1;display:flex;align-items:center;justify-content:center;padding:40px;"><div style="text-align:center;"><div style="width:32px;height:32px;border:3px solid #e5e7eb;border-top-color:' + (sec.chatbot_header_color || accent) + ';border-radius:50%;animation:ema-spin 0.8s linear infinite;margin:0 auto 12px;"></div><p style="font-size:12px;color:#9ca3af;">Loading chat...</p></div></div>';
      // Add spinner animation
      if (!document.getElementById("ema-spin-style")) {
        var spinStyle = document.createElement("style");
        spinStyle.id = "ema-spin-style";
        spinStyle.textContent = "@keyframes ema-spin{to{transform:rotate(360deg)}}";
        document.head.appendChild(spinStyle);
      }

      function initChat() {
        try {
          if (!chatEl) {
            chatEl = document.createElement("openai-chatkit");
            chatEl.id = "ema-hub-chatbot";
            chatEl.style.cssText = "display:block;width:100%;flex:1;min-height:0;";
          }
          chatContainer.innerHTML = "";
          chatContainer.appendChild(chatEl);

          if (window.customElements && !chatbotLoaded[sec.id]) {
            customElements.whenDefined("openai-chatkit").then(function() {
              if (chatEl && !chatbotLoaded[sec.id]) {
                chatbotLoaded[sec.id] = true;
                var endpoint = sec.chatbot_api_endpoint || "";
                function getSessionUserId() {
                  var uid = sessionStorage.getItem("ema_chat_user_id");
                  if (!uid) {
                    uid = "u_" + Math.random().toString(36).substr(2, 10) + Date.now().toString(36);
                    sessionStorage.setItem("ema_chat_user_id", uid);
                  }
                  return uid;
                }
                var opts = {
                  composer: { placeholder: sec.chatbot_placeholder || "Type a message..." },
                  startScreen: { greeting: sec.chatbot_greeting || "How can I help?" }
                };
                if (endpoint) {
                  opts.api = {
                    getClientSecret: function(current) {
                      return fetch(endpoint, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ user: getSessionUserId() })
                      }).then(function(r) {
                        if (!r.ok) throw new Error("Session request failed");
                        return r.json();
                      }).then(function(d) { return d.client_secret; })
                      .catch(function(err) {
                        console.error("EMA chatbot session error:", err);
                        if (current) return current;
                        throw err;
                      });
                    }
                  };
                }
                chatEl.setOptions(opts);
              }
            });
          }
        } catch (err) {
          console.error("EMA: chatbot init error", err);
          chatContainer.innerHTML = '<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">Failed to load chatbot</div>';
        }
      }

      // Load the script then init
      var scriptUrl = sec.chatbot_script_url || "";
      if (scriptUrl) {
        loadScript(scriptUrl, initChat);
      } else {
        chatContainer.innerHTML = '<div style="padding:20px;text-align:center;color:#9ca3af;font-size:12px;">No chatbot script configured</div>';
      }

      chatBody.appendChild(chatContainer);
      return { header: chatHeader, body: chatBody };
    }

    function renderPanel() {
      panel.innerHTML = "";

      var sec = currentSection !== null ? sections[currentSection] : null;
      var isChatbot = sec && sec.section_type === "chatbot";

      // Accent header bar (compact title bar)
      if (!isChatbot) {
        var header = document.createElement("div");
        header.style.cssText = "padding:12px 20px;display:flex;align-items:center;justify-content:space-between;" +
          "background:" + accent + ";";

        if (currentSection !== null) {
          var back = document.createElement("button");
          back.style.cssText = "display:flex;align-items:center;gap:5px;background:none;border:none;" +
            "color:" + textCol + ";cursor:pointer;opacity:0.85;font-size:12px;font-weight:600;" +
            "padding:0;font-family:" + fontStack + ";";
          back.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + textCol + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg> Back';
          back.onclick = function() { currentSection = null; renderPanel(); };
          header.appendChild(back);
        } else {
          var titleEl = document.createElement("span");
          titleEl.textContent = headerTitle;
          titleEl.style.cssText = "font-size:13px;font-weight:700;color:" + textCol + ";letter-spacing:0.01em;";
          header.appendChild(titleEl);
        }

        var closeBtn = document.createElement("button");
        closeBtn.innerHTML = "&#10005;";
        closeBtn.style.cssText = "background:none;border:none;color:" + textCol + ";cursor:pointer;" +
          "font-size:14px;opacity:0.7;padding:2px;line-height:1;flex-shrink:0;";
        closeBtn.onclick = function() { togglePanel(false); };
        header.appendChild(closeBtn);
        panel.appendChild(header);
      }

      // Body
      if (isChatbot) {
        // Chatbot view — custom header + embedded chat
        var chatView = renderChatbotView(sec);

        // Add back/close buttons to chat header
        var backBtn = document.createElement("button");
        backBtn.style.cssText = "background:none;border:none;color:#ffffff;cursor:pointer;padding:2px;margin-right:4px;display:flex;align-items:center;";
        backBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
        backBtn.onclick = function() { currentSection = null; renderPanel(); };
        chatView.header.insertBefore(backBtn, chatView.header.firstChild);

        var chatClose = document.createElement("button");
        chatClose.innerHTML = "&#10005;";
        chatClose.style.cssText = "background:none;border:none;color:#ffffff;cursor:pointer;" +
          "font-size:14px;opacity:0.7;padding:2px;line-height:1;flex-shrink:0;";
        chatClose.onclick = function() { togglePanel(false); };
        chatView.header.appendChild(chatClose);

        panel.appendChild(chatView.header);
        panel.appendChild(chatView.body);
        panel.style.height = "500px";
        panel.style.maxHeight = "500px";
      } else {
        var body = document.createElement("div");
        body.style.cssText = "background:#ffffff;overflow-y:auto;flex:1;max-height:380px;";
        panel.style.height = "auto";

        if (currentSection !== null) {
          var detailWrap = document.createElement("div");
          detailWrap.style.cssText = "padding:20px 24px;";
          var detailTitle = document.createElement("p");
          detailTitle.textContent = sec ? sec.title : "Section";
          detailTitle.style.cssText = "margin:0 0 10px;font-size:14px;font-weight:700;" +
            "font-family:" + secFontStack + ";color:" + secTitleColor + ";";
          detailWrap.appendChild(detailTitle);
          var content = document.createElement("div");
          content.style.cssText = "font-size:13px;line-height:1.7;color:#374151;";
          content.innerHTML = sec ? sec.content : "<p>No content</p>";
          detailWrap.appendChild(content);
          body.appendChild(detailWrap);
        } else {
          if (hub.welcome_message) {
            var welcomeWrap = document.createElement("div");
            welcomeWrap.style.cssText = "padding:16px 24px 8px;";
            var welcomeP = document.createElement("p");
            welcomeP.textContent = hub.welcome_message;
            welcomeP.style.cssText = "margin:0;font-size:13px;line-height:1.5;color:#6b7280;";
            welcomeWrap.appendChild(welcomeP);
            body.appendChild(welcomeWrap);
          }
          if (sections.length === 0) {
            var empty = document.createElement("div");
            empty.style.cssText = "padding:32px 24px;text-align:center;color:#9ca3af;font-size:13px;";
            empty.textContent = "No sections available";
            body.appendChild(empty);
          } else {
            var listWrap = document.createElement("div");
            listWrap.style.cssText = "padding:4px 0;";
            sections.forEach(function(sec, idx) {
              var row = document.createElement("button");
              row.className = "ema-hub-row";
              row.style.cssText = "width:100%;display:flex;align-items:center;gap:12px;padding:13px 24px;" +
                "border:none;background:none;cursor:pointer;text-align:left;font-family:" + fontStack + ";";
              var iconWrap = document.createElement("div");
              iconWrap.style.cssText = "width:34px;height:34px;border-radius:8px;display:flex;" +
                "align-items:center;justify-content:center;flex-shrink:0;background:" + accent + "14;";
              iconWrap.innerHTML = svgIcon(sec.icon || "FileText", 16, accent);
              row.appendChild(iconWrap);
              var label = document.createElement("span");
              label.textContent = sec.title || "Untitled";
              label.style.cssText = "flex:1;font-size:13px;font-weight:500;overflow:hidden;" +
                "text-overflow:ellipsis;white-space:nowrap;font-family:" + secFontStack + ";color:" + secTitleColor + ";";
              row.appendChild(label);
              var chevron = document.createElement("span");
              chevron.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
              row.appendChild(chevron);
              row.onclick = function() { currentSection = idx; renderPanel(); };
              listWrap.appendChild(row);
            });
            body.appendChild(listWrap);
          }
        }
        panel.appendChild(body);
      }
    }

    var isOpen = false;
    function togglePanel(open) {
      isOpen = typeof open === "boolean" ? open : !isOpen;
      if (isOpen) {
        currentSection = null;
        renderPanel();
        panel.style.display = "flex";
        if (bubbleStyle === "image" && bubbleImageUrl) {
          bubble.style.width = "56px";
          bubble.style.height = "56px";
          bubble.style.borderRadius = "50%";
          bubble.style.overflow = "hidden";
          bubble.style.background = accent;
          bubble.style.boxShadow = "0 4px 15px rgba(0,0,0,0.2)";
          bubble.style.display = "flex";
          bubble.style.alignItems = "center";
          bubble.style.justifyContent = "center";
        }
        bubble.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="' + textCol + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 6-12 12"/><path d="m6 6 12 12"/></svg>';
      } else {
        panel.style.display = "none";
        if (bubbleStyle === "image" && bubbleImageUrl) {
          bubble.style.width = "68px";
          bubble.style.height = "68px";
          bubble.style.borderRadius = "0";
          bubble.style.overflow = "visible";
          bubble.style.background = "transparent";
          bubble.style.boxShadow = "none";
          bubble.style.display = "block";
        }
        bubble.innerHTML = defaultBubbleHtml;
      }
    }

    bubble.onclick = function() { togglePanel(); };
    document.body.appendChild(panel);
    document.body.appendChild(bubble);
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

  // Clean up existing widgets before re-init (for identify re-fetch)
  function cleanup() {
    // Remove banners and modals
    var els = document.querySelectorAll("[id^='sa-banner-'],[id^='sa-modal-']");
    for (var i = 0; i < els.length; i++) {
      if (els[i].parentNode) els[i].parentNode.removeChild(els[i]);
    }
    // Remove content drops
    var drops = document.querySelectorAll("[id^='ema-drop-']");
    for (var j = 0; j < drops.length; j++) {
      if (drops[j].parentNode) drops[j].parentNode.removeChild(drops[j]);
    }
    // Restore any hidden target elements
    var hidden = document.querySelectorAll("[data-ema-hidden]");
    for (var h = 0; h < hidden.length; h++) {
      hidden[h].style.display = "";
      hidden[h].removeAttribute("data-ema-hidden");
    }
    // Remove support hub
    var hubBtn = document.getElementById("ema-hub-btn");
    var hubPanel = document.getElementById("ema-hub-panel");
    if (hubBtn && hubBtn.parentNode) hubBtn.parentNode.removeChild(hubBtn);
    if (hubPanel && hubPanel.parentNode) hubPanel.parentNode.removeChild(hubPanel);
    activeTrackers = [];
  }

  // Expose global identify API for persona targeting
  window.EMALaunchpad = window.EMALaunchpad || {};
  window.EMALaunchpad.identify = function(attrs) {
    if (attrs && typeof attrs === "object") {
      userAttributes = {};
      for (var k in attrs) {
        if (attrs.hasOwnProperty(k)) {
          userAttributes[k] = String(attrs[k]);
        }
      }
    }
    // Re-fetch with new attributes (cleans up and re-renders)
    cleanup();
    init();
  };
  // Allow resetting (logout)
  window.EMALaunchpad.reset = function() {
    userAttributes = {};
    cleanup();
    init();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
</script>`;
}

export function EmbedSnippetSection() {
  const { environments } = useEnvironments();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activeEnvId, setActiveEnvId] = useState<string | null>(null);

  // Default to first environment if none selected
  const currentEnvId = activeEnvId || environments[0]?.id || null;
  const currentEnv = environments.find((e) => e.id === currentEnvId) || null;

  const snippet = currentEnv ? buildSnippet(currentEnv) : "";

  const handleCopy = async () => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      toast.success("Snippet copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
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

  return (
    <div className="border border-border rounded-2xl overflow-hidden bg-card shadow-sm">
      {/* Collapsible header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            <Code2 className="w-5 h-5 text-primary" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-bold text-foreground">
              Embed Snippet
            </h3>
            <p className="text-xs text-muted-foreground">
              JavaScript snippet to embed announcements on your website
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-border px-5 py-4">
          <p className="text-xs text-muted-foreground leading-relaxed mb-4">
            Copy the JavaScript snippet below and paste it into your website's
            HTML, just before the closing{" "}
            <code className="bg-muted px-1 py-0.5 rounded text-foreground">
              &lt;/body&gt;
            </code>{" "}
            tag. Each environment has its own unique snippet with a different API
            token — select the environment below to get the right one.
          </p>

          {/* Persona Targeting guidance */}
          <div className="mb-4 p-3.5 rounded-xl bg-primary/5 border border-primary/10">
            <p className="text-xs font-semibold text-primary mb-1.5">
              Persona Targeting
            </p>
            <p className="text-[11px] text-muted-foreground leading-relaxed mb-2">
              If you've set up targeting on any Launchpad items, call{" "}
              <code className="bg-muted px-1 py-0.5 rounded text-foreground font-mono text-[10px]">
                EMALaunchpad.identify()
              </code>{" "}
              after the snippet loads to tell us who the current user is. Items
              with no targeting are shown to everyone automatically.
            </p>
            <pre className="text-[10px] font-mono text-primary/80 bg-primary/5 rounded-lg px-3 py-2 overflow-x-auto">
{`// Call after your app knows the user's account type
EMALaunchpad.identify({ account_type: 'Guardian' });

// On logout, reset to untargeted items only
EMALaunchpad.reset();`}
            </pre>
          </div>

          {/* Environment Tabs */}
          {environments.length > 0 && (
            <div className="flex gap-1.5 mb-4 p-1 bg-accent/50 rounded-xl w-fit">
              {environments.map((env) => {
                const isActive = env.id === currentEnvId;
                return (
                  <button
                    key={env.id}
                    onClick={() => {
                      setActiveEnvId(env.id);
                      setCopied(false);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    {env.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Token Preview */}
          {currentEnv && (
            <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
              <span>Token:</span>
              <code className="bg-muted px-1.5 py-0.5 rounded font-mono text-foreground">
                {currentEnv.api_token.substring(0, 8)}...
              </code>
            </div>
          )}

          {/* Snippet Code */}
          {currentEnv ? (
            <div className="relative">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e293b] rounded-t-xl border-b border-gray-700">
                <span className="text-xs text-gray-400 font-mono">
                  embed-snippet.html
                  <span className="text-gray-500 ml-2">
                    ({currentEnv.name})
                  </span>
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
              <pre className="bg-[#0f172a] rounded-b-xl p-4 overflow-x-auto max-h-[400px] overflow-y-auto">
                <code className="text-xs text-gray-300 font-mono whitespace-pre leading-relaxed">
                  {snippet}
                </code>
              </pre>
            </div>
          ) : (
            <div className="p-6 bg-accent/50 rounded-xl text-center">
              <p className="text-xs text-muted-foreground">
                Create an environment to generate an embed snippet.
              </p>
            </div>
          )}

          {/* Steps */}
          <div className="mt-4">
            <ol className="space-y-1.5 text-xs text-muted-foreground list-decimal list-inside">
              <li>Select the environment above and copy the snippet</li>
              <li>
                Paste before the closing{" "}
                <code className="bg-muted px-1 py-0.5 rounded text-foreground">
                  &lt;/body&gt;
                </code>{" "}
                tag on your site
              </li>
              <li>Active announcements will automatically appear</li>
              <li>View analytics per announcement from the dashboard</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}