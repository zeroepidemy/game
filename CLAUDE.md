# CLAUDE.md — Marco Zero

Persistent instructions for Claude working on this repository.

## Project
Marco Zero (formerly codenamed "ZERO DAY") is a mobile-first isometric 2.5D
zombie-infection strategy game: infection evolution (Plague Inc.-like) +
living urban simulation (Cities: Skylines-like). First infection class: NECROSE.
Full design: `docs/GDD.md`. Approved decisions: `docs/DECISIONS.md`.

## Roles and language
- The user is creative director / product owner. Claude does the technical work.
- Talk to the user in **Brazilian Portuguese**.
- Code, identifiers, comments, commit messages and docs in **English**.
- In-game player-facing text is Portuguese (pt-BR) for now.

## Stack (approved — do not change without user authorization)
TypeScript (strict) · Vite · PixiJS v8 (WebGL, Canvas fallback) · Vitest ·
GitHub · GitHub Pages. No Unity/Unreal/Godot. No backend.

## Commands
- `npm install` — install deps
- `npm run dev` — dev server (`--host` so phones on the LAN can connect)
- `npm run typecheck` — TypeScript check
- `npm test` — unit tests (Vitest, node env)
- `npm run test:balance` — slow balance simulations (tests/balance)
- `npm run smoke` — Playwright touch smoke test against a running preview
- `npm run build` — typecheck + production build into `dist/`
- `BASE_PATH=/<repo>/ npm run build` — build for GitHub Pages project sites

## Architecture rules
- `src/simulation`, `src/systems`, `src/world` (logic), `src/core` (except
  `Game.ts`) must NOT import `pixi.js` or touch the DOM. Only `src/rendering/`
  imports pixi.js; only `src/ui/` touches the DOM (plus `main.ts`, `Game.ts`).
- Simulation runs on the fixed timestep in `core/GameLoop.ts`. Never use
  `Math.random()` in gameplay — use `utils/Random.ts` with the game seed.
- Gameplay numbers live in `src/data/` (config-driven), not inline.
- `GameState` must stay plain serializable data (for local saves).
- Systems communicate through the typed `EventBus` (`core/events.ts`).
- Design infection classes as data + strategy so FUNGUS/PARASITE/MUTATION/
  SHADOW can be added later. Implement only NECROSE.
- Infection mechanics are fictional game systems only.
- Use path alias `@/` for `src/`.

## Mobile-first rules
- Touch first: one-finger drag, pinch zoom; nothing essential on hover or keyboard.
- Respect safe areas (`env(safe-area-inset-*)`), min 44px touch targets.
- Keep DOM small; render the world in Pixi. Pool sprites. Cap resolution.
- Never render every citizen: individual agents near camera, aggregates far.
- Test on mid/low-end Android assumptions.

## Workflow rules
- Work phase by phase (`docs/ROADMAP.md`). Keep the build green after each milestone.
- Before finishing a task: `npm run typecheck && npm test && npm run build`.
- Update `docs/CHANGELOG.md`, `docs/ROADMAP.md`, `docs/TESTING.md`, and
  `docs/DECISIONS.md` when relevant.
- No placeholder buttons that do nothing. Never claim unimplemented features.
- Ask the user before externally visible/irreversible actions (creating repos,
  pushing, enabling Pages, publishing).
- Never commit secrets.
