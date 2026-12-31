# Marcho que teño que marchar

Carreira por saír dun labirinto, no navegador. Ves o plano enteiro uns segundos, a cámara baixa ao centro e gaña quen saia primeiro.

**Estado:** en desenvolvemento. Xa se pode xogar enteiro, contra un, dous ou tres rivais e con todos os veciños.

## Español

Una carrera por salir de un laberinto, en el navegador. Ves el plano entero unos segundos, la cámara baja al centro y gana quien salga primero.

**Estado:** en desarrollo. Ya se puede jugar entero, contra uno, dos o tres rivales y con todos los vecinos.

## English

A race to get out of a maze, in the browser. You see the whole map for a few seconds, the camera drops to the centre and the first one out wins.

**Status:** in development. The whole game can be played, against one, two or three rivals and with every neighbour.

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

- `npm run dev` also serves `/tools/mazes/`, a flat map of any maze: routes, cells, hazards, estimated seconds per skill, rules it breaks, four rivals racing and the fingerprints of the maze and the race. It takes `?difficulty=hard&seed=7&round=2&map=porto`. It is not part of the build.
- `npm run dev` also serves `/tools/world/`, the maze in 3D: a race with or without autopilot, the menu backdrop and the wardrobe, with draw calls and triangles. It takes `?difficulty=hard&seed=7`, `&auto` for the autopilot, `&play` to start at once, `&quality=low|medium|high`, `&map=` for the map and `&bare` to hide the panel. It is not part of the build.
- `npm run dev` also serves `/tools/cover/`, which draws `public/cover.png` and `public/icon.png` to download. It is not part of the build either.
- `npm run dev` also serves `/tools/postcard/`, which draws the postcard of a map to download. It takes `?map=porto&seed=4&radius=9&out=5`. It is not part of the build either.
- `npm run balance` generates 10,000 mazes per difficulty, checks every rule, walks the routes and races the rivals. `npm run balance 300` is enough while changing things, and `npm run balance 300 porto` studies the map it is given.
- `npm run check` runs types, tests and build.

### Layout

| Folder | What it holds |
| --- | --- |
| `src/sim` | The whole race. No drawing, clocks or `Math.random`, and only arithmetic that every browser rounds the same way |
| `src/sim/maze` | Maze generator |
| `src/sim/maps` | The rules of each map: how many loops it has and who can be there |
| `src/sim/hazards` | Hazards: one file per mechanic in `mechanics/` |
| `src/sim/ai` | Rivals. They decide from what they see and remember, never from the level. After two minutes they recall the map that everybody saw in the overview |
| `src/render` | The world in 3D. It reads the race and never writes to it |
| `src/render/maze` | Walls or houses, floors, coast, landmarks and exits, by zone, for any map |
| `src/render/maps` | The look of each map: its four zones, light, sea, square, farewell, postcard and miniature, its houses if it is a town and who takes the place of whom |
| `src/render/hazards` | Models of the hazards by `kind`, in `../roles.ts`; if a kind has no model, the one of its mechanic, and if the map has a `guise` for it, that one |
| `src/game` | `createGameView(canvas)`: the contract with the screens, the steps of the race and the menu scenes |
| `src/shell` | The way through the screens, the match to prepare and what is said about it |
| `src/ui` | Screens, race display and touch controls, in plain DOM and CSS |
| `src/input` | Keyboard, gamepads and touch turned into `PlayerInput` and menu commands |
| `src/audio` | Every sound and the music, made in code |
| `src/i18n` | Texts in Galician, Spanish and English |
| `src/storage` | The saved profile |
| `src/lettering` | The typeface of the titles, made in code |
| `tools` | Balance, the map, the world, the flat test view, the cover and the postcards |

### Changing the view

`src/main.ts` creates the view in one line. `createGameView` draws the world in 3D and `tools/shell/flatView.ts` is a flat view with the real race, only to try the menus; any other needs to keep `GameView`. The screens tell the view with `setFreeArea` which part they leave free for the backdrop, the overview and the race, and with `setCovered` what the race display and the touch controls cover, so that the marks at the edge of the screen keep clear. During a race every screen shows the same amount of ground, whatever its shape. A neighbour, an event or a garment without its own text or sound does not break anything: it goes unnamed or silent.

