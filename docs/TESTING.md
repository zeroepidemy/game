# Testing

## Procedures
- `npm run typecheck` — strict TypeScript, no emit.
- `npm test` — Vitest unit tests (node env) in `tests/`.
- `npm run build` — typecheck + production bundle.
- Browser smoke test: `npm run build && npm run preview`, open on desktop
  and on an Android phone (LAN URL). Check: canvas fills screen, HUD below
  the notch/status bar, no page scroll or browser zoom on pinch, FPS shown.

- `npm run test:balance` — slow full-game balance runs (passive must lose, active must win).

Every milestone must end with typecheck, unit tests and build green.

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

### 2026-12-08 — Phase 05
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 47/47 (+Save 2, SpatialGrid 1 brute-force comparison) |
| Balance tests | ✅ 2/2 — passive: defeat by cure; active: victory before day 12 |
| Build | ✅ pass (JS 321 kB, 102 kB gzip) |
| Touch flow (production build) | ✅ start screen → new game → outbreak → 3× → autosave on hide (274 KB) → reload → "Continuar (dia 1)" restores the game; only SwiftShader driver warnings in console |
| End screen | ✅ rendered in the dev build with a forced outcome (UI check only; outcome logic covered by balance tests) |
| Headless performance | ✅ ~1.3 ms/tick average over a 6-day active game (Node, desktop CPU) |
| Real Android device | ⏳ pending (product owner) |

### 2026-12-09 — Phase 07 (v0.6 living city)
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 57/57 (+City main city 4, Traffic 5, Day/night 1) |
| Balance (`npm run test:balance`, new city) | ✅ passive loses, active wins before day 12 |
| Build | ✅ pass |
| Touch smoke test | ✅ no console errors |
| Visual check (headless Chrome, 390×844) | ✅ six districts, traffic and lights, night lighting, infected/abandoned building tints |
| FPS (SwiftShader software GPU, not representative of phones) | ⚠️ ~12 fps at 2× density → ~25 fps after the adaptive drop to 1×; v0.5 was ~47 fps on its smaller map. Needs a real-phone check |
| Real Android device | ⏳ pending (product owner) |

### 2026-12-09 — Phase 08 (v0.7 challenge)
| Check | Result |
|---|---|
| Typecheck | ✅ pass |
| Unit tests | ✅ 64/64 (+Challenge 7: prices, exclusives, cure boost, milestones, bubbles, Chamado, objectives) |
| Balance (`npm run test:balance`) | ✅ passive loses, naive loses, skilled wins (seed "dyn") |
| Extra seeds (manual) | "alt": all three lose (skilled by eradication on day 17); "s3": passive/naive lose, skilled wins on day 9 |
| Browser check (headless Chrome 390×844) | ✅ start screen how-to, objective pill, bubbles, Chamado button, evolution prices/exclusions, no console errors |
| Real Android device | ⏳ pending (product owner) |
