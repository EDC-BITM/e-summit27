'use client';

import {
  type CSSProperties,
  memo,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import Matter from 'matter-js';
import './FolderFloat.css';

const { Bodies, Body, Composite, Engine } = Matter;

function WalletStitching({
  w,
  h,
  inset = 6.5,
  r = 6
}: {
  w: number;
  h: number;
  inset?: number;
  r?: number;
}) {
  const rw = Math.max(4, w - inset * 2);
  const rh = Math.max(4, h - inset * 2);
  return (
    <svg
      className="wallet-stitch"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Heated edge-creaser groove pressed into the leather */}
      <rect
        x={inset}
        y={inset}
        width={rw}
        height={rh}
        rx={r}
        fill="none"
        stroke="rgba(0, 0, 0, 0.72)"
        strokeWidth="2.8"
      />
      {/* Needle puncture holes at stitch ends */}
      <rect
        x={inset}
        y={inset}
        width={rw}
        height={rh}
        rx={r}
        fill="none"
        stroke="rgba(0, 0, 0, 0.96)"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeDasharray="0.4 3.8 0.4 3.6"
      />
      {/* Thread drop shadow on pebbled grain */}
      <rect
        x={inset}
        y={inset}
        width={rw}
        height={rh}
        rx={r}
        fill="none"
        stroke="rgba(0, 0, 0, 0.9)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="4.2 4.0"
        transform="translate(0.4, 0.7)"
      />
      {/* Braided waxed-linen thread (dark tonal charcoal-espresso) */}
      <rect
        x={inset}
        y={inset}
        width={rw}
        height={rh}
        rx={r}
        fill="none"
        stroke="#403731"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeDasharray="4.2 4.0"
      />
      {/* Subtle specular thread highlight along the crown */}
      <rect
        x={inset}
        y={inset}
        width={rw}
        height={rh}
        rx={r}
        fill="none"
        stroke="rgba(255, 240, 224, 0.13)"
        strokeWidth="0.5"
        strokeLinecap="round"
        strokeDasharray="3.1 5.1"
        strokeDashoffset="-0.4"
        transform="translate(-0.25, -0.3)"
      />
    </svg>
  );
}

export interface FolderFloatItemObject {
  label: string;
  value: string;
  image?: string;
  alt?: string;
}

export type FolderFloatItem = string | FolderFloatItemObject;

export interface FolderFloatProps {
  items?: FolderFloatItem[];
  label?: string;
  sublabel?: string;
  trigger?: 'hover' | 'click';
  open?: boolean;
  defaultOpen?: boolean;
  closeOnSelect?: boolean;
  physics?: boolean;
  drift?: number;
  onSelect?: (value: string, index: number) => void;
  onOpenChange?: (open: boolean) => void;
  folderColor?: string;
  frontColor?: string;
  paperColor?: string;
  itemColor?: string;
  itemTextColor?: string;
  labelColor?: string;
  width?: number;
  height?: number;
  radius?: number;
  spread?: number;
  lift?: number;
  tilt?: number;
  flapAngle?: number;
  restAngle?: number;
  openDuration?: number;
  openDelay?: number;
  stagger?: number;
  bounce?: number;
  variant?: 'folder' | 'wallet';
  frontLogoSrc?: string;
  frontLogoAlt?: string;
  className?: string;
}

interface ItemSize {
  w: number;
  h: number;
}

interface ItemPos {
  x: number;
  y: number;
  r: number;
}

interface DragState {
  i: number;
  id: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  moved: boolean;
}

interface ZoneBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface PhysicsWorld {
  engine: Matter.Engine | null;
  bodies: Matter.Body[];
  phases: number[];
  sizes: ItemSize[];
  raf: number;
  last: number;
  t0: number;
  drag: DragState | null;
  zone: ZoneBounds | null;
  live: boolean;
}

const DEFAULT_ITEMS: FolderFloatItem[] = [
  'Try a warmer palette',
  'Tighten the spacing',
  'Logo feels small',
  'Love the new hero'
];
const PAD = 28;
const CHAR = 6.8;
const MEDIA_W = 158;
const MEDIA_H = 74;
const TEXT_H = 34;
const GAP = 14;
const ROW_GAP = 18;
const DRAG_MIN = 4;
const ZONE_PAD = 8;

const jitter = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};

