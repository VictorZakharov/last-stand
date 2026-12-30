# Trials implementation notes

Paths in each section are relative to the directory named there. See [the scene and fight sequence](trials.md) and [the lab checks](../../tools/lab/page/TRIALS.md).

## Skills

`src/combat/skills`

- **The warrior:** `cleave.ts` (Rending Cleave), `crescent.ts` (Thunder Crescent), `powerStrike.ts`, `twinFangs.ts`, `bullRush.ts`, `raiseShield.ts`, `tempest.ts` (Steel Tempest), `ironBellow.ts`, `colossusForm.ts` (temporary attacks in `colossusActions.ts`, form in `combat/colossusState.ts`: read `docs/agents/colossus-form.md` before changing it); `slash.ts` draws the blade arcs Thunder Crescent, Steel Tempest and Bull Rush throw or spin; with both hands empty, `savageFists.ts`, `pounce.ts`, `rampage.ts`, `bloodrush.ts`, `wrath.ts`, `unchained.ts` (His fists, below; Frenzy is `combat/frenzy.ts`). A cut draws no arc of its own: its mark is the trail its blade leaves (`fx/swingTrail.ts`), and an arc laid flat at its tip's height drew a second one, level across the view while the cut through the eyes ran down it.
- **The mage:** `splinterBolt.ts`, `voidLance.ts`, `glacialNova.ts`, `starfall.ts`, `maelstrom.ts` (its look is `fx/firestorm.ts`), `hollowStar.ts` (key 3 beside Maelstrom, a new bar's 3 still Maelstrom: a black hole that can swallow only small non-elites (heft at most 1), its look `fx/hollowStar.ts`, a foe's fall `entities/swallow.ts`), `blink.ts` (Veilstep); and the staffs' own spells by school, `cinderburst.ts` (fire), `stormcall.ts` (lightning, its arc `fx/stormArc.ts`), `lifethread.ts` (healing).
- **The ranger:** `ranger.ts` (the bow's shots and arrows), `arrowRain.ts` (Hailfletch), `crimsonFlight.ts` (Seeker retains the save id, taps and held shots both follow the release aim, `lab crimsonflight`), `moonleap.ts` (retired, `data/retired.ts`, `lab moonleap`), `snarebloom.ts` (key 3, #1056), `strawman.ts`; `hedgeward.ts` stays registered, off his skills, its data `HEDGEWARD` in `data/retired.ts` (#1056); `quarryMark.ts` stays registered, off his bar, for its future (#401, #564).

## Sound and camera

`src/core`

- `clips.ts`: a skill's recorded sounds (`src/audio/sfx/`), each fetched and decoded the first time it's wanted (Moonleap's as a hero binds it, a wave starts with a hero who has it, or the leap is aimed or cast: `wantMoonClips`), and played by `playClip` in `audio.ts` through the effects' level, compressor, volume and hall as a voice is, counted in the budget. Till a clip is in, or where it never comes (offline before it was fetched, no WebAudio), its procedural stand-in plays, so a press is never silent. `lab moonleap` reads each as WebAudio is asked to play it; `lab sound <module>.<sound>` renders it (`--clips=false`: its stand-in).
- `renderer.ts`: `soarView(m, pull)` lifts the close views' camera with a hero held aloft and pulls every view out by a share of its distance (over the shoulder tipped down a little more, `SOAR_TIP`), eased while called each frame as `liftView` is (Moonleap): the close views follow the floor under him, not his model's lift, and a leap 6.5 m up left him above the frame.

## Enemies and hero poses

`src/entities`

- `deepstone.ts`: the Deepstone Guardian, the Trial's guardian (`entities/bosses/deepstone.ts` registers it, its model
  `models/deepstone.ts`: a massive knight of grey-blue slate in hard banded plates, carved in great scrolls and edged
  in gold, a crested helm with curled horns, a long mask, a heavy brow and two narrow eyes of cyan light, pink and
  blue crystals growing out of its back and pauldrons, a lantern in its chest). Its
  attacks, each warned through the boss kit: a fan of shards in lanes along the floor, a beam from its slit aimed
  until `beam.lock` s before it fires and stopped by what stands in its way (`beamLength`, `propTopAt`: a column
  shields a hero), from its second phase a stamp of gold runes rolling out (jumped or dashed), and a swipe up
  close; gold runes under it before each great attack, its plates cracking off phase by phase, the lantern its
  weak spot (`openWeak`). `sentinel.ts` its statues, kneeling asleep (invulnerable, a `dormant` action) till
  their `wakeAt`; a wake and the Guardian's coming are one `guardianWake` fx (`guardianWakeAt`: a glyph, its helm
  lifting, the stone shuddering and cracking, rising in a shockwave), and each wears an aura (`auraOf`: a drifting
  glow, motes, a footfall's dust and `guardianSounds.step` each step). Its attacks: the swipe a sweep of eight ring
  slices lit in turn; the shard fan its fists slamming and a pillar at each lane's end; the beam gathered in the
  lantern, then a core, glow, haze, two helices and travelling rings from it (faint: looked down from over the
  shoulder they lie over each other, and brighter they blew him out white), a pillar and cracks where it strikes,
  and it swings after this game's hero as it burns (`beam.turn`, 0.42 rad/s, for `beam.life` 2.6 s, the Guardian turned
  with it, `brain.burning` holding its AI off meanwhile; its ribbons made at its whole reach and squeezed to its
  length: from Kenneth's round 16, "laser eye should follow charecter around", "attacks are very easy to dodge");
  its lantern's lights far off (`lights`, past `lights.far`: three bolts struck down 0.7 s apart where he's running
  to, his pace led by `lead` and at most `most` m, each warned by runes `mark` s before; a stop or a turn slips them,
  "something longer range");
  the stamp rings throwing up stone. The burning beam checks the chest against its path after cover, then clips
  its drawn length at a raised frontal shield. Keep the full hit test for the next tick or the shield loses its
  block feedback. Up close every other blow is its smite (`smite`, `DEEPSTONE.smite`, round 18: both
  fists locked over its helm through a 1.35 s warning of gold runes and rising motes, its carvings and lantern
  blazing, then hammered down 3.1 m before it, the floor cracked in gold, crystals up round the crater, a hero within
  3.4 m struck for `smite.hurt` times its damage and thrown off it, `p.knock`). The Sentinels besides their slam sweep an arc
  every other blow up close (`slash`: warned by the arc burning onto the floor, `slashWarnAt`, and struck along the
  way it was warned, not its facing as it strikes, which follows the hero) and throw a stone from 6.5 to 18 m at most
  every 5 s (`hurl`, `stoneAt`: the stone in its fist, `userData.stone`, drawn from as it flies on the Brute's arc
  to where the hero stood, its landing ringed). The swipe's blade was drawn behind the Guardian from the first (its
  ring slices laid round +y, which lies behind once laid flat), its sparks and hit before it: both arcs are laid round
  -y now. It walks by the foes' paths (`chase`): steered straight at him it wedged
  between the altar's boulders. The Sentinels draw their own bodies (`EnemyDef.ownsBody`): pooled, the swarm's
  baked poses had no kneel or wake and the rig swapped under it, its ankles jumping 15 m. `npm run lab --
  trialfight` (`--canary` clears the beam's line, which must then reach him, and brings back the old walk).
- `landPose.ts`: the hero's landing out of the Waking Stone (round 19, `game/trialRise.ts`'s way back): a crouch laid over whatever the model posed, as the float is, `Player.land` its weight, his hips dropped `LAND.drop` with it. A thigh's pitch is the legs' IK's (`rig.ts`): `-x` takes it forward, so the float's note of `+x` forward holds for the trunk and not the thighs; set the other way, the front leg went up behind him. `lab trialshots` reads it to its full and back to none, and pictures it.
- `scenePose.ts`: a hero's poses for a cutscene, weighted in over his own animation by `scenePose.weight`; while it's over 0 what he carries is put away and his hands opened, as for floating (`player.ts`). Round 22 (Kenneth: "far too goofy... mostly just the head"): the body near still (`stand`, `belt`, `present`, `shift`, `brace`, `peek`) and his head and neck turned to the cutscene's `look` within a man's reach (`HEAD_TURN`; bowed past 47 degrees the neck went past its range, `models/anatomy.ts`). A shoulder's `-x` takes the arm forward, as the walk swings it: round 21's poses read it the other way, and his arm went out behind him. A pose laid over `animate` is drawn only once the body's world matrices are made again (`updateMatrixWorld`): the lab's reads made them, so its checks passed while the arm stood at his side. Round 24 (Kenneth: "when he just starts to walk (cave cutscene), his right hand is inside the clothing"): a pose names an arm's joints only where it moves them, the rest at ease (`EASY_ARMS`, tunable: 0.2 rad out, the elbow 0.38 bent, a hero whose hem flares hung wider by `ClassDef.restArmsOut`, the ranger's 0.14), and a cutscene walking him on his own legs keeps his arms held (`PoseNow.arms`, swung a little with his opposite thigh): with the walk's weight 0 the mage's staff carry and his arcana's green hand came back, and at 0.07 out his hands hung 2 to 8 cm into his robe, belt and hem as he set off (`lab walkhands`).
- `swallow.ts`: a foe falling into Hollow Star's hole (`combat/skills/hollowStar.ts`), the enemy fx `swallow` (the protocol's part `hollow-star-1`): the game that simulates the fight picks the closest eligible small foes and kills them (`takeDamage` past their life, a kill like any other), and every game plays the fall from where its copy stands: each stage by how far its feet are from the core, never by the clock, each easing into the next: dragged off its feet and leaning back far out, lifted and tipped feet first onto a spiral that quickens as it closes (`(r0/r)^0.85`), tipped within 3.8 m (a man's; further for a bigger foe), and only in its last 2.6 m stretched along the way in, up to 2.1 times and thinned all round (its volume kept), arms trailing over the head, shrunk from 2 m into the core. Drawn out 3.2 times, a husk was a streak some 5 m long reaching back from the sphere; tipped from 4.5 m, a brute or an elite lay flat 4 m out. `npm run lab -- swallow` (`--view top|third|first`) follows each foe frame by frame and fails a far one drawn out or tipped past 45 degrees, a jump between frames, a flat body. Stretched by the clock, a foe caught far out lay long and flat metres from the hole (from Kenneth: "mobs stretching while still far from it look flat and odd"). The fall is the foe's death (`Enemy.swallowed`, played by `updateDeath` in place of a fall or a ragdoll; `dieSwallowed` borrows a rig for it, a foe with none drawn in the swarm shrinking alone), the root's scale and rotation put back as it's done.

## Models

`src/entities/models`

- `colossusShell.ts`: `plate` wraps a row of the shared `colossusMetal.ts` map around each curved plate. The
  molten fissures follow its UVs. Separate tubes on a curved shoulder sank inside it. Check front and back in `lab colossus`.
- `deepstone.ts`: the Deepstone Guardian and its Sentinels (their plates, carving, crystals, the kneel and the wake,
  `GUARDIAN_WALK`) is [`docs/agents/deepstone.md`](deepstone.md): read it before changing the model.
- `heroAsOne.ts`: a slot is keyed by whether its material reads vertex colours (`slotKeyOf`): a merged slot
  takes its colour attribute from its first piece, and a piece without one gets zeros. The mage's ears (plain skin
  with vertex colours) and his neck (the same skin without) were merged into one slot, the ears first, and the neck
  drew black under his jaw wherever it showed past the head's own skin: ragged black blocks over the collar in
  Kenneth's close-up from before and below (round 24; the warrior's and the ranger's necks the same, 12288 vertices
  black each). `lab heroshade` holds every class's merged slots to no black vertex and pictures the neck close up as
  drawn; `--canary` (`heroAsOne.colours=0`) merges the two kinds again.
