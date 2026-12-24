# Keepstone

A small real-time strategy game for phone and desktop browsers. Gather food, wood, stone and gold,
raise a camp into a castle, and hold it through the night raids.

## Play locally

    python3 -m http.server 8000

Then open http://localhost:8000. There is nothing to install or build.

## Controls

| | Touch | Mouse and keyboard |
|---|---|---|
| Look around | Drag, pinch to zoom | WASD or arrows, wheel to zoom |
| Choose | Tap (double tap for all of a kind) | Click, or drag a box |
| Order | Tap the target | Right-click the target |
| Many people | Group, then drag a box | Drag a box, Shift-click to add |
| Squads | Choose soldiers, then Squad 1 to 3 | Ctrl+1 to 3 to set, 1 to 3 to choose |
| Shelter villagers | Bell | H |
| Shortcuts | | B build, I idle, M army, G group, P pause, Esc cancel |

## Test

    node test/play.mjs

A scripted player finishes whole games and checks that the game can be won, can be lost, and survives saving.

See [PLAN.md](PLAN.md) for the roadmap.
