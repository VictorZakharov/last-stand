# The Hall's attic and Odo's quest

Read this before changing the hall's ladder, the attic, or Odo's quest there (`questAttic`, #1396). The rules across the
game are the [root AGENTS.md](../../AGENTS.md).

**Why it is as it is.** The quest's first form (PR 1859) had two chests touched and a bell mended by it, and Odo in the
attic with no way there. Victor: "Why Odo appears in the attic suddenly? Why do you need to repair anything? Why would
you even go there?" Kenneth: "Redo everything. Have player acc need to climb ladder... Need to talk to Odo first about a
secret item". So: he asks, he walks, he climbs, and nobody is ever put anywhere in sight.

- `data/ladders.ts`: the one ladder both scenes have, and the hatch. Its numbers are its own (an import of the village's
  would go round in a circle through the places): `lab attic` holds them to `TERRACE.high` and `HALL.wallHigh`.
- `entities/climbPose.ts`: a body on a ladder, any rig with the heroes' joints and hands. A left foot goes with a right
  hand; each limb holds its rung in the world while the body goes by it, and past the last rung the hands take the rails.
  Laid over the finished pose, after `openHands`; `holdsOf` says what each limb holds, for a harness.
- `game/ladderClimb.ts`: `LadderRun` moves one climber (the hero, Odo); `climbLadder` is the hero's. The attic and the
  hall are two scenes: they're swapped as his eyes pass the boards, with the same ladder under the same hands, so nothing
  fades. The attic is readied from the lower rungs (`readyRoom`); if it isn't ready he slows under the hatch.
  - He's held by `seize`, `drift` and `lift`: his place on the floor stays by the ladder's foot.
  - Taking hold blends from where he stands, so he need only come within `NEAR_FOOT` of the foot: a walk stops short of
    its spot by more than the 3 cm first asked, and the climb never began.
  - His merged body is culled at his body's own node, not his place on the floor (`drawnOn` in `heroAsOne.ts`): culled
    at the floor, he went from the view near the top as the ladder's foot left it, all but his hands. `lab attic`
    holds how far the two are apart.
  - From above, the climb's shot asks for the roof to stay open over him till the camera is under it (`Shot.overRoof`):
    a staged shot turns the houses' rule off (`coverRuleNow`), and the roof lay over half the frame.
  - Through his eyes the look is turned to the ladder (`turnBy`), not his body: his body follows the look, and turned
    by itself he stood at its foot for good.
- **The way in and out is held, as a door's is** (`HOLD_TO_USE`): a tap of E does nothing.
- `game/odoWalk.ts` (`OdoAbroad`): Odo out of his shop, a rig of his own; the one at his counter is untouched, as the
  hero is never in both places. `game/odoLead.ts`: his way to the hall, his waits, his word at the ladder, and the climb.
  He's only ever placed while the scene he's placed in isn't shown.
- `game/atticQuest.ts`: the steps (`ATTIC`) and what the hatch says before it's opened. The step alone is saved: whatever
  interrupts it, he's found at the step again.
- `game/atticSearch.ts`: the search (#1859's review: "you touch 2 chests and somehow it's repaired. Why?"). Each thing
  leads to the next in sight: the shutters let in the light, the light finds a boy's chalk, the chalk leads to a
  wardrobe, and pushing it aside opens the den behind (`world/atticDen.ts`). An object that isn't its turn yet is `away`.
- `game/hornScene.ts`: the scene at the chest: the cloth lifted, the memory (`game/hornFilm.ts`, its shots in
  `data/hornFilm.ts`, its set `world/memory/`, a room of its own, `oldWall`), the horn blown, the horn over the gate. The
  step is kept only at its end, so one left halfway is begun again at the chest. E held does all it does, at once.
- The horn over the gate (`data/places/gatehorn.ts`, `world/places/gatehorn.ts`) hangs once this player's hero has
  finished, sounds far off as he comes home by a portal (`soundsHome`), and by its cord. **Co-op:** the quest is each
  player's own; a partner sees neither Odo out of his shop nor another's horn.
- `world/atticRoof.ts`, `atticWindow.ts`, `atticThings.ts`: the shell, the round window, the belongings. The room may be
  built in a worker, so what moves in it is found **by name** on the page (`world/atticMoves.ts`): a table of parts kept
  by the builder doesn't come back with the room.
- **The camera over his shoulder is let down under the roof** (`Room.under`, `world/roomLives/attic.ts`), and keeps its
  distance. A ceiling that draws it in, as the lofts have (`cameraCeiling`), either let it up among the boards by an
  eave, which cut the head off whoever stood past him, or stood it in his hair by the hatch.
- **The light let in is spread down the room** (`BOUNCES` in its data), from over the roof and under the boards: from the
  window alone it burned whoever threw the shutters open white and left the den black, and from lights hung under the
  ridge each burned a spot on the boards over it. It's the sun's by day and the moon's by night (`atticMoves.ts`).
- **One Odo at a time** (`guiding`, `chess/villagers.ts`): he also fetches his swords from the forge (`game/swordPickup.ts`),
  a figure of its own. While he leads he can't be off to it, a partner's game told as it is of a game of chess (`forge?`
  `plays`), and while he's off to it he doesn't come out to lead: the ladder's hatch says so. A hero who takes the quest up
  and leaves it keeps the forge's crate waiting. `lab attic --parts broken` holds it (`atticOneOdo.ts`).
- **Odo speaks at the ladder once the hero is in at the hall's door**, in a shot of its own (`WORD`, `game/odoLead.ts`):
  over the hero's shoulder the hall's front wall stood between, and from the porch the corner was dark against the day.
  A light of the pool stands by the ladder while he does (`GLOW`), and fades as the camera glides back.
- **Up through the hatch, he's out of the hall** (`updateLead`): his climb done, he stood on the hall's floor for a
  moment, under the hero still on the ladder. Only the film showed it; `--parts lead` counts such frames now.
- **From the top view the attic's staged shots have its roof** (`updateRooms` in `game/rooms.ts`): cut away for the view
  from above, it left Odo blowing the horn under a black sky.
- **A staged camera is put with no glide** (`SceneCamera.put`, `glide: Infinity`): the hero placed under it updates the
  camera with no time passed, and infinity times none lost it for good (`onStage` in `core/renderer.ts`).
- Ten point lights, two casting, as any place (`arena.ts`): most of them here are unlit.

What holds it: `npm run lab -- attic` (`--parts climb`: each hand and foot on its rung, no jump as the scenes change;
`--parts lead`: Odo from his door to the attic, never faster than a man; `--parts search`: the search and the whole
scene, played to the gate; `--parts broken`: each held moment cut short by a run, a reload, another hero; `--canary`
breaks each; `--touch --screen 844x390@2`: as on a phone; `--film`: with its sound, `out/attic/film.mp4`),
`npm run lab -- coop --scenarios attic` (a partner's climb on the host's screen) and
`npm run lab -- perf --village --attic` (its frame, the attic's and the film's costly shots).
