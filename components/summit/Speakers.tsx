/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
export function Speakers() {
  return (
    <>
      <section id="speakers" className="section" aria-labelledby="speakers-h">
        <div className="cast">
          <div className="title-row">
            <div>
              <p className="kicker">From previous editions</p>
              <h2 id="speakers-h">
                Past speakers<span>.</span>
              </h2>
            </div>
            <button
              className="outline more"
              aria-expanded="false"
              aria-controls="speaker-gallery"
              hidden
            >
              All speakers
            </button>
          </div>
          <div
            className="gallery"
            id="speaker-gallery"
            role="region"
            aria-label="Past speakers"
          >
            <div className="reel" hidden>
              <div className="reel-light"></div>
              <div
                className="track"
                role="group"
                aria-label="Speaker portraits"
              ></div>
              <div className="deck-controls">
                <button className="prev mono" aria-label="Previous speaker">
                  Prev
                </button>
                <div className="credit" aria-live="polite" aria-atomic="true">
                  <strong></strong>
                  <span></span>
                </div>
                <button className="next mono" aria-label="Next speaker">
                  Next
                </button>
              </div>
              <div
                className="ticks"
                role="group"
                aria-label="Choose a speaker"
              ></div>
            </div>
            <svg
              aria-hidden="true"
              width="0"
              height="0"
              style={
                { position: "absolute", pointerEvents: "none" } as CSSProperties
              }
            >
              <defs>
                <clipPath id="profile0" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.002793296089385475) translate(0 0)"
                    d="M20 358 Q21 340 32 325 L47 295 Q50 285 53 278 Q77 238 103 232 Q103 214 115 209 L131 201 L130 195 Q119 188 120 172 L123 170 Q117 148 119 137 L129 114 Q151 100 176 110 Q195 106 202 132 Q204 142 198 166 Q207 178 195 192 L194 197 Q211 202 215 216 L222 229 Q242 234 251 242 L280 279 L277 290 L286 305 Q300 313 302 333 L303 358 Z"
                  />
                </clipPath>
                <clipPath id="profile1" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.003125) translate(0 0)"
                    d="M20 319 L15 276 Q17 253 31 246 L106 211 L117 205 L114 185 L105 169 Q89 173 86 133 Q79 104 80 80 L87 65 L104 45 Q131 35 159 35 Q181 41 194 51 Q218 71 208 121 L211 124 L208 142 Q211 164 202 164 L197 191 Q210 193 213 203 L230 202 L236 214 Q277 213 288 248 L296 280 L301 320Z"
                  />
                </clipPath>
                <clipPath id="profile2" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.0037174721189591076) translate(0 0)"
                    d="M0 257 L11 218 Q35 179 52 175 L112 160 Q113 146 119 142 L113 111 Q107 111 112 101 L114 80 L117 78 C109 47 119 39 133 12 Q137 5 150 8 Q171 0 197 14 Q209 11 217 42 Q225 74 208 92 Q216 92 211 120 Q211 126 208 126 L201 145 L204 156 L258 173 Q280 179 302 233 L315 269 L0 269Z"
                  />
                </clipPath>
                <clipPath id="profile3" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.0015625 0.0019047619047619048) translate(130 0)"
                    d="M39 434 L48 394 L67 356 L65 348 L72 344 L70 335 L83 311 Q83 296 111 274 Q114 244 131 248 L143 242 L151 245 L181 218 L178 185 Q153 172 157 119 L149 104 L152 97 L142 84 Q137 64 156 44 Q173 18 216 24 Q248 28 275 63 Q301 84 290 128 Q284 154 275 161 L273 190 L269 196 L284 215 L281 219 L303 231 C343 236 370 273 372 326 L358 381 L344 442Z"
                  />
                </clipPath>
                <clipPath id="profile4" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.003125) translate(0 0)"
                    d="M42 320 L45 285 L54 274 Q51 265 60 254 Q66 231 83 214 L124 200 L138 186 Q129 164 124 149 Q119 126 126 127 Q115 88 141 68 C160 53 192 64 204 82 Q213 99 208 125 Q216 123 208 152 Q202 156 196 175 Q204 174 217 190 L255 203 Q279 214 276 251 Q280 292 255 320Z"
                  />
                </clipPath>
                <clipPath id="profile5" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.001111111111 0.00197530864) translate(278 0)"
                    d="M0 505 L2 400 Q3 384 11 380 Q40 355 81 341 Q94 329 154 305 L171 291 Q178 277 188 269 L186 256 Q181 244 179 221 Q171 225 167 201 L165 181 Q158 156 169 161 C158 100 184 49 243 45 Q302 38 326 88 Q350 118 333 172 Q342 167 330 198 L326 226 Q323 230 319 228 C317 250 308 265 297 275 L299 282 L415 328 Q427 330 439 365 L455 411 L475 503Z"
                  />
                </clipPath>
                <clipPath id="profile6" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.0015625 0.00234192037470726) translate(85 0)"
                    d="M3 427 L16 315 Q21 296 49 287 L155 232 L189 194 L188 175 Q176 176 176 161 Q167 112 181 119 Q170 58 206 36 Q247 -3 309 41 Q337 60 327 121 L331 140 L328 177 L321 181 Q318 210 301 227 L313 241 L394 277 Q421 294 421 341 L440 427Z"
                  />
                </clipPath>
                <clipPath id="profile7" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.001176470588235294 0.001984126984126984) translate(0 0)"
                    d="M24 426 L39 300 Q50 241 98 242 L106 234 Q120 238 129 237 L145 225 L146 217 Q133 221 141 191 L146 184 Q152 169 154 153 Q169 133 190 124 L201 121 L206 122 C214 117 251 136 255 150 L252 157 Q260 165 255 184 L247 210 Q245 212 244 216 Q244 238 230 253 Q251 255 265 264 Q284 281 288 317 L302 327 L325 364 Q375 362 378 400 L365 425Z"
                  />
                </clipPath>
                <clipPath id="profile8" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.003125) translate(0 0)"
                    d="M59 302 Q45 247 56 235 L63 181 Q69 162 95 156 L126 140 L131 136 L122 113 L108 102 L104 81 L108 80 Q83 50 109 32 L123 16 Q139 6 161 19 Q182 27 184 53 L187 82 L185 110 L190 123 L207 128 L247 131 Q268 133 275 178 L293 229 L288 236 L286 273 L268 294 L267 320 L70 320Z"
                  />
                </clipPath>
                <clipPath id="profile9" clipPathUnits="objectBoundingBox">
                  <path
                    transform="scale(0.003125 0.0020833333333333333) translate(0 0)"
                    d="M22 410 L28 363 L40 306 Q52 237 74 201 L78 193 L140 167 L138 144 Q127 147 132 134 Q133 109 141 110 L144 84 Q155 56 193 61 Q232 69 222 112 L217 128 Q219 150 211 161 L203 166 L213 178 L271 209 L280 237 L302 357 L296 402 L271 427 L52 427Z"
                  />
                </clipPath>
              </defs>
            </svg>
            <div className="portraits">
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "171.33%",
                        "--x": "-36.73%",
                        "--y": "-38.19%",
                        "--mask": "url(#profile0)",
                        "--cx": "50.63%",
                        "--cy": "41.08%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/striver.jpg"
                    alt="Striver"
                  />
                </div>
                <figcaption>
                  Striver<small>TakeUForward</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "135.38%",
                        "--x": "-11.77%",
                        "--y": "-5.42%",
                        "--mask": "url(#profile1)",
                        "--cx": "45.63%",
                        "--cy": "30.20%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/ishan.jpg"
                    alt="Ishan Sharma"
                  />
                </div>
                <figcaption>
                  Ishan Sharma<small>MarkitUp</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "146.11%",
                        "--x": "-23.51%",
                        "--y": "4.55%",
                        "--mask": "url(#profile2)",
                        "--cx": "50.31%",
                        "--cy": "21.91%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/amitc.png"
                    alt="Amit Chaudhary"
                  />
                </div>
                <figcaption>
                  Amit Chaudhary<small>Lenskart</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "216.99%",
                        "--x": "-68.33%",
                        "--y": "0.08%",
                        "--mask": "url(#profile3)",
                        "--cx": "54.53%",
                        "--cy": "15.46%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/paritosh.jpg"
                    alt="Paritosh Anand"
                  />
                </div>
                <figcaption>
                  Paritosh Anand<small>WeSmileMedia</small>
                </figcaption>
              </figure>

              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "149.07%",
                        "--x": "-27.33%",
                        "--y": "-16.18%",
                        "--mask": "url(#profile4)",
                        "--cx": "51.88%",
                        "--cy": "32.20%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/sandeep.jpg"
                    alt="Sandeep Jain"
                  />
                </div>
                <figcaption>
                  Sandeep Jain<small>GeeksforGeeks</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "239%",
                        "--x": "-90.5%",
                        "--y": "-3%",
                        "--mask": "url(#profile5)",
                        "--cx": "58.8%",
                        "--cy": "25%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/karan.jpg"
                    alt="Karan Bajaj"
                  />
                </div>
                <figcaption>
                  Karan Bajaj<small>WhiteHat Jr</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "188.42%",
                        "--x": "-49.51%",
                        "--y": "2.26%",
                        "--mask": "url(#profile6)",
                        "--cx": "52.81%",
                        "--cy": "21.78%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/ravi.jpg"
                    alt="Ravi Ranjan"
                  />
                </div>
                <figcaption>
                  Ravi Ranjan<small>Velocity1</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "339.44%",
                        "--x": "-29.47%",
                        "--y": "-30.45%",
                        "--mask": "url(#profile7)",
                        "--cx": "23.41%",
                        "--cy": "33.58%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/amitk.jpg"
                    alt="Amit Kumar"
                  />
                </div>
                <figcaption>
                  Amit Kumar<small>Easebuzz</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "158.07%",
                        "--x": "-20.14%",
                        "--y": "1.69%",
                        "--mask": "url(#profile8)",
                        "--cx": "44.38%",
                        "--cy": "16.12%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/gajendra.jpg"
                    alt="Dr. Gajendra Purohit"
                  />
                </div>
                <figcaption>
                  Dr. Gajendra Purohit<small>MathsCare</small>
                </figcaption>
              </figure>
              <figure>
                <div>
                  <img
                    style={
                      {
                        "--w": "139.97%",
                        "--x": "-27.86%",
                        "--y": "-14.48%",
                        "--mask": "url(#profile9)",
                        "--cx": "55.63%",
                        "--cy": "21.84%",
                      } as CSSProperties
                    }
                    loading="lazy"
                    src="/summit/assets/vijender.jpg"
                    alt="Dr. Vijender Chauhan"
                  />
                </div>
                <figcaption>
                  Dr. Vijender Chauhan<small>Public speaker</small>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
