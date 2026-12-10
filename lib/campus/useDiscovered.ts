"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Venues the visitor has opened on the map, kept in this browser so the
 * "discovered" progress survives reloads. Falls back to memory when storage
 * is blocked.
 */
const KEY = "esummit27:discovered";
const listeners = new Set<() => void>();
let memory = "";

function read() {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useDiscovered() {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const ids = raw ? raw.split(",") : [];

  /** Marks a venue as discovered. Returns true if it is new. */
  const discover = useCallback((id: string) => {
    const now = read();
    const list = now ? now.split(",") : [];
    if (list.includes(id)) return false;
    memory = [...list, id].join(",");
    try {
      localStorage.setItem(KEY, memory);
    } catch {}
    listeners.forEach((fn) => fn());
    return true;
  }, []);

  return { ids, discover };
}
