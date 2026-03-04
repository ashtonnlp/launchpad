import type { Hono } from "npm:hono";
import * as kv from "./kv_store.tsx";
import {
  generateUUID, invalidateEmbedCache, migrateTracker, buildTrackerSnapshot,
} from "./helpers.tsx";

export function registerTrackerRoutes(app: Hono) {
  const P = "/make-server-5b167842";

  app.get(`${P}/api/trackers`, async (c) => {
    try {
      let trackers = await kv.getByPrefix("tracker:");
      trackers = trackers.map(migrateTracker);
      trackers.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return c.json(trackers);
    } catch (error) {
      console.log("Error fetching trackers:", error);
      return c.json({ error: `Failed to fetch trackers: ${error}` }, 500);
    }
  });

  app.get(`${P}/api/trackers/stats`, async (c) => {
    try {
      const trackers = await kv.getByPrefix("tracker:");
      const stats = [];
      for (const tracker of trackers) {
        // Derive totals from tracker_analytics daily data (same source as analytics tab)
        // to avoid drift between tevt: counter and daily breakdowns
        const analyticsData = (await kv.get(`tracker_analytics:${tracker.id}`)) || { days: {} };
        let total = 0;
        const allVisitors = new Set<string>();
        for (const [, dayData] of Object.entries(analyticsData.days) as [string, any][]) {
          total += dayData.total || 0;
          if (dayData.visitors) dayData.visitors.forEach((v: string) => allVisitors.add(v));
        }
        stats.push({
          tracker_id: tracker.id,
          total,
          unique: allVisitors.size,
        });
      }
      return c.json(stats);
    } catch (error) {
      console.log("Error fetching tracker stats:", error);
      return c.json({ error: `Failed to fetch tracker stats: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/trackers`, async (c) => {
    try {
      const body = await c.req.json();
      const id = generateUUID();
      const now = new Date().toISOString();
      const envStates: Record<string, any> = {};
      const targetEnvId = body._target_env;
      const isPublishing = body._action === "publish" && targetEnvId;
      delete body._action; delete body._target_env;
      if (isPublishing && targetEnvId) {
        envStates[targetEnvId] = { status: "active", published_snapshot: { selector: body.selector || "" } };
      }
      const tracker = {
        id, name: body.name || "Untitled Tracker", selector: body.selector || "",
        description: body.description || "", target_attribute: body.target_attribute || null,
        env_states: envStates, created_at: now, updated_at: now,
      };
      await kv.set(`tracker:${id}`, tracker);
      invalidateEmbedCache();
      return c.json(tracker, 201);
    } catch (error) {
      console.log("Error creating tracker:", error);
      return c.json({ error: `Failed to create tracker: ${error}` }, 500);
    }
  });

  app.put(`${P}/api/trackers/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      const body = await c.req.json();
      let existing = await kv.get(`tracker:${id}`);
      if (!existing) return c.json({ error: "Tracker not found" }, 404);
      existing = migrateTracker(existing);

      const action = body._action;
      const targetEnv = body._target_env;
      delete body._action; delete body._target_env;
      let updated: any;

      if (action === "publish" && targetEnv) {
        updated = { ...existing, ...body, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const snapshot = buildTrackerSnapshot(updated);
        updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
      } else if (action === "save_draft") {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      } else if (action === "set_env_status" && targetEnv) {
        const newStatus = body.status;
        updated = { ...existing, id, env_states: { ...existing.env_states }, updated_at: new Date().toISOString() };
        const cur = updated.env_states[targetEnv] || { status: "draft", published_snapshot: null };
        if (newStatus === "active" && cur.status !== "active") {
          const snapshot = buildTrackerSnapshot(updated);
          updated.env_states[targetEnv] = { status: "active", published_snapshot: snapshot };
        } else if (newStatus === "inactive" || newStatus === "draft") {
          updated.env_states[targetEnv] = { status: newStatus, published_snapshot: cur.published_snapshot };
        }
      } else {
        updated = { ...existing, ...body, id, env_states: existing.env_states, updated_at: new Date().toISOString() };
      }

      await kv.set(`tracker:${id}`, updated);
      invalidateEmbedCache();
      return c.json(updated);
    } catch (error) {
      console.log("Error updating tracker:", error);
      return c.json({ error: `Failed to update tracker: ${error}` }, 500);
    }
  });

  app.delete(`${P}/api/trackers/:id`, async (c) => {
    try {
      const id = c.req.param("id");
      await kv.del(`tracker:${id}`);
      await kv.del(`tevt:${id}`);
      invalidateEmbedCache();
      return c.json({ success: true });
    } catch (error) {
      console.log("Error deleting tracker:", error);
      return c.json({ error: `Failed to delete tracker: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/trackers/:id/reset-stats`, async (c) => {
    try {
      const id = c.req.param("id");
      await kv.del(`tevt:${id}`);
      await kv.del(`tracker_analytics:${id}`);
      return c.json({ success: true });
    } catch (error) {
      console.log("Error resetting tracker stats:", error);
      return c.json({ error: `Failed to reset stats: ${error}` }, 500);
    }
  });

  app.get(`${P}/api/trackers/:id/analytics`, async (c) => {
    try {
      const id = c.req.param("id");
      const start = c.req.query("start");
      const end = c.req.query("end");
      const data = (await kv.get(`tracker_analytics:${id}`)) || { days: {} };
      const days: Record<string, { total: number; unique: number }> = {};
      let totalClicks = 0;
      let allTimeTotal = 0;
      const allVisitors = new Set<string>();
      const allTimeVisitors = new Set<string>();
      for (const [date, dayData] of Object.entries(data.days) as [string, any][]) {
        // Always accumulate all-time totals
        allTimeTotal += dayData.total || 0;
        if (dayData.visitors) dayData.visitors.forEach((v: string) => allTimeVisitors.add(v));
        // Apply date filter for range totals
        if (start && date < start) continue;
        if (end && date > end) continue;
        days[date] = { total: dayData.total || 0, unique: dayData.visitors?.length || 0 };
        totalClicks += dayData.total || 0;
        if (dayData.visitors) dayData.visitors.forEach((v: string) => allVisitors.add(v));
      }
      return c.json({
        tracker_id: id, days,
        summary: {
          total_clicks: totalClicks, unique_clickers: allVisitors.size,
          days_count: Object.keys(days).length,
          all_time_total: allTimeTotal, all_time_unique: allTimeVisitors.size,
        },
      });
    } catch (error) {
      console.log("Error fetching tracker analytics:", error);
      return c.json({ error: `Failed to fetch tracker analytics: ${error}` }, 500);
    }
  });

  app.post(`${P}/api/trackers/:id/duplicate`, async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await kv.get(`tracker:${id}`);
      if (!existing) return c.json({ error: "Tracker not found" }, 404);
      const newId = generateUUID();
      const now = new Date().toISOString();
      const migrated = migrateTracker(existing);
      const dup = { ...migrated, id: newId, name: `${migrated.name} (Copy)`, env_states: {}, created_at: now, updated_at: now };
      delete dup.active; delete dup.environment_id;
      await kv.set(`tracker:${newId}`, dup);
      invalidateEmbedCache();
      return c.json(dup, 201);
    } catch (error) {
      console.log("Error duplicating tracker:", error);
      return c.json({ error: `Failed to duplicate tracker: ${error}` }, 500);
    }
  });
}