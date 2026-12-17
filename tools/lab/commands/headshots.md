# `headshots`

The ranger's headshots (#750; `page/headshots.ts`): an arrow that strikes a non-boss's head is always a critical hit
(`HitOpts.head`, `combat/damage.ts`), judged where the shot met the body (`combat/strikes.ts` `onHead`: the piece it
met rides the model's head joint, a rigid mesh under it or a skinned triangle that joint moves the most). This rule
applies in every camera view.

Every kind of foe (the bosses, the Ossuary Twins and the training dummy among them) is stood alone before the hero,
turned to face him, in its idle pose (it thinks as the dummy does and doesn't evade). His own chance of a critical
hit is put to nothing, so a crit is the game judging a headshot. Each aimed shot (Nockshot, Briarflight, Lancewood
Shot; `--skills`) is drawn to full at its head, then the foe is turned side-on and the shot drawn at its chest (from
the front the Mossback's head juts out before its chest, and the game rightly called that shot a headshot). The aim
follows the point each frame until the shot is loosed, as a player's would.

- **Bosses** take ordinary head hits. Before shooting, check a light Hailfletch hit and a full Nockshot from the
  Battle Log through the boss's damage routine. Only the light hit should lose damage.
- **Views** (`third,top` by default, `first` with `--views`): every head shot must strike and only non-boss head hits crit, loosed with the
  game's own aim on its foe (`input.foe`). In close views every chest shot must strike without a crit. Top-down checks
  the dummy by default, and all its chest shots must land. With additional `--foes`, a missed chest shot is allowed in
  top-down, where the camera may obscure the torso.
- **Bodies with no head** (`HEADLESS`: the Bell-Warden, a floating bell; the seed pods) take their chest shot (or
  punch) alone. Any other kind with no head joint is a problem, and so is a listed one that has one: the Cantor and the
  Rootmother came after #750 with skulls drawn and none named (`Model.head`), and no shot there was a headshot (#1010).
- `--canary`: the first foe's head joint taken to be the joint its trunk hangs from (its chest, the dummy's sway): its
  chest shot must be found a headshot. A boss loses its immunity for this control.
- `--trace`: how high each shot was aimed and struck (shares of the foe's height), what a straight line from the bow
  to the point meets first (by the joint it rides), how far the game's own aim was from the point, and what of the
  foe the eye's ray through the aim met and how far it passed from the point.

The hero's stand at (12, 12) is 1.4 m in front of a crypt's beacon, between him and the over-the-shoulder camera.
On main the crosshair's aim stopped on it, went on to 5 m off him (`AIM.near`), and the Thornheart's head stood
past that: the game's aim was on no foe for the Bark Hulk's, the Brute's, the Colossus's and the Thornheart's head
shots, and the bow's line to that point passed under the Thornheart's head now and then (Lancewood Shot, a body
hit). The trace showed the eye's ray 0.000 m off the point, on the head, where the game's aim said no foe. What's
between the camera and the hero isn't aimed at now (`pastHero` in `core/input.ts`, #1010).

Every kind meets the same stand (`heroBack`, `standGone`): the hero is put back on his spot and facing before each,
and what a kind left goes with it (its effects, what flies, the props the shots wore made whole). Left where the
last kind left him, he stood 3 m back after the Bell-Warden (its ghost dives at a hero near the bell and carries him
off), the beacon then before him, and the short foes after it were missed or struck on the body behind it; his facing
went round half a radian by the last kind. The Cantor's risen gravestones stood on after it too.

`npm run lab -- headshots --foes stag --views third,first,top` checks the Stag of Ash. Its torso control uses
the centre of its barrel because the antlers are part of the model's overall height.

Where the head is, is read off the foe as drawn, not off the game's test: the skull is the half of the vertices its
head joint itself moves nearest that joint (the middle of them all lay in the air between the Hulk's branch antlers),
posed as now (`skeleton.update()`: the lab's frames draw nothing, so a skinned mesh's bone matrices are where the last
draw left them). The point aimed at is the one inside the skull nearest its middle that both the bow's line and the
camera's (the crosshair's, which the game aims by) meet on the head first: in some frames of the Colossus's idle a
piece of it stood before its skull's middle.

How it went wrong while it was written: dazed, a foe reeled and its head left the line as the arrow flew (a small
head was missed outright); frozen mid-reel, each round caught it in another pose. The over-the-shoulder aim took a
point met on a head 15 cm in towards the body's middle (`AIM_INTO`), which put a small head's point at its neck: the
Rift Witch's head shots struck her hood or went by. Through the crosshair a head's point now goes in along the eye's
ray (`aimAlong` in `core/input.ts`).

A head's point is one the head is met at from both the bow and the eye with 4 cm round it met too (`HEAD_MARGIN`),
and a head shot drawn to full is held until the game's own aim is on the foe (`SETTLE_FRAMES`), as a player holds
his draw until the crosshair is on the head: loosed as the draw was full, the camera still easing, the husk's and the
Rift Witch's small heads were passed by now and then, the game's aim on the floor beyond. A chest shot is loosed as
drawn: held, the husk's thin chest side on swayed off the line.

To check the top-down training dummy with all three aimed shots, run
`npm run lab -- headshots --class ranger --foes dummy --views top`.

## The berserker's punches (`--class warrior`)

`page/punchHeads.ts`: the warrior with both hands empty (`--gear bare` is set for him) punches each foe with a click
of Savage Fists, once with the crosshair on its head and once, the foe turned side-on, on its chest. A punch that
meets a foe's head is always a critical hit (`toHead` in `skills/savageFists.ts`, read off the part its fist's line
meets by `onHead`, as an arrow's is); his own crit chance is put to nothing, his aim held still 20 frames before the
punch (his turning, which adds to a punch's chance of a crit, is let go past 0.2 s) and the foe stood out of a clean
hit's band (`CLEAN_HIT`, which adds to it too: 0.45 m from his middle to its edge through the eyes, 1.1 m from
outside), and what a technique adds to the chance is put to nothing as well while it runs (`PUNCH_DRIVE.crit`), so
a crit is the game judging a headshot. (Stood out of the band alone, a kind could still move him between its
punches, the Bell-Warden's ghost carrying him off: its edge was 0.90 m from his middle as the punch landed, and its
chest punch crit with no head to meet; the trace says each punch's edge, step and swing as it landed.) Views are `first,third` by default.

- **Through the eyes**: every head punch must strike and crit, every chest punch strike and not. The crosshair is
  put on a point inside the skull the eye's line meets on the head first. A point past the fist's reach from the
  eye isn't punched: the Ossuary Twins' heads (3.5 and 3.7 m off; a tall foe's head may be out of a fist's reach,
  the owner's "its okay to miss tall foes"), a fault for a common foe alone, and a boss's chest punch that misses
  is let off.
- **From outside** (`third`, `top`): the fist's line is level at the foe's chest and no punch may crit (the owner's
  rule; a short foe's head is at that height, the Sporecaller's cap, so a head counts through the eyes alone). Every
  punch at a common foe must strike: the crosshair on it, the fist goes to it (`underCrosshair`).
- `--canary`: the first foe's whole body (its rig's root, the dummy's sway) taken for its head, planted after its
  head punch: its chest punch must be found a headshot.
- `--trace`: what the fist's middle line met as the punch landed (by the joint it rides) and how far along it,
  against its reach, how far across the line passed the foe's middle, and where the game's own aim was; for a miss,
  what it met as the button was let go. Read before the press, the Mossback's level line met its head, and as it
  landed nothing of it.

What it found on main, fixed here: a head was read by a band of the height (0.8 to 1.15 of it), which missed the
Brute's, the Mossback's, the Colossus's, the Thornheart's and the Sporecaller's heads and took the Thornling's chest
for one; through the eyes the fist's line ran 10 cm under the crosshair; over the shoulder the fist went along his
facing, turned to his aim, which on a foe within 5 m is carried on along the crosshair's ray to 5 m off him
(`clearOfHero` in `core/input.ts`): the trace had the line 0.3 to 0.6 m beside the foe's middle, the game's aim 3 to
3.5 m past it, and the husk, the witch, the sporecaller and the thornling were missed outright (17 of 26 punches
struck; 25 here, the one missed the reliquary Twin's head).

`--class warrior --canary --ab`, every foe in both views: about 80 s for both sides.
