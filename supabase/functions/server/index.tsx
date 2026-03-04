import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import {
  getSupabaseAdmin, generateUUID, invalidateEmbedCache,
  getCached, setCache, bumpCacheHit, bumpCacheMiss, getCacheStats,
  getClientIp, checkRateLimit, isValidUUID, isValidVisitorId, MAX_VISITOR_ID_LEN,
  migrateAnnouncement, migrateTracker, migrateSupportHub, migrateContentDrop,
  sanitizeForEmbedMultiEnv,
} from "./helpers.tsx";
import { registerAnnouncementRoutes } from "./ann_routes.tsx";
import { registerTrackerRoutes } from "./tracker_routes.tsx";
import { registerHubRoutes } from "./hub_routes.tsx";
import { registerDropRoutes } from "./drop_routes.tsx";

const app = new Hono();

// ─── MIDDLEWARE ───
app.use("*", logger(console.log));
app.use(
  "/*",
  cors({
    origin: (origin: string) => origin,
    allowHeaders: ["Content-Type", "Authorization", "apikey", "x-user-token"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length", "X-Cache", "X-RateLimit-Remaining"],
    maxAge: 600,
  })
);

// Auth middleware
app.use("/make-server-5b167842/api/*", async (c, next) => {
  const path = c.req.path;
  if (
    path.includes("/api/embed/") ||
    path.includes("/api/auth/") ||
    path === "/make-server-5b167842/api/seed"
  ) {
    return next();
  }
  const userToken = c.req.header("x-user-token");
  if (!userToken) {
    return c.json({ error: "Authentication required. Please log in to access admin routes." }, 401);
  }
  try {
    const supabase = getSupabaseAdmin();
    const { data: { user }, error } = await supabase.auth.getUser(userToken);
    if (error || !user) {
      return c.json({ error: "Invalid or expired session. Please log in again." }, 401);
    }
    c.set("userId", user.id);
    c.set("userEmail", user.email);
  } catch (err) {
    console.log("[Auth] Verification error:", err);
    return c.json({ error: `Auth verification failed: ${err}` }, 401);
  }
  await next();
});

// Health check
app.get("/make-server-5b167842/health", (c) => c.json({ status: "ok" }));

// ─── AUTH ───
app.post("/make-server-5b167842/api/auth/signup", async (c) => {
  try {
    const body = await c.req.json();
    const { email, password, name } = body;
    if (!email || !password) return c.json({ error: "Email and password are required" }, 400);
    if (typeof password !== "string" || password.length < 6) return c.json({ error: "Password must be at least 6 characters" }, 400);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.admin.createUser({
      email, password, user_metadata: { name: name || email.split("@")[0] }, email_confirm: true,
    });
    if (error) return c.json({ error: `Signup failed: ${error.message}` }, 400);
    return c.json({ user: { id: data.user.id, email: data.user.email } }, 201);
  } catch (error) {
    console.log("[Auth] Signup error:", error);
    return c.json({ error: `Signup error: ${error}` }, 500);
  }
});

// ─── SEED ───
app.post("/make-server-5b167842/api/seed", async (c) => {
  try {
    const supabase = getSupabaseAdmin();
    try {
      const { error: createErr } = await supabase.auth.admin.createUser({
        email: "admin@announcements.local", password: "admin123456",
        user_metadata: { name: "Admin" }, email_confirm: true,
      });
      if (createErr) console.log("[Seed] Admin user creation result:", createErr.message);
      else console.log("[Seed] Created default admin user");
    } catch (authErr) {
      console.log("[Seed] Admin user may already exist:", authErr);
    }

    const existing = await kv.get("seed_done");
    if (existing) return c.json({ message: "Already seeded" });

    const envId = generateUUID(), apiToken = generateUUID();
    const testEnvId = generateUUID(), testApiToken = generateUUID();
    const now = new Date().toISOString();

    const env = { id: envId, name: "Production", api_token: apiToken, created_at: now };
    const testEnv = { id: testEnvId, name: "Test", api_token: testApiToken, created_at: now };
    await kv.set(`env:${envId}`, env);
    await kv.set(`env:${testEnvId}`, testEnv);

    const ann1Content = {
      type: "banner", content: "Summer Sale! Get 30% off all plans with code SUMMER30",
      cta_text: "Shop Now", cta_url: "https://example.com/sale",
      bg_color: "#4f46e5", text_color: "#ffffff", position: "top", max_width: "480",
      display_frequency: "once", target_pages: [], starts_at: null, ends_at: null,
    };
    const ann1Id = generateUUID();
    const ann1 = {
      id: ann1Id, title: "Holiday Sale Banner", ...ann1Content,
      env_states: {
        [envId]: { status: "active", published_snapshot: { ...ann1Content } },
        [testEnvId]: { status: "active", published_snapshot: { ...ann1Content } },
      },
      created_at: now, updated_at: now,
    };

    const ann2Id = generateUUID();
    const ann2 = {
      id: ann2Id, title: "Maintenance Notice Modal", type: "modal",
      content: "We will be performing scheduled maintenance on March 1st from 2:00 AM to 6:00 AM UTC. During this time, some services may be temporarily unavailable.",
      cta_text: "Learn More", cta_url: "https://example.com/status",
      bg_color: "#1e293b", text_color: "#ffffff", position: "top", target_pages: [],
      max_width: "480", display_frequency: "once", starts_at: null, ends_at: null,
      env_states: {}, created_at: now, updated_at: now,
    };

    const ann3Id = generateUUID();
    const ann3 = {
      id: ann3Id, title: "Cookie Consent Banner", type: "banner",
      content: "We use cookies to improve your experience. By continuing to use our site, you agree to our cookie policy.",
      cta_text: "Accept", cta_url: null, bg_color: "#0f172a", text_color: "#f8fafc",
      position: "bottom", target_pages: [], max_width: "480", display_frequency: "once",
      starts_at: null, ends_at: null,
      env_states: { [testEnvId]: { status: "inactive", published_snapshot: null } },
      created_at: now, updated_at: now,
    };

    await kv.mset([`ann:${ann1Id}`, `ann:${ann2Id}`, `ann:${ann3Id}`], [ann1, ann2, ann3]);
    await kv.set("seed_done", true);
    invalidateEmbedCache();
    return c.json({ message: "Seeded successfully", environment: env });
  } catch (error) {
    console.log("Error seeding data:", error);
    return c.json({ error: `Seed error: ${error}` }, 500);
  }
});

// ─── ENVIRONMENTS ───
app.get("/make-server-5b167842/api/environments", async (c) => {
  try {
    return c.json(await kv.getByPrefix("env:"));
  } catch (error) {
    return c.json({ error: `Failed to fetch environments: ${error}` }, 500);
  }
});

app.post("/make-server-5b167842/api/environments", async (c) => {
  try {
    const body = await c.req.json();
    const id = generateUUID();
    const env = { id, name: body.name || "New Environment", api_token: generateUUID(), created_at: new Date().toISOString() };
    await kv.set(`env:${id}`, env);
    return c.json(env, 201);
  } catch (error) {
    return c.json({ error: `Failed to create environment: ${error}` }, 500);
  }
});

app.put("/make-server-5b167842/api/environments/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const body = await c.req.json();
    const existing = await kv.get(`env:${id}`);
    if (!existing) return c.json({ error: "Environment not found" }, 404);
    const updated = { ...existing, ...body, id };
    await kv.set(`env:${id}`, updated);
    invalidateEmbedCache();
    return c.json(updated);
  } catch (error) {
    return c.json({ error: `Failed to update environment: ${error}` }, 500);
  }
});

