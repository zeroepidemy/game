# Decisions

Approved technical and design decisions. Changing any "Approved" item requires
the product owner's authorization.

| # | Date | Decision | Status |
|---|------|----------|--------|
| D-001 | 2026-12-08 | Game name is **Marco Zero** (renamed from "ZERO DAY" by the product owner). | Approved |
| D-002 | 2026-12-08 | Visual: semi-realistic stylized, isometric 2.5D, progressive urban decay. | Approved |
| D-003 | 2026-12-08 | Gameplay: hybrid infection evolution + living urban simulation + territory domination + human AI resistance. | Approved |
| D-004 | 2026-12-08 | Platform: mobile web first (Android browsers), desktop for debugging. Future PWA + Capacitor. | Approved |
| D-005 | 2026-12-08 | Stack: TypeScript, Vite, PixiJS, HTML5/CSS. No game engines. No backend. | Approved |
| D-006 | 2026-12-08 | Hosting: GitHub Pages via GitHub Actions. | Approved |
| D-007 | 2026-12-08 | Cities: handcrafted test city for MVP; seed-based procedural generation later. | Approved |
| D-008 | 2026-12-08 | First infection class NECROSE only; architecture open to FUNGUS, PARASITE, MUTATION, SHADOW. | Approved |
| D-009 | 2026-12-08 | Official repository: `zeroepidemy/game` (public, organization). | Approved |

## Technical decisions (made by Claude within the approved vision)

### T-001 PixiJS v8
Latest major. Renderer preference `webgl`; PixiJS v8 auto-falls back
(WebGPU/Canvas renderers are bundled as lazy chunks). Resolution capped at 2×
and antialias off to protect low-end phone GPUs.

### T-002 Fixed-timestep simulation (100 ms)
10 ticks/s simulated, decoupled from frame rate. Speed (pause/1×/2×/3×)
multiplies simulated time, not step size, keeping results deterministic.
Max 8 steps per frame prevents a "spiral of death" on slow devices.

### T-003 Seeded PRNG (mulberry32 + FNV-1a string hashing)
All gameplay randomness goes through `Random` so seeds reproduce outbreaks,
and its state is serializable for save games.

### T-004 Vitest in node environment
Simulation is pure TypeScript, so tests run without a browser/DOM. Rendering
is verified by build + manual/automated browser smoke checks.

### T-005 Configurable base path
`vite.config.ts` reads `BASE_PATH` (default `./`), so the same code works
locally and on any GitHub Pages repo name without hardcoding it.

### T-006 DOM HUD over Pixi world
The HUD is a small DOM overlay (crisp text, accessible, native touch),
the world is Pixi. DOM node count stays low by design.

### T-007 Minimal dependencies
Runtime: `pixi.js` only. Dev: `typescript`, `vite`, `vitest`, `@types/node`.

### T-008 Pages deploy from Phase 00
The deploy workflow was added early (planned for Phase 06) so each milestone
can be tried on a real Android phone. Base path comes from
`actions/configure-pages` (`/game/`).

### T-009 No camera rotation in the MVP
The directive allows "limited rotation if technically appropriate". Rotating an
isometric 2.5D scene requires redrawing every building from 4 viewpoints and
re-sorting depth; the cost and art complexity are not justified for the MVP.
Revisit after the MVP (would be 90° steps).

### T-010 Flow fields instead of per-agent A*
Each building has a precomputed Dijkstra distance field (41×41 tiles × 22
buildings ≈ 37k floats). Agents move by picking the neighbor with the lowest
distance: O(1) per step, which scales to thousands of agents on mobile.
Roads cost 1, lots 2.5, so people prefer streets.

### T-011 `noUncheckedIndexedAccess` disabled
The simulation is typed-array heavy; the flag turns every array read into
`number | undefined`, adding noise without catching real bugs there. Other
strict flags remain on.

