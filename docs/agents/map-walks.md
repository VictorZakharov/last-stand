# Walks picked on the large map

From `src/game/AGENTS.md` and [`village-map.md`](village-map.md): what a click on the large map does. Any spot of it or any
name sends him there by himself, through every door and stair on the way, another level of Highwarden's keep can be looked
at first, and in the close views the view turns to his way. Paths are under `src/` unless they're given whole.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

From the owner: "make him walk when clicked on map rotating naturally towards where he's going, in 1st and 3rd person", "it
should also be possible for multilevel maps to select a level on a map, maybe add arrows up/down for that building", "and
clicking on another level would autowalk there, and traverse floors if needed, without having to hold E manually", "make
sure he can walk from top floor in castle to anywhere outside as well".

- **A spot is a whole destination** (`Destination`, `data/doorWays.ts`: the place, where in its own metres, how high its
  floor is), so a pick says where it is, never how to get there. A sheet's names carry theirs (`SheetName.goes`), and its
  `spotAt(x, z, floor)` answers a click anywhere on it: the village's in `ui/villageSpots.ts` (a cottage gone into is its
  door), the castle's in `data/castleSpots.ts` by the level shown (over the keep that level's floor, or its roof; the walls'
  walk; else the ward). Null where nobody goes, past the walls: the map stays open and the denied knock sounds. It closes
  only as he sets out. A spot under something no floor of its own is on gives the nearest that is: a coned turret stands on
  no roof, and clicked from the roof it sent him down through the keep for the ward under it (`roofSpot`).
- **A drag is no click** (`mapDragged`, `ui/villageMapGestures.ts`), the map lying whole too, where a drag moves nothing: he set
  out for wherever the button was let go.
- **A spot nobody can come to is found out fast.** `standNear` (`world/walkPath.ts`) tries hundreds of spots round it, and
  each on another floor asked again for his way to every stair: those are found once for them all (`toStairs`).
- **The doors between are found, not listed** (`game/journey.ts`). Every village object that's used as `enter` or `leave`
  is a way from one place to another, read from the data as it stands, and `doorsBetween` takes the chain of them with the
  shortest walk: a new house or stair is on the way of itself. What it needs of the data is where each comes out: `comes`
  on a stair or door that doesn't come out at its room's own way in, `back` on a house left into another place. A part of a
  place reached from the rest by doors alone (the keep's roof, from the ward) is a place of its own there (`apart`), and two
  floors joined by an open stair say where it is (`stair`), for a walk's length in a place that isn't built yet.
- **A door stays on its own floor.** An object upstairs must give its height in `VillageObject.floor`. With no height,
  `floorAt` in `game/village.ts` reads the ground at the object's feet on the lower storey (`onStorey(false, …)`).
  Reading it on the hero's current storey put the keep's exit on the musicians' gallery whenever he stood above the
  door. Both a map walk and holding E could then take him straight out into the ward, skipping the great stair.
- **A leg is a walk to a door, used as he comes to it**, as a click on the door itself is: nothing holds E. The next begins as he's
  through. It's dropped by a walking key, the stick, a click elsewhere, or a door that won't open in `OPENS_WITHIN` s of
  nothing happening. A locked door is no way. The map opened on the way drops nothing (`walkOn` in `game/village.ts`): opened to see
  where he was, it stopped him for good, or on the last leg let him walk on with his eyes left behind.
- **The levels** (`ui/mapLevels.ts`): over the keep, the level shown between two arrows, from its roof to its cellars
  (`PlaceSheet.levels`). It opens on his own. One picked is only looked at. A level he has been on is as it was drawn then, furnished,
  kept while he's in the castle (the last alone was, and one looked at again was bare rooms). One he hasn't is painted from
  its plan (`FloorPlanned`), its rooms and walls with nothing in them, as a place is
  built only when it's first gone near and this must fetch none of it, with the levels next to it painted ahead, and dropped
  as the map closes. A level is about 1 MB of the page's memory, five at the most, and only the one shown is on the GPU. The map goes over to it once that's painted, its picture, its names
  and what a click means together; till then the switch alone names it, dimmed (its names came first, over a bare sheet). His mark is faint on a level he isn't on. The switch is one
  element kept from level to level, its name's box as wide as the longest, so an arrow stays under the pointer.
- **The view's turn** (`game/walkView.ts`): on such a walk alone, over the shoulder and through his eyes. It turns to a spot
  2 m along his way (`Player.wayAhead`), past its end to what he goes to use, so a corner is looked round as he comes to it.
  Its speed and how fast that changes are bounded, so it's never flicked. Through his eyes his body faces where he looks,
  so he waits on his eyes: his pace is held (`Player.walkShare`) till his way is within about 30 degrees, where he went off
  sideways or backwards before. The player's own look takes the view back at once and has it till it's been left alone for
  2.2 s, he walking on as he was. Until he has faced his way once on a leg it takes a turn of some 45 degrees: the hand still
  on the mouse from the click counted as a look, and he set off backwards. V's other tilt is no look either. A door's cut to the next place isn't one (`cameraFaced`, `core/renderer.ts`): a door that opens at once faces him
  its way in the frame his next leg begins, and taken for a look he walked sideways from it for a second. From above nothing turns.
- Check with `npm run lab -- mapwalk`: each walk clicked on the open map with nothing held after, from the roof, the
  second floor and the cellars out to the ward and back, and in the village. It reads every frame for how fast the view
  turns, a jerk in it, how long it's off his way and a step sideways, and that he ends where the map said; the player's hand on the mouse, his look, V and M on the way each have a walk. The way between
  doors and what a click means are unit tests, `tools/castle/test/doorWays.test.ts` and `castleSpots.test.ts`
  (`npm run castle:test`). `--film` keeps a frame every other frame off the engine's own canvas (`frameDrawn` in
  `page/clipFrame.ts`): three walks take under two minutes on the lent 4080 laptop, where the browser's picture of the page
  for each frame ran past eight. `--still --film` is the view left as it was, for a before.
- **Check the way out as well as the destination.** The shortcut still reached the right spot. At each room change
  `DoorsTaken` in `tools/lab/page/mapWalkDoors.ts` checks the last position in the old room against the reach and
  floor of a door to the new one. Run `npm run lab -- mapwalk` without `--only` to include both `overDoorToWard`
  and the separate check that holding E on the gallery leaves him inside. Start directly above the door's `stand`
  and check the height and horizontal distance after settling. At the edge of its 1.4 m reach E did nothing even
  with the fault planted. Start tracking doors before the click, since he can be through one on the first frame.
  `npm run lab -- mapwalk --canary` moves `castleKeepOut` up to the gallery after recording its real floor.
  Both checks must catch the shortcut.
- **A click on the ground** (`game/village.ts`): from above, a left click on the ground outside the training yard walks him there (`clickWalks`,
  `goTo`), and held, his walk follows the pointer as it's dragged (`steerByClick`: turned when its ground moves
  `STEER.moved` m, at most every `STEER.every` s, as each turn finds his way again; from play, "it should be
  possible to drag to another location while holding LMB"), the mouse's alone (a tap is left as it was); a press an object, a floor item's name, the tavern's mug or
  a panel took never reaches it, and in the yard the click is the basic attack. It never walked him before: with
  the bag open the click said "Skills are cast in the training yard" (`Player.unarmedPress`, #1041), which the
  left button no longer says (from play: "in village it used to be possible to navigate in top down view using
  left click... lets suppress that message for LMB"). `lab village --only leftClickWalks` (`--canary`:
  `holdClickWalks`).
