# Technical Architecture

## Overview
Static single-page web game. No backend. Simulation (pure TypeScript) is
separated from rendering (PixiJS) and UI (small DOM overlay).

```
main.ts ──► core/Game (composition root)
              ├── core/GameLoop     fixed 100 ms steps, speed 0/1/2/3×
              ├── core/GameState    plain serializable data
              ├── core/EventBus     typed pub/sub (core/events.ts)
              ├── rendering/Renderer  PixiJS Application + world container
              └── ui/Hud            DOM overlay, reads events only
```

Data flow per frame:
1. Pixi ticker → `GameLoop.advance(realDeltaMs)`.
2. Loop runs N fixed `update` steps (simulation systems mutate `GameState`, emit events).
3. Renderer reads state (with interpolation `alpha`) and draws.
4. UI updates from events (throttled).

## Folder layout
| Folder | Responsibility | May import pixi.js / DOM? |
|---|---|---|
| `src/core` | loop, state, events, composition root | Only `Game.ts` |
| `src/world` | city, districts, buildings, iso math, camera model | No |
| `src/simulation` | population, infection, zombies, resistance | No |
| `src/systems` | resources, evolution, territory, events | No |
| `src/entities` | data-oriented entity definitions / pools | No |
| `src/data` | config, balance tables, city definitions, evolutions | No |
| `src/rendering` | Pixi views, sprite pools, LOD | Yes (pixi) |
| `src/ui` | HUD, panels, menus | Yes (DOM) |
| `src/utils` | math, PRNG, helpers | No |
| `tests/` | Vitest unit tests (node env) | — |

## Key mechanisms
- **Determinism:** fixed step + seeded `Random`; no `Math.random()`/`Date.now()` in simulation.
- **Speed control:** speed multiplies accumulated time; step size constant.
- **Spiral-of-death guard:** max 8 steps per frame, backlog dropped; frame delta clamped to 250 ms.
- **Base path:** `BASE_PATH` env var → Vite `base`.

## Planned (later phases)
- **Population (Phase 02):** structure-of-arrays typed arrays for thousands of
  citizens; aggregated district-level counts far from camera; pooled sprites
  only for agents visible near the camera (LOD by zoom).
- **Infection classes (Phase 03):** `InfectionClass` definition (data) +
  strategy hooks; NECROSE first. State machine:
  Healthy → Exposed → Infected → Symptomatic → Dead → Reanimated; plus Rescued/Isolated.
- **Camera (Phase 01):** pure camera model in `world/Camera.ts` (pan, zoom
  clamp, screen↔world) + touch gesture input in `ui/`/`rendering/`.
- **Save (Phase 05):** `GameState` + `Random` state → `localStorage` (versioned schema).
- **PWA/Capacitor (later):** manifest + service worker; nothing desktop-only.
