# A foe's model, from its picture to the PR

How the eight regular foes were remade (December 2026) and how to remake the next. From the owner, whose words these
are: "document the workflow to repeat this work for another foe, so we can save time, and build reusable pieces";
"do your best model of each by spending 15min or less... show me result.... otherwise you might spend forever on 1
model".

## What every foe is held to

- **It stays what it was on main.** The husk and the Rift Witch are skeletons, the Cinder Brute is lava under a cracked
  black crust, red. A first take of each lost that ("you made a zombie instead", "more like a regular soldier", "he was
  red magma, you made yellow"). Put main's picture beside the references before using them and beside every sheet, and
  say in a line what makes the foe that foe: its first read from above comes before any detail.
- **Friendly, not horror** ("our game is for kids too"): grumpy, tired, mischievous, never gory. No blood colours in
  veins, no torn flesh, no empty staring sockets.
- **A high-quality face on every foe.** The Voidling's (`imp`) is the bar. Main's old faces are no guide ("dont look at
  old facial expression, it was slop").
- Its height, reach, hit volumes, head's place and speed stay; so do its joints, its weak spot and its strike's timing.

## The round (15 minutes a foe, two or three sheets)

1. **Picture main's**: `npm run lab -- foelook --foes <foe>` on main, or the studio from a checkout of it; keep the
   folder for `--before`.
2. **References**: write `tools/foes/briefs/<foe>.md` (what the foe is on main and must stay) and run `npm run
   foes:refs -- <foes>` in the background, every foe's at once (10 to 20 minutes): head, head from the side,
   three-quarter figure, a sheet of all sides, framed as ours are; the mood, the light and the rules are the command's.
   They stay in `.tmp`. A fresh reviewer subagent passes each before it's used: possible, original, still that foe,
   not frightening.
3. **Measure the reference's face first**, at one scale with ours: the outline's width at the brow, the cheeks, the jaw.
   Three rounds went into a witch's face whose skull was a tenth too narrow at the top. The figure's widths by height
   the studio says itself with `--refs`: lay the body to them before its first picture.
4. **Sculpt**, the studio watching (`tools/foes/README.md`): `npm run foes -- <foe> --watch --refs <folder>` pictures
   each save in 4 to 14 s. The first sheet is shape alone: outline, proportions, face. The second: colour, material,
   glow.
5. **Show it** beside main's and the reference (a sheet a foe, head and figure), and go on to the next while it's
   judged.
6. **Check it in the crowd**: `npm run lab -- perf --coming <foe> --foes 1000 --pictures --one-foe`: past the nearest 16
   foes a kind is drawn by its copies (`swarmBank.ts`), which have a look of their own (below).

Edits by a script that checks each anchor occurs once (`.mjs`) are quicker and safer than many small ones: thinking and
writing were two thirds of the time, pictures a quarter.

## Where things are

- `src/entities/models/<foe>.ts`: its materials, its glow, its pose (`animate`).
- `src/entities/models/sculpts/<foe>/`: `rig.ts` (its joints), `body.ts`, `head.ts`, `gear.ts` or `growth.ts`,
  `tones.ts` (its colours, linear) and `pieces.ts`: the list of its pieces, each a geometry made when asked for, its
  material and its joints. Workers make them as the game loads (`form/sculpts.ts`), so nothing there may touch the
  page.
- `src/entities/models/form/`: the kit, each file's header saying what it makes: a body as one field (`bodyForm.ts`),
  bones, hands, digits, jaws, eyes, sockets, teeth, horns and spikes, cloth and robes, straps, moss, fungi, braids,
  locks of hair, veins, plates.
- A foe draws as few materials as it can: each is a draw of its kind's batch. All pieces of one material carry the same
  attributes.

## Traps, each met once

Fields and nets
- A cut comes after every shape laid: what must stand in a socket or a mouth is laid with `Brush.over`.
- Limbs that touch at rest are fused: mesh each with `BodyForm.only`.
- A part is cut flat by its net's box when the box is small, and lost when the cell is larger than it: features finer
  than two cells crumple. Draw them (`drawn.ts`) or give the face a finer net.
- Every joint a part hangs on must be in its piece's list of joints.
- The simplifier stops at its `error` before its count: a budget is met by both.
- A crumpled face (creased cheeks, ragged lids) is first too few triangles: the Voidling's head took 6,400 and its jaw
  1,700 at an `error` of 0.0006 to 0.0008, from 3,200 and 560. Where the face was smooth already, more changed nothing.
- What is thinner than a net's cell comes out as holes: a bump, a seam, a fold. Two toes that touch are pinched together
  by the simplifier at a low count: hold them apart, or give the foot more triangles. A thin root across a hollow is a
  tube of its own, never a part of the net: it came out as shards.
- The simplifier leaves a few triangles folded over: `facingOut` winds each to the side its corners look.
- A stray patch, a hole or a shard is named by leaving pieces out (`npm run foes -- <foe> --without moss,stones`), then
  the material is suspected before the mesh. The Mossback's hump had pure black patches, and three passes over its net
  changed nothing: the shader turned round any normal that leaned from the eye, and a coarse face seen edge on, its
  smooth normal leaning from it, was lit from underneath (`surface_hook` in `engine/looks/kit.ts`; a back's alone now).
- A head too small for its body is made larger as it's laid (`enlarged`), its joint and its headshot where they were.
- A hollow shut in under the skin is a shell of triangles no one sees, wound inside out: `withoutHollows` drops it, and
  again after the simplifier, which parts one that met the skin at a point.
- Flat-shaded or cut pieces share their corners (`Sculpt.shareCorners`): a third of the bytes went to copies.
- A small `form.size` leaves blends untoned; hollows go as dark as `form.darkest` lets them, too dark on skin.

Faces
- An eye is made by what lies round it: a dark socket, then lids across the ball. A bare ball is a button.
- Lids' edges about 0.75 rad off the middle; the pupil dark, the glow round it.
- A jaw that idles open is built shut, at its idle angle, with a dark filling behind the lips.
- A jaw cut from its head (`jaw.ts`) carries everything the head has where they meet, its grain, its cheeks, its mottle,
  and the two lap some three cells behind the mouth's corner: with less, a crack or a plate's edge ran down the cheek.
- Marks drawn on a face stand 2 mm off it.
- Ridges with hollows between them read as shut eyes ("his forehead looks like a couple more eyes"): a brow is one soft
  swell.
- Fangs start clear of the lip they hang from, a millimetre ahead of it, or their tips drown in it.

Hair, cloth, straps
- A beard is laid in layers on a surface of its own under it; locks need many steps to hook, and wound the wrong way
  they read flat. Sheets wound wrong are black (`npm run lab -- winding`).
- Cloth over bare bones shreds: give it a body to lie on. Folds follow the bag's own width.
- A strap wound a whole turn has its ends smoothed together.
- A hat is worn: its brim over the brow, not a stem on the skull.

Colour and glow
- Maps are read along the body's axes (`material.userData.triplanar`, the tile in metres); dark recipes need a material
  colour over 1. The emissive map alone is read by the mesh's uv (`form.mapped`).
- An even glow in a hollow reads as cut paper: darken its rim, light its floor, and keep it dimmer than the eyes.
- A foe the colours of its floor is lost from the run's camera, whatever its face. Keep its head and shoulders one
  plain dark shape there, and put its light on its shoulders, where that camera looks (the Thornling's buds of sap):
  ten small buds and a pale crown read as one speckled weed.
- A strong flat glow hides the form. A net of seams is lit by the crust (`lavaCrust` in `core/pbr.ts`,
  `userData.molten`): the map's blue says how near a seam a point lies, the mesh's u opens the seams (hotter at the
  heart and the joints, shut on the face). Read the share of the map that counts as seam before tuning its width: half
  of it did, and no setting looked thin.
- A picture of the studio's shows the game's maps only where it waits for their photos (`photosFor` in its `boot`): it
  made the bark without its own at first, and the wood foes were judged in a bark the game never draws.
- A new recipe is named in four places: `RECIPES` and `PRELOAD` in `core/pbr.ts`, `core/textures.ts`,
  `headless/swap/core/pbr.ts` (the servers') and `GROUPS` in `tools/lab/page/mapPictures.ts`.

The crowd's copies (`swarmBank.ts`, `engine/looks/swarm.ts`)
- A copy is one draw a kind, with a palette a material, four maps a kind and no normal map. It carries each vertex's own
  colour packed beside its bones (`packedVertex`) and one crust over lava (`SwarmCrust`). A foe with vertex colours was
  refused before, and each of a thousand drawn whole.
- Anything a new material's look reads that the copy's doesn't must be added there, or the far foes change colour.
- Each material's triangles are thinned on their own, aimed at 1,400 near and 450 far whatever the sculpt's count:
  `npm run lab -- foelook --foes <foe> --shots copies` (seconds, `--ab` beside main) says what each came to, and fails
  past 6,000 near or 2,700 far. Read it after the last change to a sculpt: a late one to the Barkhide Hulk left its bark
  at 11,200, and a thousand of them drew 5.2M triangles where main's drew 2.6M, 1.2 ms more of the GPU. It keeps 2,581
  far now, 1 ms at High for a thousand. Its trunk won't thin: 283 edges of over two faces, but pulling those apart, or
  dropping the 137 pairs of faces back to back, still left some 1,000 of the 1,300 triangles it keeps. Faces that share
  no corners (its antlers and vine) give up none without meshoptimizer's `Permissive`; at a looser error the bark's
  ridges go on the near copies.

Motion
- Film it (`npm run lab -- foelook --foes <foe> --shots film`, some 25 s a foe, `--ab` beside main's): it rises,
  comes, strikes, is killed and dissolves, from its side, as a clip for the PR. A boss walks 2.4 m before it may
  strike, in its own battleground, the camera going along beside it and its lamp of its size: from one spot, its way
  went out of the picture or behind a column, and a man's lamp left a tall one dark. What a fallen foe's hands hold is
  let down by `Model.limp`: the Sporecaller's staff stood up out of his, which no still picture showed.
- A measure of a body reads its joints, never the box of all that's drawn: a longer staff read as a body flying up.
- A broad trunk bends over a wide band (`bendSoftly`): bent at a joint, a fallen Brute's back was drawn out to a ridge.
- What hangs on a stooping body's hips is hidden in front by the chest leaning over it: set it ahead (the
  Sporecaller's rope).
- A tail straight out behind is seen from the front as nothing and from behind as a stub: curl it to a side.
- Write a crowd foe's pose once in its pose script. `animatePose` runs the same program on a standalone rig.
  Run `npm run lab -- posetape` and replay it in Bulwark's `poses` harness to check both interpreters. The tape
  starts each loan at its first pose and tracks the physical leg solver across loans. A reset keeps the last foot
  phases until the new body's first leg update.

## The bosses

Remade the same way, right after the foes (from the owner: "I merged, lets do bosses next", "if you need to improve your
tools to sculpt bosses faster, then pls do it first"). Each is a folder in `sculpts/bosses/`, its list of pieces fetched
and sculpted with its wave alone (`bossList` in `form/lay.ts`, the boss file's `ready`).

- **What each is and must stay:** the Hollow Colossus a giant of dark rock with violet crystals in his chest and down
  his back; the Elder Thornheart a stern old man of wound roots, his heart in a cage of them; the Bell-Warden a
  cracked bronze bell and the one ghost that holds it up; the Ossuary Cantor a tall skeletal priest under a halo of
  nine little skulls; the Rootmother a tree with an old mother's face, wound of roots in a dark stump; the Stag of Ash a
  deer of charcoal with embers in its cracks; the Ossuary Twins a broad skeleton with a tombstone and a thin hooded
  one with a casket; and the Trials' two, the Deepstone Guardian an armoured statue of dark slate edged in gold, his
  Sentinels grey-green stone edged in silver.
- **She is a tree, never a woman of wood, and she is held to her reference** (from the owner: "rootmother was a tree
  before, you made her almost human", then of the bark lump that followed, "very far from reference", "left is slop,
  agree?"). She is three woods: the stump's dark plated bark, the pale wound roots of her body, arms and crown
  (`rootWood` in `core/rootWood.ts`), and moss. One bark over everything lost her over her own stump.
- **Wound wood is cords** (`form/cords.ts`): each a tube of strands with furrows between them, dark where it lies
  against another, what is buried in another left out, skinned by where it is. `windings` lays them round a limb,
  `grooveOf` gives a furrow's line for what runs in it (her sap). A trunk of them over a dark core (`heartwood`) has
  no gaps to see the sky through.
- **What read wrong on her, and why.** Grain straight across her mouth: stitched lips (it runs in rings round it).
  Cheeks full down to the mouth: a smirk from ten metres, whatever the mouth did (cheekbones high, the cheek flat under
  them). Roots up the front of her neck: a beard. Moss from a parting: a woman's hair. A rope of even thickness, however
  rough its map: a snake (`TUFT` in `hair.ts`: tufts one out of another). Roots hung over the stump's rim: robed
  knees. Twigs laid by the same numbers on two sides bent otherwise: they hung in the air (`boughsOf` moves each onto
  its bough). A face's folds as deep on the nose as on the cheek: corduroy. Print the depths of a face over a grid
  before filling or cutting it (`onBrow`): guessed, each try was a round.
- **A hand is one solid, whatever it's made of** (`rootmother/hands.ts`; from the owner, once her head was right: "yes
  but lets improve hands"). Of cords laid side by side it was sticks fanning from a point, and knots set on its fingers
  read as balls glued on, then as bolts; rings round the joints as a skeleton's bones. Now it's one field: a broad palm
  the fingers run into, each finger swelling a little at its joints, a knot carved on the back of the two past the
  knuckle alone (on the knuckles too, they were a row of warts), standing 7% of its width proud. Each finger curls by
  its own amount, the index's least: all alike, from the side they were one hooked slab, a claw. Its grain follows each
  finger (`grained`: a triangle takes the map of the finger it's nearest), drawn out twice as long as wide: square,
  it read as a reptile's skin. Roots of the arm run on over the wrist to each knuckle (`tendons`), or it's a cuff. Turn it square to
  the rim it lies on: turned out further, the wrist kinked and the far thumb pointed at the camera, a stub.
- **A hand laid on something is planted there** (`rootmother/planted.ts`): her arms are bent each frame to reach where
  her hands lie on her rim. Posed by angles, they slid with her sway and went through the bark as she leaned into a
  throw or sank dying, and no reviewer of her standing still saw it: look at every move with `--act` after changing a
  rest pose. An arm lifted never hangs below `HANGS`, for the same reason.
- **Her heart is a burl in the wood behind her doors** (`hollow`, `hollowLight` in `stump.ts`): wood burnt dark in
  the roots' own map, swelling out and rolled over the heart's rim, with only cracks in it alight, and the heart a coal
  in dark plates. All of it alight,
  smooth and red, two reviewers read the inside of a throat. Hung before a flat back the heart was a slice of log;
  ringed round a pale middle, or in a split shaped as an almond, an eye. Look at it open:
  `npm run foes -- rootmother --act open --close 0,1.75,1.6,2.6`.
- **Light a line lies in follows the skin it was measured on**: her sap crossed a roll laid on that skin later and came
  out in dashes.
- **Plate armour of stone** (`form/armour.ts`, the Guardian and his Sentinels): plates turned round a limb or cut to
  an outline, each a field to chip and carve, their edges knocked pale (`BodyForm.worn`), flat bevelled trims along
  their rims. A round tube for a trim was a cable, and swirls painted on read as clouds: carved bands trace them. A
  disc on a bare plate stands off it as a pipe's flange: the stone swells up round it (`seat`). Eyes close under a
  brow are hidden from the camera over them: they're low and proud of the mask.
- **The fight's joints stay.** What the fight, the cage, the burrow, an arrow or a grab reads is written in metres in
  the boss's `rig.ts`: its names, places and lengths are main's. Anything else may be grown: a scale on a joint whose
  turns alone are read (the Rootmother's waist) moves nothing in the fight.
- **Size.** `form.size` says how large a creature is against a man, and the grain of its tones and blends follows it;
  `trueSize`, set before the form is laid, keeps its nets' cells in metres. The Twins are sculpted at a man's size on a
  small rig and grown onto theirs (`resized.ts`), so every bone, hand and cloth of the kit fits as written.
- **An outline first.** `npm run foes -- <boss> --refs <folder>` says how wide the boss is at thirteen heights against
  its reference. Lay the body to those numbers before its first picture.
- **A face.** A woman's or an old man's is a field sculpted from people's measures at a giant's size (the Rootmother's:
  `sculpts/bosses/rootmother/face.ts`): its lids are opened by the kit's `lid`, its lips, brows and the line of its mouth are pieces of their
  own, as a net can't hold them. A skull is `boneFace.ts`'s table.
- **Rock and crystal:** `facetsOf` chips the field and `creased.ts` gives each facet an edge; without it, rock is clay.
  Crystals (`crystals.ts`) take their light from a ramp: a flat glow hides every facet.
- **Metal, cloth and bone:** `forged.ts` (lames, rivets, chains), `ropes.ts`, `drapes.ts` (vestments hung by a radius at
  each height), `stitches.ts`, `skeleton.ts`, `skulls.ts` (a little friendly skull).
- **Fire and embers:** `staves.ts` and `flames.ts`. A ramp repeats, so a v of 0 or 1 takes in the other end: the Stag's
  nose glowed red until its dead parts were put at `DEAD` (0.05).
- **Two nets that overlap tear** where they cross (the Stag's neck, the Rootmother's throat): one stops where the
  other begins, and the seam goes under a mane, a collar or a belt. A grain that changes its direction at a height is
  a line cut there: blend the two over some 15 cm.
- **A limb over a bent joint is one net on both joints** (`FormNet.on` with two): the Rootmother's roots, each a piece
  above the rim and one below, met at the knee as a torn collar; one skinned form a root (`rootmother/roots.ts`) has
  no join.
- **A groove no wider than the net's cell tears a hole.** Cut the Stag's mouth 1.5 cm wide in a net of 2 cm cells and
  the sky showed through its lips: a line that thin is a shade (`stain`), or a wide shallow groove over added flesh.
- **A giant's lids are shells** (`lidShells.ts`): its net is too coarse to hold a lid's edge, so each is a piece of
  its own over the ball, from its rolled edge back into the face.
- **Moss, fur and leaf litter are a coat, never cushions:** a `BodyForm` laid over what it grows on. Sprigs on cushions
  round the stump's rim read as lily pads.
- **A leg at 98% of its reach can't plant.** Main's Stag stands at 91%: made longer in the trunk alone, its hoof slid
  4 cm in a charge. Read the rest pose's share of the leg before the picture (`lab boss --parts stagStride`).
- **A boss is sculpted a wave ahead.** One worker begins it as the wave before its own begins (`sculptAhead`, one boss
  after another, none on fewer than four cores), and three more join as the choice shows (`sculptNextBoss` in
  `game/bossReady.ts`, `SHARES` in `form/sculpts.ts`), each asking the page for the next piece no other has begun. The
  Trials' two are begun as their chamber is entered. A boss is as slow as its slowest piece, so one over 2 s is worth
  parting. No more than `HURRIED` (12) work at once, a boss's and its guards': the lab readies every boss together,
  and with a worker for every core its boot failed one time in several on a desktop of 32
  (`ERR_INSUFFICIENT_RESOURCES`). `npm run lab -- bosswave --biome crypt --fought 25 --after 3` says how long each
  boss wave waited after Continue, and when its pieces came; `--ab` with neither, the worst case beside main's.
- **A map made for one boss** is made in a worker as its wave loads (`readyMap` in `core/textures.ts`, the Stag's
  `charcoal`, the Rootmother's `rootWood` and `needles`) and stays out of `PRELOAD`: every player would wait for it at boot.
- **A new map's recipe is also named in the fight server's blank ones** (`src/headless/swap/core/pbr.ts`; the typecheck
  says which is missing): it was no function there, and `npm run fight:build` failed.
- **A material's glow set by `animate` is the one drawn.** Strengths tuned where the material is made changed nothing.
- **Review them twice.** A reviewer who had only the pictures failed five of the first six (roots like sausages, a
  mane of planks, a rock giant of clay), after each had looked finished to whoever made it.
- **`lab winding` before the pictures are taken for good.** The Stag's mane was drawn by its staves' insides, 240 of
  them, and read only as thin planks: a quad's corners laid round the wrong way (`staves.ts`), as was a stretched
  prism (the Reliquary's gables) and every leather strap (`strap` in `ropes.ts`: only the closed ones were plain
  enough to be judged, so try a new shared piece on a straight line of its own first). It passes over a lining (a
  helm's inside) and an open sheet.
- **Look at a boss in the game before calling it done**, at the fight's own distance and light (`lab boss --parts
  rootLook`), beside the studio's picture. The Rootmother passed in the studio and lost most of her carving in play
  (from the owner: "we are missing light maybe, try with light"), for two reasons:
  - **She was drawn from a crowd foe's triangles.** Past 11 m from the camera, where a fight's camera nearly always is,
    a foe is drawn from a quarter of its triangles with points up to 4 cm apart welded: her knuckles, sap, flowers and
    the lines of her bark went. A boss or a Sentinel is drawn from all of its own at any distance (`Enemy.drawnWhole`,
    `FAR_FOES.bosses` in `bodyAsOne.ts`; `--tune farFoes.bosses=1` for how it was). The heroes' ladder, which keeps
    looks, saved her only 6 to 22%, so it wasn't used. A boss's triangle count is therefore what the fight pays.
  - **She stood in her own shade.** She turns to face the heroes, so her front is often away from the sun. One warm
    light of the pool's is held before her (`entities/rootLight.ts`): up as she has risen, out under the floor and as
    she falls. Held with `hold: Infinity`: a finite hold flickers with the frame rate. Stronger (260) or nearer than
    6 m, it bleached her bark. `lab boss --parts rootLight` holds both, its canary planting each fault.
- Look at a boss's hands, heart and weapon with `--close x,y,z,size` and at its moves with `--act`; then `lab boss` for
  its fight (`tools/lab/commands/boss.md`), `lab bosswave` for how long its wave takes to ready.
- **Lunaveil** (`sculpts/bosses/lunaveil/`): a pale furred mantle all the way round, an ivory insect mask between
  faceted eyes, a crescent crown. Her wings are one painted map (`core/moonWing.ts`, 512 px, made as her wave loads:
  about 1.4 MB a texture on the GPU with its mips), its veins raised in the normal map and its colours the glow too, so
  a wing needs 1,200 points where painted corners took 6,600. Each wing is skinned to two joints and the hindwing's
  streamer to two more: rigid sheets flapped like boards. Her fur (`fur.ts`) is slim tufts sharing their corners, each
  normal leaned to the coat's. Tufts 5 cm across read as feathers, 3.5 cm as fur. She is lowest half way through the
  downstroke and rises out of it: a body bobbing on its own clock hung from nothing. A pose is eased towards, never
  set, so an attack broken off doesn't snap.
- **Lunaveil's fight** (`entities/bosses/lunaveil.ts`): every attack of the wave 35 moth is something only a moth does.
  Her first set (echoes, blades, stars, butterflies) went for Victor's "you would not expect those from a butterfly",
  "like you gave random abilities to a boss"; her second (a gust in a fan, a swoop down a lane, a poison cloud) for
  Kenneth's "her abilites are too similar to the stag": check a new attack against the other bosses' too. Each has a
  clock of plain numbers that the fight, the model, the effects and a `tools/lab/test/luna*.test.mjs` read:
  - **Wing Eyes** (`lunaEyes.ts`): the painted eyes on her wings open and flash, and daze whoever is looking at her.
    Each game judges its own hero by where he faces (`meetsEyes`) with no trunk between (`lineClear`). `lunaGaze`'s
    threads show who would be taken now. AI heroes turn away through `combat/stares.ts`.
  - **Flame Dance** (`lunaRing.ts`): a ring of dust shed round where the hero stood, one gap in it, fanned shut. One
    message starts it and every game runs it on its own clock. What's drawn is one band whose draw range grows as she
    flies and whose scale shrinks as it shuts, its gap turned to by the mesh's own turn.
  - **Cocoon** (`lunaCocoon.ts`): at half Health, once, begun in her own turn (`brain.lunaSpin`), never inside the blow
    that brought her there, nor while she is in the sky. Hits come off `brain.lunaShell`. The lit eyes and the cocoon
    are pieces of her model kept at `NO_SIZE`, never 0, so nothing is made in the fight.
  - **Moonfall** (`lunaSky.ts`): her height is the model's body over its root, as `obj.position.y` is eased to the ground
    every frame. Whether she can be reached is read off her action each frame on every game (`frame` in her hooks),
    never switched on and off by messages, so no broken-off flight leaves her untouchable. The host moves her only
    while she is out of reach, and her shadow is her place on the floor.
  What a cast has going on a game (its danger, its dust, what's drawn) ends with her fall, her daze or her cocoon
  (`until`, `breakOff`). The headless fight plays it all without drawing. `lab bosswave --biome forest --wave 35`
  checks the cold entrance. `lab foelook --foes lunaveil --shots film --front` checks each attack got clear of and
  stood in, and the cocoon left to burst and torn open (`wingWatch.ts`, `moonfallWatch.ts`).

## What it costs to load

Sculpting is what a first visit waits for (every new build is one: the sculpts are kept by build). At first the
fight's bar took 14.8 s where main's took 3.1 ("readying takes like 4x more than before"); it takes 4.0 now, the
sculpts five times faster: a field asks only the shapes near a block of its net (`form/`'s spans), and the surface is
followed from block to block instead of looked for everywhere. `npm run foes` says what each foe's pieces take one
after another, and fails over 10 s (1 to 4 s each on this PC when it's free, twice that when it's busy). Time the bar
itself before calling a model done: `npm run stalls -- --scenario boot --view third --biome crypt --url
"ref:origin/main,this"`.

A foe is built a piece a step (`foeModelSteps`, `sculptSteps` in `form/lay.ts`): its kind is made behind the village
as the hero walks up to a portal, in the room each frame leaves. A model's file hands over a generator, yielding
between its joints, its sculpt and its glow, and nothing in it takes more than a few ms (`docs/agents/warm-up.md`).

## Before the PR

`npm run foes -- <foes> --refs <folder> --before <folder> --table <folder>` cuts the pictures and writes the table (a
row a view: before, after, reference) to paste, its files attached with `gh --attach`. Then: `lab headshots`, `evade`,
`death`, `winding`, `outlines`, `foeplates`, `versusviews`, `compiles`, `boss` if a boss shares its rig, `posetape`,
`perf --coming` at 1000, `fight:test` and `patch:server` (its size). Its clip (`--shots film`) goes in the body.
`crowd` fails its own budget on main, and `versusviews` its forest foes' "let go": compare the numbers (`--ab`), not
the exit.

## What would make it faster still

Over the first two hours: thinking and writing 79 minutes, pictures 33 (two thirds of that booting the whole game),
edits and typecheck 4, references 2.5. Built since: the studio (55 to 95 s a round, now 4 to 14). Still missing, most
useful first:

1. a check of a sculpt with no picture (the studio reads its holes): limbs fused, parts cut flat by their box, parts
   hidden or poking out, lids cut away, sheets inside out, untoned vertices, its triangles, the same twice, the
   attributes that must match;
2. only the pieces that changed sculpted again;
3. `npm run new -- foe` starting the folder of sculpts too.

Built for the bosses: the outline against the reference and its widths, the references in one command, an action's
strip, a close look anywhere.
