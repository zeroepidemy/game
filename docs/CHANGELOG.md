# Changelog

## [0.7.0] — 2026-12-09 — Phase 08: challenge and agency
### Added
- Escalating evolution prices (+40% per owned evolution), exclusive evolution pairs, cure boost from aggressive mutations.
- Cure milestones at 25/50/75% with human countermeasures (`data/challenge.ts`).
- `systems/BubbleSystem`: tap-to-collect DNA bubbles and research-sabotage bubbles (`rendering/BubbleLayer`).
- Innate ability **Chamado** (horde command) with targeting; rallied zombies ignore distant prey and break barricades 2× faster.
- Night cycle effects on zombies; HUD night indicator.
- `systems/ObjectiveSystem` + `data/objectives.ts`: 12 sequential objectives with DNA rewards, shown under the HUD.
- "Como jogar" steps on the start screen.
- Balance bots (`tests/balance/bots.ts`): passive, naive and skilled players.
### Changed
- NECROSE base contagion lowered (indoor 0.0016→0.0011, outdoor 0.0004→0.0003); alert reacts faster to visible sickness.
- Passive DNA income reduced; district rewards paid once per level (no farming from flapping states); district toasts only on first escalation.
- Victory survivor threshold 2% → 3%.
- Save format v2 (bubbles, objectives, rally, cure milestones, territory peaks).

## [0.6.0] — 2026-12-09 — Phase 07: living city (visual release)
### Added
- New main city **Porto Esperança** (`data/cities/portoEsperanca.ts`): 64×64 tiles, seeded generator over a
  zoning plan with six districts (Jardim Aurora, Vila Operária, Centro, Bela Vista, Distrito Industrial, Porto),
  ~157 buildings (houses, apartments, towers, glass offices, factories, warehouses, schools, hospitals...),
  parks with a pond, a central plaza, the sea with docks, cranes and boats. Street addresses for houses.
- Tile surfaces (park, water, plaza) and decorative props in `CityDef`; water is not walkable.
- New building types: `house`, `office`, `warehouse`.
- Procedural art (`rendering/art/`): per-type buildings with windows, balconies, gable tile roofs, water tanks,
  sawtooth factory roofs with striped chimneys, glass curtain walls, helipads; ground with grass, sidewalks,
  curbs, lane markings and zebra crossings; trees (incl. purple/yellow ipês), palms, lamps, fountains, pools, courts.
- Building shadows, chimney smoke, district name labels when zoomed out.
- Day/night cycle: ambient tint, lit windows and street-lamp glow at night (`rendering/DayNight.ts`).
- Ambient traffic (`world/Traffic.ts`, `rendering/TrafficLayer.ts`): cars, taxis and buses keep to the right lane,
  turn at intersections, obey traffic lights and queue; traffic follows the time of day and public alert;
  collapsing districts leave wrecked cars.
- Tests: main city (zoning, reachability, water, determinism), traffic and day/night.
### Changed
- Population 5,000 → 3,200 on a 2.4× bigger map; calm healthy pedestrians are drawn 1 in ~3 (simulation unchanged).
- Agents visible from zoom 0.42 (default view shows people); smaller sprites; subtler crowd dots.
- Ground and shadows are chunked (8×8 tiles) and culled; static building geometry is not re-batched per frame;
  adaptive quality drops to 1× pixel density on slow GPUs.
- Save key bumped to `marco-zero:save:v2` (old saves belong to the old city).

## [0.5.0] — 2026-12-08 — Phase 05: playable MVP
### Added
- `systems/OutcomeSystem` (configurable victory/defeat), `systems/SaveSystem` (versioned localStorage save, base64 typed arrays).
- `ui/Screens`: start screen (new/continue) and end screen with report.
- Adaptive sprite budget based on measured FPS.
- `tests/balance/` full-game balance runs (`npm run test:balance`); SpatialGrid and Save tests.
### Changed
- Cure research speed scales with public alert; hospitals work while free of zombies.
- Economy and resistance tuned from headless runs (DNA, biomass, unit fire rates, alert gains).
- `SpatialGrid.nearest` searches in rings with early exit and skips empty 4×4 blocks.