### Maps that are on their way

`UPCOMING_MAPS`, in `src/sim/maps/index.ts`, lists the maps that already have rules and a look but cannot be chosen in the game. It is empty now: Porto Marchar and Redes can be played. The tools open any map, listed or not: `/tools/world/?map=redes&play`, `/tools/mazes/?map=redes`, `/tools/postcard/?map=redes&seed=9&out=3` and `npm run balance 300 redes`. Taking a map out of the list publishes it.

A map with a `town` in its look has houses instead of walls. `layTown` turns the walls and the solid cells of the maze into buildings, always from the seed, and `TownView` draws the nearest ones in detail for as long as the triangles last. `groundOf(level)`, in `src/render/maze/ground.ts`, is the only place that says how high the ground is: everything that is drawn on it, from the houses to the shadows, asks there. `Place.height` is the height above that ground, so a jump is the same on a slope.

`ReliefView` draws what the relief adds: the lip and the wall of each drop, with its nets at the foot, and the water, the banks and the crossing of each stream. It does not exist on a level map. A drop is open on one side only, so `isWalled(level, cell, side)`, in `src/render/maze/wallLayout.ts`, is what says whether to draw a wall, and never `passages` alone.

Which way is up has to be clear at a glance: the floor is lighter the higher it is, stairs have dark risers and light treads, and each flight goes from dark at its foot to light at its top. No slope carries an arrow, because it can be walked both ways: only the drops, which have one way, are marked with triangles. A stream to jump has pale stone banks, and the houses that would hide it stay low during the race. `Silhouette` shows the own player, in their colour, through the walls and the relief that cover them; those are drawn first, with `COVERS_ORDER`. The floor skips the pixels the silhouette has painted (`SILHOUETTE_STENCIL`), so the street above a drop does not hide whoever is at its foot.

The `guises` of a look change how a neighbour looks, is called and sounds in that map, and never how it behaves: in Redes the tide takes the place of the barnacles, wet paint of the cockles, Moncho paints and don Evaristo chases instead of the boar. Each one has its own text in `src/i18n/neighbours.ts` and its own card in the guide, which says in which maps every neighbour lives.

### Contract for the drawing

```ts
const level = generateLevel('normal', seed, round, 'porto');
const state = createMatch(level, { players: 4, round });
const seats = [null, createBot(level, 'easy', 1), createBot(level, 'normal', 2), createBot(level, 'hard', 3)];

stepMatch(level, state, seatInputs(level, state, seats, playerInput));
for (const event of state.events) react(event);
draw(level, state);
```

Call `stepMatch` 60 times per second (`TICK_RATE`). The drawing reads `level` and `state` and never writes to them. `level` does not change during the race; `state` is plain JSON.

**Time.** `state.tick` is negative before the race and 0 at the start. `phaseOf(state)` gives `overview`, `descent`, `countdown`, `race` or `over`. `skipOverview(state)` jumps to the descent.

**Space.** `x` grows to the east and `z` to the south, with the origin in the middle of the maze. `centreX` and `centreZ` give the middle of a cell and `cellAt` the cell of a point, or -1 outside. A cell measures `MAZE.cell` and leaves a corridor of `MAZE.corridor`. Sides are 0 east, 1 south, 2 west and 3 north; `isOpen(level, cell, side)` tells whether there is a gap. The openings to the outside are only in `level.exits` and `level.passages`.

**Blocks.** The rules of each map include the `MazeRules` of `src/sim/maze/rules.ts`: the length of the long route, the share of dead ends that become loops and how many cells of each remaining dead end are filled. Porto Marchar uses `THIN_WALLS`, which fills nothing. `BLOCKS` fills up to 4 cells, about an eighth of the maze, and `DENSE_BLOCKS` up to 6, about a fifth. `isSolid(level, cell)` tells a filled cell, whose four sides are shut, so a building can take the whole of it and join the solid cells beside it. Nobody and nothing is ever in one, and every other cell can be reached from the centre.

