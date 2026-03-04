import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  BarChart3,
  Eye,
  Users,
  Calendar,
  Download,
  RefreshCw,
  TrendingUp,
  Megaphone,
  MessageSquare,
} from "lucide-react";
import { motion } from "motion/react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, subDays, parseISO, eachDayOfInterval } from "date-fns";
import * as api from "../lib/api";
import type { Announcement } from "../lib/types";
import { useEnvironments } from "../hooks/useEnvironments";
import { getEnvState } from "../lib/env-helpers";
import { toast } from "sonner";

interface AnalyticsData {
  announcement_id: string;
  days: Record<string, { total: number; unique: number }>;
  summary: {
    total_views: number;
    unique_visitors: number;
    days_count: number;
  };
}

const DATE_PRESETS = [
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
] as const;

export function AnnouncementAnalytics() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedEnvId, selectedEnv } = useEnvironments();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [startDate, setStartDate] = useState(
    format(subDays(new Date(), 29), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [activePreset, setActivePreset] = useState<number>(30);

  const fetchData = useCallback(
    async (showRefresh = false) => {
      if (!id) return;
      if (showRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [ann, data] = await Promise.all([
          api.getAnnouncement(id),
          api.getAnnouncementAnalytics(id, startDate, endDate),
        ]);
        setAnnouncement(ann);
        setAnalytics(data);
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
        toast.error("Failed to load analytics");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, startDate, endDate]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const applyPreset = (days: number) => {
    setActivePreset(days);
    setStartDate(format(subDays(new Date(), days - 1), "yyyy-MM-dd"));
    setEndDate(format(new Date(), "yyyy-MM-dd"));
  };

  const chartData = (() => {
    if (!analytics) return [];
    try {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      const allDays = eachDayOfInterval({ start, end });
      return allDays.map((day) => {
        const key = format(day, "yyyy-MM-dd");
        const dayData = analytics.days[key];
        return {
          date: key,
          label: format(day, "MMM d"),
          total: dayData?.total || 0,
          unique: dayData?.unique || 0,
        };
      });
    } catch {
      return [];
    }
  })();

  const exportCSV = () => {
    if (!chartData.length || !announcement) return;
    const headers = ["Date", "Total Views", "Unique Visitors"];
    const rows = chartData.map((d) => [d.date, d.total, d.unique]);
    rows.push([]);
    rows.push(["Summary"]);
    rows.push(["Total Views", analytics?.summary.total_views || 0]);
    rows.push(["Unique Visitors", analytics?.summary.unique_visitors || 0]);
    rows.push(["Days with Data", analytics?.summary.days_count || 0]);
    const csvContent = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${announcement.title.replace(/\s+/g, "-").toLowerCase()}-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground text-sm">
          Loading analytics...
        </div>
      </div>
    );
  }

  if (!announcement || !analytics) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <p className="text-sm text-muted-foreground mb-3">
          Broadcast not found
        </p>
        <button
          onClick={() => navigate("/broadcasts")}
          className="text-sm text-primary hover:underline font-medium"
        >
          Back to list
        </button>
      </div>
    );
  }

  const TypeIcon = announcement.type === "modal" ? MessageSquare : Megaphone;
  const envStatus = selectedEnvId
    ? getEnvState(announcement, selectedEnvId).status
    : "draft";
  const avgDaily =
    analytics.summary.days_count > 0
      ? Math.round(
          analytics.summary.total_views / analytics.summary.days_count
        )
      : 0;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-8 py-5 flex items-center justify-between border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/broadcasts")}
            className="p-2 rounded-xl hover:bg-accent transition-colors text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/8 flex items-center justify-center">
              <TypeIcon className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground tracking-tight">
                {announcement.title}
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-lg border ${
                    envStatus === "active"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : envStatus === "draft"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-gray-100 text-gray-500 border-gray-200"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      envStatus === "active"
                        ? "bg-emerald-500"
                        : envStatus === "draft"
                        ? "bg-amber-500"
                        : "bg-gray-400"
                    }`}
                  />
                  {envStatus === "active" ? "Live" : envStatus}
                  {selectedEnv && (
                    <span className="text-muted-foreground">
                      on {selectedEnv.name}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate(`/broadcasts/edit/${id}`)}
          className="px-4 py-2 text-sm font-semibold text-foreground bg-accent rounded-xl hover:bg-muted transition-colors"
        >
          Edit Broadcast
        </motion.button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-8">
        <div className="max-w-5xl mx-auto">
          {/* Date Range Controls */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <div className="flex items-center gap-2">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.days}
                  onClick={() => applyPreset(p.days)}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all ${
                    activePreset === p.days
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                      : "bg-card text-muted-foreground hover:text-foreground border border-border hover:bg-accent"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 bg-card rounded-xl px-3.5 py-2 border border-border">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActivePreset(0);
                  }}
                  className="text-xs bg-transparent text-foreground border-none focus:outline-none w-[100px]"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActivePreset(0);
                  }}
                  className="text-xs bg-transparent text-foreground border-none focus:outline-none w-[100px]"
                />
              </div>
              <button
                onClick={() => fetchData(true)}
                disabled={refreshing}
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent border border-border bg-card transition-colors disabled:opacity-50"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                />
              </button>
              <button
                onClick={exportCSV}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-card text-foreground rounded-xl border border-border hover:bg-accent transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            {[
              {
                icon: Eye,
                iconColor: "text-blue-500",
                iconBg: "bg-blue-50",
                label: "Total Views",
                value: analytics.summary.total_views.toLocaleString(),
                sub: "all impressions",
              },
              {
                icon: Users,
                iconColor: "text-emerald-500",
                iconBg: "bg-emerald-50",
                label: "Unique Visitors",
                value: analytics.summary.unique_visitors.toLocaleString(),
                sub: "distinct visitors",
              },
              {
                icon: TrendingUp,
                iconColor: "text-amber-500",
                iconBg: "bg-amber-50",
                label: "Avg / Day",
                value: avgDaily.toLocaleString(),
                sub: "views per active day",
              },
              {
                icon: BarChart3,
                iconColor: "text-purple-500",
                iconBg: "bg-purple-50",
                label: "Active Days",
                value: analytics.summary.days_count.toString(),
                sub: "days with views",
              },
            ].map((card, i) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-5 bg-card border border-border rounded-2xl shadow-sm"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center`}
                  >
                    <card.icon className={`w-4 h-4 ${card.iconColor}`} />
                  </div>
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    {card.label}
                  </span>
                </div>
                <p className="text-2xl font-bold text-foreground tracking-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {card.sub}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Chart */}
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Views Over Time
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {format(parseISO(startDate), "MMM d, yyyy")} -{" "}
                  {format(parseISO(endDate), "MMM d, yyyy")}
                </p>
              </div>
            </div>

            {chartData.length > 0 &&
            chartData.some((d) => d.total > 0 || d.unique > 0) ? (
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient
                        id="totalGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#1B3A8F"
                          stopOpacity={0.15}
                        />
                        <stop
                          offset="95%"
                          stopColor="#1B3A8F"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="uniqueGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#10b981"
                          stopOpacity={0.15}
                        />
                        <stop
                          offset="95%"
                          stopColor="#10b981"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2e8f0"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      axisLine={{ stroke: "#e2e8f0" }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "white",
                        border: "1px solid #e2e8f0",
                        borderRadius: "12px",
                        fontSize: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                      }}
                      labelStyle={{
                        fontWeight: 700,
                        marginBottom: 4,
                        color: "#0f172a",
                      }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Total Views"
                      stroke="#1B3A8F"
                      strokeWidth={2}
                      fill="url(#totalGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="unique"
                      name="Unique Visitors"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#uniqueGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-14 h-14 bg-accent rounded-2xl flex items-center justify-center mb-4">
                  <BarChart3 className="w-6 h-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-semibold text-foreground mb-1">
                  No data yet
                </p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  Analytics will appear here once your announcement receives
                  impressions from the embed snippet.
                </p>
              </div>
            )}
          </div>

          {/* Daily Breakdown Table */}
          {chartData.some((d) => d.total > 0) && (
            <div className="mt-6 bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-border">
                <h3 className="text-sm font-bold text-foreground">
                  Daily Breakdown
                </h3>
              </div>
              <div className="max-h-[300px] overflow-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-card">
                    <tr className="border-b border-border">
                      <th className="text-left text-[11px] font-bold text-muted-foreground px-6 py-3 uppercase tracking-wider">
                        Date
                      </th>
                      <th className="text-right text-[11px] font-bold text-muted-foreground px-6 py-3 uppercase tracking-wider">
                        Total Views
                      </th>
                      <th className="text-right text-[11px] font-bold text-muted-foreground px-6 py-3 uppercase tracking-wider">
                        Unique Visitors
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...chartData]
                      .reverse()
                      .filter((d) => d.total > 0)
                      .map((d) => (
                        <tr
                          key={d.date}
                          className="border-b border-border/60 last:border-b-0 hover:bg-accent/50 transition-colors"
                        >
                          <td className="px-6 py-3 text-sm text-foreground font-medium">
                            {format(parseISO(d.date), "EEE, MMM d, yyyy")}
                          </td>
                          <td className="px-6 py-3 text-sm text-foreground text-right font-semibold tabular-nums">
                            {d.total.toLocaleString()}
                          </td>
                          <td className="px-6 py-3 text-sm text-foreground text-right font-semibold tabular-nums">
                            {d.unique.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}