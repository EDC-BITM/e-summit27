// The one picture two canvases share: the hero (stage.js) leaves this photograph filling the screen, and the night (night.js)
// starts from the very same framing. Sizes in metres.
export const TAN_WIDE = Math.tan(15 * Math.PI / 180), TAN_TALL = Math.tan(21 * Math.PI / 180);
export const isTall = (aspect) => aspect < 0.95;          // upright screens get upright pictures
export const SCREEN_WIDE = [40, 40 / 1.9], SCREEN_TALL = [18, 22.5];
const IN = 0.985;                        // the camera starts a touch inside the edge of the big screen
export const coverFor = (aspect, tall) => { const [w, h] = tall ? SCREEN_TALL : SCREEN_WIDE, t = 2 * (tall ? TAN_TALL : TAN_WIDE); return Math.min(w / (t * aspect), h / t) * IN; };
// the part of the 3:2 photograph that fills the screen: [width, height, left, top], 0..1
export function openCrop(aspect, tall) {
  const [w, h] = tall ? SCREEN_TALL : SCREEN_WIDE, vh = 2 * (tall ? TAN_TALL : TAN_WIDE) * coverFor(aspect, tall);
  const pw = tall ? 1066 / 2000 : 1, ph = tall ? 1 : (2000 / 1.9) / 1333, top = tall ? 0 : (1 - ph) * 0.45;      // the big screen's own cut of it
  const cw = pw * vh * aspect / w, ch = ph * vh / h; return [cw, ch, 0.5 - cw / 2, top + ph / 2 - ch / 2];
}
