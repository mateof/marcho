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

| | Move | Jump | Use | Item | Pause |
| --- | --- | --- | --- | --- | --- |
| Keyboard | Arrows, WASD | Space | E, Shift | Q | Esc, P |
| Gamepad | Stick, cross | A, RB | X, LB | Y | Start, B |
| One thumb | Swipe to run to the next wall, hold to brake | Tap | Button, when it does something | The same button | Button |
| Two thumbs | Floating stick | Button | Button | The same button | Button |

The use button does what its label says: with nothing more urgent at hand, it uses the item too.

North is always up. Any other gamepad can be set up button by button. The menus also work with the keyboard and with a gamepad.

## Playing with friends

Up to four people can race together, each on their own device. It works through Trebello, not through this page: on GitHub Pages there are no rooms and the button does not appear.

1. Install the game in the Arcade of a Trebello that has rooms for games, and let it use them when it asks for the `realtime` permission. A Trebello from before the rooms does not open this version of the game.
2. Choose **Xogar con amigos** and **Crear sala**.
3. Share the link, such as `https://trebello.example.com/...`, or show its QR code. Whoever opens it gets a name and a character and enters with one tap, without an account.
4. When everybody is ready, the one who leads the room starts the race. Empty places can go to the machine.

- The menu does not stop the race: the character stands still meanwhile.
- Whoever leaves the race, also while it loads, does not come back to it: the machine drives their character from that very step, and nobody waits for them.
- When a connection drops, the character waits; after eight seconds the machine drives it until its owner is back.
- If the one who leads the room leaves, the one who has been there longest takes over. Only the owner of the Trebello can invite and remove people.
- Whoever arrives with the race under way comes into the next one.

## Development

Node.js 22 or later.

```sh
npm ci
npm run dev
npm run check
npm run balance
```

- `npm run dev` also serves `/tools/mazes/`, a flat map of any maze: routes, cells, hazards, estimated seconds per skill, rules it breaks, four rivals racing and the fingerprints of the maze and the race. It takes `?difficulty=hard&seed=7&round=2&map=porto`. It is not part of the build.
- `npm run dev` also serves `/tools/world/`, the maze in 3D: a race with or without autopilot, the menu backdrop and the wardrobe, with draw calls and triangles. It takes `?difficulty=hard&seed=7`, `&auto` for the autopilot, `&play` to start at once, `&quality=low|medium|high`, `&map=` for the map `&items` and `&slaps` for the tricks and `&bare` to hide the panel. It is not part of the build.
- `npm run dev` also serves `/tools/cover/`, which draws `public/cover.png` and `public/icon.png` to download. It is not part of the build either.
- `npm run dev` also serves `/tools/postcard/`, which draws the postcard of a map to download. It takes `?map=porto&seed=4&radius=9&out=5`. It is not part of the build either.
- `npm run balance` generates 10,000 mazes per difficulty, checks every rule, walks the routes and races the rivals. `npm run balance 300` is enough while changing things, and `npm run balance 300 porto` studies the map it is given.
- `npm run art save before.json` writes down what every house, landmark, farewell, floor, wall, boat, garment, character and clip looks like. `npm run art compare before.json` names the ones that have changed since. It does not see lights or shaders.
- `npm run check` runs types, tests and build.

### Layout

| Folder | What it holds |
| --- | --- |
| `src/sim` | The whole race. No drawing, clocks or `Math.random`, and only arithmetic that every browser rounds the same way |
| `src/sim/maze` | Maze generator |
| `src/sim/maps` | The rules of each map: how many loops it has and who can be there |
| `src/sim/hazards` | Hazards: one file per mechanic in `mechanics/` |
| `src/sim/tricks` | What the players do to each other and the items: tables, effects, the only door that lets a trick in and the step that settles them |
| `src/sim/ai` | Rivals. They decide from what they see and remember, never from the level. After two minutes they recall the map that everybody saw in the overview |
| `src/render` | The world in 3D. It reads the race and never writes to it |
| `src/render/maze` | Walls or houses, floors, coast, landmarks and exits, by zone, for any map |
| `src/render/kit` | The pieces that the maps share: materials, houses, floors, shores and landmarks |
| `src/render/maps` | The look of each map: its four zones, light, sea or land around it, square, farewell, postcard and miniature, its houses if it is a town and who takes the place of whom |
| `src/render/hazards` | Models of the hazards by `kind`, in `../roles.ts`; if a kind has no model, the one of its mechanic, and if the map has a `guise` for it, that one |
| `src/game` | `createGameView(canvas)`: the contract with the screens, the steps of the race and the menu scenes |
| `src/net` | The race between several devices: what a room shares, the record of the race and the way to the rooms of Trebello |
| `src/shell` | The way through the screens, the match to prepare and what is said about it |
| `src/ui` | Screens, race display and touch controls, in plain DOM and CSS |
| `src/input` | Keyboard, gamepads and touch turned into `PlayerInput` and menu commands |
| `src/audio` | Every sound and the music, made in code |
| `src/i18n` | Texts in Galician, Spanish and English |
| `src/storage` | The saved profile |
| `src/lettering` | The typeface of the titles, made in code |
| `tools` | Balance, the map, the world, the flat test view, the cover, the postcards and the look of every piece |