const layout = (
  list: FolderFloatItemObject[],
  spread: number,
  lift: number,
  tilt: number,
  sizes: ItemSize[]
): ItemPos[] => {
  const rows: Array<{ items: Array<{ i: number; pw: number; ph: number }>; width: number; maxH: number }> = [];
  let row: Array<{ i: number; pw: number; ph: number }> = [];
  let width = 0;
  let maxH = 0;
  list.forEach((item, i) => {
    const pw = sizes[i]?.w ?? (item.image ? MEDIA_W : PAD + item.label.length * CHAR);
    const ph = sizes[i]?.h ?? (item.image ? MEDIA_H : TEXT_H);
    if (row.length && width + GAP + pw > spread * 2) {
      rows.push({ items: row, width, maxH });
      row = [];
      width = 0;
      maxH = 0;
    }
    row.push({ i, pw, ph });
    width += (row.length > 1 ? GAP : 0) + pw;
    maxH = Math.max(maxH, ph);
  });
  if (row.length) rows.push({ items: row, width, maxH });

  const pos: ItemPos[] = [];
  let yBottom = -lift;
  rows.forEach((r, ri) => {
    let x = -r.width / 2;
    const shift = (ri % 2 ? 1 : -1) * Math.min(16, spread * 0.1);
    const rowTop = yBottom - r.maxH;
    r.items.forEach(({ i, pw }) => {
      const j = jitter(i);
      pos[i] = {
        x: x + pw / 2 + shift + (j - 0.5) * 6,
        y: rowTop - j * 6,
        r: tilt * (j * 2 - 1)
      };
      x += pw + GAP;
    });
    yBottom = rowTop - ROW_GAP;
  });
  return pos;
};

