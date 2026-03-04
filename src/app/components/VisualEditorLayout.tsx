import { Outlet } from "react-router";
import { AuthProvider, useAuth } from "../hooks/useAuth";
import { EnvironmentProvider } from "../hooks/useEnvironments";
import { LoginPage } from "./LoginPage";
import { Loader2 } from "lucide-react";

export function VisualEditorLayout() {
  return (
    <AuthProvider>
      <VisualEditorAuth />
    </AuthProvider>
  );
}

function VisualEditorAuth() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0f172a]">
        <Loader2 className="w-6 h-6 text-white/40 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <EnvironmentProvider>
      <Outlet />
    </EnvironmentProvider>
  );
}
