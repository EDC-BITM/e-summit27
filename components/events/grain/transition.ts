/* How the page goes from one object to the next.
   "fade": the old object fades out, then the new one fades in. The trial.
   "grains": the old one breaks into grains that fly on and form the new one, all the way from the hero to
   the closing line. All of its code is still there: change this one word to go back. */

export const TRANSITION: "fade" | "grains" = "fade" as "fade" | "grains";
export const FADE = TRANSITION === "fade";
