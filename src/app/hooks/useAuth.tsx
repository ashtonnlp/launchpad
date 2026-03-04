import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabase";
import { setAccessToken } from "../lib/api";
import type { Session, User } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  accessToken: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    name?: string
  ) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, s) => {
      if (!isMounted) return;

      if (event === "INITIAL_SESSION" && s) {
        // Cached session from localStorage — JWT may be expired.
        // Validate by attempting a refresh before trusting it.
        const { data: refreshed, error } =
          await supabase.auth.refreshSession();
        if (!isMounted) return;

        if (error || !refreshed.session) {
          // Refresh token is also expired/invalid — clear stale session
          console.warn(
            "[Auth] Stale session cleared — refresh failed:",
            error?.message
          );
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          setAccessToken(null);
          setLoading(false);
          return;
        }

        // Refresh succeeded — use the fresh session
        setSession(refreshed.session);
        setUser(refreshed.session.user);
        setAccessToken(refreshed.session.access_token);
        setLoading(false);
        return;
      }

      // All other events (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, etc.)
      setSession(s);
      setUser(s?.user ?? null);
      setAccessToken(s?.access_token ?? null);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) return { error: error.message };
      return {};
    },
    []
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      name?: string
    ): Promise<{ error?: string }> => {
      // Call server signup endpoint (uses admin API to create + confirm user)
      const { projectId, publicAnonKey } = await import(
        "/utils/supabase/info"
      );
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-5b167842/api/auth/signup`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${publicAnonKey}`,
            apikey: publicAnonKey,
          },
          body: JSON.stringify({ email, password, name }),
        }
      );
      const data = await res.json();
      if (!res.ok) return { error: data.error || "Signup failed" };

      // Auto sign in after signup
      return signIn(email, password);
    },
    [signIn]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setAccessToken(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        accessToken: session?.access_token ?? null,
        loading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    // During HMR or before AuthProvider mounts, return safe defaults
    // instead of throwing — this prevents the entire app from crashing.
    return {
      user: null,
      session: null,
      accessToken: null,
      loading: true,
      signIn: async () => ({ error: "Auth not initialized" }),
      signUp: async () => ({ error: "Auth not initialized" }),
      signOut: async () => {},
    };
  }
  return ctx;
}