- `rangerLeap.ts`: Moonleap's body (crouch, spring, a gathered float with a slow sway, legs reaching down, a low landing), set over the walk's legs and returning how far the legs are its own (`legOwn`), which takes the leg IK's weight off (`legs.update`'s `(1 - leapOwn)`); her arms are left to the bow, as she shoots through it. Its share in the air is `LEAP_AIR`, which the skill's landing hold is made from.

## Quest and scenes

`src/game`

- `ruinsWake.ts`: the ruins' waking (round 20), E at the dormant stair with the Sunken Key: the door opened for good at once (saved before a frame plays), partners told (`ruinsWoke`), then twelve shots cut to the song (`SHOTS`, each on a section of `WAKE_MUSIC.ruins`, none over 4 s; four `STILL_SHOTS` under reduced motion), timed by the music's clock while it plays. Its moments (lights, bursts) run while the lab holds the clock (`holdWake`), or a held frame showed none; the key's place is in the stair's frame (`inStair`: world points in the stair's node drew it 38 m off); it rides his right hand's joint as last drawn (`palmOf`). `lab ruinswake` holds each shot at its middle and pictures it. Round 22: shown on his palm, then lifted off it in a ring of motes and carried to the lock (`KEY`, `FIELD`); his head turned to what wakes (`LOOK_AT`); the lanterns lit from the stair out, the rubble lifted and burst; the frame's light from a gloom to past its own (`LIGHT_ARC`, `liftScene`); and no village tune after it by the open ruins, as back at once it broke the spell: round 24 plays their own waiting song there (`RUINS_WAIT_AT`, Kenneth's Glass-Bedded Ruins: from the waking's end and whenever he comes back to them open, in the yard behind the hall, palisade to palisade from where the paths round to them start (`RUINS_YARD`, `ruinsHeard` in `data/sunkenTrials.ts`), let go 3 m out of it, never in the hall. It was a circle of 28 m let go at 32, which reached through the hall to the stash, the chronicle and the terrace's steps: from the owner, "standing near stash plays guardian deep music", "should be a better fitted shape": give a place's music the place's own outline, not a radius. `lab:test`'s `ruinsHeard.test.mjs` walks it on the village's plan, `lab cavemusic` in the game; in over 2 s, out over 1 as he goes down, the cave's track in over its own second meanwhile; asked for as none while paused, kept where it was, and never cued, so a quest's state moving on never starts it again). A waking a harness holds (`holdWake`) opens nothing: the key's turn opens the door (`onKeyTurned`), so `lab cavemusic` opens it as the turn does. `lab ruinswake` reads the waiting song (after it, paused, walked off, back), the look and the smoothness, each with a canary. A shot's own `fill` is how many times as strong the cold fill lights it: the third, across the dark ruins after the key, read 0.044 of lightness under a floor of 0.05, the key alone on black. The seal's light on the door (`SEAL_LIGHT`) comes up with its rune, weak and 16 cm off the stone, so it grazes the carving and the rune reads over it; the strong one (`BREAK_LIGHT`) comes as the seal breaks. One strong light half a metre off, on at once, had turned the door flat teal in a frame and hidden the rune (`lab ruinswake --shots 4`). The seal's sparks and chips fall to the stair's own floor (`SEAL_BREAK.ground`; `src/fx/AGENTS.md`'s `particles.ts`), and its smoke is let go 0.9 m before the door: at the lock itself the door cut each puff along a hard line.
- `trialsQuest.ts`: Hollis's second quest, the way into the Trials (part 1, from Kenneth's design): offered once the hero has reached wave 15 on a battleground (`trialsAvailable`: his best wave, reached or banked anywhere), taken up by his reply (`acceptTrials`, the talk's `trials` act); the crack in the ruins stays shut till then (`lockRoom` in `rooms.ts`: its hold says the rocks don't budge over him and opens nothing, and its fallen stone is heard shoved, `trialsLock`, `core/sounds/rubble.ts`: the lock is asked only as the way is used; heard moving aside as he goes down), walking into the chamber is its step done (`roomEntered`), and the stone's first use after lets the tracker go (`touched`) till part 2 opens the trial. On hero selection `shareJourney` carries the key, door, awakening and journey to the stone across profiles (`questTrials`) in the active save slot. Wins and skills stay per hero. In co-op nothing is sent (the chamber is a house of `ROOM_IDS`, so a partner in it is away as in any house: the protocol's part `trials-1`). `lab trials` walks it.
- `caveMusic.ts`, `chamberWake.ts`, `discovered.ts`, `sceneCamera.ts`, `sceneClock.ts`, `sceneSkip.ts`, `trialFight.ts`,
  `trialIntro.ts`, `trialReward.ts`, `trialRise.ts`: the Trials' cutscenes, their fight and reward (Hollis's quest and the
  ruins' waking are covered here): read [`docs/agents/trials.md`](trials.md) before changing one.
