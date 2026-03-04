import { createClient } from "npm:@supabase/supabase-js@2";

// ─── SUPABASE ADMIN CLIENT ───
export function getSupabaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
}

// ─── IN-MEMORY CACHE ───
interface CacheEntry { data: any; timestamp: number; }
const embedCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60_000;
let cacheHits = 0;
let cacheMisses = 0;

export function getCached(key: string): any | null {
  const entry = embedCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) { embedCache.delete(key); return null; }
  return entry.data;
}
export function setCache(key: string, data: any): void {
  embedCache.set(key, { data, timestamp: Date.now() });
}
export function invalidateEmbedCache(): void {
  embedCache.clear();
  console.log("[Cache] Embed cache invalidated");
}
export function getCacheStats() {
  const now = Date.now();
  let activeEntries = 0;
  embedCache.forEach((entry) => { if (now - entry.timestamp <= CACHE_TTL_MS) activeEntries++; });
  return {
    hits: cacheHits, misses: cacheMisses,
    hit_rate: cacheHits + cacheMisses > 0 ? Math.round((cacheHits / (cacheHits + cacheMisses)) * 100) : 0,
    total_entries: embedCache.size, active_entries: activeEntries,
    ttl_seconds: CACHE_TTL_MS / 1000, total_requests: cacheHits + cacheMisses,
  };
}
export function bumpCacheHit() { cacheHits++; }
export function bumpCacheMiss() { cacheMisses++; }

// ─── RATE LIMITING ───
interface RateLimitEntry { count: number; resetAt: number; }
const rateLimitStore = new Map<string, RateLimitEntry>();
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore) { if (now > entry.resetAt) rateLimitStore.delete(key); }
}, 120_000);

export function getClientIp(c: any): string {
  return c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || c.req.header("x-real-ip") || "unknown";
}
export function checkRateLimit(key: string, maxRequests: number, windowMs: number) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs };
  }
  if (entry.count >= maxRequests) return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count, resetAt: entry.resetAt };
}

// ─── INPUT VALIDATION ───
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VISITOR_ID_LEN = 64;
const VISITOR_ID_RE = /^[a-zA-Z0-9_-]+$/;
export { MAX_VISITOR_ID_LEN };

export function isValidUUID(s: unknown): s is string { return typeof s === "string" && UUID_RE.test(s); }
export function isValidVisitorId(s: unknown): s is string {
  return typeof s === "string" && s.length > 0 && s.length <= MAX_VISITOR_ID_LEN && VISITOR_ID_RE.test(s);
}
export function generateUUID(): string { return crypto.randomUUID(); }

// ─── SNAPSHOT HELPERS ───
const PUBLISHABLE_FIELDS = [
  "type","content","cta_text","cta_url","bg_color","text_color",
  "position","max_width","display_frequency","target_pages","starts_at","ends_at",
  "target_attribute",
] as const;

export function buildSnapshot(ann: any): Record<string, any> {
  const snap: Record<string, any> = {};
  for (const f of PUBLISHABLE_FIELDS) { if (ann[f] !== undefined) snap[f] = ann[f]; }
  return snap;
}
export function buildTrackerSnapshot(tracker: any): Record<string, any> {
  return { selector: tracker.selector, target_attribute: tracker.target_attribute || null };
}

const HUB_PUBLISHABLE_FIELDS = [
  "header_title","welcome_message","accent_color","text_color","font_family",
  "section_title_font_family","section_title_color","bubble_icon","bubble_style",
  "bubble_image_url","bubble_position","bubble_margin_bottom","sections",
  "target_attribute",
] as const;

export function buildHubSnapshot(hub: any): Record<string, any> {
  const snap: Record<string, any> = {};
  for (const f of HUB_PUBLISHABLE_FIELDS) { if (hub[f] !== undefined) snap[f] = hub[f]; }
  return snap;
}

const DROP_PUBLISHABLE_FIELDS = [
  "selector", "placement", "content", "hide_target", "hide_content", "style_overrides", "target_attribute", "page_path",
] as const;

export function buildDropSnapshot(drop: any): Record<string, any> {
  const snap: Record<string, any> = {};
  for (const f of DROP_PUBLISHABLE_FIELDS) { if (drop[f] !== undefined) snap[f] = drop[f]; }
  return snap;
}

// ─── MIGRATIONS ───
export function migrateAnnouncement(ann: any): any {
  if (ann.environment_id && !ann.env_states) {
    const envId = ann.environment_id;
    ann.env_states = { [envId]: { status: ann.status || "draft", published_snapshot: ann.published_snapshot || null } };
    delete ann.environment_id; delete ann.status; delete ann.published_snapshot; delete ann.has_unpublished_changes;
  }
  if (!ann.env_states) ann.env_states = {};
  return ann;
}

export function migrateTracker(tracker: any): any {
  if (tracker.environment_id && !tracker.env_states) {
    const envId = tracker.environment_id;
    const wasActive = tracker.active !== undefined ? tracker.active : true;
    const snapshot = { selector: tracker.selector };
    tracker.env_states = { [envId]: { status: wasActive ? "active" : "inactive", published_snapshot: wasActive ? snapshot : null } };
    delete tracker.environment_id; delete tracker.active;
  }
  if (!tracker.env_states) tracker.env_states = {};
  return tracker;
}

export function migrateSupportHub(hub: any): any {
  if (hub.environment_id && !hub.env_states) {
    const envId = hub.environment_id;
    const wasActive = hub.active !== undefined ? hub.active : true;
    const snapshot = buildHubSnapshot(hub);
    hub.env_states = { [envId]: { status: wasActive ? "active" : "inactive", published_snapshot: wasActive ? snapshot : null } };
    delete hub.environment_id; delete hub.active;
  }
  if (!hub.env_states) hub.env_states = {};
  return hub;
}

export function migrateContentDrop(drop: any): any {
  if (!drop.env_states) drop.env_states = {};
  return drop;
}

// ─── EMBED SANITIZERS ───
const EMBED_PUBLIC_FIELDS = [
  "id","type","content","cta_text","cta_url","bg_color","text_color",
  "position","max_width","display_frequency","target_pages","starts_at","ends_at",
  "target_attribute",
] as const;

export function sanitizeForEmbedMultiEnv(ann: any, envId: string): Record<string, any> {
  const envState = ann.env_states?.[envId];
  const source = envState?.published_snapshot || ann;
  const clean: Record<string, any> = { id: ann.id };
  for (const field of EMBED_PUBLIC_FIELDS) {
    if (field === "id") continue;
    if (source[field] !== undefined) clean[field] = source[field];
  }
  return clean;
}