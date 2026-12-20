import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { apiRequest } from "./api/client";

/** What an admin has switched on or off for the website and the mobile app. */
export type AppStatus = {
  announcement: string;
  maintenance_enabled: boolean;
  maintenance_message: string;
  registration_enabled: boolean;
  ai_enabled: boolean;
  import_enabled: boolean;
};
export type AppControl = "ai_enabled" | "import_enabled";

const CHECK_EVERY_MS = 60_000;
let status: AppStatus = {
  announcement: "",
  maintenance_enabled: false,
  maintenance_message: "",
  registration_enabled: true,
  ai_enabled: true,
  import_enabled: true,
};
let stop: (() => void) | null = null;
const listeners = new Set<() => void>();

export async function checkAppStatus(): Promise<void> {
  try {
    const { data } = await apiRequest<{ data: AppStatus }>("/app-status", { auth: false });
    if (JSON.stringify(data) === JSON.stringify(status)) return;
    status = data;
    listeners.forEach((listener) => listener());
  } catch {
    // Without an answer, nothing changes. The server still guards what is off.
  }
}

function start(): () => void {
  void checkAppStatus();
  const timer = setInterval(() => AppState.currentState === "active" && void checkAppStatus(), CHECK_EVERY_MS);
  const opened = AppState.addEventListener("change", (state) => state === "active" && void checkAppStatus());
  return () => {
    clearInterval(timer);
    opened.remove();
  };
}

function subscribe(listener: () => void) {
  stop ??= start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stop?.();
    stop = null;
  };
}

export function useAppStatus(): AppStatus {
  return useSyncExternalStore(subscribe, () => status, () => status);
}
