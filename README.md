# Marcho que teño que marchar

Carreira por saír dun labirinto, no navegador. Ves o plano enteiro uns segundos, a cámara baixa ao centro e gaña quen saia primeiro.

**Estado:** en desenvolvemento. Xa se pode correr contra un, dous ou tres rivais, cunha vista plana de proba.

## Español

Una carrera por salir de un laberinto, en el navegador. Ves el plano entero unos segundos, la cámara baja al centro y gana quien salga primero.

**Estado:** en desarrollo. Ya se puede correr contra uno, dos o tres rivales, con una vista plana de prueba.

## English

A race to get out of a maze, in the browser. You see the whole map for a few seconds, the camera drops to the centre and the first one out wins.

**Status:** in development. You can already race one, two or three rivals, in a flat test view.

## Controls

| | Move | Jump | Use | Pause |
| --- | --- | --- | --- | --- |
| Keyboard | Arrows, WASD | Space | E, Shift | Esc, P |
| Gamepad | Stick, cross | A, RB | X, LB | Start |
| One thumb | Swipe to run to the next wall, hold to brake | Tap | Button, when it does something | Button |
| Two thumbs | Floating stick | Button | Button | Button |

North is always up. Any other gamepad can be set up button by button. The menus also work with the keyboard and with a gamepad.

## Development

Node.js 22 or later.

```sh
npm ci
npm run dev
npm run check
npm run balance
```

- `npm run dev` also serves `/tools/mazes/`, a flat map of any maze: routes, cells, hazards, estimated seconds per skill, rules it breaks, four rivals racing and the fingerprints of the maze and the race. It takes `?difficulty=hard&seed=7`. It is not part of the build.
- `npm run dev` also serves `/tools/world/`, the maze in 3D: a race with or without autopilot, the menu backdrop and the wardrobe, with draw calls and triangles. It takes `?difficulty=hard&seed=7`, `&auto` for the autopilot, `&play` to start at once, `&quality=low|medium|high` and `&bare` to hide the panel. It is not part of the build.
- `npm run dev` also serves `/tools/cover/`, which draws `public/cover.png` and `public/icon.png` to download. It is not part of the build either.
- `npm run balance` generates 10,000 mazes per difficulty, checks every rule, walks the routes and races the rivals. `npm run balance 300` is enough while changing things.
- `npm run check` runs types, tests and build.

### Layout

| Folder | What it holds |
| --- | --- |
| `src/sim` | The whole race. No drawing, clocks or `Math.random`, and only arithmetic that every browser rounds the same way |
| `src/sim/maze` | Maze generator |
| `src/sim/hazards` | Hazards: one file per mechanic in `mechanics/` |
| `src/sim/ai` | Rivals. They decide from what they see and remember, never from the level |
| `src/render` | The world in 3D. It reads the race and never writes to it |
| `src/render/maze` | Walls, floors, coast, landmarks and exits, by quarter |
| `src/render/hazards` | Models of the hazards by `kind`, in `../roles.ts`; if a kind has no model, the one of its mechanic |
| `src/game` | `createGameView(canvas)`: the contract with the screens, the steps of the race and the menu scenes |
| `src/shell` | The way through the screens, the match to prepare and what is said about it |
| `src/ui` | Screens, race display and touch controls, in plain DOM and CSS |
| `src/input` | Keyboard, gamepads and touch turned into `PlayerInput` and menu commands |
| `src/audio` | Every sound and the music, made in code |
| `src/i18n` | Texts in Galician, Spanish and English |
| `src/storage` | The saved profile |
| `src/lettering` | The typeface of the titles, made in code |
| `tools` | Balance, the map, the world, the flat test view and the cover |

### Changing the view

`src/main.ts` creates the view in one line. `createGameView` draws the world in 3D and `tools/shell/flatView.ts` is a flat view with the real race, only to try the menus; any other needs to keep `GameView`. A neighbour, an event or a garment without its own text or sound does not break anything: it goes unnamed or silent.

### Contract for the drawing

