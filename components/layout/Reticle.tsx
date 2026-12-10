"use client";

import { useEffect, useRef } from "react";

/** Anything clickable locks the reticle on. `data-cursor="Label"` sets the tag text. */
const INTERACTIVE = 'a[href], button:not(:disabled), [role="button"], summary, label[for], select, [data-cursor]:not([data-cursor=""])';

/**
 * Heatwave's crosshair cursor: a ring with four ticks and a centre pip that
 * inverts what's under it. Over anything clickable the ring grows and turns
 * 45° and a "TARGET" tag slides in. Mouse and trackpad only; touch devices
 * keep the system behaviour.
 */
export function Reticle() {
  const root = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const html = document.documentElement;
    html.classList.add("has-reticle");

    let target: Element | null = null;
    let raf = 0;
    // re-checked every frame: the 3D map changes its data-cursor while the pointer sits still
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const hit = target?.closest(INTERACTIVE);
      el.dataset.on = String(Boolean(hit));
      const text = hit?.getAttribute("data-cursor") || "Target";
      if (tag.current && hit && tag.current.textContent !== text) tag.current.textContent = text;
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") {
        el.dataset.show = "false";
        return;
      }
      el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      el.dataset.show = "true";
      target = e.target as Element;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = (e: MouseEvent) => {
      if (e.relatedTarget) return;
      el.dataset.show = "false";
      cancelAnimationFrame(raf);
      raf = 0;
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseout", leave);
    return () => {
      html.classList.remove("has-reticle");
      window.removeEventListener("pointermove", move);
      document.removeEventListener("mouseout", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-show="false"
      data-on="false"
      className="group pointer-events-none fixed top-0 left-0 z-[100000] opacity-0 transition-opacity duration-200 data-[show=true]:opacity-100"
    >
      <div className="absolute -top-[19px] -left-[19px] size-[38px] rounded-full border-2 border-cream mix-blend-difference transition-transform duration-[350ms] ease-[cubic-bezier(.34,1.56,.64,1)] group-data-[on=true]:scale-[1.6] group-data-[on=true]:rotate-45 motion-reduce:transition-none">
        {[0, 90, 180, 270].map((deg) => (
          <span
            key={deg}
            className="absolute top-1/2 left-1/2 h-[12px] w-[2px] bg-cream"
            style={{ transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-23.5px)` }}
          />
        ))}
      </div>
      <div className="absolute -top-[3px] -left-[3px] size-[6px] bg-cream" />
      <span
        ref={tag}
        className="label absolute -top-[36px] left-[36px] -translate-x-1.5 bg-pink px-1.5 py-[3px] text-[10px] leading-none whitespace-nowrap text-ink opacity-0 transition-[opacity,transform] duration-200 group-data-[on=true]:translate-x-0 group-data-[on=true]:opacity-100 motion-reduce:transition-none"
      >
        Target
      </span>
    </div>
  );
}
