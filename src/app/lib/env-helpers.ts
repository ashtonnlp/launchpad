import type { Announcement, EnvState } from "./types";

/** Any object with env_states (Announcement, EventTracker, etc.) */
interface HasEnvStates {
  env_states?: Record<string, EnvState>;
}

const PUBLISHABLE_FIELDS = [
  "type",
  "content",
  "cta_text",
  "cta_url",
  "bg_color",
  "text_color",
  "position",
  "max_width",
  "display_frequency",
  "target_pages",
  "starts_at",
  "ends_at",
] as const;

/**
 * Get the per-environment state for any entity with env_states.
 * Falls back to { status: "draft", published_snapshot: null } if the env isn't in env_states.
 */
export function getEnvState(entity: HasEnvStates, envId: string): EnvState {
  return entity.env_states?.[envId] ?? { status: "draft", published_snapshot: null };
}

/**
 * Check if the working copy differs from an environment's published snapshot.
 */
export function hasUnpublishedChanges(ann: Announcement, envId: string): boolean {
  const envState = getEnvState(ann, envId);
  if (!envState.published_snapshot) return false;
  if (envState.status !== "active") return false;

  const snapshot = envState.published_snapshot;
  for (const field of PUBLISHABLE_FIELDS) {
    const current = (ann as any)[field];
    const snapped = snapshot[field];
    if (JSON.stringify(current) !== JSON.stringify(snapped)) {
      return true;
    }
  }
  return false;
}

/**
 * Get a display-friendly status string for an announcement in a given environment.
 */
export function getStatusForEnv(entity: HasEnvStates, envId: string): "draft" | "active" | "inactive" {
  return getEnvState(entity, envId).status;
}

/**
 * Check if an entity is active on ANY environment.
 */
export function isActiveAnywhere(entity: HasEnvStates): boolean {
  if (!entity.env_states) return false;
  return Object.values(entity.env_states).some((s) => s.status === "active");
}

/**
 * Get list of environment IDs where the entity is active.
 */
export function getActiveEnvIds(entity: HasEnvStates): string[] {
  if (!entity.env_states) return [];
  return Object.entries(entity.env_states)
    .filter(([, s]) => s.status === "active")
    .map(([id]) => id);
}