**Relief.** The rules of a map may ask for `relief` (`GENTLE_RELIEF`, `HILLY_RELIEF` or `STEEP_RELIEF`) and `streams` (`BROOK`). Redes uses `GENTLE_RELIEF` with `BROOK`; Porto Marchar has neither, so its `heights` are all 0 and its lists are empty.

`level.heights[cell]` is a whole number of levels of `RELIEF.levelHeight` metres, 0 at the plaza and negative below it. Two cells side by side, with or without a wall between them, differ in one level at most, except at a drop. Between two open cells one level is a slope and does not change the pace. The plaza, the territory, the last three cells of each route, the cells of every standing hazard and those of every stream are flat; the `track` of a convoy may climb.

`level.drops` has the ledges, two levels high: from the cell `from` one falls to `to`. It is open in `level.passages[from]` and shut in `level.passages[to]`, and `isOpen` says shut on both sides, because it is not a street: draw the wall as a ledge without a parapet. Running over the edge is enough, nobody climbs one and the chaser never takes it. All of them save at least six cells to the nearest exit, none makes a route from the centre shorter, and the maze can be walked without them. The edge and the foot are clean, and so are the cells beside the foot.

`level.streams` has the water that crosses a straight street, flowing across `axis`:

| `kind` | What it does |
| --- | --- |
| `leap` | `STREAM.width` metres of water to jump. Whoever is within `STREAM.reach` of its middle and lower than `STREAM.clearHeight` falls in |
| `ford` | Slower on foot within `STREAM.fordReach` of the middle. It never sends anybody back |
| `bridge` | Nothing. It is only to be drawn |

Streams come after the four routes are evened out, so their cost is left out of that: about 11 ticks each for an average player, less than 1 % of a route. The 12 % that the routes may differ by when they are walked is an average over many mazes of the same difficulty, not a promise for each maze, with streams or without them.

`player.fall` is `null` or the brief moment in which the ground moves the body: `into` is `drop` (`RELIEF.fallTicks`, down to the foot) or `stream` (`STREAM.outTicks`, back to the last dry bank they stood on), with `ticksLeft` and the place `toX`, `toZ` where it ends. `x` and `z` already move; the height is up to the drawing, from the level above to the one below as `ticksLeft` runs out. `mode` stays the same and nothing else hurts them meanwhile. `airTicks` is 0.

**Exits.** `level.exits` has the four: `kind` (`long`, `middle` or `short`), `knots` (1 to 3, the danger to show on the map), `path` from the centre and the indexes of its `hazards`.

**Who is there.** `round` counts the races played on the same map and difficulty, from 0, and chooses with the difficulty the eight neighbours of the maze: `level.cast`. In Porto Marchar any three rounds in a row bring all nineteen; on easy, from the third on, because the first two have no peliqueiro. The tables are in the rules of each map, in `src/sim/maps`.

**Input.** `x` and `z` go from -127 to 127. `jump` and `act` are the state of the button; the simulation finds the press.

**Players.** Height is `heightOf(airTicks)`.

| `mode` | Meaning |
| --- | --- |
| `running` | In control, unless `heldBy` is not `null`: then the peliqueiro of that hazard carries them. `shieldTicks > 0`: nothing hurts them |
| `stunned` | Cannot move for `modeTicks`; a blow may still push them. With `heldBy`, that hazard has them and moves them itself |
| `reeled` | The thread drags them back along `reelPath`; `modeTicks` of `reelTicks` left |
| `out` | Finished, at `finishedAt` through `exit` |

`thread` is the list of cells walked. Draw a stretch only between neighbouring cells: after a setback the next cell may be far. `armed` means carrying something to throw and `carries` says what: `chestnut` or `loaf`. `visionRadiusOf(level, player)` is how far the rivals see, wider while `lookoutTicks > 0`.

More about a player:

