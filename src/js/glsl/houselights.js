// "House Lights": the page background. Light in a dark hall, not noise.
// One soft pool behind the band's column, a dimmer far light, a maroon ceiling
// wash, a lifted wine floor, and (lulls only) three faint slanted shafts.
// Scroll-pure: nothing here depends on time. Evaluated analytically at full res.
// Shared by the hero (earthFrag hand-off) and band.js, so the seam at the cut is exact.

export const houseLightsGLSL = /* glsl */ `
float hlIgn(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
// px: CSS px, y down from the viewport top. view: viewport size in CSS px.
// pool: pool centre in CSS px. poolR: radius in CSS px. poolI: 0..0.2.
// tint: brand colour. ceilI: ceiling wash (0.03..0.05). shaft: 0..1 (lulls).
vec3 houseLights(vec2 px, vec2 view, vec2 pool, float poolR, float poolI, vec3 tint, float ceilI, float shaft){
  vec2 d = px - pool;
  d = mat2(0.985,-0.174,0.174,0.985)*d; d.x /= 1.3;        // ellipse along the brand's 100deg sweep
  float pool_ = exp(-1.6*dot(d,d)/max(poolR*poolR, 1.0));
  vec2 d2 = (px - (pool + vec2(-0.18*view.x, 0.1*view.y)))/max(poolR*1.8, 1.0);
  float far_ = exp(-1.2*dot(d2,d2));
  float ceil_ = exp(-px.y/(0.22*view.y));
  float floor_ = smoothstep(0.62, 1.0, px.y/view.y);
  vec3 c = vec3(0.027,0.016,0.020)
         + tint*(pool_*poolI + far_*poolI*0.35)
         + vec3(0.353,0.043,0.192)*ceil_*ceilI
         + vec3(0.227,0.024,0.125)*floor_*0.018;
  if (shaft > 0.0) {
    float sh = 0.0;
    for (int i = 0; i < 3; i++) {
      float x0 = view.x*(0.3 + 0.2*float(i));
      float q = (px.x - x0 - px.y*0.176)/(0.05*view.x);   // 10deg slant
      sh += exp(-q*q);
    }
    c += tint*sh*(1.0 - smoothstep(0.0, 0.85*view.y, px.y))*0.05*shaft;
  }
  return c + (hlIgn(px*2.0) - 0.5)/255.0;                  // static sub-LSB dither, not grain
}
`;

// Brand tints (sRGB 0..1)
export const TINT = {
  wine:    [0.227, 0.024, 0.125], // #3a0620
  maroon:  [0.353, 0.043, 0.192], // #5a0b31
  ruby:    [0.765, 0.086, 0.325], // #c31653
  magenta: [0.925, 0.102, 0.514], // #ec1a83
  ink:     [1.000, 0.353, 0.659], // #ff5aa8
};
export const mixTint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Per-chapter light keys (spec §2). R = pool radius as a multiple of 0.55*H*persp.
export const HL_KEYS = {
  about:    { I: 0.10, tint: TINT.wine,    ceil: 0.04, shaft: 0, R: 1.0 },
  lull:     { I: 0.16, tint: TINT.ruby,    ceil: 0.05, shaft: 1, R: 1.4 },
  events:   { I: 0.12, tint: TINT.ruby,    ceil: 0.04, shaft: 0, R: 1.0 },
  schedule: { I: 0.08, tint: TINT.maroon,  ceil: 0.03, shaft: 0, R: 1.0 },
  speakers: { I: 0.14, tint: TINT.magenta, ceil: 0.04, shaft: 0, R: 1.0 },
  brands:   { I: 0.00, tint: TINT.maroon,  ceil: 0.04, shaft: 0, R: 1.0 },
  venue:    { I: 0.05, tint: TINT.maroon,  ceil: 0.03, shaft: 0, R: 1.0 },
  register: { I: 0.15, tint: mixTint(TINT.ruby, TINT.ink, 0.4), ceil: 0.04, shaft: 0, R: 1.0 },
  faq:      { I: 0.06, tint: TINT.maroon,  ceil: 0.03, shaft: 0, R: 1.0 },
};

// The hand-off light at the cut. Both canvases use exactly this at hero p>=0.72:
// pool = stage.R (Ranchi's screen point, CSS px), poolR = 0.55*H, About key.
export const HANDOFF = { ...HL_KEYS.about, poolRFrac: 0.55 };

// CSS fallback (no WebGL / reduced motion): same values as two radial gradients.
export const HL_CSS =
  'radial-gradient(55vw 55vw at 72% 55%, rgb(58 6 32 / .55), transparent 70%),' +
  'radial-gradient(120vw 40vh at 50% 0%, rgb(90 11 49 / .28), transparent 70%), #070405';
