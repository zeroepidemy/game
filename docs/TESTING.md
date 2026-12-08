# Testing

## Procedures
- `npm run typecheck` — strict TypeScript, no emit.
- `npm test` — Vitest unit tests (node env) in `tests/`.
- `npm run build` — typecheck + production bundle.
- Browser smoke test: `npm run build && npm run preview`, open on desktop
  and on an Android phone (LAN URL). Check: canvas fills screen, HUD below
  the notch/status bar, no page scroll or browser zoom on pinch, FPS shown.

Every milestone must end with all three commands green.

- Mobile smoke test: `npm run build && npx vite preview --port 4173`, then
  `node scripts/smoke.mjs http://localhost:4173/ /tmp` (uses system Chrome via
  `CHROME_PATH`, emulates a 390×844 touch phone, performs drag + pinch, saves
  screenshots and reports console errors).

## Results

### 2026-12-08 — Phase 00
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 14/14 pass (EventBus 3, GameLoop 4, Random 5, Isometric 2) |
| Production build | ✅ pass (main chunk ~248 kB, ~77 kB gzip) |
| Headless Chrome smoke test (390×844, SwiftShader WebGL) | ✅ canvas renders isometric grid, HUD shows "MARCO ZERO v0.0.1 · webgl", no startup errors |
| Real Android device | ⏳ not yet (needs deployment or LAN access) |

### 2026-12-08 — Phase 01
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 24/24 (+City 6, Camera 4) |
| Build | ✅ pass |
| Touch smoke test (drag, pinch) | ✅ camera moves and zooms, no console errors |

### 2026-12-08 — Phase 02
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 29/29 (+Population 5 incl. performance budget) |
| Build | ✅ pass |
| Touch smoke test | ✅ commute visible (1,442 people on streets at 07:49), sprites when zoomed in, crowd dots zoomed out, building tap shows panel, no console errors |

### 2026-12-08 — Phase 03
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 33/33 (+Infection 4: seeding, lifecycle, spread in 3 days, determinism) |
| Build | ✅ pass |
| Touch flow test | ✅ tap building → "Começar a infecção aqui" → 3× speed → infected/zombie counts rise, building turns green with a zombie inside, no console errors |
| Headless 8-day run (5,000 agents) | ✅ 1.4–2.3 ms/tick in Node |

### 2026-12-08 — Phase 04
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 44/44 (+Strategy 11) |
| Build | ✅ pass |
| Touch flow test | ✅ start outbreak, open "Evoluir", buy Saliva Contagiosa (DNA 8 → 2... then earned), open "Bairros", rotate to landscape; no console errors |
| Headless balance (seed "dyn", 10 days) | passive player: resistance contains zombies, cure ~66% by day 10 (defeat path); scripted active player (buys evolutions, uses abilities): ~2,000 zombies by day 5, humans below 300 by day 11 |
