# The Warrior's skills beside his strikes

Power Strike, the knockdown and the reworked skills, and where to tune each. The strikes themselves: `warrior-strikes.md`.

## What he does

- **Power Strike has no key of its own** (from the owner: "keep power strike as a skill, but remove its key binding", "you still
  need power strike skill on the bar somewhere, for it to trigger"). It's `charged: 'cleave'`
  (`SkillDef.charged`): on the bar, a strike held `BRACE.peak` becomes it, whichever way it goes. Off the bar or short of
  Energy, a hold gives the strong strike.
- **It has no cooldown** (from the owner: "its well balanced, because the charge is removed when player is hit"). What a hit does
  to a held strike is `takeDamage` in `entities/player.ts`: a heavy blow drops it at once, light ones only as they add up
  (`CLEAVE_HURT` against his `POISE`), and a hit with no `blow` of its own never.
- **Each way does its own thing** (`combat/powerStrike.ts`): from above it breaks the ground (`breakGround`), across it cuts all in
  its path (`cutOnTheWay`: the foe the cut starts at was passed before the blade bit, and stood there untouched), a thrust runs
  on through the line (`runThrough`), an upswing throws small foes up (`throwUp`).
- **Small foes go down and get up** (`Enemy.fell`, `models/fallPose.ts`): Power Strike's, and those thrown through the air. The fall
  uses the same pose program for standalone rigs and crowds. `npm run foes -- husk --act fell,facedown` compares
  the program's joints to the independent evaluation of the fall's keyframes.
- **No two foes fall alike** (`sprawlOf` in `fallPose.ts`, by the foe's id, so every game of a party sees the same): all square to
  the blow, three went down as one. A thrown one is laid out by the top of its flight (`FLAT_BY`, `enemy.ts`): its fall spread over
  the whole of it, it sat in the air. Each is thrown out to the side it stood on (`throwOf`), and a thrust shoves its line to either
  side by turns (`VEERS`), or they land in a heap.
- **The ground is seen to break a moment after the blow bites** (`POWER.quake.after`): at once, it was cracked while the maul's head
  was still at a foe's face.
- **Held through Bull Rush**, the strike waits for the end of the charge (`RUSH_LEAD`) and lands off a planted front foot
  (`chargeLegs`, `STOP_FRONT`, `STOP_BACK` in `models/warrior.ts`). `lab rush --scenarios casts` reads his strides and how far
  apart his feet are as it lands. His strides there are never eased (`legEase`): so fast that each read as a jump, a thigh was held
  back 0.6 rad and the foot was 33 cm off. Two guesses at his height came before reading each frame's thigh said so.
- **Twin Fangs and Steel Tempest** mark and wound through `combat/bladeMark.ts`. Steel Tempest strikes each foe as the edge comes by
  it (`strikePassed`), half a turn apart, for the damage a second it always dealt.
- **A side Power Strike throws small foes across the line to the middle of all it takes** (`CastState.thrownFrom`), back first
  (`TURNS_ALOFT`, `enemy.ts`): off the one he turned to they went on from him more than aside, and laid out as they stood one flew left
  with its head to the right and looked thrown the other way. `lab cleave --scenes across` says each one's own way; the mean hid it.
- **Thunder Crescent, Bull Rush and Iron Bellow break the floor** as Wrath does (`fx/heavedFloor.ts`: cracks, slabs, jets, a wall of
  dust; `BREAKS` in `fx/brokenFloor.ts` are the colours). They were rings, discs and a sun drawn flat on the floor. Thunder Crescent and
  Iron Bellow throw small foes (`throwAside`): the first's stood there flashing, and the second's text said they were hurled back.
  Tune: `stormWave`, `stormReach`, `chargeLook`, `roarLook`, `heavedFloor`.
  - **The storm acts on the place** (from the owner: "need to have VFX that integrates into the environment more"): `fx/stormReach.ts`
    leaps it to up to seven props beside its lane, on the face each draws, and to earth in the floor, lights and scorches what it
    strikes, and leaves its rent smouldering. `lab cleave --encounter crescent` finds the lane with the most props beside it (`laneAmong`).
    A struck stone's light stands 1.3 m up at least: lower, it burnt a white patch into the paving.
  - **Bull Rush scoops foes up off their feet** (`hoistOf`, `entities/carry.ts`), the one straight before him the highest: carried
    along the floor, his own body hid it from behind and his shield did through his eyes. Lifted 62 cm its head left the view: 50,
    a hand's breadth further off (`CARRY.gap`). One too heavy to throw is driven along the floor as before.
  - **No clean rings**: Bull Rush's air bursts read as a bubble he ran in, Iron Bellow's hoops as a range marker. Force shows in what it
    moves: his wake of dust, the roar's ragged front of dust and grit, foes doubled over the shoulder that
    drives them. One that can fall is held `CARRY.folded` s into its fall, its trunk brought down over the shoulder (`DOUBLED` in
    `models/fallPose.ts`, by how far `felledWay` is past 1, in the crowd's script too), each turned and rolled its own way, and it
    falls on from there as it's thrown. Leaning back, as in a fall, three of them sat in the air side by side. An elite is bent back
    (`CARRY.driven`). He drives low into the stop (`crash` in `chargeOf`) before he leans back against it.
  - **A two-hander is barred across him** as he charges, both fists on the haft and its head out broadside (`RAM` in
    `models/warrior.ts`): in his guard it was a thin spike seen edge on. A foe at his side bends and turns in to him
    (`CARRY.bends`, `faces`), each is thrown at its own height and speed, and a light of his own follows him from behind
    (`lightHim`), held out of the pool's reach for the run: the torn floor's lights took it. What he meets bursts (`ramBurst`).
  - **The first foe met is a blow of its own** in his eyes: sparks and dust off the shield (`shieldCrash`), which is knocked up
    (`player.lastBlock`, read as `blockHit`). A stone the storm strikes glows where it went in, cools and smokes (`burns` in
    `fx/stormReach.ts`): pale smoke in the flash was a ball of cotton on it.
  - **A charge through his own eyes** (`fx/chargeEyes.ts`, `RUSH_SWAY` and `RUSH_SHIELD` in `models/warrior.ts`): the view drops, pounds with
    each stride and is thrown at the stop, air streams past, and the shield leads, driven on into them at the stop (knocked back at him, it
    left the view as they flew). An effect that waits for the brace must outlive it: the air removed itself before he ran.
  - **What's struck keeps its colour**: these skills set `struckAt`, so a foe takes the faint `STRUCK_FLASH`, never the white one.
  - **Props rock on their foot** (`fx/propRock.ts`, `Prop.turn`): struck by the storm, or near the roar or the crash. A new prop look passes `turn` on.
  - **Dust is paid for by how often it covers the view**, on a phone above all: half of it before his own eyes. With two puffs a frame there
    and his wake too, Bull Rush covered the picture twice over. `lab perf bullRush --device phone --view first --ab` says the fill.
  - **The Patch server stands in for each look** (`server/patch/skillLooks.ts`): a new `fx/` module of a skill is named there too, or its build fails.
  - **A two-hander stays in both hands through Iron Bellow**: arms flung wide, the left let go by 1.5 m.
- **Turnabout** is a lone one-hander's own skill, on the right button where a shield's block or a pair's would be (from the owner: "one
  sword and no weapon in off hand was not implemented I think"). `skills/turnabout.ts` steps to the foe, takes hold of its
  shoulder and turns its back to him, dazed, and open for `TURNABOUT.open` seconds to one cut that counts as a backstab.
  A heavy foe recovers sooner; a boss isn't turned or opened (`openBack`, `takeOpenBack` in `combat/seized.ts`). Numbers: `TURNABOUT`, `data/balance.ts`.
  - **His hand is on the foe** (`gripOn`, `fistHold`): on its right shoulder, which goes across him as it turns, so the foe is always
    turned that way. Posed by keys alone, the hand closed on air and the foe turned by itself. Through his eyes the wrist lies
    under what he holds: at it, his forearm hid the whole foe.
  - **He steps in a little to its left** (`TURNABOUT.aside`; not through his eyes), facing it all the way (`DashOpts.faces`): straight at it,
    his own back hid the hand, the foe and its turn. Without `faces` he turned to the way he stepped and his hand closed beside it.
  - **He drags it round to his right** as it turns, and turns with it (`TURNABOUT.drags`, `draws`; not through his eyes): straight
    before him, his own back hid the hand and the pull from the camera over his shoulder. His next blow is for that foe wherever he points,
    and he stays turned to it till then (`openedBy`, `KEEPS_OPENED` in `player.ts`): turned back to the view, his strike went by it.
  - His hand keeps to the line of its shoulders wherever that's nearest his own (`gripOn`): kept to the one shoulder, it was left half a
    metre short as that went round. Longer than `TURNABOUT.lasts` 0.76, the cut after it was pressed too early and lost.
  - It's turned in his hand first and sent off once it's round (`TURNABOUT.turns`): sent off as it turned, it left his reach at once
    and span by itself.
  - **In co-op**: `lab coop --scenarios turnabout --class warrior`. His own game turns its copy of the foe at once (`twistedOwn`,
    `entities/enemy.ts`); by the host's reports alone it came round half a second late. What a hand may take must leave out `ally`, a
    partner's stand-in: on the host his copy took hold of its own.
  - A lone one-hander's saved bar with nothing on the right button is given it (`keepAttack`, `loot/loadoutFit.ts`).
  - Film it and the cut after it: `lab cleave --shots oneHanded:Sword:seize,oneHanded:Sword:seize:eyes`.

## Tuning it

Every number below is a `tunable`, tried with no edit and no reload:

- **In play**, on a preview or a dev build: F8, Fine tune. Sliders for each group; what's moved survives a reload, and Copy
  changes puts `name.field=value;...` on the clipboard. Its list is `GROUPS` in `src/dev/tune.ts`: a line a slider.
- **In the pose studio**, in seconds: `npm run pose -- tools/pose/motions/spin-shield.json --tries "spin.sits=0.1|0.2|0.3"`, or
  `--set "spin.sits=0.3;spin.dips=0.1"`. One number of a keyed move is its row and column: `fangs.body.3.turn=-20`.
- **In the lab**: `--tune` with the same words, on any command.

Then write the numbers chosen into the code:

| Name | What | Where |
| --- | --- | --- |
| `brace` | how long a hold takes to gather | `BRACE`, `combat/heldStrikes.ts` |
| `powerStrike`, `powerEach`, `powerQuake`, `powerLane` | what each way hits, how hard and how far | `POWER`, `data/powerStrike.ts` |
| `twinFangs` | when its two cuts land | `FANGS`, `data/balance.ts` |
| `fangs` | his body and his blades through it: `cut`, `body` keyed | `models/fangsPose.ts` |
| `spin` | how he throws himself round | `models/spinPose.ts` |

Its cost and damage are the skill's own (`data/classes/warrior.ts`). How long a foe lies is `FALL`
(`models/fallPose.ts`), compiled into the engine's script, so it's changed in the code.

## Not judged by the owner yet

Twin Fangs' and Steel Tempest's motions are first takes seen from outside, made to be tuned. Through his eyes both are as
they were, and a two-hander's Steel Tempest too.

## Where a Power Strike will land

From the owner: "need better VFX for poke power strike... to indicate why foes in the line suddenly died... and preview a line
attack before I release cursor", then "what about side power strike, is it telegraphed too ? so the user knows what they are doing".
`fx/strikeGround.ts` draws the ground, `shownOf` (`combat/powerStrike.ts`) says which shape and who is in it: a lane for a thrust, a
curved arrow the way the blade goes for a cut across, the circle that will break for an overhead, a wedge from his feet for an upswing.

- **What is outlined is what is struck.** The preview and the blow ask the same functions (`foesInLane`, `foesRound`,
  `weaponTakes`). A cut's and an upswing's are settled once, as it lands (`settle`, `skills/cleave.ts`): he turns and steps in on the
  way, and read afresh as the blade went round, one marked was missed and one never marked was hit. Those marked as he let go are
  struck unless they got well away (`promised`). An upswing is shown from where he'll have stepped in to (`powerReach`): shown from
  where he stood, it marked nobody till he had let go.
- It shows only as he gathers past his strongest, filling; full and gold, it is a Power Strike and those in it are outlined red.
- Each it will strike has a ring under it: from behind or through his eyes the outlines of a line of foes run into one.
- It stays till the blow lands: let go, a strike is a cast of its own, and gone meanwhile it blinked.
- A thrust's spear of light (`fx/thrustLane.ts`) hangs over the whole lane a quarter of a second: gone with its point, nothing said why
  the last one fell. It is drawn over the bodies it goes through, or the first of them hid it. After a thrust or a cut across the
  ground is a streak burnt the way it went: left as it was, it still looked like an aim.
- **Check it with `lab cleave --shots <gear>:<weapon>:marked`**: each way in turn at nine husks spread in and out of reach, one behind
  him; it fails where one marked isn't hit or one never marked is. Do it for a two-hander, a pair and one weapon alike: with a sword
  and shield alone it passed while a maul's upswing marked nobody. Its pictures: `across`, `crush`, `thrust` (an upswing with an
  axe or a mace), `thrustTop`, each with `:eyes` too. Its numbers are on F8's Fine tune (`strikeGround`, `thrustLane`).

## A side strike goes round

From the owner: "side swing does not visibly swing according to arc shown in strike preview". The checks held who was hit, never
whether the weapon went where the arrow says: it stalled 4 to 13 degrees into the first body, then his arm folded home.

- **One clock** (`combat/powerSweep.ts`): the pose, the fire along the ground and the lab all ask it how far round he is. Change how
  the strike goes there, never in one of the three.
- **The pose** (`models/sweepPose.ts`): the weapon level at arm's length, his hand leading. An arm can't cross his chest past some 65
  degrees: his back turns him the rest of a forehand (`from` to `chest`), less of a backhand (`back`). What his hips can't
  turn as he steps in, his back does.
- **It is slow enough to follow, and its streak stays** (`speed`, `fullLife` in `fx/swingTrail.ts`): at 20 rad/s a fresh reviewer lost the weapon
  across the front, two frames of 30. Under 16 his trunk jerks as it starts. A pair at full strength burns gold as any weapon does.
- **It goes through them all**: neither checked in a body (`swing.impact`) nor kept off one (`cleave.bodies` is empty). Kept off, the
  head hung before each foe and jumped past.
- **What he can throw flies along with it** (`throwAside`, the carry `sweep` in `entities/carry.ts`): out from him and the way the
  weapon goes, 3 to 4 m. Only knocked flat, they sank down where they stood as the blade passed. His arm is fitted round
  nobody it goes through, nor in any cut round one that flies (`witnesses` in `skills/cleave.ts`): by their limbs its tip hung before
  one and flicked up 20 cm off another (`its tip crept`). `lab cleave --shots oneHanded:Sword:across:top` films it from above.
- **Its fire is the strike's own arc** (`fx/cutSweep.ts`, its look `fx/sweepLook.ts`): a crescent of flame that follows the
  weapon round by the same clock and tears from its tail, with the ground split and burning under it (`fx/brokenFloor.ts`). Its
  thin parts are cut off in the shader: left in, they lay over his eyes' view as a brown veil. Its flames differ in height and
  lean: alike and evenly spaced, they read as a comb.
- **Only seen from outside.** Through his eyes a side strike keeps its own keys, without the check in a body.
- **Try it in the studio** in seconds: `npm run pose -- tools/pose/motions/power-maul.json` (and `-pair`, `-greataxe`,
  `-shield`), which prints where the tip is at each beat. `lab cleave --shots dual:Axe:marked` holds the game to the same
  (`tools/lab/page/powerRound.ts`). Their `steps` makes him step in, as he does in play: without it the hips turned further than the game's.
- **A press made while his last cut still finishes is the next cut's** (`early` in `skills/cleave.ts`): its pull was put down to the
  cut finishing, so after a Maul's slow one the side he pulled to was lost.

## Bare hands

- **He runs light** (from the owner: "berserker build should run light... no momentum almost"): `Player.footing` is `QUICK` with nothing in
  his hands, `WEIGHTY` with a weapon or a shield. From a run he stops in 1.0 m, against 1.9 m armed.
- **A fist marks what it hits as a weapon does** (`combat/fistMark.ts`; from the owner: "uplift the effects to the same level as
  armed"): the crush's burst at the side of the body it met, thrown the way it went, bigger with its charge and his Frenzy.
- **A streak comes off a fist on its way out alone** (`models/fistsThrown.ts`): drawn home it goes as fast.
- **Wrath shows what it will take** as it gathers: the foes outlined, a slam's round on the ground.
- **His heavy blows knock foes down as a Power Strike does** (`fistFells`, `combat/fistMark.ts`): a punch charged to the full, Pounce's
  landing, every form of Wrath, each eighth punch Rampage lands. A fresh reviewer had called them weaker than the armed ones with
  brighter effects than those: they burst over foes who went on standing.
- **Bloodrush goes through bodies, a boss's too** (`DashOpts.parts`, `Player.pushOff`; from the owner: "should go through enemies, thats
  its point for berserker"). The bodies' own push (`separateEnemies`, `world/collision.ts`) shoved common foes on before him, and a
  boss or a dummy stopped him where he met it. As it runs nothing pushes; for half a second after, he and one he stopped in are eased
  apart. It runs on up to 2.6 m to come out behind one that gives no way, and throws each it strikes to its own side.
  `lab rush --scenarios through` (`--canary`).
- **Wrath breaks the floor** (`fx/wrathBreaks.ts`; from the owner: "needs to uplift VFX"). It was veins drawn flat on the paving. Now
  his rage winds up him into his fists, cracks run out from where they land, and fire and broken plates come up as the break reaches
  them. A quake throws small foes into the air, and a hook throws the one it hit off to the side its
  fist went: left standing behind his back, it was seen to do nothing. Tune `wrathLook`.
  Glow particles as big as a fist read as popcorn, so the fire is ribbons. The lab asks for reduced motion: what an effect leaves
  out there is never filmed nor held to the flash limit.
- **Pounce's landing rolls out over the ground** (`ROLLS`, `pounce.ts`): the nearest is off its feet first and each bends back before it
  goes. Thrown in one frame, they rose bolt upright in a row. Its light is before him: under him it bleached his own back.
- **Pounce, Bloodrush and Bull Rush are aimed while held and go as their key is let go** (`SkillDef.aimed`, `skills/dashPreview.ts`; from the
  owner: "we need to show preview.... like the jump trajectory and effect on the enemy", "with trajectory preview and hit targets"):
  his way lit by the held strike's own shapes (`fx/strikeGround.ts`; a leap's arc through the air, `leapGround`), a ring and an
  outline on all it will strike, a word over a big foe (Stun, Interrupt, Too close), red while a release would cast nothing. Bull Rush runs
  itself through ahead (`runAhead`): each foe it would carry slows it, a boss stops it. Let go over a cast they go at once, over a
  dash they can't ride they wait for its end (`Player.waits`). `lab held --class warrior` (`--gear bare`, `oneHanded`) casts each at packs
  and fails a foe marked and not struck, or struck and not marked. The way is gone over with the dash's own push off props (`runOn`): stopped at
  the first prop his body touched, the lane ended at a pillar he only brushes, and left out two he then struck.
- **Pounce needs 2 m to a foe's body** (`POUNCE.near`; from the owner: "lets disable pounce if <2m distance") **and breaks off a boss from
  8 m of it alone** (`POUNCE.far`: "when its <8 meters he should not be interrupted"); a Brute it stuns from any distance it can leap.
- **Pounce goes 16 m and over 3 m high** (from the owner: "he needs to leap higher to compensate for increased range"), eight metres still in 0.4 s.
  He passes over bodies (`parts`) and over props lower than his arc (`clears`), a taller one stopping him as on foot. As he lands, everyone within
  4 m and 120 degrees along the leap (`POUNCE.fells`): small ones are thrown down out from him (`carryEnemy`'s `blast`), a big one is stunned for `pin` s and drops what it was doing, a
  boss drops it with no stun (`interruptEnemy`, told to a host as a daze of -1; not one changing its phase),
  "Interrupted" said over it and nothing begun again for 0.8 s, by a leap of `far` (8 m) or more alone (the owner's rule). The damage is the target's alone. The
  floor breaks over just that wedge (`fx/pounceBreaks.ts`), and the camera goes up with him by part of his height, or he left the screen.
  `lab cleave --shots bare:Sword:pounce,bare:Sword:pounceBig` holds all of it.
- **A dash is seen on him, not behind him** (`fx/rushWake.ts`: ribbons off his joints, Bloodrush's and Pounce's). The camera follows him,
  so a trail on the ground slid off the foot of the screen, a red blur. Joined place to place the ribbons were lightning (he goes half a
  metre a frame), so they're evened and curved. Under each stride the stone cracks.
- **Rampage is boxing** (`flurry`, `models/warriorFists.ts`): jab, overhand right, lead hook, rear uppercut, a beat each, the
  other fist at his jaw, each turn of the trunk loading the next. Wide alternating swings, tried first so the fists showed from
  behind, got "doesn't look like boxing at all" from the owner. From behind, straight punches are hidden by his back: the
  overhand over his shoulder, the hook round him and the uppercut beside his head are what is seen. His feet turn and his heels
  lift only where `legs.rooted` is set. Try it alone with `npm run pose -- tools/pose/motions/rampage.json --film --views back,left`.
  Through his own eyes he still throws straight ones by turns.
- **Each of its blows acts as it looks** (`COMBINATION`, `rampage.ts`): its burst goes the blow's way, the hook reaches those at
  his sides, one inside his arms is set back to their length, the uppercut and any blow that breaks a small foe's poise sends it
  reeling (`ROCKS`). Before that they leaned on him and hid every punch. `lab cleave --scripts fists` says how far each was driven.
- **A foe's body gives under a fist** (`rocked`, `combat/fistMark.ts`, by `Enemy.reel`, as under a weapon): round with a hook, back from a
  straight, down under an overhand. No fist called it, so foes flashed white and went on standing, and brighter bursts never mended that.
- **A hook lands as his chest comes square, then turns through.** Turned before the blow, the arm trailed behind the chest and the shoulder
  read 72° past its range; the elbow made to swing back into range flipped half a metre in a frame. Move the trunk's keys, not
  the elbow. `npm run pose:test` (`boxing.test.mjs`) reads every frame of it in 2 s; `TOLD=1` prints them.
- **Rampage builds on the ground, not in flashes** (`BREAKS`): a light a blow would flash five times a second.
- **No lane under a punch, no dust at a fist**: seen from behind, light on the ground straight away from the eye stands up as a
  flame between the two of them (the ground cracks under the one hit instead), and dust at chest height hung there as pale puffs.
- **The film's pack is held off till the first blow, under the crosshair**: left to walk it stood inside him and hid his fists, and a
  punch goes where the crosshair is. The thin line behind him in a dash is the page's cursor trail.
- **Film them** with `lab cleave --shots bare:Sword:fists,bare:Sword:wrath` (`:eyes` through his own): each in turn at three husks, each must hurt somebody.