| Field | Meaning |
| --- | --- |
| `greeted` | Hazards already greeted |
| `hasteTicks` | Left of running faster after a greeting |
| `sinkTicks` | Time on the ground among the cockles, which bite at `drag.biteTicks` |
| `bittenTicks`, `shouts` | A dog holds the trousers, and how many times they have shouted at it |
| `isPatched` | A dog has torn the trousers; it lasts the whole race |
| `stainTicks` | Left of wiping off what a gull dropped, walking slower meanwhile. `GULLS.stainTicks` in all |
| `danceTicks` | Left of the dance that asking for music costs |
| `adviceHeard` | Index in `level.advice` while near Quico |

**Hazards.** Each one has `kind` (who it is), `look` (which of their looks, 0 or 1 for `herminia`), `cell`, `axis` (the direction of the corridor), `variant` (how it behaves) and `offset`. `hazardPose(hazard, hazardTick(state, index))` gives what to draw. Use `hazardTick` and not `state.tick`: a truce stops the clock of each hazard, and `isHazardCalm(state, index)` tells that it cannot hurt.



| Field | Meaning |
| --- | --- |
| `stage` | `idle`, `warning` or `active` |
| `progress` | 0 to 1 within the stage |
| `ticksLeft` | Until the stage ends |
| `turn` | 0 to 1 within the whole cycle |

`mechanicOf(variant)` gives `reach` along the corridor and `shape` with its measures. The bar turns `turn` of a circle around a pivot at `shape.pivotAcross` from the middle of the corridor, starting along the axis. The wave (`wave`) always runs towards positive `x` or `z`. Balbina (`dance`) throws forwards along the axis in the first half of `turn` and backwards in the second.

**What moves.** `state.movers` has the place, facing and `isActive` of every body that travels: the crabs, the wave, and the peliqueiro and the van of Chelo, whose hazards have a `track` of cells and no fixed place. Those two only touch anybody while `isActive`. `moverWarns` comes `warnTicks` before each pass, and from then on the view shows them getting ready at the start of their `track`.

**Who helps.** `level.helpers` has the kind and cell of the two. Pressing `act` beside `farruco` starts a truce; `state.truces` has the circles where nothing hurts, with `helper: null` for the one behind the van. `quico` only talks: `level.advice[i]` has the side he `points` to and `isSure`. When he is sure he is wrong; when he hesitates he is right.

**Throwing.** What a player throws goes over the walls: only the distance counts, and the thrower turns to the target. This is on purpose, so draw it in an arc.

**Gulls.** `state.gulls[i]` is the gull of the player `target`, always one each. `x` and `z` are where its shadow is on the floor; the bird itself is up to the drawing. Nobody else is hit by it.

| `phase` | Lasts | What it does |
| --- | --- | --- |
| `away` | | Nothing to draw |
| `following` | 0.9 s | The shadow leaves the player and moves ahead of them, to where they are going |
| `fixed` | 0.5 s, 0.8 s on easy | The shadow stays where the player would be if they carried on the same |
| `falling` | 0.3 s | On its way down to `x`, `z`. The shadow does not move |
| `leaving` | 1 s | It flies off from there, after a hit, a miss or giving up |

`ticksLeft` is what is left of the phase. Within `GULLS.radius` of the shadow at the end of `falling` it is a hit: the player goes at `GULLS.stainedPace` for two seconds, wiping as they walk, and can still jump and use things. Jumping does not dodge it; braking, turning or going back does.

All the players get their gull at the same tick, chosen by the seed: the first from 20 to 24 seconds in, then one every 23 to 27, four at most. It is lost for whoever is stunned, pulled, held, protected, bitten, stained, chased, in a truce, on a lookout, falling, or two cells or less from a hazard, a drop or a stream to leap. There are none once somebody is out, nor in round 0 on easy. `createMatch(level, { players, round, gulls })` takes `none`, `rare` or `common`, which is the default: each map chooses.