## [0.4.0] — 2026-12-08 — Phase 04: strategy systems
### Added
- `data/balance.ts` (resources, resistance, territory, outcome config), `data/evolutions/` (12 evolutions, 2 abilities).
- `simulation/HumanResistance` (alert, hospitals, cure, quarantine, shelters, evacuation, police/military units).
- `systems/` ResourceSystem, EvolutionSystem, AbilitySystem, TerritorySystem, InfectionProfile, OutcomeSystem.
- UI: `ui/Hud`, `ui/EvolutionSheet`, `ui/DistrictSheet`, `ui/Sheet`; `rendering/UnitLayer`.
- Tests: evolutions, resources, abilities, resistance escalation, hospital isolation, police shooting, territory domination.

## [0.3.0] — 2026-12-08 — Phase 03: NECROSE
### Added
- `data/infections/` (InfectionClassDef, NECROSE traits), `simulation/Infection` (lifecycle, indoor/outdoor transmission, bites, civilian defense), `simulation/ZombieSimulation`, `simulation/SpatialGrid`.
- Simulation event bus (`simulation/events.ts`) → UI toasts.
- Patient-zero selection flow, building infection states, `rendering/DistrictOverlay`.
- HUD: humans, infected, zombies, dead. Tests for lifecycle, spread and determinism.
### Changed
- Simulation step reorganized so aggregates/grids are rebuilt once per tick; indoor citizens re-plan every 4th tick.

## [0.2.0] — 2026-12-08 — Phase 02: living city
### Added
- `simulation/Population` (SoA storage, routine, flow-field walking), `simulation/HealthState`, `simulation/Simulation` (headless root, clock, occupancy, district stats).
- `rendering/AgentLayer`: pooled sprites with interpolation + aggregated crowd dots (LOD by zoom).
- HUD clock and population counters, speed controls, district info panel.
- Tests: population creation, commute, night at home, determinism, 5,000-agent performance budget.

## [0.1.0] — 2026-12-08 — Phase 01: visual foundation
### Added
- `world/City` model (tiles, roads, districts, building lookup, doors) and `world/Pathfinding` (Dijkstra flow fields, road-preferring).
- `world/Camera` pure camera model; `ui/input/GestureController` (pointer events: drag + inertia, pinch, wheel, tap).
- `rendering/GroundView`, `rendering/BuildingView` (extruded iso boxes, state tints, barricade and selection overlays, hit polygons).
- Handcrafted test city data `data/cities/testCity.ts` and building archetypes `data/buildingTypes.ts`.
- Building info panel, "Centralizar" camera button, SVG favicon.
- `scripts/smoke.mjs`: Playwright-core smoke test on system Chrome with simulated touch drag/pinch.

## [0.0.1] — 2026-12-08 — Phase 00
### Added
- Project scaffold: TypeScript (strict), Vite 8, PixiJS 8, Vitest 5.
- Mobile-first `index.html` (viewport-fit=cover, safe areas, no browser zoom, touch-action none).
- Core modules: `EventBus`, `GameLoop` (fixed timestep, speeds 0–3×), `GameState`, `Game` composition root.
- `utils/Random` seeded PRNG, `world/Isometric` projection helpers.
- `rendering/Renderer` PixiJS bootstrap with isometric test grid; DOM `Hud` with version, renderer and FPS.
- Unit tests for EventBus, GameLoop, Random, Isometric.
- GitHub Actions workflow: checks on PRs, build + deploy to GitHub Pages on `main`.
- CLAUDE.md, README and docs (GDD, architecture, roadmap, decisions, testing).
### Changed
- Game renamed from "ZERO DAY" to "Marco Zero".
