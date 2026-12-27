# `cast`

The rest of the commands are in [`COMMANDS.md`](../COMMANDS.md).

After a light-budget failure, the lab also plays the same approach without pressing the skill.
It reads each failed measure on the cast's worst frame, in the same cell for a local peak.
This shows when daylight or an approaching foe also crosses the limit (#214). Foes can react
differently to a cast, so the two readings are a comparison only. All failures still count.
The glare canary must also put the uncast scene over budget.

- `cast <skill>`: a skill cast as the player casts it, its effect seen frame by frame (`page/cast.ts`; the skill
  named by its key, its behaviour or its name, `--class` for whose; `--gear` and `--weapon` what he holds). The hero
  stands in each biome and view
  (`--biomes`, `--views`, `--facing` in degrees, `--at x,z`: off the dais by default; `--at 0,0` its middle) with the biome's commonest foes coming at him from 13 m ahead
  (`--foes`, 4 by default), and the key is pressed over an aim 8 m ahead: held for a held skill, drawn to full for a
  drawn shot, held 3 s for a channel. Every frame from the press until the effect is over is drawn as the game draws
  it and read back from the canvas (`page/screenCells.ts`: as stored, 0 to 255, and as light by sixteenths of the
  frame). Its light is held to the budget taken from the owner's screenshots: the frame's mean raised by 50 at most
  over the scene before the press, a sixteenth of it 150 at most and 5% of it bright (200 or more) at most, those two
  not judged where the scene alone is past them. The flashes are counted as WCAG counts a general flash
  (`page/flashes.ts`: a pair of opposing changes of a tenth of white in a sixteenth's light, the darker under 0.8),
  three in any second a problem; the changes the worst cell's worst second counted are listed, each the light it
  reached and when (its light every third frame was listed: a hand swung through the cell in a frame or two read as a
  steady fade, and what was counted could not be told). A cell with two or more flashes in a second has them
  shared out among what's in the scene (`page/flashSources.ts`, from play: "our lab should be able to tell what
  flashes exactly... for every skill, every env prop"): the cast is played again from its set-up, and at each
  counted change's two frames (the one it came from, the cell's darkest or brightest since the change before, and
  the one it reached) the frame is drawn again with each thing taken out in turn, and the light the cell loses
  without it is that thing's. A thing is whatever the scene holds under one name (an effect's mesh, a pool of
  particles, a crowd, a biome's prop: name a mesh an effect adds, or it reads `unnamed Mesh (its shape, its
  material)`, and by its material alone Glacial Nova's ground flash, rings and frost were one thing), and
  each lit light alone, put out by its intensity (a light hidden changes the lights every material is compiled
  for; a group holding one is opened into its parts). Each change is a line: how much of it each thing lit, the
  most first, and `the rest`, what none accounts for (the grade's adaptation, the exposure, one thing covering
  another). It says where the replay's light wasn't the cast's (0.03 of white apart): what it names lit another
  frame then. Read it with these in mind: a thing's share is also what it hid or showed of another (a foe before a
  beam); a light that leaves a cell for its neighbour and comes back is a thing that moved, so look at what moved it
  before the effect's own light (Void Lance's third person, #482: the lance's light left a cell for the one under
  it within a frame, 4 flashes a second, three fixes to the effect changing nothing; pictures of the two frames of
  a change showed the whole lance swung, the hero's aim wheeling to a foe beside him under the crosshair, `lab
  nearaim`); and scenarios run one after another on a page may differ from the same one run alone (the crypt's
  third person counted 4 flashes after `top` and 1 alone, three times in three, by the same aim). A frame past the
  light budget is taken apart so too (`page/budgetSources.ts`): the cast is played again to the frame worst on each
  measure it failed, and the measure is read there (at that sixteenth, for the brightest) with each thing taken out
  in turn, then with everything the cast brought into the scene taken out together (what wasn't there before the
  press), and before the press. A line lists the five things whose taking out lowered it most, each its reading
  without it and the drop: `its brightest sixteenth 163; without ground flash 129 (-35); shockwave (2) 146 (-18);
  frost decal 150 (-14); ...; without the cast's 11 things together 31 (-133); before the press 31`. Light adds up
  and the grade compresses it, so the drops don't add up to the whole: a thing's own drop is what it holds up alone,
  and two together may take more than both alone (by hand, Glacial Nova's ground flash took it to 140, both rings to
  153, the two together to 118). It says where the replay's reading was 5% off the cast's (Starfall's crystals land
  at random). It also lists the frame's mean
  every tenth of a second through the cast, and the blinks, listed and not judged (`page/blinks.ts`: a patch of a
  64 by 36 grid brightening by 20 or more over the frame before and back within 3 frames, an effect's own crackle
  among them; a broken prop's rubble piece drawn full size at the world's middle for a frame, beside a hero on the
  dais, was one). `--what s,x,y` says what the eye's ray meets at that moment and point of the screen (% across and
  down), nearest first (`page/whatIsAt.ts`): the runs give the same frames, so a blink one finds, the next can look
  into. It casts through each camera that drew the frame, on the layers it draws: through the eyes, the arms' own
  first, as it draws over the world's. Cast on every layer from the world's camera, it listed the hero's hidden hair at
  the eyes and missed the arms, drawn through a narrower view. The world's ray meets the foes too, by their own
  meshes, on the layer no camera draws, where their crowd draws them (the camera stood inside a husk Bull Rush threw
  ahead of it, and the ray met only the walls past it); and it says what the hero was doing then: his cast and how
  far through it, his channel, a dash, a stagger, a fall, his life. Shaders compiled after loading, and nothing cast,
  are problems too. The
  props a cast broke stand again before the next. `--times` (0.4,1.5,3 by default) are the moments pictured, the
  screen as the player sees it with the HUD, into `out/cast/<skill>`; `--canary` strobes the exposure in the first
  biome and view (5 a second), which the flashes must catch, and what lit them must leave to the rest; then plays
  that scenario again with a white ball before the camera, at the middle of a sixteenth (`lab canary: glare`),
  which the budget's breakdown must name first of what lit the brightest sixteenth (in the strobe's run its light
  was given the strobe's change, so each has a run of its own). `--gear` holds the weapons a style's way, and without
  it each skill is held the way its data says it needs (`gearFor`: its school's staff, empty hands for the fists',
  a shield, a two-hander for Thunder Crescent, two blades for Twin Fangs; else as rolled); a skill the hero knows
  but hasn't on a key is bound to its own first. Several skills go by commas (`cast pounce,wrath --class
  warrior`), each in every biome and view: every class's skills in three commands.
- **A skill that needs something to cast at** (`InstantSkill.canCast`) is pressed once the game itself would cast
  it at its own aim (`input.ground`: the crosshair's in the close views, not the lab's aim ahead), judged after a
  frame with the aim 8 m ahead. Ready at once, the foe that aim found is followed (`foeAimedAt`: under the
  crosshair or within 2.5 m of its point, and at least 3 m off him, `FOE_LEAST`), the crosshair turned onto it and
  the skill judged again; not ready, the aim and the close views' crosshair are kept on the nearest foe at least
  3 m off until it is. Either way they stay on that foe through the press. With a fixed aim 8 m ahead, Pounce's
  foes walked up to him and stood at 1 m, 7 m short of it, and it never leapt; ready by the lab's aim, it was
  pressed over the shoulder with the crosshair on no foe; at a foe at arm's length the crosshair passed beside its
  body; ready by a thornling walking past the crosshair's point, it was pressed with it gone. A press the game
  refused says why (`Player.refused`: its cooldown, energy or target), where he, the game's aim and every foe
  were; a wait that never ends says where every foe was. `--frenzy n` gives the warrior that many stacks as he
  presses (Wrath spends them and casts nothing with none).
- **Each scenario takes down what the last one's cast left** (`clearEffects`) and stands the props it broke again:
  a Hedgeward's wall stood where the next scenario's would rise, and in the close views nothing was cast.
