/* The colours of the grains. The values themselves are in one place, together with the rest of the page's
   colours: the block at the top of app_styles/events-stage.css. */

import { Color } from "three";

const read = (host: Element, names: string[]) => {
  const style = getComputedStyle(host);
  return names.map((name) => new Color(style.getPropertyValue(`--evx-${name}`).trim() || "#000"));
};

export function readPalette(host: Element) {
  const [glow, ground] = read(host, ["glow", "ground"]);
  return {
    /** Each from shade over middle to lit: the loose ribbons, the opening word, and the closing line. */
    ramps: read(host, ["ribbon", "word", "line"].flatMap((of) => [`${of}-shade`, `${of}-mid`, `${of}-lit`])),
    glow,
    ground,
  };
}
