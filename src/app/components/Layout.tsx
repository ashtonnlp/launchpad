import { NavLink, Outlet } from "react-router";
import {
  Megaphone,
  Settings,
  MousePointerClick,
  LogOut,
  LifeBuoy,
  Radio,
  FileText,
} from "lucide-react";
import { motion } from "motion/react";
import { EnvironmentProvider } from "../hooks/useEnvironments";
import { AuthProvider, useAuth } from "../hooks/useAuth";
import { LoginPage } from "./LoginPage";

import logoImg from "figma:asset/23e7b2f0150bb5951c99ee1fe850adb6c8daeb71.png";

const navItems = [
  { to: "/", icon: Radio, label: "Mission Control", end: true },
  { to: "/broadcasts", icon: Megaphone, label: "Broadcasts" },
  { to: "/trackers", icon: MousePointerClick, label: "Tracking" },
  { to: "/content-drops", icon: FileText, label: "Content Drops" },
  { to: "/support-hub", icon: LifeBuoy, label: "Support Dock" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export function Layout() {
  return (
    <AuthProvider>
      <LayoutAuth />
    </AuthProvider>
  );
}

function LayoutAuth() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-3"
        >
          <img src={logoImg} alt="EMA" className="w-12 h-12 object-contain" />
          <div className="text-muted-foreground text-sm font-medium">
            Loading...
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <EnvironmentProvider>
      <LayoutInner onSignOut={signOut} userEmail={user.email || ""} />
    </EnvironmentProvider>
  );
}

function LayoutInner({
  onSignOut,
  userEmail,
}: {
  onSignOut: () => void;
  userEmail: string;
}) {
  // Get user initials for avatar
  const initials = userEmail
    .split("@")[0]
    .split(/[._-]/)
    .map((s) => s[0]?.toUpperCase() || "")
    .slice(0, 2)
    .join("");

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <motion.aside
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="w-[260px] bg-card border-r border-border flex flex-col shrink-0"
      >
        {/* Logo */}
        <div className="px-6 pt-7 pb-6">
          <div className="flex items-center gap-3">
            <img
              src={logoImg}
              alt="EMA Launchpad"
              className="w-10 h-10 object-contain"
            />
            <span className="font-bold text-[15px] text-foreground tracking-tight">
              EMA Launchpad
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                      isActive
                        ? "bg-white/20"
                        : "bg-muted group-hover:bg-accent"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User Section */}
        <div className="px-4 pb-5">
          <div className="border-t border-border pt-4 mb-3" />
          <div className="flex items-center gap-3 px-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-[13px] font-semibold text-foreground truncate"
                title={userEmail}
              >
                {userEmail.split("@")[0]}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {userEmail}
              </p>
            </div>
          </div>
          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-all duration-200"
          >
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
              <LogOut className="w-4 h-4" />
            </div>
            Sign Out
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}