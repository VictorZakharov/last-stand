# The village's map: its sheet, its fold, and the hero's hold on it

The M map of the village (`src/ui/villageMap.ts`): what it's painted with, how it unfolds as a real sheet, and how
the hero holds it through his eyes. Read this before changing `villageMapArt.ts`, `villageMapPaper.ts`,
`villageMapFold.ts`, `villageMapLeaves.ts`, `entities/heldMap.ts` or `entities/models/sheetHold.ts`. How the names are
laid clear of each other, the walk with it open and its flat sheet drawn by the kit are `src/ui/AGENTS.md`'s.

## The sheet

- **Painted as the minimap is** (`villageMapArt.ts`): the village's ground, roads, roofs and trees drawn close up
  with the minimap's own painters, a border, a compass rose in the upper left corner and a scale at the lower edge's
  middle. The rose and the scale stood in the lower corners first, under the thumbs once the hero held it: they
  moved, the thumbs didn't (a thumb brought nearer the corner hung half off the edge on a slim hand).
- **Creased where it's folded** (`villageMapPaper.ts`): four leaves across and once in half, the creases worn and a
  little lighter one side than the other, the parchment's edge torn.
- **Cut into eight panels' pictures** (`drawSheet` in `villageMap.ts`), drawn once a size, handed to the real sheet
  as it's taken out and let go of as it's put away (`takePictures`, `dropPictures`): on the GPU only while it
  shows. At 1920 by 1080 the eight are about 5 MB there together (the sheet's own pixels, four bytes each: some
  1240 by 1000), about as much on a phone held sideways (its screen's pixels are no more), and about 20 MB on a 4K
  screen. Held in his hands it costs no time a frame that a lab step shows (6.2 ms open, 6.1 to 6.3 shut).
- **Out of his hands the map is two things, and the flat one follows the real one's fold every frame**: the real
  sheet before the camera, which unfolds and folds away (`villageMapLeaves.ts`), and the flat one the kit draws in
  its place once it has settled (`villageMapSheet.ts`: `.vm-panels`, the paper under it and Close), shown by the
  shares the game writes on the map's root each frame (`--vm-flat`, `--vm-open`). A write to the root's own style
  wakes the root alone in the kit's tree, so the parts under it that read those shares say they run on the clock
  while the map is on its way (`whileOnItsWay`, `runsOnTheClock`). Followed only as a class of the root's changed,
  the flat sheet stayed drawn whole over the real one folding away under it, and went in an instant as the map was
  put away (a player's report, then the owner's from above with M pressed again and again: "eventually it will
  draw a map underneath a map", "it will show a map above until the map below it folds, then it hides the map
  above in an instant"). Any part of a sheet whose look reads a value its root is written each frame must say so
  the same way (`src/ui/AGENTS.md`, the bank's reveal).
- **A panel draws nothing in its clear margin** (`PAPER_CUT`, an `alphaTest` of 0.04 on the paper's blended
  material): blended alone, the clear margin round the paper's ragged edge still wrote its depth, 0.7 m before
  the camera, and what reads the scene's depth took the world seen through it for the sheet. Over the shoulder,
  where the far wood is blurred and veiled by the air, a frame of it stood sharp and dark round the paper as it
  unfolded (23 to 37% of the rim's points; from above, the ground near and the air thin, 0.3%).

## The fold (`villageMapFold.ts`, pure; `tools/lab/test/villageMapFold.test.mjs`)

- **It takes 1 s, before the eyes and in his hands** (`FOLD_TIME`, `HELD_TIME` in `villageMap.ts`; 1.5 and 2.1
  till the owner asked: "map should unfold 1.5x faster").
- **Nothing moves that a hand or gravity doesn't move.** Before the eyes the sheet is folded with its lower half up
  behind its upper half (the fold across its hinge), then across into leaves: what shows folded is the map's upper
  half, and the half behind opens by dropping. It was the upper half folded down behind the lower and thrown up
  over its top, in his hands too, which the owner turned down: "if he's holding with both hands, there is no way
  map will unfold up by itself". In his hands the fold across is open from the start: nothing drops there.
- **Before the eyes** (from above, over the shoulder): a packet a leaf wide and half the sheet tall comes up leant
  back, the half behind it drops open (from edge on behind the fold across to hanging flat), its leaves are drawn
  out one after another, each from edge on to flat, and it settles into the flat sheet's place, where the kit's
  takes over (`settled`); what shows stays centred as the half drops (`raised`, the drop's cosine). From play, of
  the first version, a flat picture wiped open: "map unfolds flat... so it doesn't give a 3D feeling".
- **In his hands** (through his eyes, `heldAt`): his hands go down for it (`HANDS.stow`); it comes up between
  them a closed concertina the whole sheet tall, every leaf turned `CLOSED` rad one way and the other (1.15: at
  1.3 the hands stood edge on beside the packet, "a booklet clapped between two flat hands", a fighter's "swollen
  slabs"; at 1.0 over half the sheet's width showed, "already a half-open W"), leant back `HELD_LEAN` rad (0.55: a
  map looked down at as it comes up); and they draw it apart as it comes, every fold opening at once, the sheet
  coming upright as it flattens. It's one pull (`HANDS.apart` begins before `HANDS.lift` ends, eased gently):
  drawn apart only once it was up, it stood a frozen W and then snapped flat, "two canned phases (lift, then
  open)". `flap` is 0 and `raised` 1 throughout (the test holds both, and that no twentieth of the way opens a
  sixth of the fold). A concertina is the one fold both ends of which a hand can hold from first to last: its two
  free ends part as it opens, so nothing swings out unheld.
- **A half let drop in his hands was built and taken out** (7ef4029f1: the sheet's lower half folded flat up
  against its back, the top tipped away once it was drawn apart, the half falling as a damped pendulum). A hand
  on a sheet's side is some 20 cm from its heel to its fingertips, and a fighter's sheet is 27 cm tall: his hands
  couldn't hold the upper half alone (his arms are at 95% of their reach with his wrists at his eyes' height, the
  upper half is above that), so the half fell through the heel and little finger of each hand, on every hero (a
  review: "reads as a talon"). Leaning the hands further in bent his wrists past what their wrappings take; the
  palm outside the edge put the thumb out of reach; a half folded to the front fell onto his thumbs. A sheet a
  hand can't get out of the way of can't drop.
- **A panel's bare back ends inside its face's torn margin** (`BACK_IN` in `villageMapLeaves.ts`): a plain
  rectangle the face's size, the half folded behind showed round the torn edge of the leaf before it, the outline
  cut clean till the half opened and torn after (a review's "the paper becomes a different object").
- **A panel's picture is read clamped at its edges** (its wraps `ClampToEdgeWrapping`, the API's default, which the
  engine now honours: `TUNE.edgesClamped`, Bulwark's clamped samplers chosen by a material's flag 1024). The engine
  read every map repeated, so a panel's clear rim at its outer edge was blended with its picture's far edge, the
  paper at the fold: a thin grey-white line along the top of the unfolding sheet from above, there while a panel
  was small on the screen (its smaller mip levels mixing more of the far edge) and gone as it grew (from play:
  "thin grey/white line at the top, in top down view", "it appears briefly, then disappears"). Any map left at the
  default wraps reads clamped now, as three read it; `lab tour --ab` showed which stands that moved.
- Closed, it's held nearer the eyes and lower than the open sheet (`HELD` in `villageMapLeaves.ts`): a packet held
  close, the sheet at arm's length. Where the open sheet lies, between his hands and before his chest, a fighter's
  arms fell short of it. Nearer by 0.1 m the fighter's heavy hands filled the screen ("swollen mitts"): 0.06.
- **Open in his hands it keeps a little of its folds' shade** (`SHADE.rest`, `SHADE.lower`): every other leaf a
  little darker, the lower half a little more, the sheet itself flat so the names drawn over the screen stay on
  their places (a leaf left turned 0.07 rad moved its far crease's names some 9 px). Without it: "flat as a board".
- **On a screen too narrow for two hands it's not taken in hand** (`mapHoldable`, `HELD_LEAST` in `heldMap.ts`;
  `mapFitsHands`): on a phone held upright the sheet is under 0.3 m across at arm's length, his hands stood before
  it and his arms at full stretch. There it opens before his eyes, as in the other views.

## The hold (`entities/heldMap.ts`, `entities/models/sheetHold.ts`)

- **His own arms and hands**: both arms solved to the sheet (`solveArm`, `armIK.ts`), each hand on the side of its
  own end leaf at the sheet's middle, a little under the fold across (`HOLD.up`, found by `leafPoint`), turned
  with its leaf (`Hold.turn`) and leant back with it (`Hold.tip`): palm to the leaf's back, fingers in over it
  (`layFlat`), the side edge in the web of the hand, the thumb round it and flat on the paper's face
  (`holdSheet`), the heel of the hand and the wrist out beside the sheet: the thumb's root 9% of a leaf out past
  the sheet's end closed (about 10 mm) and 22% open (`HOLD.in` -0.09 and -0.22 at first, slid in to 0 and -0.04
  since: below), and the thumb laid 0.3 across
  towards the fingers (`HOLD.splay` -0.3). Open at 9% every knuckle stood 2 cm or more behind the paper, and
  through the eyes each hand was a thumb on a stub (from the owner: "mage's hands dont look like hands at all");
  at 22% the index's side rises up the sheet's edge beside the thumb's web. Folded, the palms are turned in towards
  each other with the concertina between them; open, they face the eyes. At the middle his wrists are under his
  eyes, his thumbs clear of the compass and of the names beside them (on the upper half, as the drop had them, a
  fighter's thumbs lay over the compass and his fingertips over the top edge).
- **His elbows stay down and out beside the sheet** (`HOLD.swivel`, how far round the line from shoulder to wrist
  each elbow would rather be, out from straight under it as his eyes see it; `HOLD.keep`, what that's worth in the
  arm's choice of elbow; and `HOLD.eased`, how far the palm's slant on the sheet may be eased while its leaf is
  turned). Worth the arm solve's own 8 throughout, the mage's and the ranger's elbows rose in before the chest as
  their hands turned with the leaves, and for some nine frames of the unfolding both forearms lay across the
  frame's foot over the sheet's lower third, then jumped back out in one (from the owner: "ensure no slop like
  this, just for few frames but annoying"). Weights didn't cure it (40 then 100, keyed to the way open or to how
  far the leaves are apart, 200, 400: an elbow seen 22 cm inside its wrist for a dozen frames and 50 cm back out in
  one, or a wrist bent 63 degrees to its side; from the owner, of his gloved hand with its forearm along the
  screen's foot: "can you see this ? lol"), and trying weights one after another was the wrong way to look (from
  the owner: "use comp sci methods and engineering, no brute force"). An arm whose hand is placed and turned has
  one freedom left, its elbow's place on a circle round the line from shoulder to wrist, so the places on it
  within the arm's ranges were mapped frame by frame (`lab ui --states villageMapElbows`,
  `tools/lab/page/uiVillageMapSwivel.ts`): with each palm slanted on the sheet as it is once the sheet lies flat
  (`HOLD.roll`), they parted in two as the leaves were drawn apart, in under the sheet alone while the leaves were
  turned, out beside it alone after, with no place both had. No choice of elbow crosses that without a jump: the
  hand's turn was the fault. A hand holding a sheet by its edge is free to turn about its fingers' way (the sheet
  slants in it), so while its leaf is turned the palm's slant is anywhere from `HOLD.roll` back to flat on the
  leaf, chosen by the arm's solve with the elbow (its `roll` about the fingers' way through the held edge), and the
  room out beside the sheet is there from the hold's first frame to its last, 45 to 60 degrees round. The elbow's
  own place is an angle on that circle now (55 degrees): as a way in the eyes' space it came out 24 degrees round
  with his hands low and 67 with them apart, in and out of the room. Each frame is solved afresh: a solve that
  remembers its last elbow looks round it alone while the ranges hold there. Now no elbow is seen inside its wrist
  (13 cm out at the least), none jumps (1 cm), and no wrist or forearm passes its range, on each hero bare and
  gloved. The wrist's bend weighs nothing in the elbow's choice (`HOLD.wristW`, gone): weighed, it hung the mage's
  and the ranger's elbows under their hands as the packet came up, then swung them 46 degrees out in four frames
  as it was stood up (a fresh reviewer's "reads as a pop"). Before changing the hold, read the map's lines: a fault is a run of dots that ends
  with no other beside it. `lab ui --states villageMapSwap` still reads his arms over the sheet every frame
  (`uiMapArmsSeen.ts`).
- **Each palm is turned half a radian from his eyes towards the sheet's middle** (`HOLD.roll` 0.5, about the
  hand's length; the sheet's slant in the hand handed to `holdSheet` and `layFlat`, so the thumb lies on the
  slanted face and the fingers' pads on its back), as a hand holding a sheet up to read faces it partly. Square to
  his eyes, the sheet flat along the palm, each forearm was turned 103 to 109 degrees over (90 is as far as a
  forearm turns, `ROM`), the wrist at two of its stops at once, and the mage's inked skin was wrung at the wrist,
  his wrist band skewed (from the owner: "you dont see warped forearms or what ?"; the reads said so and were
  taken for a note). Now -91 to 71 on every hero. Moving his elbows (the arm's pole) changed nothing; turned the
  other way, 129. The wrist's bend weighs nothing in the elbow's choice (it was `HOLD.wristW` 1, from when the
  palm's slant was held and a wrist bent 84 to 97 degrees mid-unfold): the ranges bound it, and weighed it hung
  the elbows under the hands for the hold's first frames, then swung them out (the elbows' note above).
  `lab ui --states villageMapHeld` reads each forearm's turn and the wrist's two bends against `ROM` every frame
  his hands are on the sheet (`uiVillageMapTurns.ts`), and pictures each hand from seven sides round it (`hand
  around`); its canary is the palm square to the eyes.
- **The hands are all but upright closed and lean in 0.7 open** (`HOLD.lean`): leant in 0.5 closed, a fighter's
  wrists were bent to the little finger's side and his wrappings wrung into teeth at the cuff (a review:
  "shredded"); at 0.2 one notch is left each side, the strip's own turn through the thumb's web. Open at 0.9 his
  thumbs lay over the names nearest them.
- **The thumbs come up as the sheet opens** (`HOLD.splay` in `heldMap.ts`). The plain hand pinches across the
  folded packet at −0.3 rad, relaxing to −0.06 as the fingers lean in behind the paper. Held across it throughout,
  each thumb pointed along the fold. At 1280×720 the mage and ranger cover 1.0% of the frame over the open sheet
  (from 1.5%), their thumb tips still 9 mm in front of the paper (`villageMapHeld` and `villageMapSwap`). A longer
  thumb (`HandBuild.reach` above 1) keeps the original pinch. Relaxed, the warrior's grip moved too far up the
  margin, with his arms over 4.0% of the frame as the packet rose against 2.0% once open.
- **A fighter's sheet stands nearer** (`AHEAD`, 0.30 to 0.335 m from his eyes; at 0.35 his left arm locked straight, 4 mm short of its hold): his arms' lens is narrower, so a
  sheet as wide stood 43 cm off, and his shoulders are 40 cm under his eyes (a mage's 32): with his hands at the
  height of his eyes his straight arms fell 2% short of it, his open hands before the map. At 35 cm he was
  stretched 94 to 96% there, on a sheet 34 cm wide, and is 87 to 89% with his hands at its middle; the mage's and
  the ranger's is 46 cm wide at 30 cm, their arms at 58 to 61%.
- **The sheet lies `GRIP.over` of his stoutest finger's half-thickness before the palm** (2.2): at 1.15 a
  ranger's glove and a fighter's wrist wrappings stood through the paper along its lower edge, and at 1.8, the
  palm turned to the sheet, a fighter's fingertips showed on the map's face by its top corners (the check reads
  the fingers' joints, 9 mm behind it, not their skin). The fingers are out of sight behind the paper, so only
  the thumb's reach pays for the gap.
- **Its edge lies `GRIP.end` up the hand from the wrist** (0.074 of the hand's size), in the web above the
  thumb's root: lower in the hand (0.047, 0.062), the paper's corner cut through the heel of the hand and a
  glove's cuff, shards of them before the paper beside each thumb. `GRIP` is `SHEET_GRIP` in `sheetHold.ts`,
  where the fighter's wrap reads it too.
- **The heel of each hand stands beside the sheet, never behind it** (`lab ui --states villageMapHeld` reads the
  wrist and the thumb's root against the paper, each frame, and its second canary is the old hold): held 0.3 of a
  leaf in from the ends (35 mm on a mage's sheet), the hand was behind the paper from heel to fingertip and the
  sheet's plane cut through it, 6 to 10 mm short of the thumb's root. Through the eyes the paper's edge sliced the
  heel and the thumb off the fingers: a mage's bare hand read as "a two-pronged claw on a pink stump", a ranger's
  glove as ragged ends and spikes, a fighter's wrappings as teeth. 20 mm in, a slim hand's thumb lay on the
  sheet's border alone ("token... hovering beside the paper"); out past the end, the thumb comes round the edge.
  Out past it by 0.09 to 0.22 of a leaf, each hand held the sheet's very edge, the thumb on the margin (from the
  owner: "can you slide the map further into hands"): at 0 to 0.04 (`HOLD.in`) the edge lies deep in the web,
  the thumbs over the paper, the heels still beside it on every hero. The canary's old hold is planted further
  in (0.45): at a third the warrior's read through nothing once the default came in to the edge.
- **The fighter's wrappings are laid over the hand as it holds the sheet** (`sheetHeld` among `fighterWrap`'s
  poses in `warrior.ts`): laid over his fists and open hand alone, the strip's turn at the thumb's web stood
  in teeth over the hand bent back round the paper's edge.
- **The glove's thumb is skinned to the thumb alone where it stands off the palm** (`thumbApart`, `thumbsOwnSay`
  in `handShape.ts`): the bare thumb laid across the paper pulls away from the palm, and the glove's rim there,
  weighted to the palm's bones too, tore into spikes and a pale chip of skin between them.
- **The right hand differs from the left** (`UNEVEN`: 3 cm lower, leant in 0.1 rad less, its thumb 0.1 rad less
  out): upright and alike they read "stiff, vertical, mirror-identical", and with a quarter of that between them
  still "exact mirror images". Lower, the right thumb lies under the name of the portal to the Crypt, which a
  fighter's touched from the side at the left's height.
- **The mage's hands aren't lit while they hold it** (`st.over` in `models/mage.ts`): no spell is near, and lit
  alike, two green outlines framed the sheet through his eyes, the loudest thing on the screen by day (from play,
  "mage hands are the worst"). The staff's light is off while it's away (`handsEmptied`, `player.ts`). The
  engine's kit look never sent a rim that changed after its material's first draw (`looks/kit.ts` `moved` didn't
  watch it): his staff hand stayed dark beside a green one, and through his eyes his free hand's rim never breathed.
- **Why the heroes' hands read as they do holding it** (from play: "ranger hands are the best.... warrior 2nd
  place, and mage hands are the worst"): the ranger's wrist is covered from the glove to the bracer by a leather
  cuff that rolls along the forearm (`forearmRolled` and `bareRings`), in one dark textured leather that matches his
  sleeve, and nothing on his hands glows. The warrior's wrap stood off his palm where the thumb spreads for the
  sheet, with nothing under it: the world was seen between the strip and the palm ("its seeing through sleeve...
  biggest issue"). Now his forearm lies under the wrap (`wrapUnder.ts`). Giving that forearm a leather material
  left the same triangles of skin visible at both wrists in frame 54 of `villageMapHeld`. Lips close each edge of the strip
  down onto it over the hand and its first turn (`WRAP_LIP` in `shapes.ts`). The strip drew its outside alone,
  and through his eyes the loop round his hand is seen end on from the knuckles' side: the world showed through
  it, grass in an open box beside the thumb (a review's words); the strip has an inside there now. The mage's hands
  glowed green, and his
  bracer is rigid on the forearm: with the wrist bent round the paper, the inked skin between the bracer and his
  glove showed as a torn strip. His gloves now have the ranger's cuff (in the gloves' leather, with the hands item).
  Bare-handed, his hands are turned 160 to 190 degrees on his forearms as he holds the sheet (the palms towards
  his face), and his forearm took that turn as the ranger's cuff once did, within 6 cm of the wrist (`wristBent`): a
  third of it where the hand's skin is cut off flat (`WRIST_TOP`), so the hand's rim stood out of a forearm wrung
  half round, and the tube had no ring between the wrist and 7 cm up to follow it (from play: "do you see that
  mage's hands are twisted and disconnected from forearm or not ?"). A bare forearm now rolls along its length as
  a forearm's two bones turn round each other, over 15 cm, and bends at the wrist over its last 3 cm, both whole by
  the hand's rim (`forearmRolled`, its own chain of ten joints, `Wrist.bare` in `wrist.ts`), its tube ringed
  along the turn (`bareRings`): the skin at the rim lies 2.7 mm at most from the hand, from 9.7 (the turn alone,
  its tube ringed as before) and 57 with each joint a third turned, the old chain's share there.
- **The thumb is rolled onto its pad by its root and middle bones, its nail towards his eyes** (`THUMB` in
  `sheetHold.ts`: `rootRoll` 0.4, `tipRoll` 0.1, the middle bone the rest, no cap). Taken at the last joint
  alone (`tipRoll` 1, round 6), that joint, a hinge, was turned 111 degrees about its own bone, a thumb no
  body can make (the check holds it to 20, `THUMB_TWIST_MOST`; 8 now; its canary is round 6's split). Taken
  0.8 at the root, the skin of the thumb's ball folded through itself by the wrist, a pale crescent from
  above. The whole turn was about 1.9 rad with the palm square to the eyes. Taken by the thumb's first two bones, the web
  between thumb and index folded through itself, dark jagged slivers at each thumb's root on every hero (from play:
  "mage hand terrible"); capped at 0.7 to keep the web whole, each thumb lay on its side, its nail 84 to 90 degrees
  off his eye, and through the eyes the thumbs were sausages with no nail (from the owner: "hands need nails
  pointing in the proper direction, this is the biggest fail now"). Taken at the last joint alone, the web isn't
  wrung and each nail is 12 to 29 degrees off his eye (`lab ui --states villageMapHeld` reads it from each thumb's
  last bone, at most 50 open; its canary is the 0.7 cap). The nails were tinted for hands seen side on: a plain
  hand's was 0.14 of the way to the nail bed's pink and as rough as the skin, the mage's skin's own colour through
  his eyes, so it's 0.3 now (`NAIL_PINK`, smoother); a fighter's was 0.6 of the way, a pale lilac plate stuck on
  each thumb once it faced him, so it's 0.15 (`NAIL_PINK_NEAR`). Every open hand's nail was a square plate of one
  colour ending at 0.8 of the tip's bone, a bulb of skin past it: turned to him it read as a decal (a review). It
  has a cuticle's arc at its root, a rounded free edge at 0.86, and shading (`nailOutline`, `nailShade` in
  `handShape.ts`: the fold over its root, its moon, its pale free edge, its side folds). A second review passed the
  mage's and the ranger's nails and still read the warrior's as stuck on.
- **A black hole at each thumb's root through his eyes, on every hero, was the engine's light, not the sculpt**
  (round 7; from the owner: "you've been fixing it for half a day and still didn't fix this point ?"): a
  dual-quaternion skin's normals turn with its bones, and where they stretch the strip between the spread thumb
  and the palm's edge its faces turned onto the eye while its normals stood edge on, lit as if nothing faced
  them: solid black triangles some 25 pixels across (796 pixels on the mage's right thumb open). Bulwark lifts a
  bent skin's normal towards the eye where it faces it less than `SKIN_FACING` (`skin_true`, `mapped_kept` in
  `lit/main.wgsl`, d69ffb1): the fix goes before the look's `surface_hook`, which rebuilds the normal from the
  vertex's for the hands' triplanar maps (a fix to the surface's normal ahead of it was lost), and the maps' normal
  is eased back where it strays far (black specks on slivers). Its first fix (ee2a565) shaded such skin by its own
  faces: where the thumb's ball folds into the palm the skin passes through itself, and each facet of the fold, lit
  by its own face, was a pale torn band of slivers over what had been a dark crease (round 8's review: "torn,
  faceted, inside-out skin"); the lift follows the smooth normal and stays smooth over a fold. Tried first and
  taken back, none of them moving it: softer weights at the web, its seam eased, the seam carried by the thumb's
  root, the hand drawn double sided (a pipeline of its own). `lab ui --states villageMapHeld` reads it off the
  frame (`uiSkinDark.ts`, in `UI.md`): 0 black open on every hero, and the hands' light in steps (a pixel's
  light 1.5 times its neighbour's, their colours alike) 154 and 89 pixels on the mage at their worst, where the
  faces read 335 and 474. A reading of the geometry, faces against normals, still read the pleat after the fix:
  the player sees the frame. A fix to the skin's light is read over the folds too, not only where it was wrong.
- **The mage's forearm is in his hands' skin** (`armSkin` in `hands.ts`, from `mage.ts`): the hand's copy of the
  skin has its wrinkles and pores (`wrinkled`) and the forearm had the plain skin, smooth and paler, so through his
  eyes the hand read as a glove pulled on over the arm at his inked wrist band (from the owner: "why does his
  forearm look like he's wearing something, those are tattoos right ?", "yes, it should be same skin ofc"). The
  forearm's tube takes the same maps by its texture places, a whole number of tiles round it so no seam shows.
  `lab ui --states villageMapHeld` holds the two alike where they meet (`uiArmSkin.ts`): their plain colours 0.03
  and 0.02 apart; its canary, the forearm's maps taken off, reads 0.14 and 0.12. The forearm's grain is said
  beside it (0.52 to 0.75 of its hand's, 0.40 and 0.45 in the plain skin: too near to judge by).
- **What he holds goes down before the map comes up, and comes back up after it's gone** (`LOWER` in
  `entities/heldMap.ts`, `LOWER_TIME` in `ui/villageMap.ts`; from the owner: "weapon should not suddenly appear",
  "weapon goes down, map unfolds... and reverse, map folds, weapon goes up", "right now ranger's bow just appears in
  his hand, looks odd"). It was put out of sight where his arms stood as the hold took them, and back in his hand
  as the sheet went. Now his arms first swing down at the shoulders over 0.5 s, both turned alike about the line
  through his shoulders so a two-hander's grip moves whole, as a weapon is lowered; what he holds is put away only
  once it's out of his sight, and his empty hands come up from below with the closed sheet. Folding away runs it
  back. The swing starts slowly and falls faster, as an arm let drop does (`ease` 3), and is down by 0.85 of its
  time: what's seen of it is its start, and the fighter's axe, close to his eyes, is out of sight after 0.25 rad of
  1.6. Swung evenly over 0.4 s it was seen moving 4 frames, and the review said "the axe vanishes on opening and
  snaps into view on closing"; now 10 each way, slowly over 7 frames and out at the screen's foot in 2, and coming
  up quickly from below and slowing as it comes into sight (the bow 17, seen through nearly all of the swing).
  **Its head leads it down** (`lift`, `tip`, `lead`): before his arms fall his wrists tip it forward 0.8 rad (a
  wrist's throw from cocked back to its little finger's side) while his arms lift 0.35 rad at the shoulders, both
  done by 0.45 of the lowering's time, so what he holds turns over in his sight, its head away from his eyes and
  his fist coming up into view under it, and his arms then take it down; coming back his hands bring it up turned
  over, a little high, and its head rights itself as they settle. Why the lift: his hand is under the frame's foot
  at rest (the arms' camera sees 22 degrees down), so any turn that drops the head, or the hand, is cut by the
  foot before it reads. Three tries failed, each by a review or a reading: turned at the shoulders alone, "a
  straight vertical rail"; tipped 0.6 rad at the wrists as slowly as the arms fell, two reviews saw no difference
  on the axes; the elbows opened with the tip, the hands dropped and the axe was gone in 7 frames. In #1280
  two reviews pass the one-handed axe (narrowly), split on the greataxe and the bow, and fail the staff (narrowly:
  "tips first, then drops straight", no hand on it in any frame, as at rest); both say every raise is the lowering
  played backwards, and would have each weapon stowed its own way (the bow canted flat, the staff grounded or
  tucked). Now `mapStow.ts` rolls the bow to the left, tucks the staff on the right and turns a heavy grip less.
  The cant vanishes at either end. The return slows near rest, with the staff and heavy grip slower throughout.
  Its speed follows the pose so opening the map again during the return keeps the same grip.
  A two-hander held in both hands is taken down by the right arm, and the left arm is
  solved to where the lower grip stood on the right hand's frame (`lowerTwoHanded`): each arm turned at its own
  joints, the lower hand slid 10 cm along the haft. That solve is kept out of the arm's memory (`remember:
  false`), or the warrior's own next solve starts from its elbow and falls 2 cm short. The hold is solved from the class's own pose and blended from the lowered arm to it: solved
  from the lowered arm, the open hold's arm turned another way. 1.6 rad clears every hero's weapon (1.3 left 3059
  pixels of the bow); `lab ui --states villageMapSwap` reads it out of the frame as it goes and comes, and how long
  it's seen moving (`uiMapSwap.ts`). Where motion is reduced what he holds goes at once, his arms still.
- **What failed before, each an adversarial review's or the owner's words:**
  - `pinch` (a book's hold) on a sheet a millimetre thick: the thumb's knuckle bowed 6 cm off the paper ("does this
    look like normal hands to you? lol", "or more like a horror movie ?");
  - a packet brought up in the left hand alone, its leaves swinging out one by one: "a sheet unfolding itself with
    hands attached", nothing holding the free ends;
  - the right hand coming up to the end of what had landed: its fingers stood before a leaf still landing (a leaf
    turned 9 degrees lies deeper at its far end than a hand's fingers behind the sheet's final plane), a hand turned
    with the leaf crossed the hinge to stand before the leaf already flat, and a fighter's arm (0.63 m) fell short
    of the second leaf's end, his hand before the paper;
  - open hands laid up the packet's back: "nobody holds a folded packet that way" (from the owner: "hands look
    terrible, why are we making up new hands? we already have hands IK etc");
  - the half behind thrown up over the sheet's top with a toss of hands that held its lower corners (from the
    owner: "if he's holding with both hands, there is no way map will unfold up by itself");
  - the half behind let drop with his hands on the upper half: it fell through the heel of each hand (above).
- **Still short, said by the reviews and not fixed:** the sheet is rigid between its folds (flat panels: no sag,
  no curl under a thumb) and no thumb casts a shadow on it; the wrists as the heroes' own models have them seen
  this close (a mage's hand paler than his tattooed forearm at a stepped seam); the hands don't shift once it's
  open. As it comes
  up, its top is in view a frame or two before the hands that hold its middle. The right hand held lower than the
  left read as "accidental, not chosen" to the second review of the concertina (held as a mirror of each other,
  the first faulted them for it, and the right thumb lay on "Portal to the Crypt").

## Its names

- **The names are laid out again once the page is told a new UI scale** (`laidAtScale` in `villageMap.ts`, read each frame the
  map is open off `<html>`'s own `--ui`: no style computed). The names are the page's, sized by `--ui`, and since #1242
  the page is told a new scale only once a window's size has stood 150 ms (`markStood` in `scale.ts`), after the resize
  that laid them out: measured at the scale before, they lay over each other once the new one came (a window dragged or
  a phone turned with the map open, or the map opened within that wait). It was what `lab ui --states villageMap` failed
  on at a phone's `--screen` ("Library" lies over "Training Yard" at 844x390@3, the Campfire's and the Sparring Shade's
  at 384x832@3): the lab's page is put on its screen a moment before the state opens. A session that waited a few
  seconds first saw the names clear, which hid the cause. Anything of the page's laid out by script at a resize needs
  the same.

## Its checks

- `npm run lab -- ui --states villageMap,villageMapUnfold,villageMapHeld` (`tools/lab/commands/ui.md`): the flat
  sheet and its names, the unfolding from above read off the real sheet's corners and along its outer rims (five
  moments of the unfold, each rim's pixels in the clear margin round the paper, a tenth of the margin in from the
  panel's edge, against the same moment drawn without the panels, a point covered by more than one panel left out,
  and one 3 px beside it changed as much not counted, the sheet's soft shade on a wall behind it being no line:
  `uiVillageMapRims.ts`, `rimPoints.ts`; under 2% may differ, 0.1% does; its canary reads every map repeated, 6 to 23%;
  a read over the limit is pictured close up, with the panels over without), and the hands on the sheet
  through his eyes (`villageMapHeld`, a hero a run: `--class warrior`, `mage`, `ranger`; the heel of each
  hand beside the sheet, two canaries: the hands unturned, and the old hold in through the paper; on a screen too
  narrow for his hands it holds that none came to the sheet, its canaries not judged), and the world seen through
  his arms (`uiVillageMapArms.ts`: through his eyes in the `faces` look with the sheet hidden, his pixels those
  that change as his meshes are hidden, the HUD and the labels left out, the world his pixels close round under
  0.1% of them; backs drawn only where the game draws them, `FACES_BACKS` in `looks.ts`: with every back drawn
  red, the inside of the warrior's loop round his hand read as filled where the game culled it; the warrior before
  his forearm and lips read 0.57 and 0.64%, before the strip's inside 1.00 and 1.01%, now 0; its canary a ring
  hung before his eyes), and a bare forearm's skin at the hand's rim against where the hand carries it
  (`uiVillageMapWrist.ts`: 4 mm at most; its canary each bare joint turned a third of its way).
- `npm run lab -- ui --states villageMapViews` (`page/uiVillageMapViews.ts`): M pressed 120 times at seeded gaps
  in every view, the flat sheet's opacity as the kit draws it against the share asked every frame, and over the
  shoulder, the far wood beyond it (by the campfire's signpost its boards were read), the frame along the real
  sheet's rim drawn the same with its panels as without. Its canaries: the flat
  sheet followed by a class alone, the paper's margin left uncut.
- `npm run lab -- ui --states villageMapElbows --class <hero>` (`page/uiVillageMapElbows.ts`,
  `uiVillageMapSwivel.ts`; `--wear hands,chest` for the owner's gloved hands): through his eyes, every frame the
  hold stands as the map comes and goes: no elbow seen inside its wrist, no wrist or forearm past its range, no
  elbow jumping; and each arm's swivel mapped as the map comes, the places round its circle within its ranges
  frame by frame. Its canary puts each elbow's own place in under the sheet.
- `npm run lab:test` holds the fold itself.
- A change to the hold is looked at through his eyes on every hero, and handed to a fresh adversarial reviewer as
  stills before it's called done: the measures passed versions the eye failed.