app.delete("/make-server-5b167842/api/environments/:id", async (c) => {
  try {
    const id = c.req.param("id");
    await kv.del(`env:${id}`);
    const allAnns = await kv.getByPrefix("ann:");
    for (const ann of allAnns) {
      const m = migrateAnnouncement(ann);
      if (m.env_states?.[id]) { delete m.env_states[id]; await kv.set(`ann:${m.id}`, m); }
    }
    const allTrackers = await kv.getByPrefix("tracker:");
    for (const t of allTrackers) {
      const m = migrateTracker(t);
      if (m.env_states?.[id]) { delete m.env_states[id]; await kv.set(`tracker:${m.id}`, m); }
    }
    const allHubs = await kv.getByPrefix("hub:");
    for (const h of allHubs) {
      const m = migrateSupportHub(h);
      if (m.env_states?.[id]) { delete m.env_states[id]; await kv.set(`hub:${m.id}`, m); }
    }
    const allDrops = await kv.getByPrefix("drop:");
    for (const d of allDrops) {
      const m = migrateContentDrop(d);
      if (m.env_states?.[id]) { delete m.env_states[id]; await kv.set(`drop:${m.id}`, m); }
    }
    invalidateEmbedCache();
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: `Failed to delete environment: ${error}` }, 500);
  }
});

