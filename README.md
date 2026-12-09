# Marco Zero

Mobile-first isometric zombie-infection strategy game for the browser.
Evolve the NECROSE infection, watch a living city react, and dominate every district.

> Status: **v0.6.0 — living city** (bigger zoned city, traffic, day/night). Play it at
> https://zeroepidemy.github.io/game/

## How to play
1. Tap a building to choose patient zero and start the outbreak.
2. The city reacts: alert levels, hospitals researching a cure, quarantine,
   shelters, police and finally the military.
3. Spend DNA on evolutions (🧬 Evoluir) and biomass on abilities (frenzy, new focus).
4. Win by dominating the city; lose if the cure reaches 100% or the infection
   is eradicated. Progress autosaves locally (Continue on the start screen).

## Requirements
- Node.js 20+ (developed on 22) and npm 10+

## Development
```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN for phone testing)
```
To test on an Android phone: connect it to the same Wi-Fi and open the
"Network" URL Vite prints.

## Quality checks
```bash
npm run typecheck
npm test
npm run test:balance   # slow headless balance runs (passive loses, active wins)
npm run smoke          # touch drag/pinch smoke test (needs a running preview + Chrome)
npm run build      # outputs dist/
npm run preview    # serve the production build locally
```

## Deployment (GitHub Pages)
Repository: https://github.com/zeroepidemy/game
Live build: https://zeroepidemy.github.io/game/

Every push to `main` runs `.github/workflows/deploy.yml`: install, typecheck,
tests, build, then deploy `dist/` to GitHub Pages. Pull requests run the same
checks without deploying. Vite's `base` comes from the `BASE_PATH` environment
variable (default `./`); the workflow sets it from the Pages configuration, so
the repository name is never hardcoded. Pages source must be "GitHub Actions"
(Settings → Pages).

## Documentation
- `docs/GDD.md` — game design
- `docs/TECHNICAL_ARCHITECTURE.md` — architecture
- `docs/ROADMAP.md` — phases and progress
- `docs/DECISIONS.md` — approved decisions
- `docs/TESTING.md` — testing procedures and results
- `docs/CHANGELOG.md` — changes
- `CLAUDE.md` — instructions for Claude
