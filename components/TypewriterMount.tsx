"use client";

import React, { useEffect, useRef } from "react";
import { destroyTypewriter, initTypewriter } from "@/lib/typewriter";

export function TypewriterMount({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) {
      initTypewriter(el);
    }
    return () => {
      if (el) destroyTypewriter(el);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
