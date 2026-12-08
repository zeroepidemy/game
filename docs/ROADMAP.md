# Roadmap

Legend: ✅ done · 🔄 in progress · ⏳ planned

## PHASE 00 — Environment and repository foundation ✅
- ✅ Environment inspection (Node 22, npm 10, git 2.43, gh authenticated)
- ✅ TypeScript + Vite + PixiJS project, mobile viewport + safe areas
- ✅ Core: EventBus, fixed-timestep GameLoop, GameState, seeded Random, iso math
- ✅ Vitest setup, 14 unit tests passing
- ✅ CLAUDE.md and docs
- ✅ GitHub repository `zeroepidemy/game` (public) + Pages deploy workflow (early, so every milestone is testable on a phone)

## PHASE 01 — Visual foundation ✅
- ✅ Application shell with safe-area HUD
- ✅ Isometric renderer: ground, roads, extruded buildings with windows and roof markers
- ✅ Handcrafted test city "Porto Esperança": 41×41 tiles, 4 districts, 22 buildings, all 10 categories
- ✅ Camera: one-finger drag with inertia, pinch zoom around fingers, mouse wheel, clamped bounds
- ✅ Tap to select a building (front-most hit test) + info panel
- ✅ Flow-field pathfinding precomputed per building (ready for Phase 02)

## PHASE 02 — Living city ✅
- ✅ 5,000 simulated inhabitants (structure-of-arrays typed arrays), housed by building capacity, jobs by building weight
- ✅ Daily routine: staggered commute (07:00–09:00), 9 h shifts, after-work leisure, midday errands, night at home
- ✅ Movement along road-preferring flow fields; entering/leaving buildings; building occupancy
- ✅ Hybrid view: individual pooled sprites near the camera (zoom ≥ 0.55, viewport-culled, max 900), aggregated crowd dots per tile when zoomed out
- ✅ District info on tap (residents, people present, buildings); building occupancy in info panel
- ✅ Game clock (day/time) and speed controls (pause/1×/2×/3×) — moved up from Phase 04 to watch routines

## PHASE 03 — NECROSE ✅
- ✅ Infection class architecture (`data/infections/`): NECROSE defined as data (traits), open to future classes
- ✅ Lifecycle: Healthy → Exposed → Infected → Symptomatic → Dead → Reanimated (+ Isolated, Destroyed states reserved for Phase 04)
- ✅ Transmission: indoor (share of contagious occupants), outdoor close contact, zombie bites (indoor and street)
- ✅ Zombie behaviour: chase visible humans, target crowded buildings (horde intelligence), break barricades, wander
- ✅ Human reactions: panic and flee to a safe building, symptomatic people stay home, crowds fight lone zombies indoors
- ✅ Patient zero chosen by tapping a building (confirmation button)
- ✅ Visualization: agent colors by state, building tints (infected/crisis/abandoned), district contamination overlay, event toasts
- ✅ Performance: spatial grids for humans/zombies, allocation-free neighbor queries, staggered re-planning (~1.5–2.5 ms/tick for 5,000 agents in Node)

## PHASE 04 — Strategy systems ✅
- ✅ Resources with real functions: DNA (evolutions), Biomassa (abilities), Consciência (unlocks evolution tiers 20/45), Domínio (territory/victory progress)
- ✅ 12 NECROSE evolutions in 6 categories (Expansão, Mutação, Letalidade, Resistência, Especialização, Habilidades), prerequisites and tiers
- ✅ 2 active abilities: Fúria (timed horde boost) and Novo Foco (tap a building to seed infection)
- ✅ Headline attributes: Contágio, Severidade, Letalidade, Resistência
- ✅ Human resistance AI: alert stages (Normalidade → Alerta sanitário → Quarentena → Força policial → Intervenção militar), hospital isolation and cure, cure research, district quarantine, barricaded shelters and evacuation, police and military units that shoot, clear buildings and can be overrun
- ✅ Territory: per-district infection %, zombie control %, states (Estável, Surto suspeito, Surto ativo, Em colapso, Dominado) with hysteresis
- ✅ UI: resource HUD, alert/cure meters, evolution sheet, districts sheet, ability buttons, unit sprites and shot tracers

## PHASE 05 — Playable MVP ⏳
Victory/defeat, local save, balancing, mobile optimization, full testing.

## PHASE 06 — GitHub Pages ⏳
Production build, GitHub Actions, deployment, mobile verification, docs.
