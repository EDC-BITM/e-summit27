"use client";

import { useEffect, useState } from "react";

export type Remaining = { days: number; hours: number; minutes: number; seconds: number; total: number };

function diff(target: number): Remaining {
  const total = Math.max(0, target - Date.now());
  return {
    total,
    days: Math.floor(total / 86_400_000),
    hours: Math.floor((total / 3_600_000) % 24),
    minutes: Math.floor((total / 60_000) % 60),
    seconds: Math.floor((total / 1000) % 60),
  };
}

/** Time left until `iso`. Returns null until mounted, so prerendered HTML stays stable. */
export function useCountdown(iso: string) {
  const [left, setLeft] = useState<Remaining | null>(null);
  useEffect(() => {
    const target = new Date(iso).getTime();
    const update = () => setLeft(diff(target));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [iso]);
  return left;
}

export const pad = (n: number | undefined, len = 2) => (n === undefined ? "--" : String(n).padStart(len, "0"));