### Changing the view

`src/main.ts` creates the view in one line. `createGameView` draws the world in 3D and `tools/shell/flatView.ts` is a flat view with the real race, only to try the menus; any other needs to keep `GameView`. The screens tell the view with `setFreeArea` which part they leave free for the backdrop, the overview and the race, and with `setCovered` what the race display and the touch controls cover, so that the marks at the edge of the screen keep clear. During a race every screen shows the same amount of ground, whatever its shape. A neighbour, an event or a garment without its own text or sound does not break anything: it goes unnamed or silent.

### Where to change the look

What several maps or characters share is written once, so one change reaches all of them:

| To change | Go to |
| --- | --- |
| A material: lime, glass, stone, wood, tiles | `src/render/kit/materials.ts` |
| The body of a house, or its windows, balconies and galleries | `src/render/kit/houses.ts` and `facade.ts`. What each map puts on its fronts is in its own `houses.ts` |
| A dry stone wall, a grassy bank, a granite parapet, a railing or a hedge | `src/render/kit/walls.ts` |
| An arcade with its dark back and its step, with as many bays as it is asked for | `src/render/kit/arcade.ts` |
| A rock, on the beach, on the cape or in a wall | `src/render/kit/rocks.ts` |
| The puddles, grass, waves and slabs of a floor | `src/render/kit/floors.ts`. Their colours are in the `floors.ts` of each map |
| The outline of a shore | `src/render/kit/shores.ts` |
| The boats around a map, or whoever stands at both ends of the stretch of a wave | `src/render/kit/fleet.ts` and `troupes.ts` |
| A landmark that appears in more than one place, such as the granary, the boats, the crane, the fairy lights or the palm tree | `src/render/kit/landmarks/`. The rest are in the `landmarks/` of their map |
| A tone that several characters wear | `src/characters/tones.ts` |
| The open top of an umbrella | `canopy`, in `src/characters/canopy.ts` |
| The sleeves and hands of the neighbours | `dressedArm`, in `src/characters/limbs.ts` |

Save the look with `npm run art save before.json` first. `npm run art compare before.json` then names every piece that the change has reached.

A piece goes into `kit` when other maps can use it; what only makes sense in one place stays in the folder of its map. Porto Marchar and Redes still have their own glass, stone, doors and tiles, side by side in `materials.ts`. The other maps use the ones of Redes, and A Coruña adds granite, ironwork and gorse. The colours that a single map repeats are in its `tones.ts`.

### Maps that are on their way

`UPCOMING_MAPS`, in `src/sim/maps/index.ts`, lists the maps that already have rules and a look but cannot be chosen in the game. It is empty now: the seven maps can be played. The tools open any map, listed or not: `/tools/world/?map=redes&play`, `/tools/mazes/?map=redes`, `/tools/postcard/?map=redes&seed=9&out=3` and `npm run balance 300 redes`. Taking a map out of the list publishes it.

A map with a `town` in its look has houses instead of walls. `layTown` turns the walls and the solid cells of the maze into buildings, always from the seed, and `TownView` draws the nearest ones in detail for as long as the triangles last. `groundOf(level)`, in `src/render/maze/ground.ts`, is the only place that says how high the ground is: everything that is drawn on it, from the houses to the shadows, asks there. `Place.height` is the height above that ground, so a jump is the same on a slope.

The `styles` of a town are its houses, one `HouseStyle` for each of its four zones:

| Map | Its houses |
| --- | --- |
| A Coruña | Glass galleries in A Mariña, stone houses in A Cidade Vella, dry walls and grassy banks in A Torre, parapets with terraces in O Paseo |
| Vigo | Arcades in O Berbés, shops and domes in O Ensanche, stacks of containers in O Porto, hedges and gardens in O Monte |
| Castros | Round huts in A Croa and As Cabanas, dug-out ruins in A Croa, bastions in A Muralla, engraved rocks in O Con. All on a square base that fills the block, so that no round corner looks like a way through |
| Corme | Patched white houses in Os Carreixos, fish boxes and boat sheds in O Peirao, rocks in O Cabo, dunes with upturned boats in O Areal |
| Redes | The same ones in the four zones |
| Santiago | Porches with straight lintels in Os Soportais, golden fronts in A Praza Grande (one seen from behind, like a stage set, with a cat asleep on it), stalls with awnings in O Mercado, hedges, oaks and camellias in A Alameda |