- `run.ts`: Continue clears every cooldown but a skill's flagged `keepsCooldown` (Hollow Star also uses `fixedCooldown` so gear cannot shorten its minute).

## Interface

`src/ui`

- `sceneCaption.ts`: a cutscene's narration line (`game/sceneCaptions.ts` says what and when), drawn by the engine on the skip prompt's layer (190) at the screen's foot in the display face on a dark band, so `layerAlone` keeps it over a scene whose panels are hidden. Its words panel grows to the band (`grow: 1, minWidth: 0`): without it each letter wrapped onto a line of its own. `lab trialscenes` reads the captions and pictures them.
- `sceneSkipPanel.ts`: a cutscene's skip prompt (`game/sceneSkip.ts`): E's key cap and "Hold to skip" (on touch
  "Hold the screen to skip", no cap) at the bottom right, a gold fill along its foot as it's held, in a layer of its
  own (190). A cutscene hides the panels (`showPanels(false)`), so the kit shows that layer alone meanwhile
  (`layerAlone` in `kit/panelLayers.ts`, `showLayers` in `kit/panel.ts`, as photo mode's `photoLayersOnly`).
  `skipPrompt` reads it for the lab (`tools/lab/page/sceneSkip.ts`).
- `screens/skillEarned/`: a Trial skill earned (round 19, `game/trialReward.ts`'s `skillEarned`): shown once he's
  back and the screen lit, never in the Deep or under the way's dark (`readyForIt`, then `SHOW_AFTER`). Two steps in
  one box, each its own `.se-step` (the kit draws `.hidden` as none): the skill's icon (painted in a gold ring by the
  sheet's `paint`, its glyph where it has no painting), name, words, its key and what it displaced (still in his
  book), Next; then how to change skills, by the mouse or by touch as the input in hand is, Got it. Escape goes on from
  the first step, so the second is always seen. `?go=win` on a dev build with `?pr1130Trials` wins the Trial at once and forgets
  the earning first (`game/pr1286Go.ts`). `lab ui
  --states skillEarned,skillEarnedHow,skillEarnedTouch` (the touch one: buttons a finger's height, no mouse words),
  `lab trialreward` (the card after a real win).
- `screens/trials/`: the Waking Stone's card in the stone chamber (`game/trialsQuest.ts`'s `trialStone`): the class's trial by name (`data/trials.ts`'s `TRIALS`), what waits below and what it earns, Begin (the trial isn't open yet: part 2, said in the card) and Leave; Enter or Space begins, Escape or Leave puts it away (a dialog, `ui/dialogs.ts`). In the modals' frame at `--ui`, its buttons a finger's height on touch, its picture smaller on a short screen. The quest panel shows the quest from its start till the stone is touched (`questTracker.ts`'s `shows`: Hollis's hunt first while it's on). `lab trials --screens 1920x1080@1,844x390@3` holds it within the window. The engine draws it from `trialsSheet.ts`, rule for rule from `_trials.scss` (a change to its look goes in both); `lab ui --states trials` holds it drawn, no page paints (`check:kit` asks every screen for its state).
- `sealedDoorMark.ts`: the sealed Sunken Door tried before Hollis's quest (round 23, Kenneth: "you should get the labels (same labels for Hollis's house and where he is above him)... If did not reach wave, should say in text there in the same way"): a say over the door itself, just above the stair's own prompt (`labelPoint`, `SEALED_SAY.over`: 3.2 m over the stair's foot it stood off the top of the screen and over the village's name), in the hand-in marker's gold: "Sunken Door · sealed" and under it the wave still to beat (`RUINS_KEY.notYet(TRIALS_WAVE)`) or "Speak to Brother Hollis in the library" once it's reached. Held 5 s, then faded over 1.2 (cut at 5 s with reduced motion); it replaced the floating line over the hero. With the wave reached, the library's door marker, the one over Hollis and the minimap's gold ring light (`hollisAwaits`, read by `houseMarks.ts` and `minimapGpu.ts`) till the quest is taken up, past the say: 5 s is no time to walk there. `lab sealeddoor` (`--canary`: the other state's words).
- `slotFace.ts`: a skill with no painted icon is drawn as its glyph over a shade of its colour, the colour read back from the page's slot (`faceOf`), which the browser gives as `rgb(r, g, b)` whatever the skill wrote: the shade is made from it by `faded`, never by putting an alpha's hex after it, which threw in `addColorStop` and left the slot showing the skill bound before (Moonleap on 3 drawn as Snarebloom, `lab moonleap`'s bar picture).

## Rooms and ruins

`src/world`

- `groundDisk.ts`: the village's ground is one disk with rectangular holes where something goes down under it (the ruins' sunken stair, `stairHole` in `data/trials.ts`), its uvs the plain disk's so its maps lie as they did. A hole is cut 0.12 m inside the walls round it: cut to their outer faces, a hairline of the sky showed between the ground and the stair's side wall from above. What lies 0.8 m down or deeper is drawn only where a line from the eye reaches it through the hole (`underGround.ts`, [`village-culls.md`](village-culls.md)).
- `houses/trials.ts`: the Stone Chamber under the ruins (the Trials, part 1), a room as a house's is but under no cottage (`House.way`, `House.out`, `House.zoom`): an island of rock in a vast cavern, its edge broken into crevices dropping 58 m to dark water, its roof of rough layered rock 46 m up, the Waking Stone floating at its middle; built of the pieces in `trials/`, whose AGENTS.md says how (its shape, its guard, its 10 lights, its costs). No foe is in it but the Trial's own, once its stone's Begin is pressed (`game/trialFight.ts`, among `ruins.ts`). `lab trials` reads the stone's light off the frame and walks him at the rim. Built by `buildIsland` with the chamber's own options (`CHAMBER_ISLAND`), which the Guardian's Deep builds again larger. Round 16 (Kenneth: "make sure you can go around the rocks ... shuffle them a bit, more around the edges"): the island's rocks stand from 0.6 to 0.95 of the way out to the guard, and two a body is kept off stand either heaped against each other or 1.5 m apart by their footprints as drawn (`WAYS`, `narrows`, `footOf`), the stalagmites the same; the stone's stir and wake (`core/sounds/stone.ts`) are a low grind and a rumble alone, their hiss of grit and air taken out ("some static sound ... remove it").
- `trials/islandLive.ts`: from above, the cavern's slices and the portal's stones are covers of the houses' rule
  (`ROCK_COVER`, `areaCovers`: copies of their materials marked `areaCover`, swapped back with the switch off), so the
  arch's ghost by the eye's height applies over the shoulder alone; under the rule the arch's own fade stays whole
  (but under it or between the camera and his chest, `archOnLine`) and the rule thins it where it hides the passage
  (from play: "the arch should partially thin too, to show passage"; its own ghost laid over the rule's hid it). The
  "christmas tree" once blamed on the arch was the walls' caps: lids over the cut tops fading to the room's black
  over 30 m, stepped like the stairs' walls. They're left out while the rule cuts the rock (its ghost stands round
  the tunnel then, and the fog of war hides what their black did), from play: "this christmas tree is an odd way to
  thin", "and still black walls". `lab trialzoom --spots` stands at the arch close and the steps' foot for them.
  The teeth play still found ("still seeing christmas tree") were two things. From over the tunnel behind the mouth,
  the ghosts of the slices over it (`OVER_TUNNEL`): their foot there is the front's rock round the mouth seen from
  behind, unlit, black teeth stepped either side of the steps; left out there (`behindMouth`), the tunnel's walls
  and the arch stand for what stops him. From over the chamber with him in the mouth, the arch taken away whole
  under him (`under`, from before the rule, when its ghosts lay three deep over him): the hole cut in the front's
  rock for it showed the room's black. Under the rule it stays (`ARCH_UNDER`), the rule opening it over the floor
  he sees, one layer as three. Under the rule the slices over the tunnel aren't cut
  by the eye's side of the mouth (`overMouth`): turning the camera across it faded them in and out, and their fade's
  twins, blended copies the rule doesn't open, drew the rock whole over the passage until the fade ended ("the
  passage to the right (up the stairs) sometimes disappears briefly... while geometry thinning settles"). For the
  same twins a slice went and came back at once under the rule for a while (`SLICE_CUT_AT_ONCE`, now a canary):
  turned round him below the steps, slice 15 eased through its twin for 450 ms, whole over the view ("briefly
  geometry blocks after cam rotate", read in his own game by `lab join`); cut at once, each slice the turning eye
  passed popped in or out beside the arch ("if you rotate camera here, you will see flicker in this area"). Now the
  twins of what the rule cuts are covers of the rule too (`areaCovers` in `fade` mode, `TWIN_COVER`: a copy of each twin's
  material marked as the rock's own covers are, its opacity the fade's, `Fading.materialsSwapped`; it keeps the
  twin's blending, no depth written: written, the light in the air read it out past the drop and glowed in the fog,
  `lab trialtunnel --glides`), so a slice eases out and back opened round him as it stands. The shaft of light over the stone goes as the camera stands in it
  (`shaftInEye.ts`: from 4 m of its axis in to 1.5 m past its foot's half width; from above before the stone its
  planes were a veil over the frame, "its the beam from above, we need to hide it too, when its directly in the
  eye"). The
  cave's rock near the camera is dropped whole, its ghost too (`nearGone`, `docs/agents/sight.md`'s three
  rules): before the mouth turned across it, its ghost lay over the passage ("unless obstacle touches the camera").
  The tunnel's closest zoom keeps the camera over its walls' tops (`TUNNEL_ZOOM.least`, 0.34): at the game's closest
  their upper part was cut with the roof and the caps, shown only to a camera over them, weren't, the walls half
  their height with the dark over them ("why I only see half the wall in top down.. rest is black"). Past the tunnel's
  zoom it still did, at the steps' head and the landing ("why I only see half the wall? you keep fixing it 5 times
  already"): the walls' upper part (`upper` in `tunnel.ts`, its rows from the fourth to `WALLS_UP_TO`, the ninth)
  is a part of its own now, kept from above under the rule, which opens it where it hides ground he sees, and cut with
  the roof without it (the caps then stand on the walls' foot as before). Only the arch's crown is the roof. A slice the eye stands outside of still goes
  whole from above too, its foot left as a ghost, and the rule opens what still stands: with every slice left to
  the rule, those between the camera and him were a third left, slabs of rock across the chamber's floor from high
  up (from play: "this geometry in my face from high up, is not expected"; `lab trialzoom --rock`'s rock over the
  view). The ceiling and the tunnel's roof still go whole from over them, and the dark round the tunnel, the
  chamber's reveal and its veil stay the room's. Half of the rock left as its ghost was as solid as
  the rock over his dark figure in the tunnel: it leaves the houses' third (`docs/agents/sight.md`'s three rules).
- `houses/trialsDeep.ts`: the Guardian's Deep (part 2's battleground, Kenneth's round 15: "boss fight should not be happning in the cave lobby... similar spot with island, but much larger"): the chamber's island built again by `buildIsland` under a larger shape (`DEEP_SHAPE` through `shapedAs` in `trials/shape.ts`: a reach of 30 m to the chamber's 15, its cavern's walls 92 m out, its roof 66 m up), no tunnel (both lanterns at the rim lit in its place: still 10 lights, 2 casting), the Trial's ruins round its stone (`trials/ruins.ts`, which the chamber builds no more), and its way back a rune circle at its south rim where he's set down (`HOUSE.out`, its leaving `game/trialFight.ts`'s). Reached only from the chamber (`House.from`), built as a trial first needs it (`later`). `lab trialfight` pictures it wide and says its cost: 86 draws and 625k triangles from above, 113 and 729k over his shoulder (the chamber's 69 and 555k).
- `places/ruins.ts`: the old ruins behind the hall of heroes (`RUINS`, `CRACK`, `STAIR`, `BACK_*` in `data/trials.ts`), over the whole ground between the hall's back wall and the palisade (Kenneth's round 14: "More decor in the back, more ruins, more detail, make sure accesible from both sides, move entry, redo it, make entry wiser as well"; his screenshot of round 13's crack, a dark split boulder against the hall's wall, was near black). The way down is a sunken stair on the hall's middle line (`trials/stair.ts`), 3.6 m wide, in a hole cut in the village's ground (`groundDisk.ts`), a court of old paving before it; to the west an old shrine's corner, a fallen column and a statue's plinth with its feet; to the east a colonnade carrying its architrave; the hill's boulders behind; flagstones along the ways round either side of the hall (`BACK_PATHS`), lanterns on posts beside them. Its object is still `crack` (`data/places/ruins.ts`, named Sunken Stair; held as a door, shut till Hollis's quest, `game/trialsQuest.ts`, its foot choked by fallen stone till then). The trees keep off the back ground and both ways (`builtAt` in `villagePlan.ts`: three stood in the east way) and the grass thins there (the meadow's mask in `village.ts`). By night the lanterns' glass (the village's `M.lantern`, lit by itself), the pale coping and the glyphs' glow, and one light of the pool coming up the stair from its door, cold (`DEPTHS`: its strength by the night and the way being open, held while the hero is within 30 m and refreshed every frame the village is drawn, so it goes out by itself as a run, a room or the hall is shown); without it the stair under the hall's shadow stood near black, its walls and steps lit by nothing (the manager's round 15: "sunken stair and ruins readable at night"). An additive vertex-coloured unlit pool and halo tried for the lanterns drew as dark discs over what lay under them. `lab trials` walks both ways to the stair by the walk's planner (`page/trialsWays.ts`). Round 16: every block 0.1 m or taller is a `wornBox` (`trials/worn.ts`): dents, chips, broken corners, cracks; the paving stays plain.

## Lab checks

`tools/lab/page`

- `browserTurns.ts`: frames stepped with the browser let go after each (`untilOnBrowserTime`), for a wait on work
  done in the browser's own time: since Begin readies the Deep under the dark (fea6c4989), the way holds dark till
  its build and warm-ups are done, and `lab trialfight` and `lab trialshots` waited with `lab.until`, which never
  yields: the Deep was never built and the trial never came on, in the lab alone (a player's browser runs its tasks
  between frames).
- `chamberBright.ts`, `chamberWake.ts`, `deepIntro.ts`, `discovery.ts`, `guardianWake.ts`, `masonryLaid.ts`, `rubbleAside.ts`,
  `ruinsPieces.ts`, `ruinsWake.ts`, `sceneMotion.ts`, `sceneSkip.ts`, `sealBreak.ts`, `sealedDoor.ts`, `sealLit.ts`,
  `shardSpin.ts`, `stoneTurns.ts`, `trialBegin.ts`, `trialCamera.ts`, `trialGlow.ts`, `trialRocks.ts`, `trialShots.ts`, `trialStatues.ts`, `trialTunnel.ts`,
  `walkHands.ts`: the Trials' cutscenes' and places' checks are [`TRIALS.md`](../../tools/lab/page/TRIALS.md), moved out of this file as it passed
  60k characters again (round 28): read it before changing one.
- `cutsceneCamera.ts`: a cutscene's camera read frame by frame (`cameraFrames`, `cameraMotion`): its turn's speed,
  acceleration and jerk (each rate a mean of three frames, as one frame's read is mostly the clock's rounding), its
  move's speed and acceleration, the frames it jumps, and the hero's facing, held to `CAMERA_MOST` (45 degrees a
  second, 120 a second squared, 1500 cubed; 9 m/s, 14 m/s squared). A step into or out of a frame dark past 0.92 is a
  cut through black, counted and not judged; the hero's facing is not read while he shrinks into the stone (his
  spin there is the black hole's). Written apart from `trialCamera.ts` so any scene's check can take it (the biome
  intros' had none). Its fastest turns are named with their moments (`peaks`), which found the chamber's tracking
  shot.
- `heroShade.ts`: `lab heroshade` builds and merges each class as a player's hero is (`HeroAsOne` on a root of its
  own, `sync(0)`) and counts the black vertex colours in every merged slot that reads them; then the side's hero is
  merged again (`invalidate` and the rebuild's 24 frames stepped) and his neck pictured from the front, as he's
  played and bared (all but his neck and ears hidden, and he merged so), its pixels found by the `parts` look by mesh
  (`partAt` on `Drawn.shown`, its meshes named `neck`), not by a part's colour: the engine shows a flat colour graded,
  and the neck's name is shared by a few meshes. From his side and from below his collar hides his neck (0 pixels), so
  the front alone is read. The ranger's standing collar and beard hide it from the front too (what shows between them
  is his head's own skin), so with nothing bared the check found 0 pixels of him and failed for having read nothing;
  as he's played, a hidden neck is said and not judged. The neck is found in him taken apart (`pause`): merged, his
  pieces are on a layer no camera draws. **Its canary went unseen once the necks had a colour and a map of their own**:
  `HERO_AS_ONE.colours` 0 merges vertex colours and none only where all else is alike, so the canary and one read
  beside it give his neck his ears' colour, map and roughness first (`neckAsEars`).
- `moonleap.ts`, `moonleapSounds.ts`: the recorded sounds are read as the game starts and stops their buffer sources (`ClipTap`, the prototype's `start` and `stop` wrapped), each start's time by the game's clock with its delay added, held to the leap's moments read off the game (her aloft state's first frame and last, the mark's opacity as drawn, the battle log's headshots). The headshot's impact is its decoded buffer's first sample over a tenth of its loudest: cut at its window onset it sounded 13 ms after its hit, at its sample 2. Its sounds canary is a leap of its own (the aloft canary's leap plays no headshots): the impact 120 ms late, the float never stopped, the mark heard every frame (which fills the budget: a loose goes unplayed too).
- `moonleap.ts`: `lab moonleap` taps Nockshots through the float with the aim on the nearest husk's drawn head, and counts headshots by the battle log's sink (`setLogSink`, set back to none as it ends), not by damage numbers. A plain arrow is told from a moon arrow by `G.projectiles`: a moon arrow is an effect, never a projectile. Its canary clears the aloft state every frame of the float.
- `skillsKept.ts`: `lab skillskept` holds every skill each class lists at another commit (`--against`, origin/main;
  read by git from its class files, `node/mainSkills.mjs`) to this tree's, from Kenneth on Moonleap: "the ability
  that it replaces does not get removed from the game". A skill retired on purpose names its successor in the
  class's `replaced` (Hedgeward, Snarebloom Arrow's) and passes, said: held to the fork's older main it reads so.
  Its canary takes the class's key 3 default out of its skills and his book.
- `swallow.ts`: `lab swallow`, Hollow Star's fall read off the drawn root (its scale and turn) frame by frame. A foe swallowed keeps its fall's record (`Enemy.swallowed`) after the game lets it go, so its end is `removed`, not the record cleared (waited for so, every run timed out at the core). Its length is the root's height over its width to the power 2/3 (stretched `long`, thinned by its root: read as the plain ratio, 2.1 read 3.1), and a body shrunk under 3% of its size is read no more (its last frame read 0 and a jump of 5.6). The player's view is pictured in a second cast of its own (`lab.screen` steps frames the measure would miss), cast over the shoulder even `--view first`, then V into the eyes: through them the hole opens at the crosshair, 18 m out, past the foes. The close-ups (`lab.picture`) frame with a narrow lens: at 9 m from the core they showed its halo alone.
- `talkThreads.ts`: `lab talkthreads` walks Brother Hollis's talk by his card's own buttons (`talkOffered`, the replies as the card numbered them), path by path from his first node, in each state his quests stand in, and clicks each action at the end of its path. A reply is told by itself, not by its node and index: his hub's replies are one list shared by the nodes his talk opens on, and counted a node at a time, every hub reply read "never offered" at the nodes whose state hides it. The card an action leads on to (the key given) is read too, or it is a node the walk never reaches. Its canary plants a dead end and a duplicate in his nodes.
- `trials*.ts`, `runesOnStone.ts`: `lab trials`', `lab trialscost`'s and `lab runes`' checks' notes, a bullet a
  module, are [`TRIALS.md`](../../tools/lab/page/TRIALS.md),
  moved out of this file as it passed 60k characters: read it before changing one of those checks.

## The Wardens' order's stone

`src/world/trials`

Kenneth asked for the whole area reworked ("with the ruins, better models, more detail, etc. Make sure it all look
amazing and coheasive", #1696). Above the ground it was near-black blocks stacked at random beside pale ones, below it
plain rounds and one crazy paving from rim to rim. Now one people built all of it: one pale worn limestone, one set of
mouldings, one mark (a split diamond of bronze round a turquoise heart, first on the columns' collars), the hooded
Wardens over the ground as under it, paving in rings about what matters, ivy above and none below.

- `orderStone.ts`: a moulding is a profile swept round a square plan (`moulded`) or a round one (`turnedStone`), its
  arrises chipped where they stand out and its hollows shaded; `baseLines`, `capitalLines` and `copingLines` are the
  profiles every place shares (a base's foot goes `BASE_SUNK` into what it stands on: over the stair's door, laid on the
  wall's top edge, it hung 4 cm down the wall's face, 1096 cm² of it, so the gable is set up by as much); `emblem` the mark; `ivy` runners over a wall's face; `aged` weathers any of it. Colours
  are shares of the material's own, about 1: the village's `ruinStone` takes them as they are, the chamber's dressed
  stone with a `tone` (its greys are about a quarter). A new piece of the Trials is built of these.
- `ruinWall.ts`: a wall in courses that meet edge to edge, cut round a window, its top broken in one falling line; a
  stone is laid only where enough of the course under it stands, so no tooth hangs in the air. `paving.ts`: rings and
  ways of fitted slabs, low and level (from play, slabs standing proud read as stones in the way).
- `wardenStand.ts`: the giants' own carving (`wardenStatue.ts`) at a man's size on a pedestal, and one broken across.
  Their eyes are the stair's `breath` glow, so they light as the ruins wake.
- `flags.ts` cuts the old flags round a `FloorPlan` (`CHAMBER_FLOOR`, `DEEP_FLOOR`), its ways a little higher and paler
  than they are. It reaches out to the guard whatever the island's size: at a set 20 m the Deep's paving ended in a
  straight edge across the floor. Past `PLAIN_PAST` its slabs are plain, or the Deep's floor doubles in triangles.
- `worn.ts` wears a block 5 cm at a corner, not 7 over twice the reach: every block read as a cushion. A stone still in
  its place takes `wear` under 1.
- The pieces that go over the door as the rubble clears fly over the gable (`ASIDE.gableTop`).
- `window.__trialsLook()` (`src/dev/trialsLook.ts`, developer mode) flies the camera to set views, for pictures.
- **The stair's side walls and the ruins' lanterns** (`stair.ts`, #1696): a wall seen down its length shows the end of
  every stone that stands past its neighbour as a dark slot, so the side walls' stones are laid within 1 cm of flush,
  6 mm apart, with the mortar's bed 24 mm behind their face; what's behind the bed or under a step is left out
  (`bared`), all but the lowest 3 cm, which `lab trialrocks` reads a step's footing by. The ruins' lanterns are lit
  iron and horn of their own (`ruinIron`, `ruinHorn`): the street lamps' unlit black read as holes by day.
- **The ruins' age** (`centuries.ts`, #1696; Victor: "Too new, was better before"): each stone was weathered on its own,
  pale and clean to its neighbour, so the whole read as cut last year. Once the ruins are built, `centuriesOver` lays one
  weather over every mesh of `ruinStone` where it stands in the world (crust, streaks, damp, moss, lichen, bronze gone
  green), its colours alone. A new piece of the ruins takes it by being in `ruinStone` before that pass. It reads ivy
  and bronze by how strong their colour is. The caverns are out of the weather and take none. Grass comes up in the
  court's joints (`grassTufts`, laid after `settleFallen`, so no stone rests on a blade).
- **The ruins' damage** (`broken.ts`, #1696; Kenneth, of the first try: "still looks new ... walls need to be damaged, not
  just weathered"): colour alone read as a new wall with dirt on it. The stair's side walls have fallen in at `BREACHES`
  (earth and roots behind, their stones settled on the steps under them, the way down left clear to the other side);
  `standsTo` is how high a wall still stands, which its courses, its mortar bed and its parapet's gaps all follow.
  `ruinWall` breaks through `brokenThrough`'s knots (stumps and gaps, not one flight of steps), each stone at the edge
  split on one plane (`knocked`), and takes a `crack` past which the wall leans. The door's own wall stays whole
  (`lab masonry`). What's broken rolls numbers of its own, so nothing laid after it moves.
