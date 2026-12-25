// What the stand needs, fetched behind the first scene: its people, its seats and the four photographs.
import { unpack } from './unpack.js';
const A0 = '/assets/stand/';
// name, how far down the picture the eye should land when the screen is wider than the picture
const PICS = [['d2326', 0.36], ['d0181', 0.44], ['d0196', 0.40], ['d1255', 0.66]];
export async function loadStand(G, stand, { tall, logo, calm }) {
  const { gl } = G, get = async (u) => { const r = await fetch(A0 + u, { priority: 'low' }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r; }, T = tall ? '-tall' : '', shapes = get('stand.json').then((r) => r.json());
  const [bin, table, ...pics] = await Promise.all([
    Promise.all([get('stand.pack.gz'), shapes]).then(([r, t]) => unpack(r, t)), shapes,
    ...PICS.map(async ([n]) => createImageBitmap(await (await get(`${n}${T}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), document.fonts.load('700 100px "Stack Sans Notch"'),
  ]);
  pics.length = PICS.length; const w = pics[0].width, h = pics[0].height, tex = gl.createTexture(), levels = 1 + Math.floor(Math.log2(Math.max(w, h)));
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, w, h, PICS.length);
  // in slices, one a frame, so nothing on the page stalls while they go up
  for (let l = 0; l < pics.length; l++) for (let y = 0; y < h; y += 160) { const n = Math.min(160, h - y), part = await createImageBitmap(pics[l], 0, y, w, n, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await calm(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, l, w, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close(); }
  await calm(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, v); if (G.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  pics.forEach((p) => p.close()); await calm(); const pa = w / h;
  // cover the screen with the picture: its share across and down, and its middle
  const crop = (aspect) => PICS.flatMap(([, fy]) => { const x = Math.min(1, aspect / pa), y = Math.min(1, pa / aspect); return [x, y, 0.5, y / 2 + (1 - y) * fy]; });
  stand.load(bin, table, tex, crop, tall, logo);
}