A model may have `others`, which take turns with it by the seed: that is why no two terraces in a row of O Paseo need look the same. Two styles may share a model, and every model that differs is one more draw call, so share the ones that look alike.

`ReliefView` draws what the relief adds: the lip and the wall of each drop, with its nets at the foot, and the water, the banks and the crossing of each stream. It does not exist on a level map. A drop is open on one side only, so `isWalled(level, cell, side)`, in `src/render/maze/wallLayout.ts`, is what says whether to draw a wall, and never `passages` alone.

Which way is up has to be clear at a glance: the floor is lighter the higher it is, stairs have dark risers and light treads, and each flight goes from dark at its foot to light at its top. No slope carries an arrow, because it can be walked both ways: only the drops, which have one way, are marked with triangles. A stream to jump has pale stone banks, and the houses that would hide it stay low during the race. `Silhouette` shows the own player, in their colour, through the walls and the relief that cover them; those are drawn first, with `COVERS_ORDER`. The floor skips the pixels the silhouette has painted (`SILHOUETTE_STENCIL`), so the street above a drop does not hide whoever is at its foot.

The `guises` of a look change how a neighbour looks, is called and sounds in that map, and never how it behaves:

| Map | Who takes the place of whom |
| --- | --- |
| A Coruña | The wind of O Orzán, of the barnacles; a nosy lamp, of the octopus |
| Vigo | A giant bauble, of the barnacles; strings of lights, of the price scanner; a hedge in the shape of a dinosaur, of the boar |
| Castros | A millstone, of the barnacles; a blacksmith, of the peppers; an archaeologist, of the octopus; a stone warrior, of the boar |
| Corme | A sheet on its line, of the spider crab; the fishing pots, of the razor clams |
| Redes | The tide, of the barnacles; wet paint, of the cockles; Moncho with his paint; don Evaristo, of the boar |
| Santiago | A gargoyle that spouts water, of the peppers; umbrellas, of the razor clams; a guided tour, of the parade; a band of student minstrels, of the dogs |

What the player shouts at the pack also comes from its guise, with `shout`: «Outro día!» to the minstrels and, if it says nothing, «Pasa, can!». A guise of the wave says what rolls along the corridor with `roller`, and one of the gaze says with `grip` whether it holds on with an arm or with a beam of light. Each one has its own text in `src/i18n/neighbours.ts` and its own card in the guide, which says in which maps every neighbour lives.

### Contract for the drawing

```ts
const level = generateLevel('normal', seed, round, 'porto');
const state = createMatch(level, { players: 4, round });
const seats = [null, createBot(level, 'easy', 1), createBot(level, 'normal', 2), createBot(level, 'hard', 3)];

stepMatch(level, state, seatInputs(level, state, seats, playerInput));
for (const event of state.events) react(event);
draw(level, state);
```

A maze may need hundreds of attempts, so `generateLevel` can take half a second or more on a phone. `levelSteps` takes the same arguments, makes the same maze and stops every few milliseconds: `createGameView` goes through it in slices, so the loading screen keeps answering and can be left. What takes long inside an attempt has to `yield` too.

Call `stepMatch` 60 times per second (`TICK_RATE`). The drawing reads `level` and `state` and never writes to them. `level` does not change during the race; `state` is plain JSON.

**Time.** `state.tick` is negative before the race and 0 at the start. `phaseOf(state)` gives `overview`, `descent`, `countdown`, `race` or `over`. `skipOverview(state)` jumps to the descent.

**Space.** `x` grows to the east and `z` to the south, with the origin in the middle of the maze. `centreX` and `centreZ` give the middle of a cell and `cellAt` the cell of a point, or -1 outside. A cell measures `MAZE.cell` and leaves a corridor of `MAZE.corridor`. Sides are 0 east, 1 south, 2 west and 3 north; `isOpen(level, cell, side)` tells whether there is a gap. The openings to the outside are only in `level.exits` and `level.passages`.

**Blocks.** The rules of each map include the `MazeRules` of `src/sim/maze/rules.ts`: the length of the long route, the share of dead ends that become loops how many cells of each remaining dead end are filled and, in `shortSaves`, how many cells the short route saves. Porto Marchar saves fewer on easy and normal, 6 to 11 instead of 9 to 15, because an expert got out by it up to a fifth sooner. Porto Marchar uses `THIN_WALLS`, which fills nothing. `BLOCKS` fills up to 4 cells, about an eighth of the maze, and `DENSE_BLOCKS` up to 6, about a fifth. `isSolid(level, cell)` tells a filled cell, whose four sides are shut, so a building can take the whole of it and join the solid cells beside it. Nobody and nothing is ever in one, and every other cell can be reached from the centre.

