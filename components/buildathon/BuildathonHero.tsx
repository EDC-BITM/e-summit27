"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { motion } from "motion/react";
import { ArrowRight, SkipForward } from "lucide-react";
import { TransitionLink } from "@/components/TransitionProvider";
import { SandToCursorsCanvas } from "@/components/buildathon/SandToCursorsCanvas";
import {
  EVENT_PILLARS,
  FEATURED_CARD,
  HEADLINE_TEXT,
  HERO_DESCRIPTION,
  INVITATION_LINE_1,
  INVITATION_LINE_2,
  INVITATION_LINE_3,
  MULTIPLAYER_CURSORS,
} from "@/lib/buildathon/heroConfig";

interface SelectionBoxRefs {
  group: SVGGElement | null;
  rect: SVGRectElement | null;
  handles: Array<SVGRectElement | null>;
  pillBg: SVGRectElement | null;
  pillText: SVGTextElement | null;
}

function readSelectionBox(group: SVGGElement | null): SelectionBoxRefs {
  if (!group) {
    return {
      group: null,
      rect: null,
      handles: [null, null, null, null],
      pillBg: null,
      pillText: null,
    };
  }
  return {
    group,
    rect: group.querySelector<SVGRectElement>("[data-sel='rect']"),
    handles: Array.from(group.querySelectorAll<SVGRectElement>("[data-sel='handle']")),
    pillBg: group.querySelector<SVGRectElement>("[data-sel='pill-bg']"),
    pillText: group.querySelector<SVGTextElement>("[data-sel='pill-text']"),
  };
}

function updateSelectionBox(
  refs: SelectionBoxRefs,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const cw = Math.max(2, w);
  const ch = Math.max(2, h);
  if (refs.rect) {
    refs.rect.setAttribute("x", String(x));
    refs.rect.setAttribute("y", String(y));
    refs.rect.setAttribute("width", String(cw));
    refs.rect.setAttribute("height", String(ch));
  }
  const corners: [number, number][] = [
    [x - 3, y - 3],
    [x + cw - 3, y - 3],
    [x - 3, y + ch - 3],
    [x + cw - 3, y + ch - 3],
  ];
  refs.handles.forEach((hEl, idx) => {
    if (!hEl) return;
    hEl.setAttribute("x", String(corners[idx][0]));
    hEl.setAttribute("y", String(corners[idx][1]));
  });
  if (refs.pillBg && refs.pillText) {
    const label = `${Math.round(cw)} × ${Math.round(ch)}`;
    refs.pillText.textContent = label;
    const pillW = Math.max(54, label.length * 6.4 + 12);
    const pillY = y > 28 ? y - 22 : y + ch + 6;
    refs.pillBg.setAttribute("x", String(x));
    refs.pillBg.setAttribute("y", String(pillY));
    refs.pillBg.setAttribute("width", String(pillW));
    refs.pillText.setAttribute("x", String(x + 6));
    refs.pillText.setAttribute("y", String(pillY + 12));
  }
}

