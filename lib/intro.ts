"use client";

import { useSyncExternalStore } from "react";

/*
 * Whether the preloader has lifted. The hero holds its entrance animation
 * until then, otherwise it would play unseen behind the loading screen.
 */
let done = false;
const listeners = new Set<() => void>();

export function finishIntro() {
  if (done) return;
  done = true;
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function useIntroDone() {
  return useSyncExternalStore(subscribe, () => done, () => false);
}
