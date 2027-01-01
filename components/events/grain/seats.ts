/* Where every grain has its seat on the closing line, as two textures for the shader. */

import { DataTexture, DataUtils, FloatType, HalfFloatType, NearestFilter, RGBAFormat } from "three";

const WIDTH = 400;

/** Indices from the lowest value (0..1) to the highest. */
export function sorted(count: number, value: (i: number) => number) {
  // One number carries both value and index, so the fast built-in sort can be used.
  const packed = new Float64Array(count).map((_, i) => Math.round(Math.min(1, Math.max(0, value(i))) * 1e6) * 262144 + i);
  packed.sort();
  return new Uint32Array(count).map((_, i) => packed[i] % 262144);
}

/** The two textures the shader reads a grain's seat from. `fill` puts every grain i somewhere. */
export function seatTextures(
  total: number,
  fill: (i: number, put: (grain: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge: number) => void) => void
) {
  const height = Math.ceil(total / WIDTH);
  const at = new Float32Array(WIDTH * height * 4);
  const normal = new Uint16Array(WIDTH * height * 4);
  const half = DataUtils.toHalfFloat;
  const put = (grain: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge: number) => {
    const o = grain * 4;
    at[o] = x;
    at[o + 1] = y;
    at[o + 2] = z;
    at[o + 3] = tone;
    normal[o] = half(nx);
    normal[o + 1] = half(ny);
    normal[o + 2] = half(nz);
    normal[o + 3] = half(edge);
  };
  /** Fills the next few; false once all are in. */
  let next = 0;
  const more = (count = total) => {
    for (const to = Math.min(total, next + count); next < to; next++) fill(next, put);
    return next < total;
  };
  return { more, maps: () => ({ at: seatMap(at, FloatType), normal: seatMap(normal, HalfFloatType) }) };
}
const seatMap = (data: Float32Array | Uint16Array, type: typeof FloatType | typeof HalfFloatType) => {
  const map = new DataTexture(data, WIDTH, data.length / 4 / WIDTH, RGBAFormat, type, undefined, undefined, undefined, NearestFilter, NearestFilter);
  map.needsUpdate = true;
  return map;
};
