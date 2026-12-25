# Keepstone: plan

A small real-time strategy game for the browser. You start with four villagers and a camp fire,
gather food, wood, stone and gold, and raise a castle in four stages while raiders come at night.

## What should make it fun

1. **The castle is the score.** You always see how far you have come: camp, timber hall, stone keep, castle.
2. **Every day asks a question.** Spend on growth, or on being alive tomorrow? Days are for building, nights are for finding out.
3. **Little busywork.** Villagers carry on by themselves: they find the next tree, and builders move into the farm they built.
4. **Works with one thumb.** Every action is possible by touch; mouse and keyboard are faster, never required.
5. **A game fits in a break.** 15 to 25 minutes, saved automatically.

## The loop

gather → build houses and farms → more villagers → raise the castle → bigger raids → defend → gather

Finishing the castle triggers a siege from all four sides. Survive it and you win. Lose the castle and you lose.

## Roadmap

Each milestone ends in a playable build. A milestone is finished when its "done when" is true.

| # | Milestone | Adds | Done when |
|---|---|---|---|
| 0.1 (done) | First playable | Gathering, 6 buildings, 4 castle stages, raids, final siege, touch controls, autosave | A full game can be won and lost |
| 0.2 (done) | Game feel | Sound, falling units and collapsing buildings, attack alerts, a bell that calls villagers inside, a flag for new soldiers, three squads | Raids read clearly with your eyes half on the economy |
| 0.3 (done) | Choices | Difficulty levels, upgrades at the castle (tools, masonry, fletching, steel), a market to trade surplus | Two different build orders both win |
| 0.4 (done) | A living map | Fog of war, four kinds of land (meadow, river, forest, highlands), ruins to search, raider camps to clear, map codes to share | Two maps play differently |
| 0.5 (done) | Better enemies | Bowmen, rams that shrug off arrows, raiders that look for weak walls, raid forecasts, a warlord who leads the final siege | Towers alone no longer win |
| 0.6 (done) | A new look | Every building, plant and character modelled in 3D and rendered to sprites; flowing water, day and night light, smoke, flags, clouds | The game looks good enough to show a friend |
| 0.7 (done) | Reasons to return | Six challenges, a daily map, best times, an endless mode, six castle styles to earn | A second game starts within a minute of the first |
| 0.8 (done) | First-time players | Villagers find their own work, a Jobs panel, hints that react and can be tapped, calling a raid early, villagers who run from danger | Someone who only follows the hints wins on Easy |
| 0.9 (done) | Versus | Two castles on one mirrored map, joined by room code or link; battering rams; reconnecting and rematches | Two phones finish a match |

After each milestone: play it, write down the three most boring or confusing moments, and fix those before starting the next.

## How it is built

- Plain JavaScript modules and one canvas. No build step.
- `src/sim.js` is the whole rulebook and never touches the page, so it runs in Node.
- `src/versus.js` runs a match: each player is a full copy of the rules sharing one map. One phone runs it; the other sends orders and is told only what it may see.
- `src/net.js` links the phones. `lib/` holds PeerJS, the one outside library, loaded only for versus.
- `test/duel.mjs` has scripted players fight each other, and checks the guest's copy and every kind of bad order.
- `src/meta.js` holds challenges, records and castle styles, and also runs in Node.
- `src/draw.js` paints a state from the picture sheets in `art/`. It turns costly effects off by itself on slow devices.
- `tools/` holds the 3D models and the small renderer that makes those sheets. Playing the game does not need it.
- `src/main.js` handles input, panels and saving.
- `src/sound.js` makes every sound in code, so there are no audio files.
- `test/play.mjs` has six scripted players with different strategies finish whole games on each difficulty, so a balance change that breaks the game is caught.
