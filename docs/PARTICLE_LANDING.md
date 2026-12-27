# CYBER TRACE · Particle landing

Built against AshwinSelvaraj-19/Log-Pattern-Analytics, branch `feature/log-pattern-analyzer`, PR #3 at `8a9bf7b3f9256a73f8f4439ff84a6790bf51b67b`.

## Integration

Overlay the ZIP at the repository root. Keep the existing frontend directory and all unlisted files, including `src/NetworkScene.jsx` and `src/main.jsx` in that directory. If the branch advanced, review intervening edits before replacing files.

```sh
cd frontend
npm ci
npm run build
```

Start FastAPI from the repository root with `python -m uvicorn backend.app:app --port 8000` using the project's Python environment. Open the root URL to test the production assets. The existing API, sidebar, charts, Docker lab and report state are unchanged.

## What changed

- `frontend/src/App.jsx` and `frontend/src/styles.css` replace the landing experience. Motion animates the heading, controls, sections and spring cursor. A Canvas 2D field samples the real H1 and caches settled groups of dots. Hover to scatter, press to attract and drag the globe to rotate. Vertical touch scrolling remains available.
- Three.js loads only for a visible, motion-enabled hero. One shader-driven point cloud draws the land, ocean, moving arcs and glowing nodes. The routes are illustrative. Counts come from the current analyzer report, with dashes when unavailable.
- Rendering targets 60 FPS and pauses off-screen or in hidden tabs. DPR is capped at 1.8 on desktop and 1.5 on coarse pointers. Without WebGL2 the projected globe refreshes at up to 30 FPS. Reduced motion uses static text and a static globe without fetching Three.js.
- `frontend/package.json` pins Motion 12.23.24 and retains Three.js 0.171.0. Use the included lockfile. `frontend/index.html` drops the duplicate Google Fonts request in favor of bundled fonts.

## Verification

A clean install and Vite 5.4.21 production build passed on Node 24.24.0. The main JS bundle measured 160 KB gzip and the separate Three.js chunk 117 KB gzip. Local Chromium checks covered three entry buttons, eight sidebar pages, the FastAPI sample log, a live WebSocket connection, off-screen pausing, reduced motion and mobile fallback. At 1280 × 720, two headless Chromium runs with SwiftShader software rendering averaged 16–35 FPS across short idle and hover samples. Sustained 60 FPS on hardware remains unverified. Check frame pacing on representative phones and desktop GPUs before deployment.

## Coastline attribution

The embedded land intervals are derived from Natural Earth 1:110m land data via world-atlas 2.0.2. No map service, remote texture or runtime geographic dependency is required.

Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
