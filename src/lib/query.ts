import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { errorMessage } from "./api/errors";

type Entry = { data?: unknown; error?: string; loading: boolean; request: number };

/** What was loaded before, so a screen shows at once and is brought up to date behind it. */
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const empty: Entry = { loading: true, request: 0 };
let dataVersion = 0;
let requests = 0;

function write(key: string, entry: Entry) {
  entries.set(key, entry);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearQueries(): void {
  entries.clear();
  listeners.forEach((listener) => listener());
}

/** Call after saving anything: every screen on show loads its records again. */
export function refreshQueries(): void {
  dataVersion += 1;
  listeners.forEach((listener) => listener());
}

async function load<T>(key: string, loader: () => Promise<T>): Promise<void> {
  const request = ++requests;
  const isLatest = () => entries.get(key)?.request === request;
  write(key, { ...entries.get(key), loading: true, request });
  try {
    const data = await loader();
    if (isLatest()) write(key, { data, loading: false, request });
  } catch (error) {
    if (isLatest()) write(key, { ...entries.get(key), error: errorMessage(error), loading: false, request });
  }
}

export type Query<T> = {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  reload: () => Promise<void>;
  /** Changes the kept records without asking the server. */
  update: (change: (data: T) => T) => void;
};

/** Loads when the screen opens, when it is shown again, and after `refreshQueries`. */
export function useQuery<T>(key: string, loader: () => Promise<T>): Query<T> {
  const entry = useSyncExternalStore(subscribe, () => entries.get(key) ?? empty, () => empty);
  const version = useSyncExternalStore(subscribe, () => dataVersion, () => 0);
  // Loaders are written inline; only the key says what is loaded.
  const [kept, setKept] = useState({ key, loader });
  if (kept.key !== key) setKept({ key, loader });
  const { loader: keptLoader } = kept;
  const reload = useCallback(() => load(key, keptLoader), [key, keptLoader]);

  useFocusEffect(
    useCallback(() => {
      void version;
      void reload();
    }, [reload, version]),
  );
  useEffect(() => {
    if (!entries.has(key)) void reload();
  }, [entry, key, reload]);

  return {
    data: entry.data as T | undefined,
    error: entry.error,
    loading: entry.loading,
    reload,
    update: (change) => {
      const current = entries.get(key);
      if (current?.data !== undefined) write(key, { ...current, data: change(current.data as T), request: ++requests, loading: false });
    },
  };
}
