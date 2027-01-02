import { useEffect, useRef, useState } from "react";
import { TransitionLink } from "@/components/TransitionProvider";

const events = [
  { name: "Build-a-thon", href: "/buildathon" },
  { name: "Investor’s Summit", href: "/investor-summit" },
];

export function FlagshipMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const leave = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      button.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close);
    };
  }, [open]);

  return (
    <div className="flagship" ref={root}>
      <button
        type="button"
        ref={button}
        className="flagship-button"
        aria-expanded={open}
        aria-controls="flagship-list"
        onClick={() => setOpen(!open)}
      >
        Flagship events
        <svg
          viewBox="0 0 20 20"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>
      <div className="flagship-drop" id="flagship-list">
        <ul>
          {events.map((event) => (
            <li key={event.href}>
              <TransitionLink href={event.href}>
                {event.name}
                <svg
                  viewBox="0 0 20 20"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 10h14m-5-5 5 5-5 5" />
                </svg>
              </TransitionLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