**Rain.** A look may ask for `rain`, the number of drops. `src/render/effects/Rain.ts` draws them in one piece around the camera, under 15 % opacity so that they never hide a danger. It does not rain from above, when the whole maze is in sight, or for whoever asks for less motion. Only Santiago has it.

**What is around the maze.** A look has either `sea`, with its boats, or `land`, for a place away from the coast: `src/render/maze/Land.ts` lays fields up to the horizon, with oak groves and low round hills that fade into the mist, in one draw call and always from the seed. Its shores use the `field` profile, which stays level. Only Santiago has `land`.

**Relief.** The rules of a map may ask for `relief` (`GENTLE_RELIEF`, `HILLY_RELIEF` or `STEEP_RELIEF`) and `streams` (`BROOK`), and raise their hills from one zone with `zone`. Redes, A Coruña, Corme and Santiago use `GENTLE_RELIEF`, the last three with `top: 4` and from A Torre, O Cabo and A Alameda; Castros uses `HILLY_RELIEF` from A Croa, and Vigo `STEEP_RELIEF` from O Monte. Porto Marchar has neither relief nor streams, so its `heights` are all 0 and its lists are empty.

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

**Input.** `x` and `z` go from -127 to 127. `jump`, `act` and `item` are the state of the button; the simulation finds the press.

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
| `item` | The item in the hand, apart from what `carries` says |
| `effects` | Ticks left of each effect of `EFFECTS` |
| `guardTicks` | Left of the respite after a trick |
| `slide` | `null`, or which slide they are on, how far `along`, in which `lane` and at what `speed` |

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
| `basket`, `itemUsed`, `itemWaits` | A basket is opened; the item is spent; it cannot be used now and stays in the hand, and `hitchOf` says why |
| `trickWarns` | A trick is on its way to `player` |
| `trick`, `trickMisses` | It hits, or it is dodged with a jump (`jumped`) or stays in a fright (`spared`). `player` is the victim and `by` who did it |
| `umbrellaFlips` | An umbrella stops a trick, or a `gull`, and is spent |
| `flameGuards` | A trick reaches a `player` with the blue flame of the queimada, and does nothing |
| `effectEnds` | An effect wears off |
| `slideStarts`, `slideBumps`, `slideEnds`, `turbo` | The ride of a player |
| `finish` | A player gets out |

### Tricks and rides

`createMatch(level, { players, round, rules })` takes `rules: { slaps, items }`, and `MatchSetup.rules` carries them from the screens. Without rules both are off, `state.tricks` is `null` and the race is the one it always was, with the same fingerprint. With any of them on, `state.tricks` has the `rules`, its own `seed`, the `bodies` that fly or lie on the floor, the `threats` that are about to happen, the `cloud` and its `puddles`, the log of `hits` and when the next trick on everybody can be used (`farReadyAt`). The maze does not depend on them.

**The order of a step.** Every player moves. The effects wear off. The turbos are met. The tricks are settled, all of them with the same picture of the race, so that the seat gives no advantage. Then come the movers, the chaser and the gulls. What is given while settling lasts all the ticks of its table.

**The use button.** `act` in `src/sim/match.ts` tries, in order: shake off the dog, greet, ask for music, shout at the dogs and throw at the chaser. If there is nothing to do and the race has tricks, it asks the step of the tricks, which goes on with the slap, throwing at a rival, the item and, last of all, the gesture. The `item` button asks only for the item.

**The only door.** A trick never touches a player by itself: it gives a `Blow` with its `victim`, `by`, `trick` and `distance`, and `landBlows` returns what happened to each and tells it to the `settle` of the blow, if it has one:

| Verdict | When |
| --- | --- |
| `unfair` | The first ten seconds, three cells or less from an exit, inside a hazard, jumping a stream, or a victim who is not exposed or is bitten. No event |
| `jumped` | The victim is in the air and `TRICKS[trick].isJumped` |
| `spared` | Within the respite, with another bad effect or the stain of a gull, three hits in the last minute, `againTicks` since the same trick, or beaten by a nearer blow, or dancing or just landed when it is dodged with a jump |
| `umbrella` | The umbrella takes it and is spent |
| `hit` | The effect of the table, `guardTicks` and a line in `hits` |

