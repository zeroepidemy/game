# Changelog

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
