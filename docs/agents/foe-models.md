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
2. **References**, made with Codex's image generation in the background (10 to 20 minutes a set, so ask for every
   foe's at once): head, head from the side, three-quarter figure, a sheet of all sides, framed as ours are, our
   picture given with `-i`. The brief says what the foe is on main and must stay, the friendly mood, the light (soft,
   even, a plain blue-grey backdrop), and names no game, film or artist. They stay in `.tmp`. A fresh reviewer
   subagent passes each before it's used: possible, original, still that foe, not frightening.
3. **Measure the reference's face first**, at one scale with ours: the outline's width at the brow, the cheeks, the jaw.
   Three rounds went into a witch's face whose skull was a tenth too narrow at the top.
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
- Film it (`npm run lab -- foelook --foes <foe> --shots film`, some 25 s a foe, `--ab` beside main's): it rises, comes,
  strikes, is killed and dissolves, from its side, as a clip for the PR. What a fallen foe's hands hold is let down by
  `Model.limp`: the Sporecaller's staff stood up out of his, which no still picture showed.
- A measure of a body reads its joints, never the box of all that's drawn: a longer staff read as a body flying up.
- A broad trunk bends over a wide band (`bendSoftly`): bent at a joint, a fallen Brute's back was drawn out to a ridge.
- What hangs on a stooping body's hips is hidden in front by the chest leaning over it: set it ahead (the
  Sporecaller's rope).
- A tail straight out behind is seen from the front as nothing and from behind as a stub: curl it to a side.
- A pose is written twice, `animate` and the pose script's string, held together by `npm run lab -- posetape`.

## What it costs to load

Sculpting is what a first visit waits for (every new build is one: the sculpts are kept by build). At first the
fight's bar took 14.8 s where main's took 3.1 ("readying takes like 4x more than before"); it takes 4.0 now, the
sculpts five times faster: a field asks only the shapes near a block of its net (`form/`'s spans), and the surface is
followed from block to block instead of looked for everywhere. `npm run foes` says what each foe's pieces take one
after another, and fails over 10 s (1 to 4 s each on this PC when it's free, twice that when it's busy). Time the bar
itself before calling a model done: `npm run stalls -- --scenario boot --view third --biome crypt --url
"ref:origin/main,this"`.

A foe is built a piece a step (`foeModelSteps`, `sculptSteps` in `form/lay.ts`): its kind is made behind the village as
the hero walks up to a portal, in the room each frame leaves. A model's file hands over a generator, yielding between its
joints, its sculpt and its glow, and nothing in it takes more than a few ms (`docs/agents/warm-up.md`).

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
2. a score against the reference: both outlines at one scale, laid over each other, the widths by height;
3. only the pieces that changed sculpted again;
4. `npm run new -- foe` starting the folder of sculpts too;
5. one command for references: the brief with the mood and main's picture built in, Codex, the reviewer, a sheet;
6. "is it still that foe": main's picture beside the reference in that review.
