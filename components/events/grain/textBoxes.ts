import type { Box } from "./createGrains";

/** Every line of real text near the hero that the grains must respect. */
const TEXT =
  ".evx-hero .evx-eyebrow, .evx-h1, .evx-quote, .evx-hero-row > *, .evx-heading > *, .evx-group:first-child > *";

/** Where the text rests, ignoring the slide-in it may be in the middle of. */
export function textBoxes(root: HTMLElement, withPin: boolean): Box[] {
  return [...root.querySelectorAll<HTMLElement>(withPin ? `${TEXT}, .evx-pin-cat` : TEXT)].map((el) => {
    let slide = 0;
    for (let up: HTMLElement | null = el; up && up !== root; up = up.parentElement) {
      const { transform } = getComputedStyle(up);
      if (transform !== "none") slide += new DOMMatrixReadOnly(transform).m42;
    }
    let box = el.getBoundingClientRect();
    if (!el.matches(".evx-cta")) {
      const range = document.createRange();
      range.selectNodeContents(el);
      box = range.getBoundingClientRect();
    }
    return { left: box.left, right: box.right, top: box.top - slide, bottom: box.bottom - slide };
  });
}
