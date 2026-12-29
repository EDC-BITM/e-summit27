/* Reads the point files that scripts/build-event-objects.mjs writes. */

const FOLDER = "/assets/models/events/";

type Group = { part: string; pink: boolean; fine: number; count: number };
type Head = {
  parts: string[];
  /** The distance between neighbouring grains once this file and the ones before it are in. */
  step: number;
  /** A part that is drawn from its start to its end, and its course. */
  drawn?: string;
  line?: [number, number, number][];
  steps: number;
  reach: number;
  turns: number;
  shades: number;
  groups: Group[];
};
export type Points = Head & {
  count: number;
  at: Float32Array;
  normal: Float32Array;
  /** How open each place is, 0 to 1. */
  open: Float32Array;
};

async function unzip(packed: Response): Promise<Uint8Array> {
  if (typeof DecompressionStream === "function" && packed.body) {
    return new Uint8Array(await new Response(packed.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  const { gunzipSync } = await import("three/examples/jsm/libs/fflate.module.js");
  return gunzipSync(new Uint8Array(await packed.arrayBuffer()));
}

export async function readPoints(file: string, signal: AbortSignal): Promise<Points> {
  const answer = await fetch(FOLDER + file, { signal });
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  const bytes = await unzip(answer);
  const long = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const head: Head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + long)));
  const count = head.groups.reduce((sum, g) => sum + g.count, 0);
  const from = 4 + long;
  let far = from + count * 6;
  const at = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const open = new Float32Array(count);
  await new Promise((next) => setTimeout(next, 12));
  // Six rows of numbers, one after the other. Each is written as the difference from the one before.
  for (let which = 0; which < 6; which++) {
    let value = 0;
    for (let i = 0, k = from + which * count; i < count; i++, k++) {
      let d = bytes[k];
      if (d === 255) {
        d = bytes[far] + bytes[far + 1] * 256;
        far += 2;
      }
      value += d & 1 ? -(d + 1) / 2 : d / 2;
      if (which < 3) at[i * 3 + which] = ((value / head.steps) * 2 - 1) * head.reach;
      else if (which < 5) normal[i * 3 + which - 3] = value;
      else open[i] = value / head.shades;
    }
  }
  await new Promise((next) => setTimeout(next, 12));
  for (let i = 0; i < count * 3; i += 3) {
    // Directions were rounded; a little chance hides the steps.
    const u = ((normal[i] + Math.random() - 0.5) / head.turns) * 2 - 1;
    const v = ((normal[i + 1] + Math.random() - 0.5) / head.turns) * 2 - 1;
    const z = 1 - Math.abs(u) - Math.abs(v);
    const under = Math.max(-z, 0);
    const x = u + (u < 0 ? under : -under);
    const y = v + (v < 0 ? under : -under);
    const long = Math.sqrt(x * x + y * y + z * z);
    normal[i] = x / long;
    normal[i + 1] = y / long;
    normal[i + 2] = z / long;
  }
  return { ...head, count, at, normal, open };
}
