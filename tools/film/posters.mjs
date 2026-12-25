// node tools/film/posters.mjs <folder of frames> <out folder> '<json: [{name, frame, w, h, q}]>'   one still per clip, in the page's normal grade
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const [IN, OUT, jobs] = process.argv.slice(2), T = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 1 / 0.65))); fs.mkdirSync(OUT, { recursive: true });
for (const { name, frame, w, h, q = 82 } of JSON.parse(jobs)) {
  const { data, info } = await sharp(path.join(IN, frame + '.webp')).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i++) data[i] = T[data[i]];
  await sharp(data, { raw: info }).resize(w, h).webp({ quality: q, smartSubsample: true }).toFile(path.join(OUT, name + '.webp')); console.log(name, fs.statSync(path.join(OUT, name + '.webp')).size);
}
