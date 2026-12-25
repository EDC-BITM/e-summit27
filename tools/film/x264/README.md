How the clips now on the page were encoded (23 December 2026).

1. `melt14.cjs` dissolves the last frames of each clip into the next one, so the joins do not show.
2. `enc.sh <name>` runs `finals14.sh`, which calls `ffx.mjs` (ffmpeg 5 compiled for the browser, npm `@ffmpeg/core-mt`) to make one H.264 clip.

- Every frame of a clip must be the same kind of WebP (lossless). A mix makes the encoder hang.
- One clip per process.
- Set `WORK` to a working folder with a `film/` folder inside: the rendered frames, `env.sh`, `ffx.mjs` and `finals14.sh` go there.
