# Keepstone

**Play now: https://rdswell.github.io/Keepstone/** (the capital K matters)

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
| Choose soldiers | Tap one to take the group around him, tap again for just him | Click, or drag a box |
| Order | Tap the target, or drag from a soldier to it | Right-click the target |
| Many people | Group, then drag a box | Drag a box, Shift-click to add |
| Squads | Choose soldiers, then Squad 1 to 3 | Ctrl+1 to 3 to set, 1 to 3 to choose |
| Shelter villagers | Bell | H |
| Shortcuts | | B build, I jobs, M army, G group, P pause, Esc cancel |

## Ways to play

- **Castle:** raise the castle, then survive the final siege.
- **Endless:** no siege. Raids keep growing, with a warlord every fifth raid. You can also keep playing after a win.
- **Today's map:** a new map each day, the same for everyone.
- **Challenges:** six set maps with a twist, such as winning without towers or with no gold to mine.

Wins, challenges and long endless runs earn castle styles. Records stay in the browser they were set in.

## Maps

Each game has a five-letter map code, shown when you pause or finish. Type it on the title screen, or give it to
a friend, to play the same map again. There are four kinds of land: open meadow, river valley, deep forest and highlands.

## Enemies

| | |
|---|---|
| Raider | Goes for the nearest building, or anyone in the way |
| Bowman | From the second raid. Shoots from a distance, falls quickly up close |
| Brute | From the second raid. Slow, strong, wrecks buildings |
| Ram | From the third raid. Heads for towers; arrows do a fifth of their damage |
| Warlord | Leads the final siege. When he falls, the others lose half their health |

Raiders break in where a wall is weakest and least covered by towers. Tap the day counter to see what is coming.

## Art

All pictures are made from 3D models described in code (`tools/buildings.c`, `tools/units.c`). To change one, edit its
model and run `python3 tools/bake.py`, which rewrites `art/` and `src/atlas.js`. It needs gcc, numpy, scipy and Pillow,
and takes a few minutes. Players need none of this.

## Play a friend

Two castles on one map that is the same from both sides. Tap **Play a friend**, create a room, and send the link or the
five-letter code. This needs the game to be on a web page: on GitHub, open Settings, then Pages, and deploy from `main`.

Build up, train battering rams at the barracks, and bring down the other castle. There are no raids, and you cannot
build close to the other castle. After 15 minutes walls grow brittle, and at 40 the finer castle wins.

PeerJS, a free public service, introduces the two phones; the match then runs directly between them. Some mobile
networks block that, so try the same Wi-Fi if it does not connect. The phone that made the room runs the match, so both
players are trusted: this is for friends, not strangers.

## Villagers

New villagers take the job that needs them most. Jobs shows how many work on food, wood, stone and gold, with + and - to
move them, or shares them out for you. Villagers in danger run for cover and return when it is safe. The hint at the top
left follows what is happening; tap it to be taken there. Tap the day counter to see the next raid, or to call it early
for gold.

## Soldiers

Soldiers on the march fight raiders they meet, then carry on. If they are already fighting when you order a move, they
retreat for a few seconds instead. Attack sends the chosen soldiers to the nearest raider; Guard brings them home.

## Test

    node test/play.mjs
    node test/duel.mjs

Six scripted players with different strategies finish whole games on every difficulty. The test checks that
each strategy can win on normal, that towers alone are not enough, that hard is harder, and that saves still load. It also checks that every challenge can be won, and 200 maps for
fairness: resources near home, a way in for raiders, and no ruin or camp sealed off. It takes a few minutes.

See [PLAN.md](PLAN.md) for the roadmap.
