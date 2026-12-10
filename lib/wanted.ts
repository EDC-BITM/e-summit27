"use client";

import { useSyncExternalStore } from "react";
import { wanted } from "@/lib/content";

/*
 * The header's wanted level: one star per thing the visitor has done on the
 * site (each counted once), up to five. Kept in this browser like the map's
 * "discovered" venues; falls back to memory when storage is blocked.
 */

export type Crime = keyof typeof wanted.crimes;

const KEY = "esummit27:wanted";
const listeners = new Set<() => void>();
const gainListeners = new Set<(added: Crime[], total: number) => void>();
let memory = "";

function read() {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function write(list: string[], added: Crime[] = []) {
  memory = list.join(",");
  try {
    localStorage.setItem(KEY, memory);
  } catch {}
  listeners.forEach((fn) => fn());
  if (added.length) gainListeners.forEach((fn) => fn(added, list.length));
}

/** Called with the newly added crimes whenever the level goes up. */
export function onGain(fn: (added: Crime[], total: number) => void) {
  gainListeners.add(fn);
  return () => void gainListeners.delete(fn);
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Records a crime. Safe to call repeatedly; only the first time counts. */
export function commit(id: Crime) {
  const list = read() ? read().split(",") : [];
  if (!list.includes(id)) write([...list, id], [id]);
}

/** Cheat: every star at once. */
export function maxOut() {
  const list = read() ? read().split(",") : [];
  const added = (Object.keys(wanted.crimes) as Crime[]).filter((c) => !list.includes(c));
  write([...list, ...added], added);
}

/** Cheat: lose the wanted level. */
export function clearWanted() {
  write([]);
}

/** Crimes committed so far, in order. Empty while prerendering. */
export function useCrimes(): Crime[] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return raw ? (raw.split(",").filter((c) => c in wanted.crimes) as Crime[]) : [];
}

export const MAX_STARS = 5;
