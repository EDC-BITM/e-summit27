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
    if (ref.current) {
      initTypewriter(ref.current);
    }
    return () => {
      destroyTypewriter();
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