app.put("/make-server-5b167842/api/environments/:id/regenerate-token", async (c) => {
  try {
    const id = c.req.param("id");
    const existing = await kv.get(`env:${id}`);
    if (!existing) return c.json({ error: "Environment not found" }, 404);
    existing.api_token = generateUUID();
    await kv.set(`env:${id}`, existing);
    invalidateEmbedCache();
    return c.json(existing);
  } catch (error) {
    return c.json({ error: `Failed to regenerate token: ${error}` }, 500);
  }
});

// ─── REGISTER CRUD ROUTES ───
registerAnnouncementRoutes(app);
registerTrackerRoutes(app);
registerHubRoutes(app);
registerDropRoutes(app);

// ─── EMBED PUBLIC ENDPOINT ───
app.get("/make-server-5b167842/api/embed/:api_token", async (c) => {
  try {
    const ip = getClientIp(c);
    const rl = checkRateLimit(`embed-get:${ip}`, 120, 60_000);
    c.header("X-RateLimit-Remaining", String(rl.remaining));
    if (!rl.allowed) return c.json({ error: "Rate limit exceeded. Try again later." }, 429);

    const apiToken = c.req.param("api_token");
    if (!isValidUUID(apiToken)) return c.json({ error: "Invalid token format" }, 400);

    // Parse user attributes from query params for server-side targeting
    const userAttrs: Record<string, string> = {};
    const reservedParams = new Set(["_t"]); // reserved query params
    const url = new URL(c.req.url);
    for (const [key, val] of url.searchParams.entries()) {
      if (!reservedParams.has(key) && val) {
        userAttrs[key] = val;
      }
    }
    const hasAttrs = Object.keys(userAttrs).length > 0;
    const attrsKey = hasAttrs ? ":" + JSON.stringify(Object.entries(userAttrs).sort()) : "";

    const cacheKey = `embed:${apiToken}${attrsKey}`;
    const cached = getCached(cacheKey);
    if (cached) {
      bumpCacheHit();
      c.header("X-Cache", "HIT");
      c.header("Cache-Control", "no-store");
      return c.json(cached);
    }
    bumpCacheMiss();

    const envs = await kv.getByPrefix("env:");
    const env = envs.find((e: any) => e.api_token === apiToken);
    if (!env) return c.json({ error: "Invalid API token" }, 404);

    // Helper: check if an item's target_attribute matches user attributes
    function matchesTargeting(item: any): boolean {
      const ta = item.target_attribute;
      // No targeting = show to everyone
      if (!ta || !ta.key || !ta.value) return true;
      // Has targeting but user has no attributes = hide
      if (!hasAttrs) return false;
      // Check if user attribute matches
      return userAttrs[ta.key] === ta.value;
    }

    const allAnns = await kv.getByPrefix("ann:");
    const now = new Date();
    const active = allAnns
      .map(migrateAnnouncement)
      .filter((a: any) => {
        const envState = a.env_states?.[env.id];
        if (!envState || envState.status !== "active") return false;
        const source = envState.published_snapshot || a;
        if (source.starts_at && new Date(source.starts_at) > now) return false;
        if (source.ends_at && new Date(source.ends_at) < now) return false;
        // Server-side targeting filter
        if (!matchesTargeting(source)) return false;
        return true;
      })
      .map((a: any) => {
        const sanitized = sanitizeForEmbedMultiEnv(a, env.id);
        // Strip target_attribute from public response — visitor doesn't need it
        delete sanitized.target_attribute;
        return sanitized;
      });

    const allTrackers = await kv.getByPrefix("tracker:");
    const activeTrackers = allTrackers
      .map(migrateTracker)
      .filter((t: any) => {
        const es = t.env_states?.[env.id];
        if (!es || es.status !== "active") return false;
        const source = es.published_snapshot || t;
        if (!matchesTargeting(source)) return false;
        return true;
      })
      .map((t: any) => {
        const es = t.env_states[env.id];
        return { id: t.id, selector: es?.published_snapshot?.selector || t.selector };
      });

    const allHubs = await kv.getByPrefix("hub:");
    const activeHub = allHubs
      .filter((h: any) => {
        const es = h.env_states?.[env.id];
        if (!es || es.status !== "active") return false;
        const source = es.published_snapshot || h;
        if (!matchesTargeting(source)) return false;
        return true;
      })
      .map((h: any) => {
        const es = h.env_states[env.id];
        const s = es?.published_snapshot || h;
        return {
          id: h.id,
          header_title: s.header_title || s.title || "Support Dock",
          welcome_message: s.welcome_message,
          accent_color: s.accent_color,
          text_color: s.text_color,
          font_family: s.font_family || "system",
          section_title_font_family: s.section_title_font_family || "system",
          section_title_color: s.section_title_color || "#1f2937",
          bubble_icon: s.bubble_icon,
          bubble_style: s.bubble_style || "icon",
          bubble_image_url: s.bubble_image_url || "",
          bubble_position: s.bubble_position,
          bubble_margin_bottom: s.bubble_margin_bottom,
          sections: s.sections || [],
        };
      })[0] || null;

    const allDrops = await kv.getByPrefix("drop:");
    console.log("[Embed] Found", allDrops.length, "total content drop(s) in KV");
    const activeDrops = allDrops
      .map(migrateContentDrop)
      .filter((d: any) => {
        const es = d.env_states?.[env.id];
        if (!es || es.status !== "active") {
          console.log("[Embed] Drop", d.id, "skipped: status =", es?.status || "no env_state for", env.id);
          return false;
        }
        const source = es.published_snapshot || d;
        if (!matchesTargeting(source)) return false;
        return true;
      })
      .map((d: any) => {
        const es = d.env_states[env.id];
        const s = es?.published_snapshot || d;
        return {
          id: d.id,
          selector: s.selector || d.selector,
          placement: s.placement || d.placement || "below",
          content: s.content || d.content || "",
          hide_target: s.hide_target ?? d.hide_target ?? false,
          hide_content: s.hide_content ?? d.hide_content ?? false,
          style_overrides: s.style_overrides || d.style_overrides || {},
          page_path: s.page_path || d.page_path || "",
        };
      });

    const responseData = { announcements: active, trackers: activeTrackers, support_hub: activeHub, content_drops: activeDrops };
    setCache(cacheKey, responseData);
    c.header("X-Cache", "MISS");
    c.header("Cache-Control", "no-store");
    return c.json(responseData);
  } catch (error) {
    console.log("Error fetching embed data:", error);
    return c.json({ error: `Failed to fetch embed data: ${error}` }, 500);
  }
});