Only one blow a tick lands on each victim, the nearest, and only one on whoever the same `body` reaches: a shell or a skin is spent on one player. A tie goes by a shuffle made from the seed, the tick and the start of each player, so no seat and no start wins more often. The same shuffle decides who is aimed at when two rivals are at the same distance (`nearestOf`).

Nothing hits without a warning of at least twenty ticks: the slap has 21, a shell spins 20 in the hand, and what goes through `threats` has its own in `WARN_TICKS`. A shell touches nobody until `SHELL.noticeTicks` after their own warning, also if it comes back from a wall or its thrower turns round: if it reaches them sooner, it goes past. It neither warns nor touches whoever threw it until its second bounce (`SHELL.bouncesBeforeOwn`, `isStillHarmlessTo`). The cloud that jumps from one head to another, the skins and the puddles do not warn, because they are in sight all along.

**Nobody is hit without being able to jump.** Whoever dances for asking for music cannot jump for `PIPER.danceTicks`. Until `TRICK_LIMITS.afterDanceTicks` after the dance, what is dodged with a jump (`isJumped`) is `spared`, also if its warning came before, and no slap or arm can be started at them while they dance. The rest still lands.

Nobody can jump while falling down a drop or getting out of the water either, so what is dodged with a jump is also `spared` until `TRICK_LIMITS.afterFallTicks` after landing. It is no way out of a blow that had warned for that long before the fall (`fellAt`, `warnedAt`).

**On uneven ground.** Slaps, fire and the arm of the octopus need ground that can be walked both ways, so nobody reaches from the top of a drop to its foot, and jumping down during the warning is an escape. A shell does fall, warns whoever is below, and bounces off the wall if it comes back; whoever jumps down with one in the hand keeps it. Nothing touches a player who is jumping a stream that has to be jumped, from the take-off to the landing, because they would end up in it (`isLeaping`). A jump that does not cross it is no shelter. No basket, skin or puddle is ever at the edge or the foot of a drop or in a stream that has to be jumped, and no basket or puddle in any stream (`brokenFloor`) nor three cells or less from an exit. The mouth, the foot and the ground under a slide are free of the three as well.

**The slap holds back.** While the hand is up, whoever raised it does not run faster than the victim did in the tick before, as long as the victim is within reach and ahead (`mostSpeedBehindVictim`): without that, most slaps missed because the slapper had run past. Against rivals who neither jump nor dodge, over 70 races for each case, this share of the slaps lands:

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Porto Marchar | 48 % | 59 % | 71.6 % |
| Redes | 58 % | 60 % | 67 % |

The aim was from 40 % to 70 %, so Porto Marchar on hard goes over the limit that had been set, and it is accepted like that. Against rivals who always jump at the warning, over as many races, none lands out of 870.

**The scallop needs somebody in the street.** The rivals only throw it at whoever they have in line, and keep it until then, even to the end of the race. They used to throw it after ten seconds anyway, and three out of four went down an empty street. Over 521 races with it in the fair, half in Porto Marchar and half in Redes, against rivals who do not jump, 50 % of the 173 thrown with somebody ahead in the same street hit a rival: 59 % on easy, 43 % on normal and 47 % on hard. With their usual jumps, 48 of 179 hit. Against rivals who always jump, none of 93.

**Tables**, in `src/sim/tricks/tables.ts`. `EFFECTS` has how long each effect lasts, its `pace`, its `grip` and whether it takes the controls away (`isHelpless`). The one of the flame counts as a shield for as long as it lasts, in `shieldLeft`. Of the `gift` effects, or of the `harm` ones, only one at a time. Hurries never add up: the biggest counts, a greeting included, and none may go above 1.5. Among the slow ones, the heaviest. `TRICKS` says which effect each trick gives and how it is avoided. `ITEMS` has the group and the weights of each item and whether it `isFar`, for everybody and once every twelve seconds. `TRICK_LIMITS` has the caps.

**The fair.** `fairOf`, in `src/sim/tricks/fair.ts`, chooses the items of a race from its map, its difficulty and its round: the first two easy races have the simplest three, and after them each block of three races goes through the three rows of `FAIR_ROWS` in a shuffled order, each with the speciality of its map.

**The baskets.** Three on each way out and two off them, the same for everybody but opened by each player on their own: `openedBy` has who has already taken theirs. Running over one with the hand empty gives an item, with more weight for the ones that suit whoever is ahead or behind. With the hand full it stays there. A map with slides has one more on each, on a lane that is free and with another free lane beside it: `ride` says which slide, how far `along` and in which `lane`, and only whoever slides over it opens it.

**What to draw.** Each thing is in the state for as long as it lasts, and the events are for what happens once:

