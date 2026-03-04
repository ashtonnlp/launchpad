import type { Hono } from "npm:hono";
import * as kv from "./kv_store.tsx";
import {
  generateUUID, invalidateEmbedCache, migrateContentDrop, buildDropSnapshot,
} from "./helpers.tsx";

export function registerDropRoutes(app: Hono) {
  const P = "/make-server-5b167842";

  // List all content drops
  app.get(`${P}/api/content-drops`, async (c) => {
    try {
      let drops = await kv.getByPrefix("drop:");
      drops = drops.map(migrateContentDrop);
      drops.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return c.json(drops);
    } catch (error) {
      console.log("Error fetching content drops:", error);
      return c.json({ error: `Failed to fetch content drops: ${error}` }, 500);
    }
  });

  // Create content drop
  app.post(`${P}/api/content-drops`, async (c) => {
    try {
      const body = await c.req.json();
      const id = generateUUID();
      const now = new Date().toISOString();
      const envStates: Record<string, any> = {};
      const targetEnvId = body._target_env;
      const isPublishing = body._action === "publish" && targetEnvId;
      delete body._action; delete body._target_env;

      const drop = {
        id,
        title: body.title || "Untitled Content Drop",
        selector: body.selector || "",
        placement: body.placement || "below",
        content: body.content || "",
        hide_target: body.hide_target || false,
        hide_content: body.hide_content || false,
        page_path: body.page_path || "",
        style_overrides: body.style_overrides || {},
        target_attribute: body.target_attribute || null,
        env_states: envStates,
        created_at: now,
        updated_at: now,
      };

      if (isPublishing && targetEnvId) {
        const snapshot = buildDropSnapshot(drop);
        drop.env_states[targetEnvId] = { status: "active", published_snapshot: snapshot };
      }

      await kv.set(`drop:${id}`, drop);
      invalidateEmbedCache();
      return c.json(drop, 201);
    } catch (error) {
      console.log("Error creating content drop:", error);
      return c.json({ error: `Failed to create content drop: ${error}` }, 500);
    }
  });

  // Update content drop
  app.put(`${P}/api/content-drops/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const body = await c.req.json();
      let existing = await kv.get(`drop:${id}`);
      if (!existing) return c.json({ error: "Content drop not found" }, 404);
      existing = migrateContentDrop(existing);

      const action = body._action;
      const targetEnv = body._target_env;
      delete body._action; delete body._target_env;
      let updated: any;

      if (action === "publish" && targetEnv) {
        updated = { ...existing, ...body, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const snapshot = buildDropSnapshot(updated);
        updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
      } else if (action === "save_draft") {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      } else if (action === "set_env_status" && targetEnv) {
        const newStatus = body.status;
        updated = { ...existing, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const cur = updated.env_states[targetEnv] || { status: "draft", published_snapshot: null };
        if (newStatus === "active" && cur.status !== "active") {
          const snapshot = buildDropSnapshot(updated);
          updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
        } else if (newStatus === "inactive" || newStatus === "draft") {
          updated.env_states[targetEnv] = { status: newStatus, published_snapshot: cur.published_snapshot };
        }
      } else {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      }

      await kv.set(`drop:${id}`, updated);
      invalidateEmbedCache();
      return c.json(updated);
    } catch (error) {
      console.log("Error updating content drop:", error);
      return c.json({ error: `Failed to update content drop: ${error}` }, 500);
    }
  });

  // Delete content drop
  app.delete(`${P}/api/content-drops/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      await kv.del(`drop:${id}`);
      invalidateEmbedCache();
      return c.json({ success: true });
    } catch (error) {
      console.log("Error deleting content drop:", error);
      return c.json({ error: `Failed to delete content drop: ${error}` }, 500);
    }
  });

  // Duplicate content drop
  app.post(`${P}/api/content-drops/:id/duplicate`, async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await kv.get(`drop:${id}`);
      if (!existing) return c.json({ error: "Content drop not found" }, 404);
      const newId = generateUUID();
      const now = new Date().toISOString();
      const migrated = migrateContentDrop(existing);
      const dup = { ...migrated, id: newId, title: `${migrated.title} (Copy)`, env_states: {}, created_at: now, updated_at: now };
      await kv.set(`drop:${newId}`, dup);
      invalidateEmbedCache();
      return c.json(dup, 201);
    } catch (error) {
      console.log("Error duplicating content drop:", error);
      return c.json({ error: `Failed to duplicate content drop: ${error}` }, 500);
    }
  });

  // Bulk publish / unpublish content drops
  app.post(`${P}/api/content-drops/bulk-action`, async (c) => {
    try {
      const body = await c.req.json();
      const { ids, action, target_env, override_hide_target, override_hide_content } = body;
      if (!Array.isArray(ids) || !action || !target_env) {
        return c.json({ error: "ids (array), action ('publish'|'unpublish'), and target_env are required" }, 400);
      }

      const results: any[] = [];
      for (const dropId of ids) {
        let existing = await kv.get(`drop:${dropId}`);
        if (!existing) { results.push({ id: dropId, error: "not found" }); continue; }
        existing = migrateContentDrop(existing);

        let updated: any;
        if (action === "publish") {
          updated = { ...existing, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
          // Apply field overrides before building snapshot
          if (typeof override_hide_target === "boolean") updated.hide_target = override_hide_target;
          if (typeof override_hide_content === "boolean") updated.hide_content = override_hide_content;
          // Persist overrides back to the drop itself
          await kv.set(`drop:${dropId}`, updated);
          const snapshot = buildDropSnapshot(updated);
          updated.env_states[target_env] = { status: "active", published_snapshot: snapshot };
        } else if (action === "unpublish") {
          updated = { ...existing, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
          const cur = updated.env_states[target_env] || { status: "draft", published_snapshot: null };
          updated.env_states[target_env] = { status: "inactive", published_snapshot: cur.published_snapshot };
        } else {
          results.push({ id: dropId, error: "unknown action" }); continue;
        }

        await kv.set(`drop:${dropId}`, updated);
        results.push({ id: dropId, success: true });
      }

      invalidateEmbedCache();
      return c.json({ results, count: results.filter(r => r.success).length });
    } catch (error) {
      console.log("Error in bulk action:", error);
      return c.json({ error: `Bulk action failed: ${error}` }, 500);
    }
  });
}