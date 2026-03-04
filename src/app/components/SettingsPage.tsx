import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  Layers,
  Key,
  Calendar,
  Activity,
  Zap,
  Database,
  Clock,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEnvironments } from "../hooks/useEnvironments";
import * as api from "../lib/api";
import { toast } from "sonner";
import { EmbedSnippetSection } from "./EmbedSnippetSection";

interface CacheStats {
  hits: number;
  misses: number;
  hit_rate: number;
  total_entries: number;
  active_entries: number;
  ttl_seconds: number;
  total_requests: number;
}

export function SettingsPage() {
  const { environments, refreshEnvironments, loading } = useEnvironments();
  const [newEnvName, setNewEnvName] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null);
  const [cacheLoading, setCacheLoading] = useState(false);

  const fetchCacheStats = useCallback(async () => {
    setCacheLoading(true);
    try {
      const stats = await api.getCacheStats();
      setCacheStats(stats);
    } catch (err) {
      console.error("Failed to fetch cache stats:", err);
    } finally {
      setCacheLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCacheStats();
    const interval = setInterval(fetchCacheStats, 15000);
    return () => clearInterval(interval);
  }, [fetchCacheStats]);

  const handleCreate = async () => {
    if (!newEnvName.trim()) {
      toast.error("Environment name is required");
      return;
    }
    setCreating(true);
    try {
      await api.createEnvironment(newEnvName.trim());
      toast.success("Environment created");
      setNewEnvName("");
      setShowCreateForm(false);
      await refreshEnvironments();
    } catch (err) {
      console.error(err);
      toast.error("Failed to create environment");
    } finally {
      setCreating(false);
    }
  };

  const handleRegenerate = async (id: string) => {
    setRegeneratingId(id);
    try {
      await api.regenerateToken(id);
      toast.success("Token regenerated — update your embed snippet!");
      await refreshEnvironments();
    } catch (err) {
      console.error(err);
      toast.error("Failed to regenerate token");
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.deleteEnvironment(deleteId);
      toast.success("Environment deleted");
      await refreshEnvironments();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete environment");
    }
    setDeleteId(null);
  };

  const handleCopyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(token);
      toast.success("Token copied");
      setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = token;
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        textarea.style.top = "-9999px";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopiedToken(token);
        toast.success("Token copied");
        setTimeout(() => setCopiedToken(null), 2000);
      } catch {
        toast.error("Failed to copy — please select the token manually");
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
      <div className="px-8 pt-8 pb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              Settings
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage environments, tokens, and embed configuration
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
          >
            <Plus className="w-4 h-4" />
            New Environment
          </motion.button>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-8 pb-8">
        <div className="max-w-3xl">
          {/* Section Header */}
          <div className="mb-5">
            <h2 className="text-sm font-bold text-foreground mb-1">
              Environments
            </h2>
            <p className="text-xs text-muted-foreground">
              Each environment has its own API token and embed snippet.
              Use different environments for staging and production.
            </p>
          </div>

          {/* Create Form */}
          <AnimatePresence>
            {showCreateForm && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mb-5 p-6 bg-card rounded-2xl border border-border shadow-sm"
              >
                <h3 className="text-sm font-bold text-foreground mb-4">
                  Create New Environment
                </h3>
                <div className="flex gap-2.5">
                  <input
                    type="text"
                    value={newEnvName}
                    onChange={(e) => setNewEnvName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreate();
                    }}
                    placeholder="e.g., Staging, Production"
                    className="flex-1 px-4 py-2.5 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 transition-all"
                    autoFocus
                  />
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleCreate}
                    disabled={creating}
                    className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-50 shadow-md shadow-primary/20"
                  >
                    Create
                  </motion.button>
                  <button
                    onClick={() => {
                      setShowCreateForm(false);
                      setNewEnvName("");
                    }}
                    className="px-4 py-2.5 bg-accent text-foreground rounded-xl text-sm font-semibold hover:bg-muted transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Environment List */}
          <div className="space-y-3">
            {environments.map((env, index) => (
              <motion.div
                key={env.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="p-5 bg-card border border-border rounded-2xl shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Layers className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        {env.name}
                      </h3>
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
                        <Calendar className="w-3 h-3" />
                        Created{" "}
                        {new Date(env.created_at).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          }
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setDeleteId(env.id)}
                    className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5 p-3.5 bg-accent/50 rounded-xl border border-border">
                  <Key className="w-4 h-4 text-muted-foreground shrink-0" />
                  <code className="flex-1 text-xs font-mono text-foreground truncate">
                    {env.api_token}
                  </code>
                  <button
                    onClick={() => handleCopyToken(env.api_token)}
                    className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground shrink-0"
                    title="Copy token"
                  >
                    {copiedToken === env.api_token ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={() => handleRegenerate(env.id)}
                    disabled={regeneratingId === env.id}
                    className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground shrink-0 disabled:opacity-50"
                    title="Regenerate token"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${
                        regeneratingId === env.id ? "animate-spin" : ""
                      }`}
                    />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          {environments.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-16"
            >
              <div className="w-16 h-16 bg-card rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-border">
                <Layers className="w-7 h-7 text-muted-foreground" />
              </div>
              <p className="text-base font-semibold text-foreground mb-1">
                No environments
              </p>
              <p className="text-sm text-muted-foreground">
                Create your first environment to get started
              </p>
            </motion.div>
          )}

          {/* Cache Performance */}
          <div className="mt-10 pt-8 border-t border-border">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-bold text-foreground">
                Embed Cache Performance
              </h2>
              <button
                onClick={fetchCacheStats}
                disabled={cacheLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground bg-card rounded-xl border border-border hover:bg-accent transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${cacheLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-5">
              Server-side in-memory cache for the public embed endpoint. Auto-refreshes every 15s.
            </p>

            {cacheStats ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    {
                      icon: Zap,
                      iconColor: "text-amber-500",
                      iconBg: "bg-amber-50",
                      label: "Hit Rate",
                      value: `${cacheStats.hit_rate}%`,
                      sub: `${cacheStats.total_requests} total requests`,
                    },
                    {
                      icon: Activity,
                      iconColor: "text-emerald-500",
                      iconBg: "bg-emerald-50",
                      label: "Hits / Misses",
                      value: `${cacheStats.hits} / ${cacheStats.misses}`,
                      sub: "cache hits vs DB queries",
                    },
                    {
                      icon: Database,
                      iconColor: "text-primary",
                      iconBg: "bg-primary/10",
                      label: "Cached",
                      value: cacheStats.active_entries.toString(),
                      sub: `of ${cacheStats.total_entries} entries active`,
                    },
                    {
                      icon: Clock,
                      iconColor: "text-blue-500",
                      iconBg: "bg-blue-50",
                      label: "TTL",
                      value: `${cacheStats.ttl_seconds}s`,
                      sub: "cache lifetime per entry",
                    },
                  ].map((card, i) => (
                    <motion.div
                      key={card.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="p-4 bg-card border border-border rounded-2xl shadow-sm"
                    >
                      <div className="flex items-center gap-1.5 mb-2">
                        <div className={`w-7 h-7 rounded-lg ${card.iconBg} flex items-center justify-center`}>
                          <card.icon className={`w-3.5 h-3.5 ${card.iconColor}`} />
                        </div>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                          {card.label}
                        </span>
                      </div>
                      <p className="text-xl font-bold text-foreground">{card.value}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {card.sub}
                      </p>
                    </motion.div>
                  ))}
                </div>

                {cacheStats.total_requests > 0 && (
                  <div className="mt-4 p-4 bg-card rounded-2xl border border-border shadow-sm">
                    <div className="flex items-center gap-2.5 mb-2">
                      <div className="flex-1 h-2.5 bg-accent rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${cacheStats.hit_rate}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                      <span className="text-xs font-mono font-bold text-muted-foreground w-12 text-right">
                        {cacheStats.hit_rate}%
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {cacheStats.hit_rate >= 80
                        ? "Excellent cache performance — most requests are served from memory."
                        : cacheStats.hit_rate >= 50
                        ? "Good cache performance — consider increasing TTL for higher hit rates."
                        : "Cache is warming up. Hit rate will improve with more traffic."}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="p-8 bg-card rounded-2xl border border-border text-center shadow-sm">
                <p className="text-xs text-muted-foreground">
                  {cacheLoading ? "Loading cache stats..." : "Cache stats unavailable"}
                </p>
              </div>
            )}
          </div>

          {/* Embed Snippet */}
          <div className="mt-10 pt-8 border-t border-border">
            <div className="mb-5">
              <h2 className="text-sm font-bold text-foreground mb-1">
                Embed Snippet
              </h2>
              <p className="text-xs text-muted-foreground">
                Install this JavaScript snippet on your website to display announcements and track analytics.
              </p>
            </div>
            <EmbedSnippetSection />
          </div>
        </div>
      </div>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {deleteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={() => setDeleteId(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              className="relative bg-card rounded-2xl p-7 max-w-sm w-full mx-4 shadow-2xl shadow-black/10 border border-border"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-[15px] font-bold text-foreground">
                  Delete Environment
                </h3>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                This will delete the environment and all its announcements. Any
                embed snippets using this token will stop working.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => setDeleteId(null)}
                  className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 text-sm font-semibold text-white bg-destructive rounded-xl hover:opacity-90 transition-opacity"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}