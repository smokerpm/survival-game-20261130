# Emberfall — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/smokerpm/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/smokerpm/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that runs offline in a desktop browser
from its own files. **Ash, the wanderer**, holds one clearing against the
dark: gather by day, feed the campfire, build walls and torches, eat to
stay fed — and drive off the wolves that come with the night. Survive
three nights to win the long night.

## Controls

| Action | Key |
|---|---|
| Move | W / A / S / D or Arrow keys |
| Gather (chop, mine, pick) | Hold E near a tree, rock, bush or mushroom |
| Attack with the axe | Space, or click toward a wolf |
| Eat (cheapest food first) | Q |
| Build a wooden wall (4 wood) | 1 |
| Build a torch (2 wood + 1 stone) | 2 |
| Feed the fire (5 wood) | 3, standing near the campfire |
| Start / restart | Enter or Space |
| Pause | P |
| Mute | M |

## The survival loop

- **Day (75 s):** chop trees for wood, mine rocks for stone, pick berries
  and mushrooms for food. Everything you carry is spent on staying alive.
- **The fire:** the campfire burns fuel faster at night. Feed it wood (3)
  or it goes out — and a dark clearing is where the wolves stop fearing you.
- **Build:** walls block the wolves' path; torches push the dark back
  around them. Wood spent on a wall cannot feed the fire: every build is
  a choice between safety now and light later.
- **Hunger:** it drains always. Eat berries, mushrooms or wolf meat (Q).
  At zero hunger your health drains instead; while well fed you slowly heal.
- **Night (45 s):** wolves come in from the field's edge. They keep their
  distance from a lit fire but hunt you in the dark. The axe answers them —
  a wolf down is two pieces of meat.
- **Win:** survive three nights and the dawn is yours; the game then runs
  on, a night harder than the last.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/index.html` and its ES modules are
all the game needs. Sound is synthesized with WebAudio — no audio files.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning numbers, palette, controls, recipes
- `game/src/random.js` — seeded random for deterministic worlds
- `game/src/input.js` — keyboard and mouse, held direction plus edge actions
- `game/src/world.js` — the simulation: day/night, hunger, fire, wolves, gathering, building
- `game/src/render.js` — the clearing, the night light, the HUD, the screens
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|day|night|end`)
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `screenshots/` — real renders of the game's own code (first by name is the cover)
- `tests/simulate.mjs` — headless logic tests (Node, no browser)

## Entry

Built for the make.fun bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)
($100, 50 places). Licensed MIT.
