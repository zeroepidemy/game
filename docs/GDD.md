# Marco Zero — Game Design Document

Living document. Version 0.1 (Phase 00). Source: product owner's master directive.

## 1. Identity
- **Name:** Marco Zero
- **Genre:** zombie apocalypse strategy · urban simulation · infection management · real-time strategy · territory domination.
- **Pitch:** Control an evolving infection and spread it through a living city that visibly reacts. Evolve, observe, overcome human resistance, dominate every district.
- **Platform:** mobile web first (Android), desktop browser for development. Later PWA and Android (Capacitor).
- **Visual:** semi-realistic stylized isometric 2.5D; attractive city before the outbreak, progressive decay during it; clear distinction between infected, survivors, buildings and territory.

## 2. Core loop
1. Load city → 2. Initialize population → 3. Start infection (player picks patient zero location) →
4. Earn DNA and resources → 5. Evolve infection → 6. Watch spread → 7. Watch human response →
8. Overcome resistance → 9. Dominate districts → 10. Eliminate remaining communities →
11. Complete outbreak → 12. Final report and stats.
The player must always have meaningful decisions; the game is not a passive animation.

## 3. Infection — NECROSE (zombie)
- Attributes: **Spread, Severity, Lethality, Resistance.**
- Evolution categories: Expansion, Mutation, Resistance, Lethality, Specialization, Abilities. ~10 evolutions in MVP.
- Population states: Healthy, Exposed, Infected, Symptomatic, Dead, Reanimated, Rescued/Isolated.
- Future archetypes (not MVP): Common, Runner, Brute, Crawler, Mutant.
- Future classes (not MVP): FUNGUS, PARASITE, MUTATION, SHADOW.
- All mechanics are fictional game systems.

## 4. Population
Movement, daily routines, building occupancy, exposure, panic, evacuation, isolation, survival, transformation.
Hybrid simulation: individual agents near the camera, statistical groups far away. Target up to 5,000 inhabitants in MVP.

## 5. City
Building categories: residential, hospital, police, school, supermarket, shopping center, industry, metro station, bus terminal, military.
Building states: normal, crisis, abandoned, damaged, infected/occupied. Buildings affect the simulation (hospitals treat, police resist, residential houses people, schools/malls become shelters, transit moves people).
MVP: handcrafted city, 4 districts, 15–25 buildings.

## 6. Human resistance
Quarantine, evacuation, barricades, shelters, police patrols, military, territorial recovery, medical response. Simple functional AI first.

## 7. Resources
DNA (buys evolutions), Biomass (from infected population), Collective consciousness (infection coordination), Domination points (territory). Only resources with a real gameplay function are shown.

## 8. Territory
Districts track population, infected, healthy, resistance, infection %, control %, condition.
States: Stable → Suspected outbreak → Active outbreak → Collapsing → Dominated.
Goal: dominate all districts and eliminate active human communities (configurable victory condition).

## 9. Interface
Population, infected, DNA, biomass (when implemented), severity, territory %, current district, speed (pause/1×/2×/3×), evolution menu, event notifications, city info panel. Touch-first, uncluttered.

## 10. MVP scope
See `docs/ROADMAP.md` phases 01–05 and the 22-item MVP list in the directive.

## Open design questions (for the product owner)
- How does the player choose patient zero (tap a building, or a district)?
- Defeat condition: cure/eradication progress bar, or infection fully contained?
