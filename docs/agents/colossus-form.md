# Colossus Form (the warrior's)

The owner's design (Kenneth): "He turns into a towering stone-and-iron giant, about twice his size, for 8 seconds.
Every step shakes the ground and knocks foes aside, his swings are huge slams, and the camera pulls back to show it.
It changes how the warrior plays for that window."

Every number below is `COLOSSUS` in `src/data/colossusForm.ts` (live in a dev build: `lab --tune colossusForm.scale=2.4`),
and the skill's own in `src/data/classes/warrior.ts` (cost, cooldown, duration). The figures in its tooltip and the
guide are read from them.

## Where it sits

- **Added, never in another's place.** Key 4, listed before Iron Bellow, so each key's default is unchanged (a key's
  default is the last skill listing it, `defaultLoadout`): it is chosen in the loadout editor, for any weapon style,
  bare hands too (no `needs`). Every existing warrior skill stays where it was.
- **The warrior's Trial skill** (Kenneth: "we are doing the Colossus skill instead of the boomerang"): locked till his
  hero wins the Trial (`src/data/trialRewards.ts`, `src/loot/earnedSkills.ts`), out of his book and off his keys till
  then; the win puts it on key 4.
- **Cost and cooldown:** 40 Energy, 50 s; a 0.5 s cast (his roar as the stone climbs him); 8 s.

## While it lasts

- **Size:** his model's root grows to `scale` (2x) over `grow` (0.5 s), an overshooting ease; the gear grows with
  it (it rides his joints). The leg IK reads the world scale, so his feet stay planted and his stride slows by itself.
- **Taken:** blows hurt him `taken` (60%) as much (`Player.takeDamage`).
- **Unshaken:** nothing stuns, roots, seizes or knocks him back (`unshaken` in `Player.stun`, `root`, `seize`, and his
  knock cleared each frame).
- **Pace:** he walks at `pace` (85%).
- **Steps:** each `stride` (2.6 m) walked, and never two within `stepEvery` (0.7 s: at most 1.43 a second, under the
  1.5 Hz flash rule), the floor is shaken round the foot that came down: dust, grit, a dull dark ring (no flash),
  a small shake on his own screen, a thud, and every foe within `stepRadius` (3 m) struck for `stepDamage` (60) and
  thrown `stepKnock` out (the class's `knocksUpTo` still keeps big foes standing).
- **Slams** (`SLAMS`: his weapon and fist skills, `formed` in `combat/colossusState.ts`): reach and radius `slamReach`
  (x1.6), arc `slamArc` (x1.3, at most a half turn), damage `slamDamage` (x1.6), cast time `slamTime` (x1.3: slower,
  harder). After each instant one lands, a ring through the floor where it struck (`slamAfter`): a shockwave, cracks,
  debris, dust, a shake, and every foe within `slamRadius` (2.6 m) struck for `slamShare` (half) of its damage. A
  channel among them (Steel Tempest, Rampage) is swung bigger and harder but rings nothing (its ticks would ring the
  floor many times a second).
- **The camera:** over the shoulder and from above, the boom pulls out to `boom` (1.7x) with his growth, damped as the
  boom always is (`setBoomScale` in `core/renderer.ts`). Through his own eyes only `eyes` (0.4) of the growth is
  shown: the view rises a little and the arms are a little larger, never twice (motion sickness), and the helm's
  pieces are hidden.
- **The shell** (`entities/models/colossusShell.ts`): stone slabs and iron bands on his joints (greaves, tassets,
  belt, back and breast, pauldrons, bracers, helm and crest), runes and a visor glowing ember (`COLOSSUS_GLOW`), each
  piece growing in turn from the shins up to the helm. Its materials are the hero's kit's (stone with the rock maps,
  hammered iron, `kit.glow`), its geometry made once and shared; its meshes draw alone (`heroAsOne` would merge them).
  Its pipelines are made at load: the skill's `warm()` returns `ColossusShell.samples()`.

## Its end

The shell falls off him piece by piece over `shrink` (0.6 s), helm first, each slab tipping out and down, spinning and
shrinking, dust and stones from each, while he shrinks back. Then everything is as it was: his model's scale, the
shell hidden, the camera's boom (`finish`). A reset, a class switch or his model thrown away ends it at once
(`endForm`). Cast again while it lasts, it lasts on from now.

## Sounds

`src/core/sounds/colossusForm.ts`, of `core/audio.ts`'s voices: a rumble and grinding stone as he rises, a low thud each
step, a heavier one each slam, stones crumbling at the end; quiet, under the music's level.

## Co-op

The cast replays on every game as every skill does, so each shows the form; `StateMsg.cs` carries the seconds left so
a game that missed the cast (a joiner mid-form) takes it up (`formOfPartner`). Its steps and slams go through
`hitEnemy`, dealt only where `dealsDamage(by)`. The protocol's part `colossus-form-1`. A guest's hits are held to
`hitMost` with `slamDamage` over his class's biggest base only while his form is on as the host knows it
(`Player.slamsUntil`, set as his copy steps the form, and `COLOSSUS.heardFor`, 1.5 s, after it: his reports come a
little late), and on the fight server by his reports' `cs` (`HeroCopy.slamsUntil`, `headless/fightPeer.ts`). Raised
for every warrior whatever he did, it loosened the cheat bound by 1.6 for all of them (the PC Manager's review);
`lab colossus` holds the bound to his own before and after the form (`--canary=bound`). `lab coop --scenarios
colossus --class warrior` reads both screens: 2.00x on each, a step struck once on the host (the host's copy steps
and deals nothing), the shell crumbling on both (`--canary`: the host's copy deals its step itself, read as 2).

## The preview's seed

Its own seed (`loot/prColossus.ts`) went with its PR: on the Trials' PR (#1286) the preview gives every hero his
class's Trial skill earned (`src/loot/pr1286Skills.ts`; `?skills=locked` locks it again).

## Not settled

- The icon is a placeholder glyph (no `src/ui/skillArt/colossusForm.webp`): a painted one is Kenneth's to approve
  (`npm run icons`).
- The numbers are first ones, to tune by feel.
