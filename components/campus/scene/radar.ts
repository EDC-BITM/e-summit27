import type { CampusGeo, Pt } from "@/lib/campus/types";
import { categoryById } from "@/lib/campus/venues";
import type { PlacedVenue } from "../useCampus";

/**
 * Round minimap in the style of an open-world game radar: it turns with the
 * camera so "forward" is always up, shows venues as numbered blips, and pins
 * off-screen blips to the rim so you always know which way to head.
 */
export class Radar {
  private map: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bounds: CampusGeo["bounds"];
  private scale: number;

  constructor(
    private canvas: HTMLCanvasElement,
    geo: CampusGeo,
    private venues: PlacedVenue[],
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.bounds = geo.bounds;
    const size = 2048;
    this.scale = size / Math.max(geo.bounds[2], geo.bounds[3]);
    this.map = document.createElement("canvas");
    this.map.width = Math.ceil(geo.bounds[2] * this.scale);
    this.map.height = Math.ceil(geo.bounds[3] * this.scale);
    this.paint(geo);
  }

  /** Pre-renders the whole campus once; each frame only rotates and crops it. */
  private paint(geo: CampusGeo) {
    const c = this.map.getContext("2d")!;
    const [bx, by] = this.bounds;
    const s = this.scale;
    const P = (p: Pt) => [(p[0] - bx) * s, (p[1] - by) * s] as const;
    const poly = (ring: Pt[]) => {
      c.beginPath();
      ring.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p))));
      c.closePath();
    };
    const line = (pts: Pt[]) => {
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p))));
    };

    c.fillStyle = "#120d22";
    c.fillRect(0, 0, this.map.width, this.map.height);
    poly(geo.boundary);
    c.fillStyle = "#1d1638";
    c.fill();

    const venueOsm = new Map(this.venues.filter((v) => v.osm).map((v) => [v.osm!, v]));
    for (const g of geo.green) {
      poly(g.rings[0]);
      const v = venueOsm.get(g.id);
      c.fillStyle = v ? categoryById[v.categories[0]].color + "88" : g.kind === "wood" ? "#163424" : "#1f4a30";
      c.fill();
    }
    c.fillStyle = "#0f3450";
    for (const w of geo.water) {
      poly(w.rings[0]);
      c.fill();
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#1f5a80";
    c.lineWidth = 14 * s;
    for (const r of geo.rivers) {
      line(r);
      c.stroke();
    }
    for (const cls of ["path", "street", "major"] as const) {
      c.strokeStyle = cls === "major" ? "#ff8a4c" : cls === "street" ? "#d9cfa8" : "#5d5180";
      c.lineWidth = (cls === "major" ? 9 : cls === "street" ? 6 : 2.5) * s;
      for (const r of geo.roads) {
        if (r.cls !== cls) continue;
        line(r.pts);
        c.stroke();
      }
    }
    for (const b of geo.buildings) {
      poly(b.rings[0]);
      const v = venueOsm.get(b.id);
      c.fillStyle = v ? categoryById[v.categories[0]].color : "#54457e";
      c.fill();
    }
    poly(geo.boundary);
    c.setLineDash([10, 8]);
    c.strokeStyle = "#ffe14d99";
    c.lineWidth = 2;
    c.stroke();
  }

  draw(target: { x: number; z: number }, forward: { x: number; z: number }, viewRadius: number, active: string | null) {
    const { canvas, ctx } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const css = canvas.clientWidth;
    if (!css) return;
    if (canvas.width !== Math.round(css * dpr)) canvas.width = canvas.height = Math.round(css * dpr);
    const W = canvas.width;
    const R = W / 2;
    const rot = -Math.PI / 2 - Math.atan2(forward.z, forward.x);
    const k = (R - 4 * dpr) / viewRadius; // px per metre

    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R - 2 * dpr, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#0c0816";
    ctx.fillRect(0, 0, W, W);

    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(rot);
    ctx.scale(k, k);
    ctx.translate(-target.x, -target.z);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(this.map, this.bounds[0], this.bounds[1], this.map.width / this.scale, this.map.height / this.scale);
    ctx.restore();
    ctx.globalAlpha = 1;

    // view cone
    const half = 0.42;
    const grad = ctx.createRadialGradient(R, R, 0, R, R, R * 0.8);
    grad.addColorStop(0, "rgba(255,246,214,.28)");
    grad.addColorStop(1, "rgba(255,246,214,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(R, R);
    ctx.arc(R, R, R * 0.8, -Math.PI / 2 - half, -Math.PI / 2 + half);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // blips
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const edge = R - 11 * dpr;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const v of this.venues) {
      if (!v.at) continue;
      const dx = (v.at[0] - target.x) * k;
      const dy = (v.at[1] - target.z) * k;
      let x = dx * cos - dy * sin;
      let y = dx * sin + dy * cos;
      const d = Math.hypot(x, y);
      const off = d > edge;
      if (off) {
        x = (x / d) * edge;
        y = (y / d) * edge;
      }
      const r = (off ? 6 : v.id === active ? 10 : 8) * dpr;
      ctx.beginPath();
      ctx.arc(R + x, R + y, r, 0, Math.PI * 2);
      ctx.fillStyle = categoryById[v.categories[0]].color;
      ctx.fill();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = v.id === active ? "#fff6d6" : "#0e0b14";
      ctx.stroke();
      if (!off) {
        ctx.fillStyle = "#0e0b14";
        ctx.font = `700 ${9 * dpr}px "Clash Display", sans-serif`;
        ctx.fillText(String(v.index + 1), R + x, R + y + 0.5 * dpr);
      }
    }

    // player arrow
    ctx.save();
    ctx.translate(R, R);
    ctx.beginPath();
    ctx.moveTo(0, -8 * dpr);
    ctx.lineTo(6 * dpr, 7 * dpr);
    ctx.lineTo(0, 3.5 * dpr);
    ctx.lineTo(-6 * dpr, 7 * dpr);
    ctx.closePath();
    ctx.fillStyle = "#fff6d6";
    ctx.fill();
    ctx.lineWidth = 1.5 * dpr;
    ctx.strokeStyle = "#0e0b14";
    ctx.stroke();
    ctx.restore();

    // rim + north marker
    ctx.beginPath();
    ctx.arc(R, R, R - 2 * dpr, 0, Math.PI * 2);
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = "#fff6d6";
    ctx.stroke();
    const na = rot - Math.PI / 2;
    const nx = R + Math.cos(na) * (R - 10 * dpr);
    const ny = R + Math.sin(na) * (R - 10 * dpr);
    ctx.beginPath();
    ctx.arc(nx, ny, 8 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = "#0e0b14";
    ctx.fill();
    ctx.fillStyle = "#ffe14d";
    ctx.font = `700 ${10 * dpr}px "Clash Display", sans-serif`;
    ctx.fillText("N", nx, ny + 0.5 * dpr);
  }
}
