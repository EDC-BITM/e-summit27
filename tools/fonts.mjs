// The site's two typefaces, taken from Google Fonts' own files and kept on this site, so every phone and computer shows the same letters.
//   Stack Sans Notch (headlines): the slices in its letters are the slices in the E-Summit logo. 28 px and larger only.
//   Stack Sans Text (everything you read)
// Both by the Stack Sans project authors, SIL Open Font License 1.1: free for any use. Each file holds only the letters below.
// Writes src/assets/fonts/*.woff2. Run: node tools/fonts.mjs
import { writeFile } from 'node:fs/promises';

let text = '';
for (let c = 0x20; c <= 0x7e; c++) text += String.fromCharCode(c);
for (let c = 0xa0; c <= 0xff; c++) text += String.fromCharCode(c);
text += '‘’“”–—…•·™₹€←→↑↓−×\u2009\u202f\u2011';
const chrome = { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' } };      // asks for woff2
for (const [family, wght, out] of [['Stack Sans Notch', '400..700', 'stack-notch'], ['Stack Sans Text', '400..600', 'stack-text']]) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:wght@${wght}&text=${encodeURIComponent(text)}`, chrome)).text();
  const url = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\) format\('woff2'\)/)[1], file = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (file.toString('latin1', 0, 4) !== 'wOF2') throw new Error(`${family}: not a woff2 file`);
  await writeFile(`src/assets/fonts/${out}.woff2`, file); console.log(out, `${(file.length / 1024).toFixed(1)} KB`);
}