export function BuildathonHero() {
  const heroRef = useRef<HTMLElement>(null);
  const invitationRef = useRef<HTMLDivElement>(null);
  const invLine1Ref = useRef<HTMLSpanElement>(null);
  const invLine2Ref = useRef<HTMLSpanElement>(null);
  const invLine3Ref = useRef<HTMLSpanElement>(null);

  const navRef = useRef<HTMLElement>(null);
  const heroBandRef = useRef<HTMLDivElement>(null);
  const lockupRef = useRef<HTMLParagraphElement>(null);
  const headlineTextRef = useRef<HTMLHeadingElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const cta1Ref = useRef<HTMLAnchorElement>(null);
  const ctaShineRef = useRef<HTMLSpanElement>(null);
  const cta2Ref = useRef<HTMLAnchorElement>(null);
  const featureCardRef = useRef<HTMLAnchorElement>(null);
  const infoBarRef = useRef<HTMLDivElement>(null);

  const studioSvgRef = useRef<SVGSVGElement>(null);
  const rulersRef = useRef<SVGGElement>(null);
  const snapXRef = useRef<SVGLineElement>(null);
  const snapYRef = useRef<SVGLineElement>(null);
  const crosshairHRef = useRef<SVGLineElement>(null);
  const crosshairVRef = useRef<SVGLineElement>(null);
  const burstGroupRef = useRef<SVGGElement>(null);
  const sparkRefs = useRef<Array<SVGCircleElement | null>>([]);
  const cursorRefs = useRef<Array<HTMLDivElement | null>>([]);
  const selGroupsRef = useRef<Record<string, SVGGElement | null>>({});

  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [introDone, setIntroDone] = useState(false);

  const getElapsedSec = useCallback(() => {
    return tlRef.current ? tlRef.current.time() : 0;
  }, []);

  const sparks = useMemo(() => {
    const palette = ["#ff2e88", "#ff7eb6", "#ffd678", "#fff8e6"];
    return Array.from({ length: 32 }, (_, i) => {
      const angle = (i / 32) * Math.PI * 2 + (i % 3) * 0.12;
      const dist = 76 + (i % 5) * 34;
      const r = i % 3 === 0 ? 3 : 1.9;
      return { angle, dist, r, color: palette[i % palette.length] };
    });
  }, []);

  const revealFinalHeroImmediate = useCallback(() => {
    const targets = [
      navRef.current,
      heroBandRef.current,
      lockupRef.current,
      headlineTextRef.current,
      descRef.current,
      cta1Ref.current,
      cta2Ref.current,
      featureCardRef.current,
      infoBarRef.current,
    ].filter(Boolean);

    gsap.set(targets, {
      clearProps: "clipPath,transform,filter,boxShadow,borderColor",
      autoAlpha: 1,
    });
    if (ctaShineRef.current) gsap.set(ctaShineRef.current, { autoAlpha: 0 });
    if (invitationRef.current) gsap.set(invitationRef.current, { autoAlpha: 0 });
    if (studioSvgRef.current) gsap.set(studioSvgRef.current, { autoAlpha: 0 });
    cursorRefs.current.forEach((c) => {
      if (c) gsap.set(c, { autoAlpha: 0 });
    });
    setIntroDone(true);
  }, []);

  const handleSkipIntro = useCallback(() => {
    tlRef.current?.kill();
    tlRef.current = null;
    revealFinalHeroImmediate();
  }, [revealFinalHeroImmediate]);

  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seekParam = new URLSearchParams(window.location.search).get("t");
    const seekTime = seekParam !== null ? parseFloat(seekParam) : null;

    if (seekTime === null && reducedMotion) {
      const raf = window.requestAnimationFrame(() => {
        revealFinalHeroImmediate();
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleSkipIntro();
    };
    window.addEventListener("keydown", onEsc);

    const ctx = gsap.context(() => {
      const heroRect = heroEl.getBoundingClientRect();
      const W = heroRect.width || window.innerWidth;
      const H = heroRect.height || window.innerHeight;

      const relBox = (el: HTMLElement | null) => {
        if (!el) return { x: W * 0.12, y: H * 0.25, w: 320, h: 80 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left - heroRect.left,
          y: r.top - heroRect.top,
          w: r.width,
          h: r.height,
        };
      };

      const navBox = relBox(navRef.current);
      const bandBox = relBox(heroBandRef.current);
      const lockupBox = relBox(lockupRef.current);
      const typeBox = relBox(headlineTextRef.current);
      const descBox = relBox(descRef.current);
      const cta1Box = relBox(cta1Ref.current);
      const cta2Box = relBox(cta2Ref.current);
      const cardBox = relBox(featureCardRef.current);
      const infoBox = relBox(infoBarRef.current);

      gsap.set(
        [
          navRef.current,
          heroBandRef.current,
          lockupRef.current,
          headlineTextRef.current,
          descRef.current,
          cta1Ref.current,
          cta2Ref.current,
          featureCardRef.current,
          infoBarRef.current,
        ],
        { autoAlpha: 0 }
      );

      gsap.set(invitationRef.current, { autoAlpha: 1 });
      gsap.set([invLine1Ref.current, invLine2Ref.current, invLine3Ref.current], {
        autoAlpha: 0,
        y: 18,
        scale: 0.96,
        filter: "blur(12px)",
      });

      gsap.set(navRef.current, { clipPath: "inset(0 100% 0 0)" });
      gsap.set(lockupRef.current, { clipPath: "inset(0 100% 0 0)" });
      gsap.set(headlineTextRef.current, { y: 12, scale: 0.985, filter: "blur(8px)" });
      gsap.set(descRef.current, { clipPath: "inset(0 100% 0 0)" });
      gsap.set(infoBarRef.current, { clipPath: "inset(0 100% 0 0)" });
      gsap.set([cta1Ref.current, cta2Ref.current], { scale: 0.94 });
      gsap.set(ctaShineRef.current, { xPercent: -140, autoAlpha: 0 });
      gsap.set(featureCardRef.current, { y: 18, scale: 0.95 });

      gsap.set(studioSvgRef.current, { autoAlpha: 1 });
      gsap.set(rulersRef.current, { autoAlpha: 0 });
      gsap.set([snapXRef.current, snapYRef.current, crosshairHRef.current, crosshairVRef.current], {
        autoAlpha: 0,
      });

      const navSel = readSelectionBox(selGroupsRef.current.nav ?? null);
      const bandSel = readSelectionBox(selGroupsRef.current.band ?? null);
      const lockupSel = readSelectionBox(selGroupsRef.current.lockup ?? null);
      const headSel = readSelectionBox(selGroupsRef.current.head ?? null);
      const descSel = readSelectionBox(selGroupsRef.current.desc ?? null);
      const cta1Sel = readSelectionBox(selGroupsRef.current.cta1 ?? null);
      const cta2Sel = readSelectionBox(selGroupsRef.current.cta2 ?? null);
      const cardSel = readSelectionBox(selGroupsRef.current.card ?? null);
      const infoSel = readSelectionBox(selGroupsRef.current.info ?? null);

      gsap.set(
        [
          navSel.group,
          bandSel.group,
          lockupSel.group,
          headSel.group,
          descSel.group,
          cta1Sel.group,
          cta2Sel.group,
          cardSel.group,
          infoSel.group,
        ],
        { autoAlpha: 0 }
      );

      const burstCx = typeBox.x + typeBox.w * 0.5;
      const burstCy = typeBox.y + typeBox.h * 0.5;
      gsap.set(burstGroupRef.current, { autoAlpha: 0 });
      sparkRefs.current.forEach((el) => {
        if (!el) return;
        gsap.set(el, { attr: { cx: burstCx, cy: burstCy }, scale: 0, autoAlpha: 0 });
      });

      const animateDragBox = (
        tl: gsap.core.Timeline,
        refs: SelectionBoxRefs,
        box: { x: number; y: number; w: number; h: number },
        cursorEl: HTMLDivElement | null,
        at: number,
        dur: number,
        showCrosshair = false
      ) => {
        const drag = { p: 0 };
        tl.set(refs.group, { autoAlpha: 1 }, at);
        if (showCrosshair) {
          tl.set([crosshairHRef.current, crosshairVRef.current], { autoAlpha: 0.85 }, at);
        }
        tl.to(
          drag,
          {
            p: 1,
            duration: dur,
            ease: "power2.inOut",
            onUpdate: () => {
              const cw = box.w * drag.p;
              const ch = box.h * (0.25 + 0.75 * drag.p);
              updateSelectionBox(refs, box.x, box.y, cw, ch);
              if (cursorEl) {
                gsap.set(cursorEl, { x: box.x + cw, y: box.y + ch });
              }
              if (showCrosshair && crosshairHRef.current && crosshairVRef.current) {
                const cx = box.x + cw;
                const cy = box.y + ch;
                crosshairHRef.current.setAttribute("y1", String(cy));
                crosshairHRef.current.setAttribute("y2", String(cy));
                crosshairVRef.current.setAttribute("x1", String(cx));
                crosshairVRef.current.setAttribute("x2", String(cx));
              }
            },
          },
          at
        );
        if (showCrosshair) {
          tl.to(
            [crosshairHRef.current, crosshairVRef.current],
            { autoAlpha: 0, duration: 0.16 },
            at + dur
          );
        }
      };

      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          setIntroDone(true);
        },
      });
      tlRef.current = tl;

      // ================================================================
      // ACT 1: CINEMATIC BLUR-FADE INVITATION ("LOADING... / E-SUMMIT'S FLAGSHIP EVENT")
      // ================================================================
      tl.to(
        invLine1Ref.current,
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.72,
          ease: "power3.out",
        },
        0.1
      )
        .to(
          [invLine2Ref.current, invLine3Ref.current],
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 0.78,
            stagger: 0.14,
            ease: "power3.out",
          },
          0.34
        )
        .to(invitationRef.current, { autoAlpha: 0, duration: 0.18, ease: "sine.inOut" }, 1.74);

      // ================================================================
      // ACT 2 & 3: SAND PHYSICS (1.65s->3.25s) -> CONVERGE INTO 24 CURSORS (3.25s->4.75s)
      // ================================================================
      tl.to(rulersRef.current, { autoAlpha: 1, duration: 0.4 }, 3.15);

      MULTIPLAYER_CURSORS.forEach((spec, idx) => {
        const el = cursorRefs.current[idx];
        if (!el) return;
        const convergeX = spec.entry.x * W;
        const convergeY = spec.entry.y * H;

        tl.set(el, { x: convergeX, y: convergeY, autoAlpha: 0, scale: 0.62 }, 4.2 + idx * 0.008)
          .to(
            el,
            {
              autoAlpha: 1,
              scale: 1,
              duration: 0.32,
              ease: "back.out(1.45)",
            },
            4.24 + idx * 0.008
          );
      });

      const collabZones = [
        { x: navBox.x + navBox.w * 0.25, y: navBox.y + navBox.h * 0.5 },
        { x: navBox.x + navBox.w * 0.55, y: navBox.y + navBox.h * 0.5 },
        { x: navBox.x + navBox.w * 0.82, y: navBox.y + navBox.h * 0.5 },
        { x: bandBox.x + bandBox.w * 0.14, y: bandBox.y + bandBox.h * 0.35 },
        { x: bandBox.x + bandBox.w * 0.86, y: bandBox.y + bandBox.h * 0.4 },
        { x: lockupBox.x + lockupBox.w * 0.2, y: lockupBox.y + lockupBox.h * 0.5 },
        { x: lockupBox.x + lockupBox.w * 0.82, y: lockupBox.y + lockupBox.h * 0.5 },
        { x: typeBox.x + typeBox.w * 0.18, y: typeBox.y + typeBox.h * 0.4 },
        { x: typeBox.x + typeBox.w * 0.86, y: typeBox.y + typeBox.h * 0.65 },
        { x: descBox.x + descBox.w * 0.52, y: descBox.y + descBox.h * 0.5 },
        { x: cta1Box.x + cta1Box.w * 0.5, y: cta1Box.y + cta1Box.h * 0.5 },
        { x: cta2Box.x + cta2Box.w * 0.5, y: cta2Box.y + cta2Box.h * 0.5 },
        { x: cardBox.x + cardBox.w * 0.35, y: cardBox.y + cardBox.h * 0.42 },
        { x: cardBox.x + cardBox.w * 0.82, y: cardBox.y + cardBox.h * 0.72 },
        { x: infoBox.x + infoBox.w * 0.18, y: infoBox.y + infoBox.h * 0.45 },
        { x: infoBox.x + infoBox.w * 0.5, y: infoBox.y + infoBox.h * 0.5 },
        { x: infoBox.x + infoBox.w * 0.84, y: infoBox.y + infoBox.h * 0.45 },
      ];

      const scheduleActiveWork = (
        el: HTMLDivElement | null,
        idx: number,
        startSec: number,
        endSec: number
      ) => {
        if (!el || endSec - startSec < 0.22) return;
        let t = startSec;
        let step = 0;
        while (t + 0.18 < endSec) {
          const z = collabZones[(idx * 5 + step * 7) % collabZones.length];
          const dur = Math.min(0.2 + ((idx + step) % 3) * 0.05, endSec - t);
          tl.to(
            el,
            {
              x: z.x + Math.sin(idx * 2.1 + step * 1.4) * 48,
              y: z.y + Math.cos(idx * 2.9 + step * 1.3) * 26,
              duration: dur,
              ease: "expo.out",
            },
            t
          );
          t += dur + 0.09 + ((idx + step) % 2) * 0.05;
          step++;
        }
      };

      // ================================================================
      // ACT 4: COLLABORATIVE BUILDING SEQUENCE BY ALL 24 CURSORS (4.78s -> 9.05s)
      // ================================================================
      const cDesigner = cursorRefs.current[0];
      const cArchitect = cursorRefs.current[1];
      const cDirector = cursorRefs.current[2];
      const cTypographer = cursorRefs.current[3];
      const cBuilder = cursorRefs.current[4];
      const cFrontend = cursorRefs.current[5];
      const cCurator = cursorRefs.current[6];
      const cStrategist = cursorRefs.current[7];
      const cSystems = cursorRefs.current[8];
      const cPrototyper = cursorRefs.current[9];
      const cVisionary = cursorRefs.current[11];

      // 4A. Nav bar constructed by DESIGNER & ARCHITECT
      tl.to(cDesigner, { x: navBox.x, y: navBox.y, duration: 0.16, ease: "expo.out" }, 4.78)
        .to(
          cArchitect,
          { x: navBox.x + navBox.w * 0.66, y: navBox.y + navBox.h * 0.5, duration: 0.18, ease: "expo.out" },
          4.82
        );
      animateDragBox(tl, navSel, navBox, cDesigner, 4.94, 0.44, true);
      tl.to(
        navRef.current,
        { autoAlpha: 1, clipPath: "inset(0 0% 0 0)", duration: 0.3, ease: "power2.out" },
        5.22
      )
        .to(navSel.group, { autoAlpha: 0, duration: 0.16 }, 5.64)
        .to(
          cArchitect,
          { x: navBox.x + navBox.w * 0.9, y: navBox.y + navBox.h * 0.5, duration: 0.18, ease: "expo.out" },
          5.36
        );
      scheduleActiveWork(cDesigner, 0, 5.72, 8.92);
      scheduleActiveWork(cArchitect, 1, 5.72, 8.92);

      // 4B. Center band & BUILD-A-THON wordmark
      if (snapXRef.current) {
        snapXRef.current.setAttribute("x1", String(W * 0.5));
        snapXRef.current.setAttribute("x2", String(W * 0.5));
      }
      scheduleActiveWork(cDirector, 2, 4.78, 5.02);
      tl.to(cDirector, { x: bandBox.x, y: bandBox.y, duration: 0.16, ease: "expo.out" }, 5.05)
        .to(snapXRef.current, { autoAlpha: 0.78, duration: 0.14 }, 5.18);
      animateDragBox(tl, bandSel, bandBox, cDirector, 5.22, 0.42, false);
      tl.to(heroBandRef.current, { autoAlpha: 1, duration: 0.24 }, 5.5)
        .to(bandSel.group, { autoAlpha: 0, duration: 0.16 }, 5.82)
        .to(snapXRef.current, { autoAlpha: 0, duration: 0.16 }, 6.18);
      scheduleActiveWork(cDirector, 2, 5.9, 8.92);

      scheduleActiveWork(cTypographer, 3, 4.78, 5.38);
      tl.to(cTypographer, { x: lockupBox.x, y: lockupBox.y, duration: 0.15, ease: "expo.out" }, 5.42);
      animateDragBox(tl, lockupSel, lockupBox, cTypographer, 5.58, 0.36, false);
      tl.to(
        lockupRef.current,
        { autoAlpha: 1, clipPath: "inset(0 0% 0 0)", duration: 0.3, ease: "power2.out" },
        5.84
      ).to(lockupSel.group, { autoAlpha: 0, duration: 0.16 }, 6.22);
      scheduleActiveWork(cTypographer, 3, 6.28, 8.92);

      // 4C. Headline marquee & smooth blur-fade entrance
      scheduleActiveWork(cFrontend, 5, 4.78, 5.68);
      scheduleActiveWork(cBuilder, 4, 4.78, 5.86);
      tl.to(cFrontend, { x: typeBox.x, y: typeBox.y, duration: 0.16, ease: "expo.out" }, 5.72);
      animateDragBox(tl, headSel, typeBox, cFrontend, 5.88, 0.42, false);
      tl.to(
        cBuilder,
        { x: typeBox.x + typeBox.w * 0.5, y: typeBox.y + typeBox.h * 0.5, duration: 0.16, ease: "expo.out" },
        5.92
      )
        .to(
          headlineTextRef.current,
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 0.62,
            ease: "power3.out",
          },
          6.06
        )
        .to(
          cBuilder,
          { x: typeBox.x + typeBox.w * 0.92, y: typeBox.y + typeBox.h * 0.62, duration: 0.24, ease: "expo.out" },
          6.22
        )
        .to(headSel.group, { autoAlpha: 0, duration: 0.16 }, 6.72);
      scheduleActiveWork(cFrontend, 5, 6.42, 8.92);
      scheduleActiveWork(cBuilder, 4, 6.55, 8.92);

      // 4D. Supporting Event Description
      scheduleActiveWork(cCurator, 6, 4.78, 6.45);
      tl.to(cCurator, { x: descBox.x, y: descBox.y, duration: 0.15, ease: "expo.out" }, 6.52);
      animateDragBox(tl, descSel, descBox, cCurator, 6.68, 0.36, false);
      tl.to(
        descRef.current,
        { autoAlpha: 1, clipPath: "inset(0 0% 0 0)", duration: 0.32, ease: "power2.out" },
        6.96
      ).to(descSel.group, { autoAlpha: 0, duration: 0.16 }, 7.36);
      scheduleActiveWork(cCurator, 6, 7.42, 8.92);

      // 4E. Dual CTA Assembly
      scheduleActiveWork(cStrategist, 7, 4.78, 6.82);
      tl.to(cStrategist, { x: cta1Box.x, y: cta1Box.y, duration: 0.15, ease: "expo.out" }, 6.88);
      animateDragBox(tl, cta1Sel, cta1Box, cStrategist, 7.04, 0.32, false);
      tl.to(cta1Ref.current, { autoAlpha: 1, scale: 1, duration: 0.22 }, 7.28)
        .to(cta1Sel.group, { autoAlpha: 0, duration: 0.14 }, 7.56);
      scheduleActiveWork(cStrategist, 7, 7.62, 8.92);

      scheduleActiveWork(cSystems, 8, 4.78, 7.02);
      tl.to(cSystems, { x: cta2Box.x, y: cta2Box.y, duration: 0.15, ease: "expo.out" }, 7.08);
      animateDragBox(tl, cta2Sel, cta2Box, cSystems, 7.24, 0.32, false);
      tl.to(cta2Ref.current, { autoAlpha: 1, scale: 1, duration: 0.22 }, 7.48)
        .to(cta2Sel.group, { autoAlpha: 0, duration: 0.14 }, 7.78);
      scheduleActiveWork(cSystems, 8, 7.84, 8.92);

      // 4F. Featured Build-a-thon Showcase Card
      scheduleActiveWork(cPrototyper, 9, 4.78, 7.22);
      tl.to(cPrototyper, { x: cardBox.x, y: cardBox.y, duration: 0.16, ease: "expo.out" }, 7.28);
      animateDragBox(tl, cardSel, cardBox, cPrototyper, 7.46, 0.44, false);
      tl.to(
        featureCardRef.current,
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out" },
        7.78
      ).to(cardSel.group, { autoAlpha: 0, duration: 0.16 }, 8.32);
      scheduleActiveWork(cPrototyper, 9, 8.38, 8.92);

      // 4G. Bottom 3-Column Event Highlights Strip
      scheduleActiveWork(cVisionary, 11, 4.78, 7.52);
      if (snapYRef.current) {
        snapYRef.current.setAttribute("y1", String(infoBox.y));
        snapYRef.current.setAttribute("y2", String(infoBox.y));
      }
      tl.to(cVisionary, { x: infoBox.x, y: infoBox.y, duration: 0.16, ease: "expo.out" }, 7.58)
        .to(snapYRef.current, { autoAlpha: 0.78, duration: 0.12 }, 7.72);
      animateDragBox(tl, infoSel, infoBox, cVisionary, 7.76, 0.46, false);
      tl.to(
        infoBarRef.current,
        { autoAlpha: 1, clipPath: "inset(0 0% 0 0)", duration: 0.34, ease: "power2.out" },
        8.12
      )
        .to(snapYRef.current, { autoAlpha: 0, duration: 0.16 }, 8.62)
        .to(infoSel.group, { autoAlpha: 0, duration: 0.16 }, 8.68);
      scheduleActiveWork(cVisionary, 11, 8.72, 8.92);

      // 4H. Cursors 10 & 12..23 align components across viewport
      for (let idx = 10; idx < MULTIPLAYER_CURSORS.length; idx++) {
        if (idx === 11) continue;
        scheduleActiveWork(cursorRefs.current[idx], idx, 4.78 + (idx % 4) * 0.04, 8.92);
      }

      // ================================================================
      // ACT 5: ENDING — TEAM FINISHES WORK, PULSE, DEPARTURE & 1s REGISTER SHINE
      // ================================================================
      MULTIPLAYER_CURSORS.forEach((_, idx) => {
        const el = cursorRefs.current[idx];
        if (!el) return;
        const angle = (idx / MULTIPLAYER_CURSORS.length) * Math.PI * 2 - 0.25;
        const ringLayer = idx % 2 === 0 ? 1 : 0.68;
        const gx =
          typeBox.x +
          typeBox.w * 0.5 +
          Math.cos(angle) * Math.min(280, typeBox.w * 0.44) * ringLayer;
        const gy = typeBox.y + typeBox.h * 0.5 + Math.sin(angle) * 86 * ringLayer;

        tl.to(
          el,
          { x: gx, y: gy, duration: 0.26, ease: "expo.out" },
          9.02 + (idx % 5) * 0.012
        );
      });

      tl.set(burstGroupRef.current, { autoAlpha: 1 }, 9.34);
      sparkRefs.current.forEach((sp, idx) => {
        if (!sp) return;
        const cfg = sparks[idx];
        const tx = burstCx + Math.cos(cfg.angle) * cfg.dist;
        const ty = burstCy + Math.sin(cfg.angle) * cfg.dist * 0.68;
        tl.fromTo(
          sp,
          { attr: { cx: burstCx, cy: burstCy }, scale: 0.4, autoAlpha: 0.9 },
          {
            attr: { cx: tx, cy: ty },
            scale: 1,
            autoAlpha: 0,
            duration: 0.52,
            ease: "power3.out",
          },
          9.34 + (idx % 4) * 0.015
        );
      });

      tl.to(rulersRef.current, { autoAlpha: 0, duration: 0.24 }, 9.48)
        .to(
          cursorRefs.current.filter(Boolean),
          {
            autoAlpha: 0,
            scale: 0.72,
            y: "-=18",
            duration: 0.28,
            stagger: 0.01,
            ease: "power2.in",
          },
          9.52
        )
        .to(studioSvgRef.current, { autoAlpha: 0, duration: 0.25 }, 9.8)
        .to(
          cta1Ref.current,
          {
            boxShadow:
              "0 18px 46px rgba(255, 79, 163, 0.72), 0 0 0 2px rgba(255, 226, 240, 0.55)",
            borderColor: "#ffd6ec",
            duration: 0.28,
            ease: "power2.out",
          },
          9.85
        )
        .fromTo(
          ctaShineRef.current,
          { xPercent: -140, autoAlpha: 0.95 },
          { xPercent: 240, autoAlpha: 0.95, duration: 0.82, ease: "power2.inOut" },
          9.9
        )
        .set(ctaShineRef.current, { autoAlpha: 0 }, 10.74)
        .to(
          cta1Ref.current,
          {
            boxShadow: "0 14px 36px rgba(239, 51, 115, 0.32)",
            borderColor: "rgba(255, 130, 185, 0.55)",
            duration: 0.42,
            ease: "power2.inOut",
            clearProps: "boxShadow,borderColor",
          },
          10.42
        );

      if (seekTime !== null && Number.isFinite(seekTime)) {
        const clamped = Math.max(0, Math.min(tl.duration(), seekTime));
        tl.seek(clamped, false).pause();
        if (clamped >= tl.duration() - 0.05) {
          window.requestAnimationFrame(() => setIntroDone(true));
        }
      }
    }, heroRef);

    return () => {
      window.removeEventListener("keydown", onEsc);
      ctx.revert();
      tlRef.current = null;
    };
  }, [sparks, handleSkipIntro, revealFinalHeroImmediate]);

  const selectionKeys = [
    "nav",
    "band",
    "lockup",
    "head",
    "desc",
    "cta1",
    "cta2",
    "card",
    "info",
  ] as const;
  const xTicks = useMemo(() => Array.from({ length: 42 }, (_, i) => i * 40), []);
  const yTicks = useMemo(() => Array.from({ length: 28 }, (_, i) => i * 40), []);

  return (
    <section
      ref={heroRef}
      className="bd-hero"
      data-intro-done={introDone ? "true" : undefined}
      aria-label="BUILDATHON Flagship Hero"
    >
      {/* Act 1: Cinematic Fade-In Statement before sand disintegration */}
      {!introDone && (
        <div ref={invitationRef} className="bd-invitation" aria-hidden="true">
          <span ref={invLine1Ref} className="bd-invitation__line1">
            {INVITATION_LINE_1}
          </span>
          <span ref={invLine2Ref} className="bd-invitation__line2">
            {INVITATION_LINE_2}
          </span>
          <span ref={invLine3Ref} className="bd-invitation__line2">
            {INVITATION_LINE_3}
          </span>
        </div>
      )}

      {/* Act 2 & 3: HTML5 Canvas Sand Disintegration + Convergence into 24 Cursors */}
      <SandToCursorsCanvas getElapsedSec={getElapsedSec} active={!introDone} />

      {!introDone && (
        <button
          type="button"
          className="bd-skip-btn"
          onClick={handleSkipIntro}
          aria-label="Skip intro animation"
        >
          <SkipForward size={14} />
          <span>Skip Intro</span>
        </button>
      )}

      {/* Top Navigation Bar */}
      <div className="bd-shell bd-nav-wrap">
        <header ref={navRef} className="bd-nav">
          <a href="#top" className="bd-nav__brand">
            <span className="bd-nav__mark" aria-hidden="true">
              B
            </span>
            <span>BUILDATHON · E-SUMMIT &apos;27</span>
          </a>

          <nav aria-label="Buildathon navigation">
            <ul className="bd-nav__links">
              <li>
                <a href="#about">About</a>
              </li>
              <li>
                <a href="#challenges">Challenges</a>
              </li>
              <li>
                <a href="#format">Timeline</a>
              </li>
              <li>
                <a href="#judging">Judging</a>
              </li>
            </ul>
          </nav>

          <div className="bd-nav__actions">
            <TransitionLink href="/" className="bd-nav__back">
              E-Summit &apos;27
            </TransitionLink>
          </div>
        </header>
      </div>

      {/* Centered Flagship Hero Band */}
      <div className="bd-shell bd-hero__center--centered">
        <div ref={heroBandRef} className="bd-headline-band">
          <p ref={lockupRef} className="bd-brand-wordmark">
            BUILD-A-THON
          </p>

          <h1 ref={headlineTextRef} className="bd-h1 bd-h1--centered">
            {HEADLINE_TEXT}
          </h1>

          <p ref={descRef} className="bd-hero-desc">
            {HERO_DESCRIPTION}
          </p>

          <div className="bd-cta-row bd-cta-row--centered">
            <motion.a
              ref={cta1Ref}
              href="#register"
              className="bd-btn bd-btn--primary"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span ref={ctaShineRef} className="bd-btn__shine" aria-hidden="true" />
              <span>REGISTER NOW</span>
              <ArrowRight size={16} />
            </motion.a>
            <motion.a
              ref={cta2Ref}
              href="#challenges"
              className="bd-btn bd-btn--secondary"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span>EXPLORE CHALLENGES</span>
            </motion.a>
          </div>
        </div>
      </div>

      {/* Lower Flagship Row: Featured Event Card + 3-Pillar Hairline Strip */}
      <div className="bd-shell bd-hero__bottom">
        <div className="bd-bottom-grid">
          <a ref={featureCardRef} href="#format" className="bd-feature-card">
            <div className="bd-feature-card__media">
              <Image
                src={FEATURED_CARD.image}
                alt={FEATURED_CARD.title}
                fill
                sizes="(max-width: 980px) 100vw, 180px"
                style={{ objectFit: "cover", objectPosition: FEATURED_CARD.objectPosition }}
                draggable={false}
              />
            </div>
            <div className="bd-feature-card__content">
              <span className="bd-feature-card__schedule">{FEATURED_CARD.schedule}</span>
              <strong className="bd-feature-card__title">{FEATURED_CARD.title}</strong>
              <span className="bd-feature-card__meta">{FEATURED_CARD.summary}</span>
            </div>
          </a>

          <div ref={infoBarRef} className="bd-info-bar">
            {EVENT_PILLARS.map((pillar) => (
              <div key={pillar.label} className="bd-info-item">
                <span className="bd-info-item__title">{pillar.label}</span>
                <span className="bd-info-item__desc">{pillar.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SVG Design-Tool Guides, Rulers, Bounding Boxes & Finish Pulse */}
      {!introDone && (
        <svg ref={studioSvgRef} className="bd-studio-svg" aria-hidden="true">
          <g ref={rulersRef}>
            <rect className="bd-ruler-bg" x="0" y="0" width="100%" height="20" />
            <rect className="bd-ruler-bg" x="0" y="20" width="20" height="100%" />
            {xTicks.map((x) => {
              const major = x % 160 === 0;
              return (
                <g key={`xt-${x}`}>
                  <line
                    className="bd-ruler-tick"
                    x1={x + 20}
                    y1={major ? 4 : 12}
                    x2={x + 20}
                    y2="20"
                  />
                  {major && (
                    <text className="bd-ruler-label" x={x + 24} y="12">
                      {x}
                    </text>
                  )}
                </g>
              );
            })}
            {yTicks.map((y) => {
              const major = y % 160 === 0;
              return (
                <g key={`yt-${y}`}>
                  <line
                    className="bd-ruler-tick"
                    x1={major ? 4 : 12}
                    y1={y + 20}
                    x2="20"
                    y2={y + 20}
                  />
                  {major && y > 0 && (
                    <text
                      className="bd-ruler-label"
                      x="11"
                      y={y + 24}
                      transform={`rotate(-90 11 ${y + 24})`}
                    >
                      {y}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          <line ref={snapXRef} className="bd-snap-line" x1="0" y1="0" x2="0" y2="100%" />
          <line ref={snapYRef} className="bd-snap-line" x1="0" y1="0" x2="100%" y2="0" />
          <line ref={crosshairHRef} className="bd-crosshair-line" x1="0" y1="0" x2="100%" y2="0" />
          <line ref={crosshairVRef} className="bd-crosshair-line" x1="0" y1="0" x2="0" y2="100%" />

          {selectionKeys.map((key) => (
            <g
              key={key}
              ref={(el) => {
                selGroupsRef.current[key] = el;
              }}
            >
              <rect
                data-sel="rect"
                className="bd-select-box"
                x="0"
                y="0"
                width="0"
                height="0"
                rx="4"
              />
              {[0, 1, 2, 3].map((hIdx) => (
                <rect
                  key={hIdx}
                  data-sel="handle"
                  className="bd-select-handle"
                  x="0"
                  y="0"
                  width="6"
                  height="6"
                />
              ))}
              <rect
                data-sel="pill-bg"
                className="bd-dim-pill-bg"
                x="0"
                y="0"
                width="64"
                height="16"
                rx="4"
              />
              <text data-sel="pill-text" className="bd-dim-pill-text" x="0" y="0" />
            </g>
          ))}

          <g ref={burstGroupRef}>
            {sparks.map((sp, idx) => (
              <circle
                key={idx}
                ref={(el) => {
                  sparkRefs.current[idx] = el;
                }}
                cx="0"
                cy="0"
                r={sp.r}
                fill={sp.color}
              />
            ))}
          </g>
        </svg>
      )}

      {/* 24 Multiplayer Builder Cursors Layer */}
      {!introDone && (
        <div className="bd-cursors-layer" aria-hidden="true">
          {MULTIPLAYER_CURSORS.map((cursor, idx) => (
            <div
              key={cursor.id}
              ref={(el) => {
                cursorRefs.current[idx] = el;
              }}
              className="bd-cursor"
            >
              <svg
                className="bd-cursor__arrow"
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
              >
                <path
                  d="M2.5 2L16.5 9.2L10.1 11.4L7.7 17.5L2.5 2Z"
                  fill={cursor.color}
                  stroke="#ffffff"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                className="bd-cursor__tag"
                style={{
                  backgroundColor: cursor.color,
                  color: cursor.textColor,
                }}
              >
                {cursor.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
