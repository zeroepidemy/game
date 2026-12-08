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

## PHASE 02 — Living city ⏳
Buildings, districts, population simulation, near-camera agents, aggregated simulation.

## PHASE 03 — NECROSE ⏳
Infection lifecycle, propagation, zombie transformation, basic zombie movement, visualization.

## PHASE 04 — Strategy systems ⏳
DNA/resources, evolution tree (~10), territory domination, basic resistance AI, speed controls UI.

## PHASE 05 — Playable MVP ⏳
Victory/defeat, local save, balancing, mobile optimization, full testing.

## PHASE 06 — GitHub Pages ⏳
Production build, GitHub Actions, deployment, mobile verification, docs.