### T-012 Hybrid population: per-agent simulation, LOD rendering
All 5,000 citizens are simulated individually in typed arrays (measured well
under 4 ms per tick in Node), which keeps infection exact and deterministic.
"Aggregation" happens in presentation: individual sprites only when zoomed in
and on screen (max 900 pooled sprites), crowd dots per tile when zoomed out.
If larger cities need it later, far districts can switch to compartment
(count-based) simulation behind the same `DistrictStats` interface.

### T-013 Game time scale
1 tick (100 ms real at 1×) = 1 game minute. One game day = 2 min 24 s at 1×,
48 s at 3×. Day 1 starts at 06:00.

### D-010 (default, change if you prefer) Patient zero = tap a building
The player taps a building and confirms "Começar a infecção aqui"; 3 occupants
(or residents/workers if empty) become Infected. Flagged as a default the
product owner may change.

### T-014 Infection tuning baseline (no human resistance)
Without resistance or evolutions, NECROSE reaches ~1,500 infected by day 4 and
the whole city by day 6–7 (seed "dyn"). Phase 04 resistance must be able to
stop a passive player; evolutions must let an active player overcome it.

### D-011 (default, change if you prefer) Victory and defeat
- Victory: no building shelters 5+ humans AND (all districts dominated OR
  surviving civilians ≤ 2% of the population). Setting
  `OUTCOME_CONFIG.requireAllDistricts = true` makes full domination mandatory.
- Defeat: the cure reaches 100%, or no carriers/zombies remain while humans survive.
Flagged as defaults for the product owner to adjust.

### T-015 Balance targets
Measured with `npm run test:balance` (seed "dyn", patient zero in Torre
Atlântica): a passive player loses to the cure around day 12; a simple active
player (buys every evolution in a fixed order, uses abilities) wins around
day 9. At 3× a game day lasts 48 s, so an MVP match takes roughly 7–10 minutes.

### T-016 Save format
JSON in `localStorage` key `marco-zero:save:v1`; population typed arrays are
base64 (~270 KB). The city and initial population are rebuilt from the seed,
then the save overwrites dynamic state. Saves are versioned and rejected if the
version or population size differs.

### D-012 Main city: Porto Esperança (v0.6)
Requested by the product owner ("SimCity-like", bigger, residential/industrial areas, parks, cars, traffic
lights). 64×64 tiles, road grid every 9 tiles, six zoned districts, sea on the east edge. Generated from a
hand-written zoning plan plus a seed (`porto-esperanca-02`), so it is deterministic. The old 41×41 test city
stays for fast unit tests.

### T-017 Visual readability and rendering budget (v0.6)
- Population 3,200; calm healthy pedestrians are rendered 1 in ~3 (`HEALTHY_SAMPLE`). Infected, panicking and
  undead agents are always drawn. The simulation is not affected.
- Traffic is cosmetic (does not interact with the infection) to keep the simulation cost unchanged.
- Ground and shadows are split into 8×8-tile chunks (culled); building Graphics use `batchMode: 'no-batch'`
  (geometry uploaded once). If FPS < 30 the renderer drops to 1× resolution.
- Save key is now `marco-zero:save:v2`.

### D-013 Challenge mechanics (v0.7, default pending product-owner review)
Claude's recommended subset of the ten proposals (1, 2, 4, 5, 7, 8, plus cure milestones from 3),
implemented while the product owner chooses. Details in GDD §12; numbers in `data/challenge.ts`
and `data/objectives.ts`.

### T-018 Balance targets (v0.7)
Measured with `npm run test:balance` (seed "dyn", patient zero in Torre Atlântica):
- passive player loses (eradication/cure ~day 9–10);
- naive player who buys evolutions in order and ignores bubbles and Chamado loses (~day 8–10);
- skilled bot (pops ~70% of bubbles, sabotages research, uses Chamado, stealth path) wins ~day 9–10.
On other seeds the skilled bot can still lose (e.g. seed "alt": eradication on day 17), so the
game is no longer a guaranteed win.
