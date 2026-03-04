import { projectId, publicAnonKey } from "/utils/supabase/info";
import { supabase } from "./supabase";

const BASE = `https://${projectId}.supabase.co/functions/v1/make-server-5b167842/api`;

/**
 * Module-level access token store (set by AuthProvider).
 * Used as a fast synchronous source; getSession() is the fallback.
 */
let _accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  _accessToken = token;
}

/**
 * Resolve the current JWT. Prefers the module-level cache set by AuthProvider;
 * falls back to supabase.auth.getSession() for resilience against HMR resets.
 */
async function resolveAccessToken(): Promise<string | null> {
  if (_accessToken) return _accessToken;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token ?? null;
    if (token) _accessToken = token; // re-populate cache
    return token;
  } catch {
    return null;
  }
}

/**
 * Force-refresh the session and update the module-level token cache.
 * Returns the new access token or null if refresh failed.
 */
async function refreshAndResolveToken(): Promise<string | null> {
  try {
    const { data: { session }, error } = await supabase.auth.refreshSession();
    if (error || !session?.access_token) {
      console.warn("[API] Token refresh failed:", error?.message);
      return null;
    }
    _accessToken = session.access_token;
    return _accessToken;
  } catch {
    return null;
  }
}

function buildHeaders(accessToken: string | null, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: publicAnonKey,
    // Always send the anon key as Authorization for the Supabase edge function
    // gateway — the gateway validates this header and rejects expired JWTs.
    Authorization: `Bearer ${publicAnonKey}`,
    ...(extra || {}),
  };

  // Pass the user JWT in a custom header that bypasses gateway validation.
  // The server auth middleware reads from x-user-token instead of Authorization.
  if (accessToken) {
    headers["x-user-token"] = accessToken;
  }
  return headers;
}

async function request(path: string, options: RequestInit = {}) {
  const accessToken = await resolveAccessToken();
  const extraHeaders = (options.headers as Record<string, string>) || {};
  const headers = buildHeaders(accessToken, extraHeaders);

  let res = await fetch(`${BASE}${path}`, { ...options, headers });

  // If we got a 401 and had a token, try refreshing it and retry once
  if (res.status === 401 && accessToken) {
    const freshToken = await refreshAndResolveToken();
    if (freshToken) {
      const retryHeaders = buildHeaders(freshToken, extraHeaders);
      res = await fetch(`${BASE}${path}`, { ...options, headers: retryHeaders });
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    console.error(`[API] ${options.method || "GET"} ${path} → ${res.status}:`, err);
    throw new Error(err.error || err.message || err.msg || `Request failed: ${res.status}`);
  }
  return res.json();
}

// Environments
export const getEnvironments = () => request("/environments");
export const createEnvironment = (name: string) =>
  request("/environments", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
export const updateEnvironment = (id: string, data: any) =>
  request(`/environments/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteEnvironment = (id: string) =>
  request(`/environments/${id}`, { method: "DELETE" });
export const regenerateToken = (id: string) =>
  request(`/environments/${id}/regenerate-token`, { method: "PUT" });

// Announcements
export const getAnnouncements = () =>
  request("/announcements");
export const getAnnouncement = (id: string) =>
  request(`/announcements/${id}`);
export const createAnnouncement = (data: any) =>
  request("/announcements", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateAnnouncement = (id: string, data: any) =>
  request(`/announcements/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteAnnouncement = (id: string) =>
  request(`/announcements/${id}`, { method: "DELETE" });
export const duplicateAnnouncement = (id: string) =>
  request(`/announcements/${id}/duplicate`, { method: "POST" });

// Seed (public — no auth required)
export const seedData = () => request("/seed", { method: "POST" });

// Cache
export const getCacheStats = () => request("/cache/stats");

// Event Trackers
export const getTrackers = () =>
  request("/trackers");
export const createTracker = (data: any) =>
  request("/trackers", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateTracker = (id: string, data: any) =>
  request(`/trackers/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteTracker = (id: string) =>
  request(`/trackers/${id}`, { method: "DELETE" });
export const getTrackerStats = () =>
  request("/trackers/stats");
export const resetTrackerStats = (trackerId: string) =>
  request(`/trackers/${trackerId}/reset-stats`, { method: "POST" });
export const duplicateTracker = (id: string) =>
  request(`/trackers/${id}/duplicate`, { method: "POST" });

export const getTrackerAnalytics = (
  id: string,
  start?: string,
  end?: string
) => {
  const params = new URLSearchParams();
  if (start) params.set("start", start);
  if (end) params.set("end", end);
  const qs = params.toString();
  return request(`/trackers/${id}/analytics${qs ? `?${qs}` : ""}`);
};

// Announcement Analytics
export const getAnnouncementStats = () =>
  request("/announcements/stats");

export const getAnnouncementAnalytics = (
  id: string,
  start?: string,
  end?: string
) => {
  const params = new URLSearchParams();
  if (start) params.set("start", start);
  if (end) params.set("end", end);
  const qs = params.toString();
  return request(`/announcements/${id}/analytics${qs ? `?${qs}` : ""}`);
};

// Support Hubs
export const getSupportHubs = () => request("/support-hubs");
export const getSupportHub = (id: string) => request(`/support-hubs/${id}`);
export const createSupportHub = (data: any) =>
  request("/support-hubs", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateSupportHub = (id: string, data: any) =>
  request(`/support-hubs/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteSupportHub = (id: string) =>
  request(`/support-hubs/${id}`, { method: "DELETE" });
export const duplicateSupportHub = (id: string) =>
  request(`/support-hubs/${id}/duplicate`, { method: "POST" });

// Content Drops
export const getContentDrops = () => request("/content-drops");
export const getContentDrop = (id: string) => request(`/content-drops/${id}`);
export const createContentDrop = (data: any) =>
  request("/content-drops", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateContentDrop = (id: string, data: any) =>
  request(`/content-drops/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteContentDrop = (id: string) =>
  request(`/content-drops/${id}`, { method: "DELETE" });
export const duplicateContentDrop = (id: string) =>
  request(`/content-drops/${id}/duplicate`, { method: "POST" });
export const bulkActionContentDrops = (data: {
  ids: string[];
  action: "publish" | "unpublish";
  target_env: string;
  override_hide_target?: boolean | null;
  override_hide_content?: boolean | null;
}) =>
  request("/content-drops/bulk-action", {
    method: "POST",
    body: JSON.stringify(data),
  });