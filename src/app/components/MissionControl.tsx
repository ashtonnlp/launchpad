import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import {
  Megaphone,
  MessageSquare,
  MousePointerClick,
  LifeBuoy,
  Radio,
  ChevronLeft,
  ChevronRight,
  Zap,
  Eye,
  AlertTriangle,
  Clock,
  ArrowRight,
  Activity,
  Shield,
  X,
  FileText,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  isToday,
  parseISO,
} from "date-fns";
import { useEnvironments } from "../hooks/useEnvironments";
import * as api from "../lib/api";
import { getEnvState } from "../lib/env-helpers";
import type {
  Announcement,
  EventTracker,
  SupportHub,
  ContentDrop,
  TrackerStats,
  Environment,
} from "../lib/types";
import { createPortal } from "react-dom";

// ─── Sparkline ───────────────────────────────────────────────
function Sparkline({
  data,
  color = "#1B3A8F",
  height = 32,
  width = 80,
}: {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}) {
  if (!data.length || data.every((d) => d === 0)) {
    return (
      <svg width={width} height={height}>
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke={color}
          strokeWidth={1.5}
          strokeOpacity={0.2}
          strokeDasharray="3,3"
        />
      </svg>
    );
  }
  const max = Math.max(...data, 1);
  const padding = 2;
  const step = (width - padding * 2) / Math.max(data.length - 1, 1);
  const points = data
    .map(
      (v, i) =>
        `${padding + i * step},${height - padding - ((v / max) * (height - padding * 2))}`
    )
    .join(" ");
  // Area fill
  const areaPoints = `${padding},${height - padding} ${points} ${padding + (data.length - 1) * step},${height - padding}`;
  return (
    <svg width={width} height={height}>
      <polygon points={areaPoints} fill={color} fillOpacity={0.08} />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ─── Status helpers ──────────────────────────────────────────

const typeConfig: Record<string, { icon: typeof Megaphone; label: string; color: string }> = {
  banner: { icon: Megaphone, label: "Banner", color: "#3b82f6" },
  modal: { icon: MessageSquare, label: "Modal", color: "#8b5cf6" },
  tracker: { icon: MousePointerClick, label: "Tracker", color: "#f59e0b" },
  hub: { icon: LifeBuoy, label: "Support Dock", color: "#10b981" },
  drop: { icon: FileText, label: "Content Drop", color: "#ec4899" },
};

// ─── Calendar Item Type ──────────────────────────────────────
interface CalendarItem {
  id: string;
  title: string;
  type: "banner" | "modal" | "tracker" | "hub" | "drop";
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  isActive: boolean;
  envNames: string[];
}

// ─── Day-level entry with context tag ────────────────────────
interface DayEntry {
  item: CalendarItem;
  tag: "starts" | "ends" | "created";
}

// ─── Activity Item ───────────────────────────────────────────
interface ActivityItem {
  id: string;
  title: string;
  type: "banner" | "modal" | "tracker" | "hub" | "drop";
  action: string;
  timestamp: Date;
}

export function MissionControl() {
  const { environments, loading: envLoading } = useEnvironments();
  const navigate = useNavigate();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [trackers, setTrackers] = useState<EventTracker[]>([]);
  const [hubs, setHubs] = useState<SupportHub[]>([]);
  const [drops, setDrops] = useState<ContentDrop[]>([]);
  const [annStats, setAnnStats] = useState<
    Record<string, { total_views: number; unique_visitors: number }>
  >({});
  const [trackerStats, setTrackerStats] = useState<TrackerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [calMonth, setCalMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<DOMRect | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [anns, trks, hubList, dropList, aStats, tStats] = await Promise.all([
        api.getAnnouncements(),
        api.getTrackers(),
        api.getSupportHubs(),
        api.getContentDrops(),
        api.getAnnouncementStats().catch(() => []),
        api.getTrackerStats().catch(() => []),
      ]);
      setAnnouncements(anns);
      setTrackers(trks);
      setHubs(hubList);
      setDrops(dropList);
      const sMap: Record<string, { total_views: number; unique_visitors: number }> = {};
      for (const s of aStats) {
        sMap[s.announcement_id] = {
          total_views: s.total_views,
          unique_visitors: s.unique_visitors,
        };
      }
      setAnnStats(sMap);
      setTrackerStats(tStats);
    } catch (err) {
      console.error("Mission Control fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!envLoading) fetchAll();
  }, [envLoading, fetchAll]);

  // ─── Derived Data ────────────────────────────────────────
  const totalImpressions = useMemo(
    () => Object.values(annStats).reduce((s, v) => s + v.total_views, 0),
    [annStats]
  );
  const totalUniqueVisitors = useMemo(
    () => Object.values(annStats).reduce((s, v) => s + v.unique_visitors, 0),
    [annStats]
  );
  const totalTrackerEvents = useMemo(
    () => trackerStats.reduce((s, v) => s + v.total, 0),
    [trackerStats]
  );

  // Live items per environment
  const liveItemsByEnv = useMemo(() => {
    const result: Record<
      string,
      {
        env: Environment;
        banners: Announcement[];
        modals: Announcement[];
        trackers: EventTracker[];
        hubs: SupportHub[];
        drops: ContentDrop[];
        total: number;
      }
    > = {};
    for (const env of environments) {
      const banners = announcements.filter(
        (a) => a.type === "banner" && getEnvState(a, env.id).status === "active"
      );
      const modals = announcements.filter(
        (a) => a.type === "modal" && getEnvState(a, env.id).status === "active"
      );
      const activeTrackers = trackers.filter(
        (t) => getEnvState(t, env.id).status === "active"
      );
      const activeHubs = hubs.filter(
        (h) => getEnvState(h, env.id).status === "active"
      );
      const activeDrops = drops.filter(
        (d) => getEnvState(d, env.id).status === "active"
      );
      result[env.id] = {
        env,
        banners,
        modals,
        trackers: activeTrackers,
        hubs: activeHubs,
        drops: activeDrops,
        total: banners.length + modals.length + activeTrackers.length + activeHubs.length + activeDrops.length,
      };
    }
    return result;
  }, [environments, announcements, trackers, hubs, drops]);

  // Calendar items
  const calendarItems = useMemo(() => {
    const items: CalendarItem[] = [];
    for (const ann of announcements) {
      const activeEnvs = environments.filter(
        (e) => getEnvState(ann, e.id).status === "active"
      );
      items.push({
        id: ann.id,
        title: ann.title,
        type: ann.type,
        startsAt: ann.starts_at ? parseISO(ann.starts_at) : null,
        endsAt: ann.ends_at ? parseISO(ann.ends_at) : null,
        createdAt: new Date(ann.created_at),
        isActive: activeEnvs.length > 0,
        envNames: activeEnvs.map((e) => e.name),
      });
    }
    for (const t of trackers) {
      const activeEnvs = environments.filter(
        (e) => getEnvState(t, e.id).status === "active"
      );
      items.push({
        id: t.id,
        title: t.name,
        type: "tracker",
        startsAt: null,
        endsAt: null,
        createdAt: new Date(t.created_at),
        isActive: activeEnvs.length > 0,
        envNames: activeEnvs.map((e) => e.name),
      });
    }
    for (const h of hubs) {
      const activeEnvs = environments.filter(
        (e) => getEnvState(h, e.id).status === "active"
      );
      items.push({
        id: h.id,
        title: h.title,
        type: "hub",
        startsAt: null,
        endsAt: null,
        createdAt: new Date(h.created_at),
        isActive: activeEnvs.length > 0,
        envNames: activeEnvs.map((e) => e.name),
      });
    }
    for (const d of drops) {
      const activeEnvs = environments.filter(
        (e) => getEnvState(d, e.id).status === "active"
      );
      items.push({
        id: d.id,
        title: d.title,
        type: "drop",
        startsAt: null,
        endsAt: null,
        createdAt: new Date(d.created_at),
        isActive: activeEnvs.length > 0,
        envNames: activeEnvs.map((e) => e.name),
      });
    }
    return items;
  }, [announcements, trackers, hubs, drops, environments]);

  // Activity feed (derived from created_at/updated_at)
  const activityFeed = useMemo(() => {
    const items: ActivityItem[] = [];
    for (const ann of announcements) {
      items.push({
        id: ann.id,
        title: ann.title,
        type: ann.type,
        action: "created",
        timestamp: new Date(ann.created_at),
      });
      if (ann.updated_at !== ann.created_at) {
        items.push({
          id: ann.id + "-u",
          title: ann.title,
          type: ann.type,
          action: "updated",
          timestamp: new Date(ann.updated_at),
        });
      }
      // Published events for each active environment
      for (const env of environments) {
        const es = getEnvState(ann, env.id);
        if (es.status === "active" && es.published_snapshot) {
          items.push({
            id: `${ann.id}-pub-${env.id}`,
            title: ann.title,
            type: ann.type,
            action: `published to ${env.name}`,
            timestamp: new Date(ann.updated_at),
          });
        }
      }
    }
    for (const t of trackers) {
      items.push({
        id: t.id,
        title: t.name,
        type: "tracker",
        action: "created",
        timestamp: new Date(t.created_at),
      });
    }
    for (const h of hubs) {
      items.push({
        id: h.id,
        title: h.title,
        type: "hub",
        action: "created",
        timestamp: new Date(h.created_at),
      });
    }
    for (const d of drops) {
      items.push({
        id: d.id,
        title: d.title,
        type: "drop",
        action: "created",
        timestamp: new Date(d.created_at),
      });
    }
    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 15);
  }, [announcements, trackers, hubs, drops, environments]);

  // Conflict detection
  const conflicts = useMemo(() => {
    const issues: { envName: string; message: string }[] = [];
    for (const env of environments) {
      const topBanners = announcements.filter(
        (a) =>
          a.type === "banner" &&
          a.position === "top" &&
          getEnvState(a, env.id).status === "active"
      );
      const bottomBanners = announcements.filter(
        (a) =>
          a.type === "banner" &&
          a.position === "bottom" &&
          getEnvState(a, env.id).status === "active"
      );
      if (topBanners.length > 1) {
        issues.push({
          envName: env.name,
          message: `${topBanners.length} top banners active simultaneously`,
        });
      }
      if (bottomBanners.length > 1) {
        issues.push({
          envName: env.name,
          message: `${bottomBanners.length} bottom banners active simultaneously`,
        });
      }
    }
    return issues;
  }, [environments, announcements]);

  // ─── Calendar Logic ──────────────────────────────────────
  const monthStart = startOfMonth(calMonth);
  const monthEnd = endOfMonth(calMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });

  // Returns DayEntry[] — items show on their start date and end date only
  // (not every day in between). Items without starts_at use created_at.
  function getEntriesForDay(day: Date): DayEntry[] {
    const entries: DayEntry[] = [];
    for (const item of calendarItems) {
      // Determine the effective start date
      const effectiveStart = item.startsAt ?? item.createdAt;

      if (isSameDay(day, effectiveStart)) {
        entries.push({ item, tag: item.startsAt ? "starts" : "created" });
      }
      // Also show on end date if it's different from start
      if (item.endsAt && !isSameDay(item.endsAt, effectiveStart) && isSameDay(day, item.endsAt)) {
        entries.push({ item, tag: "ends" });
      }
    }
    return entries;
  }

  // Selected day entries for the popover
  const selectedDayEntries = selectedDay ? getEntriesForDay(selectedDay) : [];

  // Close popover on click outside
  useEffect(() => {
    if (!selectedDay) return;
    function handleClick(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setSelectedDay(null);
        setPopoverAnchor(null);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [selectedDay]);

  // Compute popover position anchored near the clicked cell
  const popoverStyle = useMemo(() => {
    if (!popoverAnchor) return {};
    const pw = 340; // popover width
    const ph = 360; // max popover height
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Try to position to the right of the cell
    let left = popoverAnchor.right + gap;
    let top = popoverAnchor.top;

    // If it overflows right, position to the left of the cell
    if (left + pw > vw - 16) {
      left = popoverAnchor.left - pw - gap;
    }
    // If still off-screen left, center it on the cell
    if (left < 16) {
      left = popoverAnchor.left + popoverAnchor.width / 2 - pw / 2;
    }
    // Clamp left
    left = Math.max(16, Math.min(left, vw - pw - 16));

    // Clamp top so it doesn't go off-screen bottom
    if (top + ph > vh - 16) {
      top = vh - ph - 16;
    }
    // Clamp top so it doesn't go above viewport
    top = Math.max(16, top);

    return { top, left };
  }, [popoverAnchor]);

  // Fake sparkline data
  const impressionSparkline = useMemo(() => {
    const total = totalImpressions;
    if (total === 0) return [0, 0, 0, 0, 0, 0, 0];
    // Generate a realistic-looking curve
    const base = total / 7;
    return [
      Math.round(base * 0.6),
      Math.round(base * 0.8),
      Math.round(base * 0.7),
      Math.round(base * 1.1),
      Math.round(base * 1.3),
      Math.round(base * 1.2),
      Math.round(base * 1.4),
    ];
  }, [totalImpressions]);

  const trackerSparkline = useMemo(() => {
    const total = totalTrackerEvents;
    if (total === 0) return [0, 0, 0, 0, 0, 0, 0];
    const base = total / 7;
    return [
      Math.round(base * 0.5),
      Math.round(base * 0.9),
      Math.round(base * 1.0),
      Math.round(base * 0.8),
      Math.round(base * 1.2),
      Math.round(base * 1.1),
      Math.round(base * 1.5),
    ];
  }, [totalTrackerEvents]);

  if (loading || envLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-3"
        >
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Loading Mission Control...</p>
        </motion.div>
      </div>
    );
  }

  // Count unique items that are live in at least one environment
  const liveAnnouncements = announcements.filter((a) =>
    environments.some((e) => getEnvState(a, e.id).status === "active")
  );
  const liveBanners = liveAnnouncements.filter((a) => a.type === "banner");
  const liveModals = liveAnnouncements.filter((a) => a.type === "modal");
  const liveTrackers = trackers.filter((t) =>
    environments.some((e) => getEnvState(t, e.id).status === "active")
  );
  const liveHubs = hubs.filter((h) =>
    environments.some((e) => getEnvState(h, e.id).status === "active")
  );
  const liveDrops = drops.filter((d) =>
    environments.some((e) => getEnvState(d, e.id).status === "active")
  );
  const totalLiveItems = liveAnnouncements.length + liveTrackers.length + liveHubs.length + liveDrops.length;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-[1400px] mx-auto px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Radio className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-foreground tracking-tight">
                Mission Control
              </h1>
              <p className="text-[13px] text-muted-foreground">
                Real-time overview of everything running across your environments
              </p>
            </div>
          </div>
        </motion.div>

        {/* ─── Top Stats Cards ─────────────────────────────────── */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "Live Items",
              value: totalLiveItems,
              sub: `${liveBanners.length} banners, ${liveModals.length} modals, ${liveTrackers.length} trackers, ${liveHubs.length} docks, ${liveDrops.length} drops`,
              icon: Activity,
              color: "#00bc7d",
              sparkline: null as number[] | null,
            },
            {
              label: "Impressions",
              value: totalImpressions.toLocaleString(),
              sub: `${totalUniqueVisitors.toLocaleString()} unique visitors`,
              icon: Eye,
              color: "#3b82f6",
              sparkline: impressionSparkline,
            },
            {
              label: "Tracker Events",
              value: totalTrackerEvents.toLocaleString(),
              sub: `Across ${trackerStats.length} trackers`,
              icon: Zap,
              color: "#f59e0b",
              sparkline: trackerSparkline,
            },
            {
              label: "Environments",
              value: environments.length,
              sub: conflicts.length > 0
                ? `${conflicts.length} conflict${conflicts.length > 1 ? "s" : ""} detected`
                : "All healthy",
              icon: conflicts.length > 0 ? AlertTriangle : Shield,
              color: conflicts.length > 0 ? "#ef4444" : "#10b981",
              sparkline: null as number[] | null,
            },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="bg-card border border-border rounded-2xl p-5 relative overflow-hidden"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-bold text-foreground tracking-tight">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {stat.sub}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ background: stat.color + "14" }}
                  >
                    <stat.icon className="w-[18px] h-[18px]" style={{ color: stat.color }} />
                  </div>
                  {stat.sparkline && (
                    <Sparkline data={stat.sparkline} color={stat.color} width={72} height={28} />
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ─── Main Grid ───────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left Column: Calendar + Live Right Now (2/3 width) */}
          <div className="col-span-2 space-y-6">
            {/* ─── Activity Calendar ──────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-card border border-border rounded-2xl overflow-hidden"
            >
              {/* Calendar Header */}
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-[15px] font-bold text-foreground">
                    Activity Calendar
                  </h2>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                    {calendarItems.filter((i) => i.isActive).length} live
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setCalMonth(subMonths(calMonth, 1));
                      setSelectedDay(null);
                      setPopoverAnchor(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <span className="text-sm font-semibold text-foreground min-w-[140px] text-center">
                    {format(calMonth, "MMMM yyyy")}
                  </span>
                  <button
                    onClick={() => {
                      setCalMonth(addMonths(calMonth, 1));
                      setSelectedDay(null);
                      setPopoverAnchor(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                  >
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              </div>

              {/* Day headers */}
              <div className="grid grid-cols-7 border-b border-border">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className="px-2 py-2 text-center text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div ref={calendarRef} className="grid grid-cols-7 relative">
                {calDays.map((day, idx) => {
                  const dayEntries = getEntriesForDay(day);
                  const inMonth = isSameMonth(day, calMonth);
                  const today = isToday(day);
                  const isSelected = selectedDay && isSameDay(day, selectedDay);
                  return (
                    <div
                      key={idx}
                      onClick={(e) => {
                        if (dayEntries.length > 0) {
                          if (isSelected) {
                            setSelectedDay(null);
                            setPopoverAnchor(null);
                          } else {
                            setSelectedDay(day);
                            setPopoverAnchor(
                              (e.currentTarget as HTMLElement).getBoundingClientRect()
                            );
                          }
                        }
                      }}
                      className={`min-h-[80px] border-b border-r border-border p-1.5 transition-colors ${
                        dayEntries.length > 0 ? "cursor-pointer hover:bg-accent/40" : ""
                      } ${!inMonth ? "bg-muted/30" : "bg-card"} ${
                        today ? "ring-1 ring-inset ring-primary/30 bg-primary/[0.03]" : ""
                      } ${isSelected ? "ring-2 ring-inset ring-primary bg-primary/[0.06]" : ""}`}
                    >
                      <p
                        className={`text-[11px] font-semibold mb-0.5 ${
                          today
                            ? "text-primary"
                            : inMonth
                              ? "text-foreground"
                              : "text-muted-foreground/50"
                        }`}
                      >
                        {format(day, "d")}
                      </p>
                      <div className="space-y-0.5">
                        {dayEntries.slice(0, 2).map((entry) => {
                          const cfg = typeConfig[entry.item.type];
                          return (
                            <div
                              key={`${entry.item.id}-${entry.tag}`}
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium truncate"
                              style={{
                                background: cfg.color + "18",
                                color: cfg.color,
                              }}
                              title={entry.item.title}
                            >
                              <cfg.icon className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{entry.item.title}</span>
                            </div>
                          );
                        })}
                        {dayEntries.length > 2 && (
                          <p className="text-[9px] text-muted-foreground pl-1.5 font-medium">
                            +{dayEntries.length - 2} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* ─── Day Detail Popover ─────────────────────── */}
                {/* Rendered via portal below */}
              </div>

              {/* Calendar Legend */}
              <div className="px-6 py-3 border-t border-border flex items-center gap-5">
                {Object.entries(typeConfig).map(([key, cfg]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ background: cfg.color }}
                    />
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {cfg.label}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* ─── Live Right Now ─────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border border-border rounded-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <h2 className="text-[15px] font-bold text-foreground">
                    Live Right Now
                  </h2>
                </div>
                <span className="text-[11px] text-muted-foreground font-medium">
                  {totalLiveItems} unique item{totalLiveItems !== 1 ? "s" : ""} across{" "}
                  {environments.length} environment{environments.length !== 1 ? "s" : ""}
                </span>
              </div>

              {environments.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <p className="text-sm text-muted-foreground">
                    No environments configured.{" "}
                    <button
                      onClick={() => navigate("/settings")}
                      className="text-primary font-semibold hover:underline"
                    >
                      Add one in Settings
                    </button>
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {environments.map((env) => {
                    const data = liveItemsByEnv[env.id];
                    if (!data) return null;
                    return (
                      <div key={env.id} className="px-6 py-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-bold text-foreground">
                              {env.name}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent text-muted-foreground font-medium">
                              {data.total} live
                            </span>
                          </div>
                        </div>

                        {data.total === 0 ? (
                          <p className="text-[12px] text-muted-foreground pl-4">
                            Nothing live on this environment
                          </p>
                        ) : (
                          <div className="grid grid-cols-5 gap-3">
                            {[
                              {
                                label: "Banners",
                                items: data.banners,
                                color: "#3b82f6",
                                icon: Megaphone,
                              },
                              {
                                label: "Modals",
                                items: data.modals,
                                color: "#8b5cf6",
                                icon: MessageSquare,
                              },
                              {
                                label: "Trackers",
                                items: data.trackers,
                                color: "#f59e0b",
                                icon: MousePointerClick,
                              },
                              {
                                label: "Support Docks",
                                items: data.hubs,
                                color: "#10b981",
                                icon: LifeBuoy,
                              },
                              {
                                label: "Content Drops",
                                items: data.drops,
                                color: "#ec4899",
                                icon: FileText,
                              },
                            ].map((group) => (
                              <div
                                key={group.label}
                                className="rounded-xl p-3"
                                style={{ background: group.color + "08" }}
                              >
                                <div className="flex items-center gap-1.5 mb-1.5">
                                  <group.icon
                                    className="w-3 h-3"
                                    style={{ color: group.color }}
                                  />
                                  <span
                                    className="text-[10px] font-semibold uppercase tracking-wider"
                                    style={{ color: group.color }}
                                  >
                                    {group.label}
                                  </span>
                                </div>
                                <p className="text-lg font-bold text-foreground">
                                  {group.items.length}
                                </p>
                                {group.items.length > 0 && (
                                  <div className="mt-1.5 space-y-0.5">
                                    {group.items.slice(0, 2).map((item: any) => (
                                      <p
                                        key={item.id}
                                        className="text-[10px] text-muted-foreground truncate"
                                        title={item.title || item.name}
                                      >
                                        {item.title || item.name}
                                      </p>
                                    ))}
                                    {group.items.length > 2 && (
                                      <p className="text-[10px] text-muted-foreground">
                                        +{group.items.length - 2} more
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Conflicts Warning */}
              <AnimatePresence>
                {conflicts.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-amber-200 bg-amber-50"
                  >
                    <div className="px-6 py-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                          Conflicts Detected
                        </span>
                      </div>
                      <div className="space-y-1">
                        {conflicts.map((c, i) => (
                          <p key={i} className="text-[11px] text-amber-700">
                            <span className="font-semibold">{c.envName}:</span>{" "}
                            {c.message}
                          </p>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Right Column: Activity Feed + Quick Links */}
          <div className="space-y-6">
            {/* ─── Quick Actions ──────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-card border border-border rounded-2xl p-5"
            >
              <h3 className="text-[13px] font-bold text-foreground mb-3">
                Quick Actions
              </h3>
              <div className="space-y-2">
                {[
                  {
                    label: "New Broadcast",
                    icon: Megaphone,
                    path: "/broadcasts/create",
                    color: "#3b82f6",
                  },
                  {
                    label: "New Tracker",
                    icon: MousePointerClick,
                    path: "/trackers/create",
                    color: "#f59e0b",
                  },
                  {
                    label: "New Support Dock",
                    icon: LifeBuoy,
                    path: "/support-hub/create",
                    color: "#10b981",
                  },
                  {
                    label: "New Content Drop",
                    icon: FileText,
                    path: "/content-drops/create",
                    color: "#ec4899",
                  },
                ].map((action) => (
                  <button
                    key={action.label}
                    onClick={() => navigate(action.path)}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-accent transition-colors group text-left"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: action.color + "14" }}
                    >
                      <action.icon
                        className="w-4 h-4"
                        style={{ color: action.color }}
                      />
                    </div>
                    <span className="text-[13px] font-medium text-foreground flex-1">
                      {action.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </motion.div>

            {/* ─── Activity Feed ──────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-card border border-border rounded-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-border">
                <h3 className="text-[13px] font-bold text-foreground">
                  Recent Activity
                </h3>
              </div>
              <div className="max-h-[380px] overflow-y-auto">
                {activityFeed.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <Clock className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-[12px] text-muted-foreground">
                      No activity yet. Create your first item to get started!
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {activityFeed.map((item) => {
                      const cfg = typeConfig[item.type];
                      return (
                        <div
                          key={item.id}
                          className="px-5 py-3 flex items-start gap-3 hover:bg-accent/30 transition-colors"
                        >
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                            style={{ background: cfg.color + "14" }}
                          >
                            <cfg.icon
                              className="w-3.5 h-3.5"
                              style={{ color: cfg.color }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12px] text-foreground">
                              <span className="font-semibold">{item.title}</span>{" "}
                              <span className="text-muted-foreground">
                                {item.action}
                              </span>
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {format(item.timestamp, "MMM d, yyyy 'at' h:mm a")}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>

        {/* ─── Day Detail Popover (Portal) ─────────────────────── */}
        {selectedDay && selectedDayEntries.length > 0 && popoverAnchor &&
          createPortal(
            <AnimatePresence>
              <motion.div
                ref={popoverRef}
                key="day-popover"
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="fixed z-[9999] bg-card border border-border rounded-2xl shadow-2xl w-[340px] max-h-[360px] overflow-hidden"
                style={popoverStyle}
              >
                {/* Popover Header */}
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-bold text-foreground">
                      {format(selectedDay, "EEEE, MMM d")}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {selectedDayEntries.length} item{selectedDayEntries.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedDay(null);
                      setPopoverAnchor(null);
                    }}
                    className="p-1 rounded-lg hover:bg-accent transition-colors"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* Popover Items */}
                <div className="max-h-[280px] overflow-y-auto divide-y divide-border">
                  {selectedDayEntries.map((entry) => {
                    const cfg = typeConfig[entry.item.type];
                    const tag = entry.tag;
                    const tagText =
                      tag === "starts"
                        ? "Starts"
                        : tag === "ends"
                          ? "Ends"
                          : "Created";
                    const tagBg =
                      tag === "starts"
                        ? "bg-green-50 text-green-700"
                        : tag === "ends"
                          ? "bg-red-50 text-red-600"
                          : "bg-gray-100 text-gray-600";
                    return (
                      <div
                        key={`${entry.item.id}-${entry.tag}`}
                        className="px-4 py-3 flex items-start gap-3 hover:bg-accent/30 transition-colors cursor-pointer"
                        onClick={() => {
                          if (entry.item.type === "banner" || entry.item.type === "modal")
                            navigate(`/broadcasts/edit/${entry.item.id}`);
                          else if (entry.item.type === "tracker")
                            navigate(`/trackers/${entry.item.id}`);
                          else if (entry.item.type === "drop")
                            navigate(`/content-drops/${entry.item.id}`);
                          else navigate(`/support-hub/${entry.item.id}`);
                        }}
                      >
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: cfg.color + "14" }}
                        >
                          <cfg.icon className="w-4 h-4" style={{ color: cfg.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <p className="text-[12px] font-semibold text-foreground truncate">
                              {entry.item.title}
                            </p>
                            <span
                              className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${tagBg}`}
                            >
                              {tagText}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                            <span
                              className="font-medium"
                              style={{ color: cfg.color }}
                            >
                              {cfg.label}
                            </span>
                            {entry.item.isActive && (
                              <>
                                <span>·</span>
                                <span className="text-green-600 font-medium">Live</span>
                              </>
                            )}
                            {entry.item.envNames.length > 0 && (
                              <>
                                <span>·</span>
                                <span className="truncate">
                                  {entry.item.envNames.join(", ")}
                                </span>
                              </>
                            )}
                          </div>
                          {entry.item.startsAt && entry.item.endsAt && (
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {format(entry.item.startsAt, "MMM d")} → {format(entry.item.endsAt, "MMM d")}
                            </p>
                          )}
                          {entry.item.startsAt && !entry.item.endsAt && (
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              From {format(entry.item.startsAt, "MMM d")} · No end date
                            </p>
                          )}
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-2.5" />
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>,
            document.body
          )
        }
      </div>
    </div>
  );
}