| Thing | State | Events |
| --- | --- | --- |
| Basket | `tricks.baskets[n]`: `cell`, `ride` when it is on a slide, and `openedBy` to hide it from whoever took theirs | `basket` with its `player`, `basket` and `item` |
| Item in the hand | `player.item` | `itemUsed` when it leaves the hand, `itemWaits` when `isItemReady` says it cannot be used now |
| Queimada | `effects.flame`, the ticks left | `itemUsed`, and `effectEnds` with `flame` |
| Paraugas | `effects.umbrella` | `itemUsed`, and `umbrellaFlips` with the `trick` it stopped, or `gull` |
| Allo | `effects.garlic` | `itemUsed`, `letGo` if a dog was biting, and `effectEnds` with `garlic` |
| Augardente de herbas | `effects.herbs`, and `effects.grazed` when it touches a wall. `swayAt` gives the push of each tick | `itemUsed`, and `effectEnds` with `herbs` |
| Pemento | `effects.pepper` if it does not burn. If it does, a threat with `trick: 'fire'` while the face is red, and then a body with `trick: 'fire'`: `x`, `z` and the way of the flame in `vx` and `vz`, three units long | `itemUsed`, and `pepperBurns` if it is hot |
| Pela de plátano | `snapshot.bodies` with `trick: 'platano'`. Then `effects.slipping` in who trod on it | `itemUsed`, and `trick` or `trickMisses` |
| Orballo | A threat with `trick: 'orballo'` on its way. Then `tricks.cloud`, whose `holder` is who it rains on, with `effects.drizzled`, and `tricks.puddles`. `effects.wet` in who steps on one | `itemUsed`, `trickWarns`, `trick`, and `cloudPasses` with its `player` and `from` |
| Vieira | `snapshot.bodies` with `trick: 'vieira'`: `x`, `z`, `vx`, `vz` and `bouncesLeft`, which goes down at each wall. While `spinLeft` is not zero it spins in the hand of `by` | `itemUsed`, `trickWarns` for each player it is heading for, and `trick` or `trickMisses` |
| Tinta de lura | A threat with `trick: 'tinta'` for each rival. Then `effects.inked`, which shaking takes down faster | `itemUsed`, `trickWarns`, `trick`, and `effectEnds` with `inked` |
| Polbo | A threat with `trick: 'polbo'` from `by` to `victim`. Then `effects.gripped` | `itemUsed`, `trickWarns`, and `trick` or `trickMisses` |
| Chestnut or loaf at a rival | A threat with `trick: 'chestnut'` or `'loaf'`, whose `x` and `z` are where it falls, in a ring of `RING.radius`. Then `effects.scalded` | `thrown`, `trickWarns`, and `trick` or `trickMisses` |
| Slap | `tricks.slaps`: `by`, `victim` and `ticksLeft` until the hand comes down. Then `effects.slapped` in the victim and `effects.winded` in the slapper | `trickWarns` as the hand goes up, and `trick` or `trickMisses`, whose `why` is `short` if the victim got away |

A threat is in `tricks.threats` from its warning until it happens: `trick`, `by`, `victim`, `x`, `z` and `ticksLeft`. `WARN_TICKS` has how long each warning is.

The stains on the screen of who is inked are in `src/render/effects/InkLayer.ts`, over the vignette and under the marks at the edge and the bubbles. They never cover more than 35 % of it nor the two cells around the player. The rivals see less too, and may let a danger pass until they shake it off: over 200 splashes for each difficulty, half in Porto Marchar and half in Redes, the ink costs them a median of 39 ticks on easy, 39 on normal and 31 on hard, and more than 150 one time in four. It is accepted that it costs so little on hard. `EdgeMarks` has a mark for the shell that comes and another for the cloud.

**How it is drawn.** `TrickStage` asks for each thing by its name with `put`, which adds the height of the ground and nowhere else, and tilts with the slope what lies on the floor, or hangs it from a bone of whoever has it. `Props` draws them all in one call, from `ITEM_SHAPES` and `PROP_SHAPES`, and `FloorMarks` draws in another what lies on the floor: shadows, rings, puddles, trails and the symbol of whose each skin and each shell is. Neither casts a shadow. Above `MOST_TRIANGLES` the shapes lose their ink outline, from the last one asked for to the first, but nothing is ever left out. A new item needs a silhouette that is told apart in black at 20 px. The ring of a throw has spikes and arrows outwards, in the colour of danger and not of who throws, and is drawn over everybody. When a puddle, a skin or a rival is about to cover the own mark, `findMe` draws it again over them, and the own cloud and umbrella hang higher.

What each body does is in `ANTICS`, in `src/characters/animation/antics.ts`: poses that go over the clip of the moment, chosen by `Antics` from the effects, the slaps, the `threats` and the `bodies`. What flies between two players goes from the height of one to the height of the other. The flame of the pepper and the arm of the octopus stop at the first wall, which is what `clearWay` measures. With less movement nothing sways nor spins, and the warnings go on. Nothing comes and goes more than three times a second.