**The last call.** When the first one is out, `state.endsAt` comes forward to `courtesyTicks` later, unless the general limit is nearer; nobody after them moves it again. `createMatch(level, { players, round, courtesyTicks })` takes it from the race settings, 30 or 60 seconds, and is 20 seconds without it. Whoever is still inside at that tick has no `finishedAt`: they keep their order by the cells left, but the results show them with no place.

**The rest.** `level.chaser` is `xabaril` or `cans`. `state.chaser` has a position, a facing and a `mode` (`asleep`, `warning`, `chasing`, `returning`, `defeated` and, for the dogs, `biting` and `sitting`). `state.pack` has the other dogs, which only follow. The chestnut `level.weapons[i]` is there while `state.weapons[i].readyAt <= state.tick`. `standingsOf(level, state)` gives the ranking.

**Events**, valid until the next step:

| Event | When |
| --- | --- |
| `go`, `over` | The race starts and ends |
| `jump`, `land` | A player leaves the ground and touches it again |
| `stun`, `shove` | A hazard hits a player; `shove` when it pushes them its own way |
| `caught`, `released` | A hazard grabs a player and lets go |
| `reel`, `reelEnd` | The thread starts and stops pulling, `to` the last `knot` or the `centre`. `hazard` is `null` when it was the chaser |
| `pickup`, `loaf`, `gesture` | A chestnut is taken; Remedios gives a loaf; the button is pressed with nothing to use |
| `greet` | A player greets |
| `moverWarns` | A travelling body is about to set off |
| `truceStarts`, `truceEnds` | The music starts and stops |
| `advice` | A player hears Quico |
| `bite`, `letGo`, `dogSits` | A dog bites, lets go, or sits because it was shouted at in time |
| `shout` | A player shouts at the dogs: «Pasa, can!». `count` is 1 to 3 while bitten and 0 before |
| `chaserWakes`, `chaserGivesUp`, `chaserDefeated`, `chaserReturns` | Changes of the chaser |
| `lookout` | A player opens the wide view |
| `gullWarns`, `gullFixes` | The shadow of the gull of a player appears, and stops |
| `splat`, `gullMisses` | It falls on the player, or beside them |
| `gullLeaves` | It gives up before the shadow stops, or because somebody got out |
| `cleaned` | A player has finished wiping |
| `fall` | A player goes over the edge of `level.drops[drop]` |
| `splash` | A player falls into `level.streams[stream]` |
| `finish` | A player gets out |

### Adding a map

1. Write its `MapRules` in `src/sim/maps/<map>.ts` and add it to `RULES_BY_MAP` in `src/sim/maps/index.ts`.
2. Write its `MapLook` in `src/render/maps/<map>/`, with a postcard of 640 by 360, and add it to `LOOKS` in `src/render/maps/index.ts`. The names of its zones go in `src/i18n/bubbles.ts`.

Nothing of the maze may be fixed for a place: not its layout, its exits, its solid blocks or its slopes. All of it comes out of the seed, and every race has a new one, so that knowing a place by heart gives no advantage. What makes a place recognisable is its pieces, its colours and what surrounds the maze. A test draws several mazes of each map and fails if the walls of two are the same or an exit never moves.

`pickMap` in `src/shell/plan.ts` draws the place when the player leaves it to chance, and the race receives it as data, like the seed. The option appears from the second map on.

The names and lines of the seven maps are already in `src/i18n/maps.ts`; an eighth also needs its id in `MAP_IDS`, in `src/sim/types.ts`. The race screen shows the maps with rules, and the strip to choose appears from the second one on. Each map keeps its own best times. A test fails if a map has rules and no look, or the other way round.

### Adding a hazard

Write a file in `src/sim/hazards/mechanics/`, add it to `MECHANICS` in `src/sim/hazards/index.ts`, give each variant to somebody in `KIND_VARIANTS` in `src/sim/cast.ts` and copy the costs that `npm run balance` measures. The generator, the rivals and the tests pick it up; a test fails if it is not listed, never appears in a maze, has no safe moment or its costs are wrong.

## Licenza

[MIT](LICENSE)
