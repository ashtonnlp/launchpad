import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import type { Environment } from "../lib/types";
import * as api from "../lib/api";
import { useAuth } from "./useAuth";

interface EnvContextType {
  environments: Environment[];
  selectedEnv: Environment | null;
  selectedEnvId: string | null;
  setSelectedEnvId: (id: string) => void;
  showEnvDropdown: boolean;
  setShowEnvDropdown: (v: boolean) => void;
  refreshEnvironments: () => Promise<void>;
  loading: boolean;
}

const noop = () => {};
const noopAsync = async () => {};

const defaultEnvContext: EnvContextType = {
  environments: [],
  selectedEnv: null,
  selectedEnvId: null,
  setSelectedEnvId: noop,
  showEnvDropdown: false,
  setShowEnvDropdown: noop,
  refreshEnvironments: noopAsync,
  loading: true,
};

const EnvContext = createContext<EnvContextType>(defaultEnvContext);

export function EnvironmentProvider({ children }: { children: ReactNode }) {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [showEnvDropdown, setShowEnvDropdown] = useState(false);
  const [loading, setLoading] = useState(true);
  const { session } = useAuth();

  const refreshEnvironments = useCallback(async () => {
    try {
      const envs = await api.getEnvironments();
      setEnvironments(envs);
      if (envs.length > 0 && !selectedEnvId) {
        setSelectedEnvId(envs[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch environments:", err);
    }
  }, [selectedEnvId]);

  useEffect(() => {
    // Only fetch environments when we have a valid session
    if (!session?.access_token) return;

    async function init() {
      setLoading(true);
      await refreshEnvironments();
      setLoading(false);
    }
    init();
  }, [session?.access_token]);

  // When environments refresh and selectedEnvId is gone, pick first
  useEffect(() => {
    if (
      environments.length > 0 &&
      selectedEnvId &&
      !environments.find((e) => e.id === selectedEnvId)
    ) {
      setSelectedEnvId(environments[0].id);
    }
  }, [environments, selectedEnvId]);

  const selectedEnv =
    environments.find((e) => e.id === selectedEnvId) || null;

  return (
    <EnvContext.Provider
      value={{
        environments,
        selectedEnv,
        selectedEnvId,
        setSelectedEnvId,
        showEnvDropdown,
        setShowEnvDropdown,
        refreshEnvironments,
        loading,
      }}
    >
      {children}
    </EnvContext.Provider>
  );
}

export function useEnvironments() {
  return useContext(EnvContext);
}