// ─── CACHE STATS ───
app.get("/make-server-5b167842/api/cache/stats", (c) => c.json(getCacheStats()));

// ─── DISMISS ───
app.post("/make-server-5b167842/api/embed/dismiss", async (c) => {
  try {
    const ip = getClientIp(c);
    const rl = checkRateLimit(`embed-dismiss:${ip}`, 30, 60_000);
    c.header("X-RateLimit-Remaining", String(rl.remaining));
    if (!rl.allowed) return c.json({ error: "Rate limit exceeded" }, 429);

    const { announcement_id, visitor_id } = await c.req.json();
    if (!isValidUUID(announcement_id)) return c.json({ error: "Invalid announcement_id: must be a valid UUID" }, 400);
    if (!isValidVisitorId(visitor_id)) return c.json({ error: `Invalid visitor_id: must be 1-${MAX_VISITOR_ID_LEN} alphanumeric/dash/underscore characters` }, 400);

    await kv.set(`dismiss:${announcement_id}:${visitor_id}`, {
      id: generateUUID(), announcement_id, visitor_id, dismissed_at: new Date().toISOString(),
    });
    return c.json({ success: true });
  } catch (error) {
    console.log("Error recording dismissal:", error);
    return c.json({ error: `Failed to record dismissal: ${error}` }, 500);
  }
});

