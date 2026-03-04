import type { Hono } from "npm:hono";
import * as kv from "./kv_store.tsx";
import {
  generateUUID, invalidateEmbedCache, migrateAnnouncement, buildSnapshot,
} from "./helpers.tsx";

export function registerAnnouncementRoutes(app: Hono) {
  const P = "/make-server-5b167842";

  app.get(`${P}/api/announcements`, async (c) => {
    try {
      let anns = await kv.getByPrefix("ann:");
      anns = anns.map(migrateAnnouncement);
      anns.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return c.json(anns);
    } catch (error) {
      console.log("Error fetching announcements:", error);
      return c.json({ error: `Failed to fetch announcements: ${error}` }, 500);
    }
  });

  app.get(`${P}/api/announcements/stats`, async (c) => {
    try {
      const announcements = await kv.getByPrefix("ann:");
      const stats = [];
      for (const ann of announcements) {
        const data = (await kv.get(`ann_analytics:${ann.id}`)) || { days: {} };
        let totalViews = 0;
        const allVisitors = new Set<string>();
        for (const dayData of Object.values(data.days) as any[]) {
          totalViews += dayData.total || 0;
          if (dayData.visitors) dayData.visitors.forEach((v: string) => allVisitors.add(v));
        }
        stats.push({ announcement_id: ann.id, total_views: totalViews, unique_visitors: allVisitors.size });
      }
      return c.json(stats);
    } catch (error) {
      console.log("Error fetching announcement stats:", error);
      return c.json({ error: `Failed to fetch announcement stats: ${error}` }, 500);
    }
  });

  app.get(`${P}/api/announcements/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const ann = await kv.get(`ann:${id}`);
      if (!ann) return c.json({ error: "Announcement not found" }, 404);
      return c.json(migrateAnnouncement(ann));
    } catch (error) {
      console.log("Error fetching announcement:", error);
      return c.json({ error: `Failed to fetch announcement: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/announcements`, async (c) => {
    try {
      const body = await c.req.json();
      const id = generateUUID();
      const now = new Date().toISOString();
      const envStates: Record<string, any> = {};
      const targetEnvId = body._target_env;
      const isPublishing = body._action === "publish" && targetEnvId;
      delete body._action; delete body._target_env;

      if (isPublishing && targetEnvId) {
        const snapshot = buildSnapshot(body);
        envStates[targetEnvId] = { status: "active", published_snapshot: snapshot };
      }

      const ann: any = {
        id, title: body.title || "Untitled", type: body.type || "banner",
        content: body.content || "", cta_text: body.cta_text || null, cta_url: body.cta_url || null,
        bg_color: body.bg_color || "#4f46e5", text_color: body.text_color || "#ffffff",
        position: body.position || "top", max_width: body.max_width || "480",
        display_frequency: body.display_frequency || "once", target_pages: body.target_pages || [],
        starts_at: body.starts_at || null, ends_at: body.ends_at || null,
        target_attribute: body.target_attribute || null,
        env_states: envStates, created_at: now, updated_at: now,
      };
      await kv.set(`ann:${id}`, ann);
      invalidateEmbedCache();
      return c.json(ann, 201);
    } catch (error) {
      console.log("Error creating announcement:", error);
      return c.json({ error: `Failed to create announcement: ${error}` }, 500);
    }
  });

  app.put(`${P}/api/announcements/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const body = await c.req.json();
      let existing = await kv.get(`ann:${id}`);
      if (!existing) return c.json({ error: "Announcement not found" }, 404);
      existing = migrateAnnouncement(existing);

      const action = body._action;
      const targetEnv = body._target_env;
      const envStatuses = body._env_statuses;
      delete body._action; delete body._target_env; delete body._env_statuses;

      let updated: any;

      if (action === "discard_changes" && targetEnv) {
        const envState = existing.env_states[targetEnv];
        if (envState?.published_snapshot) {
          updated = { ...existing, ...envState.published_snapshot, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
        } else {
          updated = { ...existing, id, updated_at: new Date().toISOString() };
        }
      } else if (action === "publish" && targetEnv) {
        updated = { ...existing, ...body, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const snapshot = buildSnapshot(updated);
        updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
      } else if (action === "save_draft") {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      } else if (action === "set_env_status" && envStatuses) {
        updated = { ...existing, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        for (const [envId, newStatus] of Object.entries(envStatuses) as [string, string][]) {
          const cur = updated.env_states[envId] || { status: "draft", published_snapshot: null };
          if (newStatus === "active" && cur.status !== "active") {
            const snapshot = buildSnapshot(updated);
            updated.env_states[envId] = { status: "active", published_snapshot: snapshot };
          } else if (newStatus === "inactive" || newStatus === "draft") {
            updated.env_states[envId] = { status: newStatus, published_snapshot: cur.published_snapshot };
          }
        }
      } else {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      }

      await kv.set(`ann:${id}`, updated);
      invalidateEmbedCache();
      return c.json(updated);
    } catch (error) {
      console.log("Error updating announcement:", error);
      return c.json({ error: `Failed to update announcement: ${error}` }, 500);
    }
  });

  app.delete(`${P}/api/announcements/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      await kv.del(`ann:${id}`);
      invalidateEmbedCache();
      return c.json({ success: true });
    } catch (error) {
      console.log("Error deleting announcement:", error);
      return c.json({ error: `Failed to delete announcement: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/announcements/:id/duplicate`, async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await kv.get(`ann:${id}`);
      if (!existing) return c.json({ error: "Announcement not found" }, 404);
      const newId = generateUUID();
      const now = new Date().toISOString();
      const migrated = migrateAnnouncement(existing);
      const dup = { ...migrated, id: newId, title: `${migrated.title} (Copy)`, env_states: {}, created_at: now, updated_at: now };
      delete dup.status; delete dup.has_unpublished_changes; delete dup.published_snapshot; delete dup.environment_id;
      await kv.set(`ann:${newId}`, dup);
      invalidateEmbedCache();
      return c.json(dup, 201);
    } catch (error) {
      console.log("Error duplicating announcement:", error);
      return c.json({ error: `Failed to duplicate announcement: ${error}` }, 500);
    }
  });

  // ─── ANNOUNCEMENT ANALYTICS ───
  app.get(`${P}/api/announcements/:id/analytics`, async (c) => {
    try {
      const id = c.req.param("id");
      const start = c.req.query("start");
      const end = c.req.query("end");
      const data = (await kv.get(`ann_analytics:${id}`)) || { days: {} };
      const days: Record<string, { total: number; unique: number }> = {};
      let totalViews = 0;
      const allVisitors = new Set<string>();
      for (const [date, dayData] of Object.entries(data.days) as [string, any][]) {
        if (start && date < start) continue;
        if (end && date > end) continue;
        days[date] = { total: dayData.total || 0, unique: dayData.visitors?.length || 0 };
        totalViews += dayData.total || 0;
        if (dayData.visitors) dayData.visitors.forEach((v: string) => allVisitors.add(v));
      }
      return c.json({ announcement_id: id, days, summary: { total_views: totalViews, unique_visitors: allVisitors.size, days_count: Object.keys(days).length } });
    } catch (error) {
      console.log("Error fetching announcement analytics:", error);
      return c.json({ error: `Failed to fetch analytics: ${error}` }, 500);
    }
  });
}