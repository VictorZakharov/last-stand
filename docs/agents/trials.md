# The Trials

From [`src/game/AGENTS.md`](../../src/game/AGENTS.md): the Trials' game side (Hollis's quest and the way in, the
ruins' and the chamber's waking, the way to the Trial and back, the Deep's intro and fight, the reward, the scenes'
clock, skip and camera, the caves' music), a bullet a module in its alphabetical place, moved out of that file as it
passed 60k characters (round 28). The places as built are [`src/world/trials/AGENTS.md`](../../src/world/trials/AGENTS.md),
their checks [`tools/lab/page/TRIALS.md`](../../tools/lab/page/TRIALS.md).

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- `caveMusic.ts`: the Trials' music (`CAVE` in `data/music.ts`, from Kenneth's two pieces): The Shaft of Light in
  the stone chamber, Iron Crown Siege in the Guardian's Deep (faded as a fight's), both kept decoded while he's below
  and let go once he's back up, so neither is fetched before his first way down; their files are left out of the
  worker's install (every `.mp3` and `.webm` is: `MUSIC` in `scripts/pwa.ts`) and kept once fetched. `musicWanted` in `main.ts` asks it first.
  `lab trialfight` reads them unfetched in the village and each heard where it plays (`--canary`: the chamber read
  for the Deep's track).
- `chamberWake.ts`: the Stone Chamber's waking (round 21), on his first way down as he comes to the tunnel's
  mouth (not each visit: every trial brings him back before the stone, and the scene would stand between him and
  it), the chamber saved awake as it begins. Cut to `WAKE_MUSIC.chamber` (55.49 s) by the music's clock while it
  plays: 16 shots of 2 to 4 s (`SHOTS`, each on a section of the song; `STILL_SHOTS` under reduced motion), the
  hero peeking from the mouth, walked out on his own legs (`Player.sceneStep`, which the seized branch honours and
  which lets him walk, not stagger), then stood near still, his head on what wakes (`scenePose.ts`, `LOOK_AT`). The beam
  strikes on the song's hit (`BEAM.at`, 34.011 s, measured by `npm run music -- onsets`). A seized hero faces as
  the cutscene says: over the shoulder his facing followed the staged camera's look (`lookFacing`), and he stood
  with his back to the stone. `caveMusic.ts` plays its song while it runs and keeps it decoded while the chamber
  sleeps. `lab chamberwake` holds each shot at its middle and the beam to the frame. Round 22: the kerb's 3.5 cm
  settle gone, the crystals and the rim's lantern lit in its place (`ChamberLook.crystals`, `lantern`); the shards
  off their heap all at once and dancing (`STONE_WAKE.dance`, `DANCE` in `world/trials/stone.ts`: a gyroscope, a
  vortex, a helix round him, a burst, home), the stone's idle tricks four now; the frame's light from the sleeping
  dark (`DORMANT_LIGHT`, trials/islandLive.ts) to past its own after the beam (`LIGHT_ARC`). `OLD_SHARDS` is the dance's
  canary.
  Round 28: before the beam, a shot up the shaft from the altar's foot at the star in the roof's opening (`STAR_LOOK`,
  32 s, `sees: 'star'`, its lens narrowed to 34 degrees: at 70 the star was 1% of a frame read 0.039 light, near black);
  `lab chamberwake` reads that shot by the star's crack (`subjectOf`).
- `discovered.ts`: the Trials' discovery scenes seen once a save slot, not once a hero (round 25, Kenneth: "you can only see it once, even if you switch characters... you only discover it once"; the owner: once a save slot): the key handed over, the ruins' waking and the Stone Chamber's, kept in local storage as a list a slot (`last-stand.discovered`, `["ruins","chamber"]`, by `saveKey`; moved and erased with the slot, `loot/slotData.ts` `SEEN_LISTS`). Missing, it's made once from the slot's heroes' quests (a door opened, a chamber woken); present, even `[]`, it's read as it is. Read once a page and again on another tab's write or a cloud download's. The cloud save carries the list in its `shared` part, joined with each device's copy, so a scene seen on one device plays on none there (from the owner: "shows once per device, and not once per account"; `loot/cloud.ts` `SEEN_LISTS`, `lab cloud`'s `scenes`). The key, open door and journey to the stone carry over on hero selection within a save slot (`shareJourney` in `trialsQuest.ts` reads the other heroes once per loaded profile). Only a Trial win and its reward belong to the individual hero. The way down, the Deep's intro and the victory stay each attempt's. Co-op: each game's own list; a partner's waking played round him counts as his discovering it, and is never played for one who has. The owner's reset: `G.trialsQuest.forgetDiscovered()` (or one scene: `'ruins'`, `'chamber'`). `lab discovery` (`--canary`: the flag a hero's own, `DISCOVERY_CANARY.perHero`). The ruins show awake to every hero once discovered (`ruinsShown` in `ruinsWake.ts`, round 25, Kenneth's choice: "you only discover it once"), while access to the way down stays within the save slot (`trialsLock` on `ruinsOpen`): a hero without the quest is told the way down is sealed to him (`RUINS_KEY.way`, `sealedToYou`), never that the door is, and no fallen stone is shoved.
- `hearthHandoff.ts`: Seat the Sunken Key by its compass rose on both palms. The mesh origin is midway along the key. Placing that origin over the knuckles put the rear points through Hollis's cuff. `KEY_REST` leaves 25 mm between the wrist and the nearest point, checked on both hands by `lab trialscenes --key`.
- `hearthReach.ts`: The opening shot of `keyScene.ts` borrows the hero's arms from below frame on “Here you are” until the cut at 1.75 s. Solve after the camera moves, with weapons stowed and the scene lens in every view. Pause `heroAsOne` for the shot or the merged sleeves disappear while the fingers still show. Resume on the cut and on skip. `lab trialscenes --key` checks both index fingers against the frame and the right against the exposed teeth. Hollis is holding the ring at the mesh origin.
- `keyScene.ts`: Hollis hands over the Sunken Key (Kenneth: "Where are the Hollis cutscenes?"): a 22.4 s scene in the library, played once for the player (`discovered('key')`, a second hero is handed it by the talk alone), begun from the talk's TAKE_KEY reply (`ui/screens/talk/talk.ts`: `keySceneWanted`, `playKeyScene`; `acceptTrials` runs as it begins). Eight shots on `SceneCamera`, five captions. `hearthHandoff.ts` borrows Hollis's rig for the first 14.3 seconds, freezing his rounds with `scholarTalk.atFire`. The ordinary key turns the latch in `world/trials/hearthKey.ts`. The slab clears the adjacent blocks before sliding aside. The same gilded key geometry is used here and in the stair's wake. Restore his act, the lock and the stone at the cut back to the hero and on skip. Hold E skips it; `updateKeyScene` runs from `updateTrial`. It keeps its own copy of `palmOf` so as not to import `ruinsWake.ts` (a cycle: `Cannot access 'turnKey' before initialization`). `?go=key` on a dev build with `?pr1130Trials` (PR 1286's preview, gone since it merged, had it on) plays it at once. Use `lab trialscenes --key` for this scene alone. Its held shots read the open and rounded vowels and the silence after, and verify that the mage's shared resting geometry is restored when skipped. `hollisVoice.ts` drives the five captions and `scholarSpeech.ts` from the recorded word timings. `core/hollisScore.ts` plays the cello, viola and violin parts through Music while the village track rests. `lab sound hollis --clips=false` renders the strings alone.
- `sceneCamera.ts` keeps `worldArms` on the shared shot, including shots cut to under black. Otherwise first person
  hides the hero and draws his arms over the stone and skill ceremony. From the eyes, start on the first shot so
  the camera never glides through his head. The selected view resumes when the shot lets go. Check with
  `lab trialscenes --eyes trial` (also `key`, `ruins`, `chamber`).
- `sceneCamera.ts`: every Trials cutscene's camera (round 28, Kenneth: "smooth throughout", "no snap on a cut
  within a scene: hard cuts only through a fade", "continuous, no pop" in and out): a scene says each frame where its
  shot wants the camera (`follow`), and the camera follows on two critically damped springs one after the other,
  stepped exactly, so its speed and its acceleration both change smoothly however that jumps. A new shot within
  `FOLLOW.across` of the last is glided across; further, it goes through a dip to black (0.16 s down, 0.34 up), the
  camera put on it at the black. It begins on the player's own view (`begin`; the way to the Trial's glides onto its
  first shot however far, `begin(true)`, the black being the way's own), and ends by the views' glide back
  (`end`, `stageCamera(null, ..., true)`: as long as the turn needs at 40 degrees a second, or through a dip past
  1.2 rad or 14 m, the shot's last motion carried into its start, `glideBack` in `core/renderer.ts`). A harness's
  held clock puts a shot on at once (`put`), which lets go any dip's dark. What a harness judges a frame by is
  the shot shown (`showing`: a dip's old one till its black). Before: up to 9241 degrees a second and 81 snaps a
  scene; after, 31 at most, none (`lab trialcam`). Two faults on the way: the way read its own veil off the frame,
  so the camera's dip read as the way's black and held it black (`veiled` in `trialRise.ts`); and a dip of the
  glide back interrupted by a shot left 0.27 of its dark on the frame, every chamberwake shot 0.73 as bright.
  The chamber's tracking shots follow the shards' middle no faster than 0.8 m a second (`trackShards`): looked at
  up close, its swing turned the camera 141 degrees a second. Gliding in from the view above however far (the way
  down), its springs come up to speed over `FOLLOW.inForFar` (4.5 s): over 2.4 s it moved 10.7 to 11 m/s.
- `sceneCaptions.ts`, `ui/sceneCaption.ts`: a cutscene's narration lines (`Caption {at, until, text}`, `showCaptions(lines, t)`), drawn by the engine on the skip prompt's layer (190) at the screen's foot, so `layerAlone` keeps them over a scene whose panels are hidden. The line's panel grows to its band (`grow: 1, minWidth: 0`): without it each letter wrapped onto a line of its own.
- `sceneClock.ts`: a cutscene's clock (`SceneClock`), the frames' own steps pulled toward the song's (`PULL`, a
  jump past `SNAP` taken whole): the AudioContext's clock moves in chunks of about 10 ms, so read raw it stepped 0,
  10 or 20 ms a frame, and every flying stone juddered (round 22, Kenneth: "the stones are janky"; `lab ruinswake`
  read 95% of a step in its worst second difference, 10% now, `lab chamberwake`'s rising tower 63%, 2% now).
  `SCENE_CLOCK.raw` is the canary's.
- `sceneSkip.ts`: every cutscene (the ruins' waking, the chamber's, the Deep's intro, the way to the Trial and
  back) is skipped by E held `SKIP_HOLD` (0.9 s, the doors' hold) through, a finger held anywhere on touch (round
  27, Kenneth: "hold E to skip, with a Skip prompt"): one press of Space, Enter or a click skipped each before, and a
  press meant for something else lost a scene seen once. A hold begins only with a press within the scene (the
  ruins' waking is begun by E held at the stair). Its prompt is `ui/sceneSkipPanel.ts`, shown from the scene's
  start (`skipShown`) and put away by `showUi(true)`. `SCENE_SKIP.onPress` is `lab ruinswake --canary skip`'s.
- `trialFight.ts` snapshots the average equipped item level at Begin. `trialWave` starts at 15 and adds half a wave per level above 15 up to wave 30. The four Sentinels and the Guardian share that wave. `lab trialscenes --gift` checks all five sets of stats at gear level 35 and checks the baseline, mixed levels and cap.
- `trialFight.ts`: the Trial's fight in the Guardian's Deep (part 2, `data/houses/trialsDeep.ts`), begun by the
  chamber's stone's Begin (`beginTrial`): the Deep built the first time and its pipelines waited for (`Arena.buildRoom`,
  `pipelinesReady`), the Guardian and its sentinels readied under the same bar (`warmFoes`), the hero lifted there
  (`trialRise.ts`), and the fight begun once he's down in it: four Stone Sentinels stood dormant on their plinths as
  statues, struck-proof, waking one every `wakeEvery` s; the Deepstone Guardian kneels behind the stone and comes
  (round 28, Kenneth: "come close, mini bosses dealt with, or shoot him"; `wakesBy`, said in `GUARDIAN_WOKEN`) as the
  hero comes within `wakeNear` (8 m) of it, strikes it, or has every Sentinel down, struck-proof through its
  entrance. Asleep it is struck-proof through the intro alone: struck-proof, every shot passed through it
  (`projectiles.ts` skips such a foe), so none could wake it. A blow is told by its `killer` (a foe's stray blow
  sets none); its AI holds it kneeling while `brain.dormant` (a daze or a freeze cut its kneel short). The old rule,
  two down or 32 s, is `OLD_WAKE`, `lab guardianwake`'s canary. Its foes are marked `brain.trial` (`game/trialState.ts`), which
  keeps them out of the room's rules (`showFoes`, `keepInWorld`, `separateEnemies`, `world/collision.ts`), and
  `TRIAL.on` arms him there and lets the yard's bounds go (`inYard`, `yardBinds`). A lobby's foes are each game's
  own, so in co-op each player fights his own trial. A win finishes Hollis's quest (`wonTrial`); a fall ends it, he
  lies `liesFor` s and is raised only under the dark of the way back (round 17, Kenneth: "When you die you must stay down": raised as it began, he stood up in the Deep before the veil came); the Guardian's gathering is hushed with its foes (`hushDeepstone`, `core/sounds/deepstone.ts`: the Void Lance's charge it borrowed was never stopped, a static hiss sounding on, `lab sound deepstoneBeam,deepstoneCut,deepstoneLeft`); either way, and by the Deep's way back (`backFrom`: a room reached from another,
  `House.from`, leaves into it, never into the village), he's put back before the stone in the chamber
  (`comeBack`), the foes cleared under the dark (`backToChamber`'s `onDark`, called as the screen is black: cleared
  once the chamber was lit, they stood in it a frame or more, Kenneth's round 16). Out of the Deep any other way (a run, a hero changed) ends it at
  once (`endTrial`, `cutShort`). `npm run lab -- trialfight`. Round 19 ("Fight scene should not begin until you
  actually begin trial"): nothing of it, its foes, `TRIAL.on`, its clock or the Deep's music (`caveMusic.ts`, which
  wanted it the moment the Deep was the room, under the dark or without Begin), before he stands in the Deep lit
  (`fightOn` after `riseToDeep` resolves, `TRIAL_HOLD`); its banner comes with the first wake, `firstWake` 2.5 s later.
  `lab trialbegin` reads it frame by frame, the Deep entered without Begin too; its canary starts it under the dark.
- `trialIntro.ts`: The shot order is Sentinels 0 and 2, then 1 and 3, then the Guardian. Stage their kneel without the wave spawn. Only the model rises until combat begins, and skip restores all five heights immediately.
  The Deep's boss intro (round 23, Kenneth: "6 to 8 s, skippable, reduced-motion safe... runes
  igniting, eyes lighting, all finished before they wake; fight and AI held"), played by `fightOn` once he stands
  in the Deep lit: the four Sentinels and the Guardian staged kneeling and struck-proof from the first frame (the Guardian
  as a `dormant` action, its `deepstoneComes` waking the one there), three slow shots (`SHOTS`: high over each
  side's pair, as from the ring's height every eye had a column in the way, then low under the Guardian), each
  guardian's eyes and runes kindled in turn (`KINDLE`, `brain.kindle`, which its model's slit reads) and a soft
  flash on it, then the fight's clock begun (`fightBegins`: the first wake `firstWake` after it). E held skips it
  (`sceneSkip.ts`), every guardian lit; with less motion its shots are still. The Deep's music plays through it
  (`TRIAL.intro`). An action's cleanup runs only when it's cut short, so the Guardian's entrance lets it be struck
  by an event at its end too: spawned at its coming, its spawn's end had done it. `lab trialintro` (`--canary`: the
  fight's clock from the intro's start, `INTRO_HOLD.oldClock`). Round 24 (Kenneth: "it should not show the character
  view at all, it should go right to the cutscene"): the way down ends still black (`riseToDeep`'s `keepDark`,
  `finishDark`) and the intro lights the screen over its first shot (`INTRO.fadeIn`, `darkenFrame`): lit by the way
  first, his own view showed for 59 frames before the intro took the camera; `lab trialintro` counts the frames lit
  between the black and the intro (0; its canary, `INTRO_HOLD.lateCut`, the old way). `lab trialbegin` now counts him
  arrived as the way is done, under that black.
- `trialReward.ts`: the Trial's reward (round 19): the first win with a hero earns his class's skill named in
  `data/trialRewards.ts`, kept in his profile (`trialSkills`, `loot/earnedSkills.ts`), once. Till then it's locked
  (`Player.locked`): out of his book, off its key, refused by a binding; a class's Trial skill is listed last on its
  key, so its default loadout put it there and the key read empty (`Player.unlocked` gives the key its own skill
  before it). Earned, it goes onto its key (`SkillDef.key`) in place of what was there, which stays in his book
  (`skillEarned` says what it displaced). The three named (`hollowStar`, `crimsonFlight`, `colossusForm`) came on branches of
  their own (Hollow Star #1307, Crimson Flight replacing Moonleap, Colossus Form, which took Reaver's Return's place, #1322) and were brought
  onto the Trials' (Victor: "Because this is a trials skill, lets keep it on trials PR"), each without its old preview
  seed: a dev build with `?pr1286Skills` gives every hero his earned once, as PR 1286's preview did before it
  merged (`loot/pr1286Skills.ts`; `?skills=locked` forgets it, `?go=win` with `?pr1130Trials` forgets and wins it).
  A class's Trial skill sits on any key (Colossus Form on 4). `npm run lab --
  trialreward --class <c>` (each class's own skill, a missing one a problem; `--canary`: the earning forgotten,
  earned twice).
- `trialRise.ts`: the way to the Trial and back (Kenneth's round 15: the UI gone, the stone's floating rocks circling
  him and lifting him chest first, weightless, then dark, then the battleground). The page's panels, the engine's
  labels and panels are hidden (`showUi`: a panel hidden by the page before is left as it was) and the frame is
  darkened to black by the engine's grade (`darkenFrame` in `core/renderer.ts`: a page element over the canvas was
  UI the kit never drew, `check:kit`), once dark over `VEIL.dark` and lit over `VEIL.light`, nothing flashing.
  The rise (`RISE`) holds him (`Player.seize`), lifts him (`Player.lift`) and lays him back
  about his hips (`Player.tilt`, turned in YXZ order so his facing stays his), a pooled light held on him
  (`RISE_LIGHT`: up in the cavern's dark he was a black shape), the shards drawn round him (`pullShards` in
  `world/trials/stone.ts`) and the camera on a shot of its own (`stageCamera`, `RISE_SHOT`): from the top view
  he was a speck behind the stone. With reduced motion he isn't lifted: dark and lit again alone (the lab's pages ask
  for it, so `lab trialfight` plays its first rise with motion and the rest without, both checked). Each step is the
  game's clock's, run from `updateTrial`; `wayStep` says where it is (for the lab's strip). Round 16 (from Kenneth:
  "float a bit, not much higher then the large floating rock... you get sucked into it, should be like a cool black
  hole effect... you get sucked out of the rock"): he rises chest out till it's a little over the stone's middle
  (`RISE.over`, `RISE.chest`), is drawn into the stone's black hole (`DRAWN`: `openMaw` in `world/trials/stone.ts`,
  shrunk to his feet's point by `Player.shrink` and carried to it by `Player.drift`, motes swirled in), then dark,
  and the way back is the same played out: the stone woken (twisting as when he touches it), the hole opened, and
  he thrown out of it on an arc to his feet before it (`THROWN`), the hole shutting after. Floating (`Player.float`,
  `entities/floatPose.ts`), his limbs hang loose and what he carries (`Model.carried`: the staff and the grimoire,
  the bow, the arrow in hand and the quiver, the warrior's weapons and shield) is put away and his hands opened, from
  a quarter of the float (from Kenneth: "When floating, remove staff/equipement"; it drifted beside him
  before): back before every pose and as a float ends however it ends (`letDown`, `Player.reset`). **Round 18**
  (Kenneth: "Its too zommed in, cant quite see the full pictue, its like a cutseen right of sorts"): both ways are
  shots of a short cutscene. The rise's (`RISE_SHOT`) is cut to as it begins, wide on him and the stone side by side
  from square to the line between them, on the side away from the tunnel's mouth, 11 m off and drawing in to 8.5,
  rising from 3.6 to 5 m and turning 0.45 rad round them through the rise and the drawing in; the way back's
  (`THROWN_SHOT`) is cut to under the dark, wide on the stone as the screen lights (the reveal), and drawn in onto him
  as he lands, his light held on him through it (in the chamber's dark he landed a black shape). Every shot is kept
  within 13 m of the island's middle (`keepOverIsland`: the cavern's walls stand 47 m out). At its end the views
  take the camera back over `THROWN_SHOT.back` (1.8 s, `stageCamera`'s `backFor`): a view switch's 0.45 s moved
  it 1.07 m in a frame from a shot 8 m off, the old way's cut a jump of metres. E held skips either
  (`skipped`, `sceneSkip.ts`): the rise straight to the dark, the throw to his own view by the same glide. The camera
  is this game's own, so in co-op each player watches his. `npm run lab -- trialshots` (each `--class`, `--screens
  1920x1080@1,844x390@3`): every frame of a shot frames his chest and the stone clear of the edges, the camera wide of
  him, him shown at the moments, the glide back under a metre a frame, both skips; `--canary` puts the old shots
  back (`holdOldShots`: 5 m off, cut back), read too close and a jump. Put down under the dark, the ground he can walk on in the room is made there and then (`putDown` asks `walkLength`, 210 ms for the Deep on the 4070 Ti): since main made the walk grid behind the frames in 1.5 ms slices (`prepareWalks`), the Deep's was half made as he stood there lit, and the village's first ask of it made the rest in one task (`lab trialbegin`, after the rebase onto #1326).
- `victoryScene.ts` runs the 10.2 s ceremony after the Guardian falls. Place the hero on the altar with `place` so the merged body's bounds move with it. Using only `drift` left just the hands and skirt visible. The altar's two low lights would shine through the legs here, so the ceremony uses its own fill. `skillGift.ts` draws the class symbol above the knuckles. The last glints settle after the 9.04 s music cue, with no extra motion in reduced motion mode. Hold E to skip. The first win grants the skill before the scene and its card opens back in the chamber.
- `lab trialscenes --gift --film --class ranger --screen 1280x720@1` records the actual collapse and ceremony. The lab applies lethal damage after a short lead-in and mixes the game's crumble and score with the captured frames. The dev shortcut `?go=win` (`?pr1130Trials`) clears the bodies immediately, so it only shows the ceremony.
