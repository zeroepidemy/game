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

## PHASE 05 — Playable MVP ✅
- ✅ Start screen (new game / continue), end screen with outbreak report
- ✅ Configurable victory/defeat (`OUTCOME_CONFIG`): win when no human community remains and every district is dominated or survivors ≤ 2%; lose when the cure reaches 100% or the infection is eradicated
- ✅ Local save in `localStorage` (autosave every 20 s, on app hide/close), versioned, deterministic continue
- ✅ Balancing with headless full-game runs: passive player loses to the cure (~day 12), scripted active player wins (~day 9)
- ✅ Mobile optimization: ring-ordered neighbour search + empty-block skipping, staggered AI, adaptive sprite budget when FPS drops
- ✅ Full test pass: 47 unit tests + 2 balance tests + touch smoke tests

## MVP checklist (directive §12)
| # | Requirement | Status |
|---|---|---|
| 1 | Mobile-responsive interface | ✅ portrait + landscape, safe areas |
| 2 | Isometric city rendering | ✅ |
| 3 | Camera drag | ✅ with inertia |
| 4 | Pinch zoom | ✅ |
| 5 | Small handcrafted city | ✅ Porto Esperança |
| 6 | Four neighborhoods | ✅ |
| 7 | 15–25 buildings | ✅ 22 |
| 8 | Up to 5,000 inhabitants | ✅ 5,000 |
| 9 | Individual agents near camera | ✅ |
| 10 | Infection activation | ✅ tap a building |
| 11 | NECROSE lifecycle | ✅ |
| 12 | Visible zombie transformation | ✅ color/shape change, building tint |
| 13 | Basic zombie behaviour | ✅ chase, horde targeting, barricades |
| 14 | Infection propagation | ✅ indoor, outdoor, bites |
| 15 | Four resources | ✅ DNA, Biomassa, Consciência, Domínio |
| 16 | ~10 evolutions | ✅ 12 (+2 abilities) |
| 17 | Basic human resistance | ✅ hospitals, quarantine, shelters, police, military, cure |
| 18 | Neighborhood contamination % | ✅ |
| 19 | Territory domination | ✅ |
| 20 | Pause and speed controls | ✅ II / 1× / 2× / 3× |
| 21 | Victory and defeat | ✅ |
| 22 | Local save | ✅ |

## After the MVP (proposed)
- Real Android device testing and tuning (needs the product owner's phone)
- Art pass (sprites instead of vector shapes), sound
- PWA (manifest + service worker), then Capacitor packaging
- More zombie archetypes (Runner, Brute, Crawler, Mutant), more infection classes
- Seed-based procedural city generator

## PHASE 07 — Living city (v0.6) ✅
Product-owner feedback on v0.5: hard to read, streets too crowded, city not attractive.
Bigger zoned city (residential, commercial, upscale, industrial, port), parks, sea, traffic with lights,
day/night, new procedural art, fewer visible pedestrians, performance chunking.

## PHASE 08 — Fun and challenge (v0.7) ✅
Product-owner feedback: too easy (buy every evolution and watch). Ten mechanics were proposed; Claude
implemented its recommended set while waiting for the product owner's pick: escalating/exclusive
evolutions, adaptive cure (milestones + cure boost), bubbles, horde command, objectives, night.
Not done yet (proposed): special zombies (Brutamonte, Corredor, Gritador), random city events
(football match, rain, blackout, news ticker), crashing cars that spread the infection.

## PHASE 06 — GitHub Pages ⏳
Production build, GitHub Actions, deployment, mobile verification, docs.