// ─── IMPRESSION ───
app.post("/make-server-5b167842/api/embed/impression", async (c) => {
  try {
    const ip = getClientIp(c);
    const rl = checkRateLimit(`embed-imp:${ip}`, 120, 60_000);
    c.header("X-RateLimit-Remaining", String(rl.remaining));
    if (!rl.allowed) return c.json({ error: "Rate limit exceeded" }, 429);

    const { announcement_id, visitor_id } = await c.req.json();
    if (!isValidUUID(announcement_id)) return c.json({ error: "Invalid announcement_id" }, 400);
    if (!isValidVisitorId(visitor_id)) return c.json({ error: "Invalid visitor_id" }, 400);

    const MAX_DAILY_UNIQUE = 10_000;
    const today = new Date().toISOString().slice(0, 10);
    const analyticsKey = `ann_analytics:${announcement_id}`;
    const existing = (await kv.get(analyticsKey)) || { days: {} };
    if (!existing.days[today]) existing.days[today] = { total: 0, visitors: [] };
    const dayData = existing.days[today];
    dayData.total += 1;
    if (dayData.visitors.indexOf(visitor_id) === -1 && dayData.visitors.length < MAX_DAILY_UNIQUE) {
      dayData.visitors.push(visitor_id);
    }
    await kv.set(analyticsKey, existing);
    return c.json({ success: true });
  } catch (error) {
    console.log("Error recording impression:", error);
    return c.json({ error: `Failed to record impression: ${error}` }, 500);
  }
});

// ─── TRACK EVENT ───
app.post("/make-server-5b167842/api/embed/track", async (c) => {
  try {
    const ip = getClientIp(c);
    const rl = checkRateLimit(`embed-track:${ip}`, 60, 60_000);
    c.header("X-RateLimit-Remaining", String(rl.remaining));
    if (!rl.allowed) return c.json({ error: "Rate limit exceeded" }, 429);

    const { tracker_id, visitor_id } = await c.req.json();
    if (!isValidUUID(tracker_id)) return c.json({ error: "Invalid tracker_id: must be a valid UUID" }, 400);
    if (!isValidVisitorId(visitor_id)) return c.json({ error: `Invalid visitor_id: must be 1-${MAX_VISITOR_ID_LEN} alphanumeric/dash/underscore characters` }, 400);

    const MAX_UNIQUE_VISITORS = 10_000;
    const evtKey = `tevt:${tracker_id}`;
    const existing = (await kv.get(evtKey)) || { total: 0, unique_visitors: [] };
    existing.total += 1;
    if (existing.unique_visitors.indexOf(visitor_id) === -1 && existing.unique_visitors.length < MAX_UNIQUE_VISITORS) {
      existing.unique_visitors.push(visitor_id);
    }
    await kv.set(evtKey, existing);

    const today = new Date().toISOString().slice(0, 10);
    const analyticsKey = `tracker_analytics:${tracker_id}`;
    const analyticsData = (await kv.get(analyticsKey)) || { days: {} };
    if (!analyticsData.days[today]) analyticsData.days[today] = { total: 0, visitors: [] };
    analyticsData.days[today].total += 1;
    if (analyticsData.days[today].visitors.indexOf(visitor_id) === -1 && analyticsData.days[today].visitors.length < MAX_UNIQUE_VISITORS) {
      analyticsData.days[today].visitors.push(visitor_id);
    }
    await kv.set(analyticsKey, analyticsData);
    return c.json({ success: true });
  } catch (error) {
    console.log("Error tracking event:", error);
    return c.json({ error: `Failed to track event: ${error}` }, 500);
  }
});

Deno.serve(app.fetch);