import type { Hono } from "npm:hono";
import * as kv from "./kv_store.tsx";
import { generateUUID, invalidateEmbedCache, buildHubSnapshot } from "./helpers.tsx";

export function registerHubRoutes(app: Hono) {
  const P = "/make-server-5b167842";

  app.get(`${P}/api/support-hubs`, async (c) => {
    try {
      const hubs = await kv.getByPrefix("hub:");
      return c.json(hubs);
    } catch (error) {
      console.log("Error listing support hubs:", error);
      return c.json({ error: `Failed to list support hubs: ${error}` }, 500);
    }
  });

  app.get(`${P}/api/support-hubs/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const hub = await kv.get(`hub:${id}`);
      if (!hub) return c.json({ error: "Support hub not found" }, 404);
      return c.json(hub);
    } catch (error) {
      console.log("Error fetching support hub:", error);
      return c.json({ error: `Failed to fetch support hub: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/support-hubs`, async (c) => {
    try {
      const body = await c.req.json();
      const id = generateUUID();
      const now = new Date().toISOString();
      const hub = {
        id,
        title: body.title || "Support Dock",
        header_title: body.header_title || body.title || "Support Dock",
        welcome_message: body.welcome_message || "Welcome! How can we help you today?",
        accent_color: body.accent_color || "#1B3A8F",
        text_color: body.text_color || "#ffffff",
        font_family: body.font_family || "system",
        section_title_font_family: body.section_title_font_family || "system",
        section_title_color: body.section_title_color || "#1f2937",
        bubble_icon: body.bubble_icon || "HelpCircle",
        bubble_style: body.bubble_style || "icon",
        bubble_image_url: body.bubble_image_url || "",
        bubble_position: body.bubble_position || "bottom-right",
        bubble_margin_bottom: body.bubble_margin_bottom ?? 24,
        sections: body.sections || [],
        target_attribute: body.target_attribute || null,
        env_states: {},
        created_at: now,
        updated_at: now,
      };
      await kv.set(`hub:${id}`, hub);
      return c.json(hub, 201);
    } catch (error) {
      console.log("Error creating support hub:", error);
      return c.json({ error: `Failed to create support hub: ${error}` }, 500);
    }
  });

  app.put(`${P}/api/support-hubs/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const body = await c.req.json();
      const existing = await kv.get(`hub:${id}`);
      if (!existing) return c.json({ error: "Support hub not found" }, 404);
      if (!existing.env_states) existing.env_states = {};

      const action = body._action;
      const targetEnv = body._target_env;
      delete body._action; delete body._target_env;
      let updated: any;

      if (action === "publish" && targetEnv) {
        updated = { ...existing, ...body, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const snapshot = buildHubSnapshot(updated);
        updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
      } else if (action === "unpublish" && targetEnv) {
        updated = { ...existing, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const cur = updated.env_states[targetEnv] || { status: "draft", published_snapshot: null };
        updated.env_states[targetEnv] = { status: "inactive", published_snapshot: cur.published_snapshot };
      } else if (action === "save_draft") {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      } else {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      }

      await kv.set(`hub:${id}`, updated);
      invalidateEmbedCache();
      return c.json(updated);
    } catch (error) {
      console.log("Error updating support hub:", error);
      return c.json({ error: `Failed to update support hub: ${error}` }, 500);
    }
  });

  app.delete(`${P}/api/support-hubs/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      await kv.del(`hub:${id}`);
      invalidateEmbedCache();
      return c.json({ success: true });
    } catch (error) {
      console.log("Error deleting support hub:", error);
      return c.json({ error: `Failed to delete support hub: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/support-hubs/:id/duplicate`, async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await kv.get(`hub:${id}`);
      if (!existing) return c.json({ error: "Support hub not found" }, 404);
      const newId = generateUUID();
      const now = new Date().toISOString();
      const dup = { ...existing, id: newId, title: `${existing.title} (Copy)`, env_states: {}, created_at: now, updated_at: now };
      await kv.set(`hub:${newId}`, dup);
      invalidateEmbedCache();
      return c.json(dup, 201);
    } catch (error) {
      console.log("Error duplicating support hub:", error);
      return c.json({ error: `Failed to duplicate support hub: ${error}` }, 500);
    }
  });
}