`InkedOutlines` puts a cream outline around the hazards that warn or strike while the player is inked, over the ink, which has to be drawn below `OVER_THE_INK`.

**Where to plug in.** The shared files (`types.ts`, `player.ts`, `match.ts`, `gulls.ts`, `view.ts`, `driver.ts`, `MatchRun.ts`, `WorldView.ts`, `messages.ts`) already call them:

| Part | Hook | What it is |
| --- | --- | --- |
| Tricks | `ITEM_MOVES`, in `src/sim/tricks/index.ts` | What each item does: its blows, `[]` if it hits nobody now, or `null` to keep it in the hand. `isItemReady` says beforehand if it can be used |
| Tricks | `answer` and `stepTricks`, in the same file | The slap and the throw go before `useItem`; what `bodies` do goes before `landBlows` |
| Tricks | `Tricks`, `TrickBody` and `TrickEvent`, in `src/sim/tricks/types.ts` | Their state and events |
| Tricks | `TRICK_PLAYS`, in `src/sim/ai/tricks.ts` | How the rivals play. `view.tricks` has the rivals, `bodies` and `threats` in sight |
| Tricks | `TrickStage`, in `src/render/tricks/TrickStage.ts` | The drawing. `snapshot.bodies` is already between two steps |
| Rides | `RIDES`, in `src/sim/slides.ts` | `startsSliding` after each step of a player and `keepSliding` instead of it while `player.slide` |
| Rides | `Slide`, `Sliding` and `RideEvent`, in the same file | Their data in `level.slides` and `player.slide`, and their events |
| Rides | `RIDE_PLAYS`, in `src/sim/ai/rides.ts` | How a rival drives down a slide |
| Rides | `RideStage`, in `src/render/maze/RideStage.ts` | The drawing |

**Turbos.** A map with `hasTurbos` has two coffee pots on each of the four routes, in `level.turbos`, always the same number so that none gets cheaper than another. They stand `TURBOS.aside` metres from the middle of a straight, level street, three cells or more from hazards, drops, streams and the territory. Whoever comes within `TURBOS.reach` gets the `rush` effect, 1.35 times the pace for a second and a half: running down the middle is enough, and keeping to the other side avoids it. `player.sips` has the ones each player has drunk and when they may again, twelve seconds later, so nobody takes it from another. The drawing lays the ones you have drunk on their side. The rivals work out their crossings with the pace they have (`src/sim/ai/pace.ts`).

**Slides.** A map with `slides` has that many by difficulty, two, two and three, in `level.slides`. Vigo has one on easy, because its slopes leave little level ground. Each one crosses two to five solid cells in a straight line, from its mouth, `path[0]`, to its foot, and only that way: its cells stay solid in `level.open`, and `level.passages` has the one-way steps. They are there for fun, not as shortcuts: the mouth lies three steps or less from a route, the foot leaves you a little further on along the way to the same exit, and no route gets more than 3 % cheaper or dearer, counting `cheapestRoutes`, so nobody needs one. The mouth and the foot are on level ground, never on a slope, a stream or a drop, and the foot is never higher than the mouth; the cells between them are levelled with the foot. `placeSlides` may build over side alleys that no route uses, as long as nobody is shut in and every drop still saves its six cells, and it spreads the slides over different routes. Each rival fancies about half of the slides (`mind.fancied`), and those count as free when working out the way. Whoever runs into the mouth goes down three lanes: sideways changes lane, downhill crouches, uphill brakes and `jump` hops over what lies there. `freeLanesAt` says which lanes have nothing on them at each point. The sides are those of the screen. The one of the park is 1.4 times the pace, answers at once and has a brake; the one of water is 1.6 times, drifts, has no brake and washes the ink and the stain off. A clean run ends in a short rush. `RideStage.lifted` raises whoever is on one, and the height of the ground comes only from `groundAt`, which goes down from the mouth to the foot under the slide.

`isCarried(player)` is true while falling or on a slide: nothing hurts them and their hands are busy. On a slide no item is used, nothing is thrown and nobody slaps or is slapped: what was already coming fails, and a hand that was up or a shell that was spinning is lost by getting on. What they had on goes on wearing off, and the cloud goes down with them without passing to anybody. Shells bounce at the mouth and at the foot (`isStreetAhead`), and whoever is slipping, seated or gripped stays at the mouth.

**How fast.** Of all that hurries a player only the highest counts (`boostOf`), so a turbo on top of the herbs or the pepper never goes above 1.5, and of all that holds them back only the lowest. Whoever has the hand up keeps the pace of the victim for as long as that victim can still be slapped.