export default memo(function FolderFloat({
  items = DEFAULT_ITEMS,
  label = 'Design feedback',
  sublabel = '',
  trigger = 'hover',
  open: openProp,
  defaultOpen = false,
  closeOnSelect = true,
  physics = true,
  drift = 0.5,
  onSelect,
  onOpenChange,
  folderColor = '#303034',
  frontColor = '#414145',
  paperColor = '#f5f5f5',
  itemColor = '#f5f5f5',
  itemTextColor = '#18181b',
  labelColor = '#f5f5f5',
  width = 200,
  height = 148,
  radius = 14,
  spread = 180,
  lift = 26,
  tilt = 8,
  flapAngle = 34,
  restAngle = 16,
  openDuration = 520,
  openDelay = 0,
  stagger = 45,
  bounce = 0.3,
  variant = 'folder',
  frontLogoSrc,
  frontLogoAlt,
  className = ''
}: FolderFloatProps) {
  const controlled = openProp !== undefined;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlled ? openProp : innerOpen;
  const [reduce, setReduce] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;
  const dragged = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [popped, setPopped] = useState(-1);
  const [live, setLive] = useState(false);
  const [sizes, setSizes] = useState<ItemSize[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const inViewRef = useRef(true);
  const anchorRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const world = useRef<PhysicsWorld>({
    engine: null,
    bodies: [],
    phases: [],
    sizes: [],
    raf: 0,
    last: 0,
    t0: 0,
    drag: null,
    zone: null,
    live: false
  });
  const latest = useRef<{
    onSelect?: (value: string, index: number) => void;
    onOpenChange?: (open: boolean) => void;
    drift: number;
  }>({ onSelect, onOpenChange, drift });
  latest.current = { onSelect, onOpenChange, drift };
  const popTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const liveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const list = useMemo<FolderFloatItemObject[]>(
    () => items.map(item => (typeof item === 'string' ? { label: item, value: item } : item)),
    [items]
  );
  const n = list.length;
  const sub = sublabel || `${n} ${n === 1 ? 'note' : 'notes'}`;
  const pos = useMemo(() => layout(list, spread, lift, tilt, sizes), [list, spread, lift, tilt, sizes]);

  const labelsKey = useMemo(() => list.map(item => `${item.label}:${item.image ?? ''}`).join('|'), [list]);
  useLayoutEffect(() => {
    let active = true;
    const measure = () => {
      if (!active) return;
      const next = pillRefs.current
        .slice(0, n)
        .map(el => (el ? { w: el.offsetWidth, h: el.offsetHeight } : null));
      if (next.some((s): s is ItemSize => s === null) || next.length !== n) return;
      const resolved = next as ItemSize[];
      setSizes(prev =>
        prev.length === resolved.length && prev.every((s, i) => s.w === resolved[i].w && s.h === resolved[i].h)
          ? prev
          : resolved
      );
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      active = false;
    };
  }, [n, labelsKey]);

  const stopPhysics = useCallback(() => {
    const w = world.current;
    clearTimeout(liveTimer.current);
    cancelAnimationFrame(w.raf);
    w.raf = 0;
    if (w.engine) {
      w.bodies.forEach((b, i) => {
        const el = pillRefs.current[i];
        if (!el) return;
        el.style.setProperty('--x', `${b.position.x.toFixed(1)}px`);
        el.style.setProperty('--y', `${(b.position.y - w.sizes[i].h / 2).toFixed(1)}px`);
      });
      Composite.clear(w.engine.world, false, true);
      Engine.clear(w.engine);
      w.engine = null;
    }
    w.bodies = [];
    w.phases = [];
    w.drag = null;
    w.live = false;
    setLive(false);
  }, []);

  const posKey = pos.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('|');

  const startPhysics = useCallback(() => {
    const w = world.current;
    if (w.engine) return;
    const els = pillRefs.current.slice(0, n);
    if (els.some(el => !el)) return;
    const resolvedEls = els as HTMLButtonElement[];
    const engine = Engine.create({ gravity: { x: 0, y: 0 } });
    engine.enableSleeping = false;
    w.engine = engine;
    w.sizes = resolvedEls.map(el => ({ w: el.offsetWidth, h: el.offsetHeight }));
    const ys = pos.map(p => p.y);
    const zone: ZoneBounds = {
      left: -spread - ZONE_PAD,
      right: spread + ZONE_PAD,
      top: Math.min(...ys) - ZONE_PAD,
      bottom: Math.max(...pos.map((p, i) => p.y + w.sizes[i].h)) + ZONE_PAD
    };
    w.zone = zone;
    w.phases = resolvedEls.map((_, i) => jitter(i) * Math.PI * 2);
    w.bodies = resolvedEls.map((_, i) => {
      const { w: bw, h: bh } = w.sizes[i];
      return Bodies.rectangle(pos[i].x, pos[i].y + bh / 2, bw, bh, {
        chamfer: { radius: Math.min(bh / 2 - 1, 16) },
        restitution: 0.55,
        friction: 0,
        frictionAir: 0.08,
        inertia: Infinity
      });
    });
    const T = 80;
    const walls = [
      Bodies.rectangle((zone.left + zone.right) / 2, zone.top - T / 2, zone.right - zone.left + 2 * T, T, {
        isStatic: true
      }),
      Bodies.rectangle((zone.left + zone.right) / 2, zone.bottom + T / 2, zone.right - zone.left + 2 * T, T, {
        isStatic: true
      }),
      Bodies.rectangle(zone.left - T / 2, (zone.top + zone.bottom) / 2, T, zone.bottom - zone.top + 2 * T, {
        isStatic: true
      }),
      Bodies.rectangle(zone.right + T / 2, (zone.top + zone.bottom) / 2, T, zone.bottom - zone.top + 2 * T, {
        isStatic: true
      })
    ];
    Composite.add(engine.world, [...w.bodies, ...walls]);
    w.live = true;
    w.last = 0;
    w.t0 = performance.now();
    setLive(true);
    const tick = (now: number) => {
      const s = world.current;
      if (!s.engine || !inViewRef.current || document.hidden) {
        s.raf = 0;
        return;
      }
      const dt = s.last ? Math.min(32, now - s.last) : 16;
      s.last = now;
      const t = (now - s.t0) / 1000;
      const k = latest.current.drift * 0.00005 * Math.min(1, t / 2);
      s.bodies.forEach((b, i) => {
        if (s.drag && s.drag.i === i) return;
        const ph = s.phases[i] ?? 0;
        Body.applyForce(b, b.position, {
          x: Math.sin(t * 0.9 + ph) * k * b.mass,
          y: Math.cos(t * 1.3 + ph * 1.7) * k * b.mass
        });
      });
      Engine.update(s.engine, dt);
      s.bodies.forEach((b, i) => {
        const el = pillRefs.current[i];
        if (!el) return;
        el.style.setProperty('--x', `${b.position.x.toFixed(1)}px`);
        el.style.setProperty('--y', `${(b.position.y - s.sizes[i].h / 2).toFixed(1)}px`);
      });
      s.raf = requestAnimationFrame(tick);
    };
    if (inViewRef.current && !document.hidden) {
      w.raf = requestAnimationFrame(tick);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, spread, lift, posKey]);

  const set = useCallback(
    (next: boolean) => {
      if (openRef.current === next) return;
      if (!next) stopPhysics();
      if (!controlled) {
        openRef.current = next;
        setInnerOpen(next);
      }
      latest.current.onOpenChange?.(next);
    },
    [controlled, stopPhysics]
  );

  useEffect(() => {
    clearTimeout(liveTimer.current);
    if (!open || !physics || reduce || !n) {
      stopPhysics();
      return;
    }
    liveTimer.current = setTimeout(startPhysics, openDelay + openDuration + (n - 1) * stagger + 80);
    return () => clearTimeout(liveTimer.current);
  }, [open, physics, reduce, openDelay, openDuration, stagger, n, startPhysics, stopPhysics]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setReduce(mq.matches);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const resume = () => {
      const s = world.current;
      if (!s.engine || s.raf || !inViewRef.current || document.hidden) return;
      s.last = 0;
      const step = (now: number) => {
        const w = world.current;
        if (!w.engine || !inViewRef.current || document.hidden) {
          w.raf = 0;
          return;
        }
        const dt = w.last ? Math.min(32, now - w.last) : 16;
        w.last = now;
        const t = (now - w.t0) / 1000;
        const k = latest.current.drift * 0.00005 * Math.min(1, t / 2);
        w.bodies.forEach((b, i) => {
          if (w.drag && w.drag.i === i) return;
          const ph = w.phases[i] ?? 0;
          Body.applyForce(b, b.position, {
            x: Math.sin(t * 0.9 + ph) * k * b.mass,
            y: Math.cos(t * 1.3 + ph * 1.7) * k * b.mass
          });
        });
        Engine.update(w.engine, dt);
        w.bodies.forEach((b, i) => {
          const pill = pillRefs.current[i];
          if (!pill) return;
          pill.style.setProperty('--x', `${b.position.x.toFixed(1)}px`);
          pill.style.setProperty('--y', `${(b.position.y - w.sizes[i].h / 2).toFixed(1)}px`);
        });
        w.raf = requestAnimationFrame(step);
      };
      s.raf = requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(entries => {
      inViewRef.current = entries.some(entry => entry.isIntersecting);
      if (inViewRef.current) resume();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', resume);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);

  useEffect(
    () => () => {
      clearTimeout(popTimer.current);
      stopPhysics();
    },
    [stopPhysics]
  );

  const pick = (item: FolderFloatItemObject, i: number) => {
    latest.current.onSelect?.(item.value, i);
    clearTimeout(popTimer.current);
    setPopped(i);
    popTimer.current = setTimeout(() => setPopped(-1), 320);
    if (closeOnSelect) {
      buttonRef.current?.focus({ preventScroll: true });
      set(false);
    }
  };

  const pointerAt = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const r = anchorRef.current?.getBoundingClientRect();
    return r ? { x: e.clientX - r.left, y: e.clientY - r.top } : { x: 0, y: 0 };
  };
  const down = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    const w = world.current;
    if (!e.isPrimary || e.button !== 0) return;
    dragged.current = false;
    if (!w.live) return;
    const b = w.bodies[i];
    if (!b) return;
    const p = pointerAt(e);
    w.drag = {
      i,
      id: e.pointerId,
      dx: b.position.x - p.x,
      dy: b.position.y - p.y,
      sx: e.clientX,
      sy: e.clientY,
      moved: false
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    const w = world.current;
    const d = w.drag;
    if (!d || d.i !== i || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) >= DRAG_MIN) {
      d.moved = true;
      dragged.current = true;
      e.currentTarget.setAttribute('data-drag', '');
    }
    if (!d.moved) return;
    const b = w.bodies[i];
    const { w: bw, h: bh } = w.sizes[i];
    const z = w.zone;
    if (!z || !b) return;
    const p = pointerAt(e);
    const x = Math.min(z.right - bw / 2, Math.max(z.left + bw / 2, p.x + d.dx));
    const y = Math.min(z.bottom - bh / 2, Math.max(z.top + bh / 2, p.y + d.dy));
    Body.setVelocity(b, { x: (x - b.position.x) * 0.6, y: (y - b.position.y) * 0.6 });
    Body.setPosition(b, { x, y });
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    const w = world.current;
    const d = w.drag;
    if (!d || d.i !== i || d.id !== e.pointerId) return;
    w.drag = null;
    e.currentTarget.removeAttribute('data-drag');
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const hover = trigger === 'hover';

  return (
    <div
      ref={rootRef}
      className={`folder-float${className ? ` ${className}` : ''}`}
      data-variant={variant}
      data-has-logo={frontLogoSrc ? '' : undefined}
      data-open={open ? '' : undefined}
      data-live={live ? '' : undefined}
      data-physics={physics ? '' : undefined}
      data-trigger={trigger}
      onPointerEnter={
        hover
          ? e => {
              if (e.pointerType === 'mouse') set(true);
            }
          : undefined
      }
      onPointerLeave={
        hover
          ? e => {
              if (e.pointerType === 'mouse' && !world.current.drag && !e.currentTarget.querySelector(':focus-visible'))
                set(false);
            }
          : undefined
      }
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) set(false);
      }}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          buttonRef.current?.focus({ preventScroll: true });
          set(false);
        }
        if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault();
          const i = pillRefs.current.findIndex(el => el === e.target);
          const next = e.key === 'ArrowDown' ? i + 1 : i < 0 ? n - 1 : i - 1;
          set(true);
          pillRefs.current[(next + n) % n]?.focus({ preventScroll: true });
        }
      }}
      style={
        {
          '--ff-w': `${width}px`,
          '--ff-h': `${height}px`,
          '--ff-r': `${radius}px`,
          '--ff-back': folderColor,
          '--ff-front': frontColor,
          '--ff-paper': paperColor,
          '--ff-item': itemColor,
          '--ff-item-ink': itemTextColor,
          '--ff-label': labelColor,
          '--ff-spread': `${spread}px`,
          '--ff-lift': `${lift}px`,
          '--ff-angle': `${flapAngle}deg`,
          '--ff-rest': `${restAngle}deg`,
          '--ff-open': `${openDuration}ms`,
          '--ff-delay': `${openDelay}ms`,
          '--ff-close': `${Math.round(openDuration * 0.6)}ms`,
          '--ff-stagger': `${stagger}ms`,
          '--ff-n': n,
          '--ff-spring': `cubic-bezier(0.34, ${(1 + bounce * 1.9).toFixed(2)}, 0.64, 1)`
        } as CSSProperties
      }
    >
      <div className="folder-float__folder">
        <span className="folder-float__back" aria-hidden="true">
          {variant === 'wallet' && (
            <>
              <WalletStitching w={width} h={height} inset={7} r={6} />
              <span className="wallet-interior">
                <span className="wallet-interior__cards">
                  <span className="wallet-interior__slot" />
                  <span className="wallet-interior__slot" />
                  <span className="wallet-interior__slot" />
                </span>
                <span className="wallet-interior__spine" />
                <span className="wallet-interior__pocket">
                  <span className="wallet-interior__flap" />
                </span>
              </span>
            </>
          )}
        </span>
        <span className="folder-float__paper" aria-hidden="true" />
        <span className="folder-float__front" aria-hidden="true">
          {variant === 'wallet' && (
            <WalletStitching w={width} h={Math.round(height * 0.85)} inset={6.5} r={6} />
          )}
          {frontLogoSrc ? (
            <img
              src={frontLogoSrc}
              alt={frontLogoAlt ?? label}
              draggable={false}
              className="folder-float__front-logo"
            />
          ) : (
            <>
              <span className="folder-float__label">{label}</span>
              <span className="folder-float__sub">{sub}</span>
            </>
          )}
          {variant === 'wallet' && (
            <span className="wallet-strap">
              <WalletStitching w={54} h={44} inset={4.5} r={5.5} />
              <span className="wallet-strap__stud" />
            </span>
          )}
        </span>
        <button
          type="button"
          className="folder-float__trigger"
          ref={buttonRef}
          aria-expanded={open}
          aria-label={`${label}, ${sub}`}
          onClick={() => set(!open)}
        />
      </div>
      <div ref={anchorRef} className="folder-float__items">
        {list.map((item, i) => {
          const p = pos[i];
          return (
            <button
              key={`${item.value}-${i}`}
              ref={el => {
                pillRefs.current[i] = el;
              }}
              type="button"
              className="folder-float__item"
              data-media={item.image ? '' : undefined}
              tabIndex={open ? 0 : -1}
              aria-hidden={!open}
              aria-label={item.image ? item.alt ?? item.label : undefined}
              data-pop={popped === i ? '' : undefined}
              style={
                {
                  '--i': i,
                  '--x': `${p.x.toFixed(1)}px`,
                  '--y': `${p.y.toFixed(1)}px`,
                  '--r': `${p.r.toFixed(2)}deg`
                } as CSSProperties
              }
              onPointerDown={e => down(e, i)}
              onPointerMove={e => move(e, i)}
              onPointerUp={e => up(e, i)}
              onPointerCancel={e => up(e, i)}
              onLostPointerCapture={e => up(e, i)}
              onClick={e => {
                if (!dragged.current || e.detail === 0) pick(item, i);
              }}
            >
              {item.image ? (
                <span className="folder-float__drift folder-float__media">
                  <img
                    src={item.image}
                    alt={item.alt ?? item.label}
                    draggable={false}
                    className="folder-float__img"
                  />
                </span>
              ) : (
                <span className="folder-float__drift">{item.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
