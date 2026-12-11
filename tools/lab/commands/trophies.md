# `lab trophies`

The default check inspects every trophy place with empty and completed records and pictures the hall in both
states. Its canary shows an unearned trophy and moves a different trophy off its place.

**Plaques** (`page/trophyLabels.ts`): with no boss beaten no place has a plaque; with every boss beaten each beaten
boss's place has its plaque in the scene and shown, reading the boss's short name (`TrophyDef.plaque`). A plaque
merged into its wall's mesh is in no scene and counts as none: the wall's own merge once took every plaque, and a
check that read the detached mesh passed. Each kind's first plaque is pictured close up. The canary hides the
Cantor's plaque, which must be found as a beaten trophy with no label.

**Cards** (`src/ui/trophyCard.ts`): from above at each kind's stand, the first beaten trophy of the kind a player can
point at on the screen (a point on it that nothing of the page covers: on a phone's screen the touch buttons lie
over the cabinet's top shelf, and its low shelf is off the screen) is hovered by the mouse (the frames' aim put on
it, as the lab's frames put the mouse over their aim, `Lab.pointAt`) and then tapped by a finger (a first tap on
the move stick's pad puts the game in touch mode, and puts the card away after). Each must open its card naming the
boss (the card's title alone: its foot names the trophy, which holds the boss's name too), within the window, the
tap's pinned; the mouse moved off puts the hover's away. Each is pictured as the player sees it. The canary renames
the boss under the card, which must be found on hover and on tap. Hollis's circlet with the hunt done is hovered and
tapped the same way from the cabinet's stand: its card naming the circlet, its blessing as its stats. Run it at a phone's screen too
(`--screen 844x390@3`).

**Card texts** (`cardTextsRead` in `page/trophyLabels.ts`): every trophy's card, as `trophyCardOf` builds it, names its own foe: marked for its boss, titled by its name (a pair's: the pair's), its foot its trophy's, its description its own note's words (or the trophy's own `card`), and a pair's words naming both of the pair. The Ossuary Twins' card read Slab's note alone ("Slab, the broad one..."); its trophy now has a `card` of the pair's. Its canary reads the first trophy's card as the second's.

**Live trophies** (`page/trophyLives.ts`): with every boss beaten, the Stag of Ash's flames' points must move over 90
frames and embers, smoke or ash must be alive near it, and the Rootmother's heart must beat (its scale moving); each
is pictured as a strip of four frames. The canary holds both trophies hidden through those frames, so their lives
stand still, which must be found.

`npm run lab -- trophies --earned` spawns the Colossus in a solo Crypt run, waits for it to become targetable
and deals a lethal hit. It leaves through the pause menu, loads the saved profile and opens the house of records.
The saved kill must count once. A ray through the Colossus display must hit the trophy, and the other trophies
must stay hidden. `--earned --canary` removes that kill from the loaded in-memory record before opening the room.
The ray must then meet the empty mount.