**What it does to the race.** Four rivals of the same skill, with the same mazes in both cases, from 600 to 1,500 for each map and difficulty. With slaps, items, turbos and slides all on, the median race changes this much against all of them off:

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Porto Marchar, first out | +0.9 % | +1.0 % | +2.3 % |
| Porto Marchar, everybody | +1.0 % | +1.6 % | +2.7 % |
| Redes, first out | +0.1 % | +0.3 % | -1.6 % |
| Redes, everybody | -0.9 % | -1.0 % | -1.0 % |

The limit is 5 %. The first one is out after 62 to 70 seconds, each seat wins from 23 % to 27 % of the races, and the routes, walked by an average player who knows the way, differ by 8.4 % at most. Turbos and slides together favour no route by more than 1.5 points over another. Nobody is hit twice in less than four seconds, and the longest spell without control with a trick in it is 1.9 seconds.

The time without control must not grow by more than 25 %, and in Redes on hard it does: it goes from 0.16 to 0.23 seconds for each minute of race, 38 % more. It is accepted because there is almost none to begin with: what is added is less than a tenth of a second a minute.

Taking one item out of the fair moves the median by less than 3 %. The ink is the one that weighs the most: without it everybody is 2.5 % quicker. One item given at second 20 wins its owner from none to five more races in a hundred; the herbs are the strongest, and the ink gives half of that. The rivals hardly make use of the garlic, because they already keep away from the chaser: it is for people.

### Racing online

The rooms belong to Trebello: `src/net/trebello.ts` looks for `window.trebello.realtime` and, if it is not there, nobody can race online. Nothing else in the game looks for it, so a race alone opens no connection.

Every device plays the whole race. The room only puts the inputs in order, step by step, and tells on which step somebody lost the connection. `Timeline` keeps that record and `Course` plays it: the same record gives the same race everywhere, rivals included. `OnlineRun`, which takes the place of `MatchRun` when the setup has a `link`, draws a `Forecast` instead: a copy of the last confirmed step in which the own inputs count at once and everybody else goes on as they were. Each time the record grows the forecast is made again, and `Easing` hides the difference.

The own sounds are heard when they are foreseen and the rest when they are confirmed; `Heard` keeps any from being heard twice. After half a second without connection a seat stands still, and after eight seconds a machine takes it until its person comes back. Whoever leaves the race has no cut to be noticed by, so their device writes `quit` in the record as one more input, which means nothing to Trebello, and the machine takes the seat from that step on every device and for good. Whoever had already left at the start comes in `gone`, with the race. Every 600 steps whoever leads sends the fingerprint of the race: a device that differs plays the record again once and, if it still differs, warns and takes the result of whoever leads.

`tests/support/fakeRoom.ts` is a room with a clock of its own and a network as bad as wanted, always the same for the same seed.

### Adding a map

1. Write its `MapRules` in `src/sim/maps/<map>.ts` and add it to `RULES_BY_MAP` in `src/sim/maps/index.ts`.
2. Write its `MapLook` in `src/render/maps/<map>/`, with a postcard of 640 by 360, and add it to `LOOKS` in `src/render/maps/index.ts`. The names of its zones go in `src/i18n/bubbles.ts`.

The tests in `tests/maps` study every map in `PLAYABLE_MAPS`, so a new one is measured as soon as it has its rules and its look.

Nothing of the maze may be fixed for a place: not its layout, its exits, its solid blocks or its slopes. All of it comes out of the seed, and every race has a new one, so that knowing a place by heart gives no advantage. What makes a place recognisable is its pieces, its colours and what surrounds the maze. A test draws several mazes of each map and fails if the walls of two are the same or an exit never moves.

`pickMap` in `src/shell/plan.ts` draws the place when the player leaves it to chance, and the race receives it as data, like the seed. The option appears from the second map on.

The names and lines of the seven maps are already in `src/i18n/maps.ts`; an eighth also needs its id in `MAP_IDS`, in `src/sim/types.ts`. The race screen shows the maps with rules, and the strip to choose appears from the second one on. Each map keeps its own best times. A test fails if a map has rules and no look, or the other way round.

### Adding a hazard

Write a file in `src/sim/hazards/mechanics/`, add it to `MECHANICS` in `src/sim/hazards/index.ts`, give each variant to somebody in `KIND_VARIANTS` in `src/sim/cast.ts` and copy the costs that `npm run balance` measures. The generator, the rivals and the tests pick it up; a test fails if it is not listed, never appears in a maze, has no safe moment or its costs are wrong.

## Licenza

[MIT](LICENSE)
