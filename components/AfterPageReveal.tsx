"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { afterPageReveal } from "@/lib/curved-wipe";

// Keep page content mounted. Only the expensive visual waits for the wipe,
// and below-the-fold effects wait until their container approaches the viewport.
export function useSceneReady(container?: RefObject<Element | null>) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const target = container?.current;
    let observer: IntersectionObserver | undefined;
    const cancel = afterPageReveal(() => {
      if (!target) {
        setReady(true);
        return;
      }
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer?.disconnect();
          setReady(true);
        }
      }, { rootMargin: "300px" });
      observer.observe(target);
    });

    return () => {
      cancel();
      observer?.disconnect();
      // Cached App Router pages can resume with their previous React state.
      setReady(false);
    };
  }, [container]);

  return ready;
}

export function AfterPageReveal({ children }: { children: ReactNode }) {
  return useSceneReady() ? children : null;
}