```ts
const level = generateLevel('normal', seed);
const state = createMatch(level, { players: 4, round: 0 });
const seats = [null, createBot(level, 'easy', 1), createBot(level, 'normal', 2), createBot(level, 'hard', 3)];

stepMatch(level, state, seatInputs(level, state, seats, playerInput));
for (const event of state.events) react(event);
draw(level, state);
```

Call `stepMatch` 60 times per second (`TICK_RATE`). The drawing reads `level` and `state` and never writes to them. `level` does not change during the race; `state` is plain JSON.

**Time.** `state.tick` is negative before the race and 0 at the start. `phaseOf(state)` gives `overview`, `descent`, `countdown`, `race` or `over`. `skipOverview(state)` jumps to the descent.

**Space.** `x` grows to the east and `z` to the south, with the origin in the middle of the maze. `centreX` and `centreZ` give the middle of a cell and `cellAt` the cell of a point, or -1 outside. A cell measures `MAZE.cell` and leaves a corridor of `MAZE.corridor`. Sides are 0 east, 1 south, 2 west and 3 north; `isOpen(level, cell, side)` tells whether there is a gap. The openings to the outside are only in `level.exits` and `level.passages`.

**Exits.** `level.exits` has the four: `kind` (`long`, `middle` or `short`), `knots` (1 to 3, the danger to show on the map), `path` from the centre and the indexes of its `hazards`.

**Input.** `x` and `z` go from -127 to 127. `jump` and `act` are the state of the button; the simulation finds the press.

**Players.** Height is `heightOf(airTicks)`.

| `mode` | Meaning |
| --- | --- |
| `running` | In control. `shieldTicks > 0`: nothing hurts them |
| `stunned` | Cannot move for `modeTicks`; a blow may still push them |
| `reeled` | The thread drags them back along `reelPath`; `modeTicks` of `reelTicks` left |
| `out` | Finished, at `finishedAt` through `exit` |

`thread` is the list of cells walked. Draw a stretch only between neighbouring cells: after a setback the next cell may be far. `armed` means carrying a chestnut. `visionRadiusOf(level, player)` is how far they see, wider while `lookoutTicks > 0`.

**Hazards.** Each one has `cell`, `axis` (the direction of the corridor), `variant` and `offset`. `hazardPose(hazard, state.tick)` gives what to draw:

| Field | Meaning |
| --- | --- |
| `stage` | `idle`, `warning` or `active` |
| `progress` | 0 to 1 within the stage |
| `ticksLeft` | Until the stage ends |
| `turn` | 0 to 1 within the whole cycle |

`mechanicOf(variant)` gives `reach` along the corridor and `shape` with its measures. The bar turns `turn` of a circle around a pivot at `shape.pivotAcross` from the middle of the corridor, starting along the axis. The look is not decided here: the drawing chooses it from the variant and the kind of maze.

**The rest.** `state.chaser` has a position, a facing and a `mode` (`asleep`, `warning`, `chasing`, `returning`, `defeated`). The chestnut `level.weapons[i]` is there while `state.weapons[i].readyAt <= state.tick`. `standingsOf(level, state)` gives the ranking.

**Events**, valid until the next step:

| Event | When |
| --- | --- |
| `go`, `over` | The race starts and ends |
| `jump`, `land` | A player leaves the ground and touches it again |
| `stun` | A hazard hits a player |
| `reel`, `reelEnd` | The thread starts and stops pulling, `to` the last `knot` or the `centre`. `hazard` is `null` when it was the chaser |
| `pickup`, `gesture` | A chestnut is taken; the button is pressed with nothing to use |
| `chaserWakes`, `chaserGivesUp`, `chaserDefeated`, `chaserReturns` | Changes of the chaser |
| `lookout` | A player opens the wide view |
| `finish` | A player gets out |

### Adding a hazard

Write a file in `src/sim/hazards/mechanics/`, add it to `MECHANICS` in `src/sim/hazards/index.ts` and copy the costs that `npm run balance` measures. The generator, the rivals and the tests pick it up; a test fails if it is not listed, never appears in a maze, has no safe moment or its costs are wrong.

## Licenza

[MIT](LICENSE)
