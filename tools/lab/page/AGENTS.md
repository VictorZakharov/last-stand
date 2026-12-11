# `tools/lab/page`

- `coplanar.ts`, `decorFaces.ts`: every curio's faces (`lab decor --faces`, 8 s; from play, Kenneth's round 9: "odd 3d render flicker, faces that are flipped the wrong way, overlapping"). A closed part is inside out when its signed volume is negative; a mesh with an open part (a lathe left open, a plane) is read by rays too, its backs shown to a viewer (`backsShown`, only where `hasOpen`: run on closed parts the rays called bun feet, crystals and the dagger's blade inside out, which their volumes showed they weren't). Two faces of different materials within 0.3 mm of one plane, facing the same way and sharing 4e-8 m² or more, flicker as the depth decides between them (`coplanar.ts`, its unit test): the usual fault was a trim slab level with the face under it, fixed by standing it 0.5 to 1 mm proud. Its canaries lay a plate on a box and wind a box inside out.
- `heropick` changes to Gold only after the alternate playable spare has been prepared, then picks it. Both the first cached switch and same-hero selection must keep that colour; the fixture restores the prior preference afterward. Its canary also removes the chosen dye and must catch that loss, separately from click-through and a missing spare. Exercise unfinished-hero navigation first. If a prebooted page already warmed every alternate, the fixture explicitly holds one hero's readiness at 50% for the guard check, through `chill`/`heroWarming` and a before-frame hook, then restores the previous shares/warm flag/visibility. Report that controlled state honestly: it checks the readiness guard and hidden model, not a cold GPU compile. Never depend on machine speed to provide an unfinished hero.

- **A measure of what compiles turns drawing on** (`lab.drawing`, off by default: only the scene's matrices are updated) and **lets the browser go between frames while a warm-up runs** (`__labClock.realFrame()` after each `lab.step`): `lab.step` never yields, so a warm-up's tasks and link waits never ran under it, and without draws no program is ever compiled. `bosswave` read "0 programs compiled" as the Twins rose before it drew. Its late-pipeline canary needs a material with a combination of blend, side and depth settings the engine has not drawn. Three.js's `customProgramCacheKey` does not affect the engine's pipelines.
- **A canary's plant must still reach the measure as the game changes.** `village --only hallWallsSteady --canary` went unseen once the hall's walls were dimmer at midnight (its flips 0.56% of the frame by over 8 levels, 4.05% by over 2: it counts from 2 now, `WALL_JUMP`), and `cursor --canary`'s Ctrl once the game dropped a move under the lock far larger than the last (#318): the held move to Pause goes in hops (`HOP`). A canary run of `village` writes its pictures too.

- `heropick` must choose an alternate class on the first screen as soon as its readiness allows it, before any lobby background frames. Record `Player.built` immediately around the event, before advancing frames: the old check picked the current class and missed a whole playable-body build inside the first different-hero click. Keep the unfinished-hero guard and click-through checks too.

- `manualRecording.ts` is part of `recorder`: it operates the real Start/Stop/Send controls, captures paused frames and first-frame quality/key-delay marks, rejects outside marks, forces an upload failure and retries identical bytes, tests touch Start and sending after the automatic client quota, checks time/frame limits, and sends only to the lab's local service. Its fetch wrapper redirects every trace POST and is restored in `finally`; never let a fixture upload to production. `uiPause` shows recording review alongside all profiler results and checks the recording buttons inside the modal. The recorder's zero-tail canary must compare captured time with the required normal wait, not its own injected zero: depending on a missing boundary mark made it pass or fail incidentally after other fixtures advanced the clock.

- `behind` also changes quality while the hall is open, presses Back without choosing, and reopens it. No new head-cache misses may be sculpted on the page; background pieces retain their timing budget. Its canary finishes missing-detail jobs synchronously and must detect those misses. Worker messages use real time, so idle build polling and `hallMoves.openHall` yield real time as well as advancing the parked game clock; exhausting hundreds of simulated frames instantly can falsely report a preparation deadlock.

- `cloud` opens the save slots as the village has them (`cloudAtChronicle` in `cloud.ts`): the Save slot button is on the chronicle's card, so the hero is stood at the chronicle with its card open first. Clicked where the village hides it, `cloud` and `cloud --google` stopped at their first step.

The lab inside the game's page: TypeScript, typechecked with the game (`tsconfig.json` includes it) and imported as the game imports its modules, so there's one copy of each. `lab.ts` is the lab a measure is given (the clock, input, set-ups, pictures), `commands/` the functions the session calls by name (a module each: `commands/AGENTS.md`), and each command's measure has a module of its own (`gait.ts`, `spawns.ts`...), with the pieces measures share (`geometry.ts`, `corners.ts`, `screenCells.ts`, `flashes.ts`, `legTrace.ts`...), the pictures' looks (`looks.ts`: wireframe, faces, parts, skeleton) and the drawing buffer read back (`pixels.ts`), and `live`'s steps (`live.ts`).

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md) (what the lab gives a measure, and what keeps it repeatable).

- **A state of `lab ui` is a module of `uiStates/`** (`uiStates/<state>.ts`, the file's name the state's), default-exporting its `Steps` (`uiKit.ts`): its `order` (steps of 10, the lobby's states before the run's, `inRun`), how it opens, checks and closes, its pictures and its canary's plants (`caught(...)`). `ui.ts` keeps what every state gets (the boxes, the cursors, the digits, the run set up) and loads each state's module as it runs (`import.meta.glob`); `node/commands/ui.mjs` reads the folder for `--states` and the run's order, and `labCode.mjs` keys `ui`'s A/B side on every module there. A new state adds its module and touches no shared list; what several states share is a module beside `ui.ts` (`uiKit.ts`, `uiLog.ts`, `uiSkillTips.ts`, `uiReadying.ts`, `uiPause.ts`...).
- **A command's module is loaded as it runs** (`commands/`): an A/B copies these modules into the other commit's tree, and one importing game code that commit hasn't got would stop every command loading there.
- **The mouse has its three buttons** (`lab.mouseDown(at, button)`, `mouseUp`, `clickWith`, `mouseTo` moving it
  held: a middle drag), sent through the DevTools protocol with the mask of those held, as a mouse sends them.
- **The page runs on the lab's clock.** Its `performance.now` stands still within a frame, and its frames run as fast as the page can; what happens in the browser's own time (a decode, a CSS animation, audio) is waited for with `__labClock.realNow` and real timeouts, and kept out of a report's lines, which must be the same on every run.
- **Check the state happened, and carry a canary** (`tools/lab/WRITING.md`).
- A measure reads what the game sends out (the frame drawn, the WebAudio nodes, the page's styles), not the game's own bookkeeping, which is what it checks.
- Pure helpers a measure uses get a unit test in `test/` (`flashes.ts`, `patches.ts`, `sweptArea.ts`, `jumps.ts` have theirs).
- `portraits` checks the real party card at the five required desktop/phone/tablet sizes: class accent, name/class alignment, host portrait star, own border, ordering and overflow. Show the HUD before measuring it (the solo lobby hides it), and yield to the browser after opening native `details`: its deferred `toggle` populates the picker after the click.
- `heropick` checks Escape/pause before any hero is chosen, with navigation blocked behind pause. It then navigates to an unfinished alternate hero, repeats its tab and presses Enter: none may save or choose him, nor show his cold model. After choosing, real W and Escape events must reach play immediately. `behind` ensures cached spares exist, disposes them before drawing (the live hero's shared lights must stay), rebuilds them, chooses a cached hero and really draws the first lobby frame: no new shader programs.

## Notes by module

What's learned about one module or folder here goes in this list, one bullet a note, led by the module's name in
backticks (`` `merchant.ts`: ... ``), in its alphabetical place, never at the end: two PRs appending at a file's
end touch the same lines and conflict (`npm run check:sorted` holds the order; the root's Workflow).

<!-- sorted -->
- `autoJump.ts`: `lab auto`'s first visits, each device played by its GPU's time a frame at each level (the
  desktops' this GPU's own, the S25's its reports' at Very low and Low, the levels above by the phone's
  `levelcost --levels`, never by Auto's `LEVEL_COST` under test), held to the level it holds within 14 s and to
  no level gone up after coming down; the lowest level's read is left out of the levels it went through (it goes
  down and back up and is no step). `--table` plays each a level at a time (`AUTO_QUALITY.jump` off) beside the
  jump: under `--ab` main's side reads the same in both columns, which shows the canary is main's climb.
- `autoWave.ts`: `lab autowave` feeds Auto slow frames through the game's own frame loop (the lab's `clock.frame` at 100 ms) with the GPU's times handed to it three a frame (`noteGpuFrame`), so a window's middle is the slow GPU's whatever the engine's clock adds: with only the engine's own times, the lab's fast GPU held the target (`gpuHeld`) and Auto stepped nothing. The best frame rate is written as today's first, or Auto would read the lowest level before judging anything. It reads `autoHeld` only where the commit has it (`in`), so `--ab` runs main, which fails it as its canary does.
- `bagOpen.ts`, `pageAsks.ts`, `pageStyles.ts`: `lab bagopen`'s measure (the bag's opening frame by its parts, the
  page's styles the frame asks for and who paid, the styles after its writes held to a yardstick read on the same
  page, its canary) is [`commands/bagopen.md`](../commands/bagopen.md): read it before changing one.
- `bar*.ts`, `framePaints.ts`: the notes of `lab barshow`'s measures (the bar's pixels, its own work, its share
  of a frame, what a frame paints), a bullet a module, are [`BAR.md`](BAR.md), moved out of this file as it
  passed 60k characters again: read it before changing one of them.
- `behind.ts`, `villageBuiltBehind.ts`: the browser let go every frame of the building, not only frames with no piece built: the guide's pictures, queued behind the heroes, wait a piece a frame for a boss's file to load and for the card's fence, both on the browser's own time, and stepped without a break they spun the 1200 (1500) frames away ("still building", on main too). What's left queued is named (`queuedBehind`), and the guide's slowest pieces said: the mage's picture staged, shrunk and asked to compile in one piece was 31 to 34 ms, now a frame each. `hallBuiltBehind` builds them all again once where a frame's building passed 30 ms, and fails only if that build does too: on the lent laptop held to 86% of its clock with 8 sessions at once, the hall mage's piece 84 took 78 ms once, its other pieces 23 ms at most, where here it's not among the 8 slowest (all under 10 ms): a pause landing in one piece, not its work, which is slow both times.
- `bossWave.ts`: what the game's own clock brings (a boss's rise, as the wave's first group would reach him) is waited for by the game's time (`stepUntilInGame`, 120 s of it), what the browser's brings (a warm-up's links) by the browser's: waited for by the browser's 60 s, on a shared PC and on the lent laptop with 8 sessions at once the Twins "never came" with nothing readying, and came run alone. Its error says the run as it stands (its phase, the boss's time to come, the foes come, the hero).
- `browserTurns.ts`: frames stepped with the browser let go after each (`untilOnBrowserTime`), for a wait on work
  done in the browser's own time: since Begin readies the Deep under the dark (fea6c4989), the way holds dark till
  its build and warm-ups are done, and `lab trialfight` and `lab trialshots` waited with `lab.until`, which never
  yields: the Deep was never built and the trial never came on, in the lab alone (a player's browser runs its tasks
  between frames).
- `budgetSources.ts`, `budgetLines.ts`: `cast`'s canary for the budget's breakdown is a white ball (`lab canary:
  glare`) stood in the camera's sight at the middle of a sixteenth, in a run of its own: at the skill's aim 8 m ahead
  it stood inside the crypt's wall, 3 m ahead of him his body hid it over the shoulder, at the screen's middle four
  sixteenths met and it lit a quarter of each, and under the strobe its light was given the strobe's change (the
  flashes' canary missed). Broken (no thing taken out), the breakdown names nothing and the canary fails.
- `cast.ts`, `flashSources.ts`: a flash's change is shared out among the scene's things with its start read at its
  end's exposure too (`TUNE.exposure`), so a change of the exposure alone is left to the rest: read each at its own, the
  canary's strobe scaled every thing's light and was given to the sun's light (0.091 of 0.126). It names Steel Tempest
  through the eyes in the forest, 3 flashes a second at the screen's foot, not looked into.
- `chamberBright.ts`: `lab trialglow`'s spots (round 27, Kenneth: the stone over its altar and the stair up out of the tunnel "too bright"): the frame as the player sees it over his shoulder at each, the eye let adapt 90 frames, read for the share blown by its brightest channel (0.55 of white, linear: by the light of the three channels together the stair's white hole read under 0.85, and the altar's cyan too), under 2% each. Round 26 read 3.06% and 2.90%; the stone's veins and rings, meant to burn, are some 1.6%. The stone's light is set every frame from `GLOW_LIGHT`, so its canary raises that (its light raised alone read the same). From the top view, the lab's default, the mist is cut away with the roof and nothing reads blown: it sets the view over his shoulder first (`viewAs`).
- `chamberWake.ts` (`lab chamberwake`): the chamber asleep read as drawn (shards by name off the altar or not, the
  risers' tops against the water, the faders' opacity, the shaft's, the cleft's scale), the beam's first frame
  found by holding the cutscene's clock at every half frame over the hit (`SONG_HIT`, the music tool's onset, not
  `BEAM.at`, which the canary moves), every shot held at its middle, the still cut, a real walk to the mouth by
  `walkTo` (W held is screen-relative, and walked nowhere near it), E held, then awake and each trick asked for.
  Other pages that go down call `wakeChamber()` so the waking never seizes them. Canaries: `asleep`, `beam`.
- `compiles.ts`, `programs.ts`: a pipeline first asked for is counted off the engine's census (`PIPELINES_ASKED`), named
  by its descriptor (`what`). Under the engine three's programs are none, and three's `renderBufferDirect` watcher threw
  at its first draw; a canary of a three material of its own (sheen, iridescence) makes no pipeline of its own there,
  the engine's pipelines being set apart by blending, side and depth writing (`describe` in `engine/materials.ts`), so the
  canaries draw a blending none else has.
- `coop*.ts`: co-op's scenarios' notes, a bullet a module, are [`COOP.md`](COOP.md), moved out of this file as
  it passed 60k characters: read it before changing one of them.
- `crownShade.ts`, `groundShade.ts`: `lab light --shade` weighs each shown kind of tree's simple crown's shadow (its
  skirts, `Geometry.userData.caster`) against its grown leaves' on level ground, from the two shapes alone: no frame
  is read, so it says the same at any level and costs a second. The shapes are the kind's in its own space
  (`shapesOf` in src/world/simpleTrees.ts makes the simple one at any level), the sun the strongest shown light that
  shines one way, as the engine takes it, turned four ways round the tree: under one turn alone the young trees
  read 1.16, under another 1.47, so a kind is judged over the four together and its turns said beside. A shadow is
  drawn onto the grid, a triangle's as a triangle and a leaf disc's as an ellipse, a cell counted by its middle
  (`groundShade.ts`, unit tested): the first read, a `lab eval` that marked every cell a sample point fell in, counted
  a card edge on to the sun as a line of cells. A place with no sun or no crown that casts from a shape of its own
  is a problem (nothing read), and the command refuses `--shade` where no scenario stands among trees.
- `curioSaves.ts`: `lab curiosave` reads the slot's curios after each step three ways (`G.profile`, every save let go and read again as a reload reads it, the house walked into) against what the step kept. Another tab's write is played as the browser sends it, its `storage` event with its new and old value (`heardFromAnotherTab`): made with its key alone, a listener that reads `newValue` heard nothing, and the fix read as no fix. A slot's heroes are read and cleared by `peekProfile(id, slot)`: `loadProfile` reads the slot in play alone.
- `darkSpecks.ts`, `upscaleSpecks.ts`: `lab upscale`'s dark specks, pixels with no light among lit ones over the
  frame's lower half. Its first ring, a mean of eight points, counted every dark line (a letter's outline, a gap
  between boards: 6,054 in a million with the fault fixed), so every point of the ring must be lit; and over the
  whole frame a leaf in shade against the sky is one too (78 against the canary's 261: read over the ground, 3
  against 314). Its notes are `commands/upscale.md`.
- `death.ts`, `deathCombo.ts`: `lab death`'s measure (the bodies' flights and turns, its combos and canaries, a
  pass's crits held off) is [`DEATH.md`](DEATH.md), moved out of this file as it passed 60k characters again: read
  it before changing it.
- `decor.ts`, `decorAuto.ts`, `decorCaseShelves.ts`, `decorCirclet.ts`, `decorFurniture.ts`, `decorHome.ts`, `decorLecterns.ts`, `decorLineup.ts`, `decorMenuRoom.ts`, `decorMenuText.ts`, `decorOrbit.ts`, `decorPictures.ts`, `decorPieceViews.ts`, `decorPool.ts`, `decorRecords.ts`, `decorReplace.ts`, `decorShots.ts`, `decorSpot.ts`, `decorSpotClick.ts`, `decorSpotFlight.ts`, `decorStand.ts`, `decorTone.ts`, `decorWalk.ts`, `odoTalk.ts`: `lab decor`'s measures (Odo's curios and his talk, the player's house and its spots, the replace warning, the bookcases' shelves, the curios menu and its room, the display spots' dialog, each curio turned round for its flicker, Auto-place, the marble's tone, every curio side by side), each in [`commands/decor.md`](../commands/decor.md): read it before changing one.
- `deepIntro.ts`: `lab trialintro`, the Deep's boss intro read frame by frame from Begin pressed at the stone: its
  length, every guardian asleep (a Sentinel's `brain.dormant`, the Guardian's `dormant` action: its brain has no
  flag, and `lab trialbegin` counted it awake from the intro's first frame till it read the action too), unmoved
  and the fight off through it, each one's eyes lit as drawn (its slit material's glow, `userData.slit`), each
  shot's guardians in frame and seen in it (`shotFrames.ts`), the camera slow and clear; with less motion, and
  skipped. Its first shots looked out from inside the columns' ring at a man's height and a column stood in each.
  Round 24: from the way down's black to the intro's first frame it counts every frame drawn lit (`frameDarkened`
  under 0.99), with motion, with less and on the skip's: none, where the way lit his own view for 59 first.
- `digits.ts`: the old style's canary takes the lining faces away and puts them back as it ends (`plantOldStyle`):
  deleted for good, every state after it in a run read its digits old style, the choice's chips among them. Text
  in a `.kit-mirror` isn't the page's to show (the kit draws its words): read there, the dev panel's page copy
  failed `ui --states devPanel` on digits nobody sees. Its line and `pagePaints.ts`'s canary are shown whatever hides
  the body's other children (`visibility: visible !important`): the profiler's `body.profiling` hid them, and
  `ui --states profiling --canary` missed both.
- `discovery.ts`: `lab discovery`, the discovery scenes once for the player: the first hero's E with the key at the stair (the waking begins, E held skips it), another hero picked on the hero selection screen (`closeHeroSelect`, as `curioSaves.ts` picks), who without the quest sees the ruins awake (lanterns and door read as drawn, Kenneth's choice) and is told the way down is sealed to him, and whose E with his key opens the door and takes him down with no cutscene, a reload played by letting the module's copy go (`readDiscoveredAgain`), the owner's reset, the chamber woken by one hero awake for the next, and the list made from the heroes' quests where none is kept. Its canary has to be read before the key opens the door: the game read the flag after `openRuins`, and a flag kept per hero read the door it had just opened as seen (the canary missed till the read came first).
- `draws.ts`: the ghosts' count is a pass of its own (`ghosts`, its camera the scene's on `GHOST_COUNT_LAYER`): counted as the scene's, its 40 to 50 draws read as the scene's own. Its last list names the programs and looks drawn by more than one material (each a draw of its own however alike): what's left to merge, found by it (the village's ghost was 46 draws drawn mesh by mesh).
- `foePlates*.ts`, `insights*.ts`, `knownLands.ts`, `libraryMaps.ts`: the notes of `lab insights`'s measures (the study walked, its books,
  the bonus and budget, the list and its bars, its canaries) and of the library's plate, chart and maps, a bullet each,
  are [`INSIGHTS.md`](INSIGHTS.md): read it before changing one of them.
- `folkPortraitsSeen.ts`: `lab talk` pictures the folk's portraits side by side as their cards show them and
  holds each one's saturation and blown share to the others' (its canary burns Bertram's). Bertram's was 25% blown
  (Hollis's 6.8%) as the engine lit every scene drawn apart by the shown place's point lights, the lamps and the light
  cache too, and his portrait is staged where he stands in the tavern, among its hearth's and candles' light: at no
  portrait light at all he still read 14% blown. A scene apart is lit by its own lights alone now
  (`Bridge.lightsNow`, `LightCache.dark`): 1.3%, Hollis's 0.4%.
- `gpuPasses.ts`: the frame by its parts is the engine's breakdown (`gpuParts`), the canary the bloom taken out: its
  passes keep a fifth of their time with `TUNE.bloom` 0 (0.17 ms of 0.78 at 2880 by 1800 at 2), so it asks them to
  halve, not to go.
- `gpuTurns.ts`: a change's GPU time is the engine's clock's (`gpuClock`, Bulwark's timestamps): it timed three's renders by WebGL's timer queries, and `scenecost`, `glowcost`, `fire --cost`, `envcost` and `perf --parts` stopped at their first timed render under the engine. The clock takes one frame at a time and leaves untimed a frame drawn while one's time is on its way, so each frame is drawn in a browser frame of its own and waited for, the frame drawn untimed meanwhile so the GPU never idles (the profiler's way, `engineTiming`), and a canary's frame drawn twice is timed render by render and added (`times`). Each side is drawn whole before its turns (`drawnWhole`: no pipeline still compiling aside, whose draws are left out). Read it with the GPU loaded (`--screen 2880x1800@2`): at 1920 by 1080 on Low the 4070 Ti's frame is 0.35 ms, its clock wanders, and the drawn-twice canary read 1.34 times once (1.99 loaded). `scenecost`'s parts are the engine's own (`frameParts`, the profile's), and its `--frame` MSAA says what the engine draws: WebGPU has 1 or 4 samples, so High's 2 are drawn as one and no level asks for 4. `glowcost` dropped its third way (the glow's code taken out of three's programs: the engine's kit shader is one), and found the engine's shared kit materials never sent the glow's numbers past the 32 that tell them apart (its clock, shape and strength: `sendTail` in src/engine/materials.ts), so the glow stood still and Settings' Gear glow off left it drawn.
- `grassCount.ts`: the engine has one read of its blade counts in flight at a time, asked for as it draws a frame and taken in as it draws one after the read has come, which needs the browser let go: none comes while the lab steps frames without letting it go. So the first counts after a check's settle were asked for in its first frames, before the view had settled, or in the view before (over the shoulder the last view's count held seven frames, and three readings alike passed as steady). `drainReads` draws three frames, each waited for on the GPU and the browser let go, before counting; a count stands only if a frame drawn since the reading began listed as many blades (the list sways a little with the view). It was the flake `grassOnLow` hit in the suite's shard 2: High 526434 vertices over the shoulder against 635304 back, and 84582 from above against 76494.
- `guideOpen.ts`: a page's own picture is timed from its opening less the card's time on the pictures' draws (`onCard`: from each draw sent to its fence, `portraitTimes`' `sent` and `onCard`), as the browser's compile is left out: a program's first draw is where ANGLE compiles it, and the Twins' draws, sent before their pages opened, were done on the card 200 to 350 ms after, or waited for the picture before theirs (one is drawn at a time); a late picture's pieces say when each began. The browser is let go after each click (`realWait(0)`): `lab.step` never yields, so the click, the spinners' styles and the frame after it were one long task, the mage's page 150 to 195 ms, on main too, where alone it made none.
- `guideOpen.ts`: of the pipelines asked for while the guide is open, those first asked for in play alone are judged (the loading screens done with and no warm-up behind the lobby on, as the game counts them late), and each is named with the game's functions that asked (`watchAskers`, the stack read 80 frames deep: the engine's own fill the default ten). Counted whole, `lab guide` failed in most runs on six lit pipelines at 1 sample, cull none, which the engine's walk ahead asked for (`Ahead.prepareMesh`): the rooms' layers, asked behind the lobby ahead of their need. Ruled out first: the guide's own draws, and the first late walk's `ROOMS` ask (waiting for it before G still read six).
- `guideRapid.ts`: the foes clicked one a frame without waiting, as a player clicks through them, then the last page's
  frames and its picture timed (`rapidClicks`, `rapidProblems`: any frame over 6.94 ms, or the picture past 500 ms).
  `guideWalk.ts` runs it with the pictures made and forgotten (`forgetPortraits`).
- `guideWalk.ts`: `--tune` is set on the page before the walk (`commands/guideWalk.ts`): the command took it among the set-up's options and never passed it on, and `--tune guideMorph.on=0` measured the same code both ways till a run said what each click changed. A command that takes `SETUP_OPTIONS` without a set-up of its own passes `tune` itself, as `feet` does. On this shared PC the walk's count of pages over budget moved 19 to 25 for the same code: compare on the lent laptop, exclusive, a round of each side or two.
- `hallNear.ts`: the lab's boot gives every warm-up up behind the lobby by its own gaps between frames
  (`WARM_BEHIND.givenUp` holds the fight, the heroes and the rooms as a command begins), so `hallnear` clears it
  and sets `heldMost` itself (0 held, none not held) before walking him up: read as the boot left it, the heroes'
  warm-up never began near the hall in any run. Its run is left for the village first (`toLobby`): the set-up's
  run kept him out of it. Under the engine a return's boot asks for the heroes as it ends (`main.ts`), so
  they're warm before he nears the hall, `--cold` or not: it says there's nothing to measure (it failed asking for
  `--cold`).
- `haze.ts`: the weapons are the named ones a blow is measured by and whatever else a hand holds (`isHeld`: the staff, the bow): by name alone the mage's and the ranger's runs said "no weapons in the frame" with the staff filling a third of it.
- `heroShade.ts`: `lab heroshade` builds and merges each class as a player's hero is (`HeroAsOne` on a root of its
  own, `sync(0)`) and counts the black vertex colours in every merged slot that reads them; then the side's hero is
  merged again (`invalidate` and the rebuild's 24 frames stepped) and his neck pictured from the front, its pixels
  found by the `parts` look by mesh (`partAt` on `Drawn.shown`, its meshes named `neck`), not by a part's colour:
  the engine shows a flat colour graded, and the neck's name is shared by a few meshes. From his side and from below
  his collar hides his neck (0 pixels), so the front alone is read.
- `houses.ts`, `housesFaces.ts`: `lab houses` hung on main, unseen, its page held in one task: the faces round a door are read by some 80 thousand rays, sent at each of the room's meshes whole, and the rooms' still parts had become merged meshes of thousands of triangles (`mergeRoom`). They go at chunks now (`rayChunks.ts`), and only those that reach the front wall, where every ray starts (`reachesFront`): 6.5 s a room, the check 61 s. While it couldn't run three more of its readings went stale, found by its canary once it ran: the chandeliers against the beams read each one's meshes, of which a merge leaves none, so it passed with nothing read (it reads `mergedParts` now, the box of each mesh a merge took, kept by `mergeStill` in dev builds, and throws where a chandelier or a ceiling has no part); the programs compiled going in were three's, none under the engine (it counts the engine's pipelines made, `PIPELINES.made`, 0 in every visit; the plant that compiled one is gone); and it found a real fault, the shop's crates' posts in their lids' top face. A check that sends thousands of rays at a place sends them at chunks, and a command's work on its page has a limit now (`COMMAND_TIMEOUT_MS` in `node/side.mjs`, 20 minutes), so one held so fails saying it.
- `kit.ts`: `lab kit` builds the kit's pieces in the lobby, each in a colour nothing else has (magenta), and reads
  them off the engine's frame: a wrapped text's lines by its height and none of its ink past its block, a scrolling
  panel turned by the wheel to its end and none of its rows drawn outside it, a field clicked and typed into. The
  wrap's canary went unseen once, its line count exempted from the canary's run: left unwrapped, a line is squeezed
  into its panel's width, never spilt past it, so only the count catches it. The field's words stood centred at its
  top till it was checked where they stand (a field in a column took the column's centring). A dashed border's top
  edge is read lit about half its length. Words spilt past the wrap's block are looked for in the gap beside it alone:
  read to the screen's edge, the minimap's purple marks in its rows counted as 45 pixels spilt. A box ruled under
  alone (`ruling`, #1298) is stood half a pixel of the frame off whole ones (`halfOff`: laid out, read, nudged, and
  checked to stand so, or the reading means nothing) and read along its other three sides for any pixel its rule's
  colour tints (`tinted`: red and blue over green by 0.03, where the ink itself is asked 0.6); a filled box stood
  so is read down the one column its edge crosses, half lit. On the engine before the fix: 318 pixels tinted and
  the edge a quarter lit. Its canary gives the box 0.3 of a pixel of border up its other sides.
- `lab.ts`: `drawn`'s lit pictures (`lab.drawn`, the close-ups `glow` and others read) are read off the engine's canvas in the task that drew them (`shownIn`, `readOpaque`): they were cropped from three's canvas, blank under the engine, and `lab glow` read no glow on any item, every reading of it passing over nothing. A measure that reads pixels names the canvas it reads (`drawnCanvas` in `pixels.ts`), never `G.renderer.domElement` (three's canvas then; the engine's now, three's renderer gone, #973). An element the kit draws in its place (`.kit-mirror`, hidden off
  the page) is read and pressed where the engine draws it (`boxOf`, `middleOf`: `drawnAt` in `ui/kit/press.ts`):
  read off the page, the choice's buttons were 1 px boxes in the window's corner.
- `lab.ts`: a key held through a picture is put in `lab.keysHeld` (the game's name, `altleft`): every frame then holds it, `screen`'s own too, which hold no keys otherwise. `cursor --parts world` pictured the Alt cursor with Alt let go, the cursor hidden, and held again it came back at the crosshair, so its click landed in the screen's middle.
- `lab.ts`: the engine's own checks of its frame after the load are held (`holdFrameChecks` in `src/engine/said.ts`): each reads the frame back from the GPU, and on a page booted for a command they fell in its first measure, a frame of 33 ms on the lent 4080 laptop where its frames took 2 to 6, and `heroesStandInPieces` failed alone and on main. `lab rustcheck` checks frames itself.
- `levelCost.ts`, `levelDrawn.ts`, `levelSwitch.ts`, `lightReached.ts`: the notes of the measures that set a
  quality level in play (a level's cost against itself, a level waited for till it's drawn, a switch that leaves no
  draw out), a bullet a module, are [`LEVELS.md`](LEVELS.md), moved out of this file as it passed 60k characters
  again: read it before changing one of them.
- `lobbyStart.ts`, `lobbyFrames.ts`: `lab lobbystart` lets the page's time pass between the frames it steps (`LabClock.flow`) and puts the browser's clock in `perfClock`'s place: the game times the slices it spreads over frames by them (`builtInSlices`, `tickDetail`, a warm-up's compile), and on the lab's clock, standing still, none ever ended, so a hero's whole build, 11 poses of a hall hero and every hero's simplified triangles each read as one task of 60 to 350 ms that a player's browser spreads over frames. What held the page between frames is the message round trips that ran a task (`untilResumed`), not the time a slice waited for a worker. Its ceiling is 25 ms (two warm-up tasks of up to 10 ms can run between two frames); the aim is 12. The heroes' fewer triangles are made in the game's worker under it (`detailOnPage(false)`), and on the page everywhere else in the lab, by the fixed clock (`detailOnPage` in `lab.ts` calls the game's where the tree has it: an A/B copies the lab's page code into main's tree, and a named import of an export main hasn't got stopped the page loading there). `--held` sets `WARM_BEHIND.heldMost` to 0, as a phone's GPU holds the frames behind which the lab's never does.
- `looks.ts`, `haze.ts`: a look (wire, faces, parts) is drawn by the engine (`drawnByEngine`), its pipelines made
  first on the browser's time (`readyLook`, which a command awaits before picturing in it; a draw left out throws).
  Three drew it on a canvas of its own and the engine's, last drawn as the player sees it, was read: `sheet --look
  parts` found none of the hero in any view and passed, and `haze` read no weapon surface. The engine grades every
  pixel, a flat colour too, so a part is found by its colour as shown, read off a palette of every part's colour laid
  just past the camera's near plane and drawn with each picture (`shownPartColours`): matched to the colours given,
  only the first part was found. A look puts the meshes in materials of its own and back, and the engine makes their
  pipelines again: the frames drawn next leave them out (`haze`'s weapons, shown and hidden alike, read 0%), so a
  measure that reads the scene after a look draws it whole first (`drawnWhole`). The engine draws no wireframe (the
  `wire` look draws the parts filled) and nothing with its colour write off, so the world doesn't hide the
  hero in a look. `haze --class warrior` reads the axe hazing 0.9% of the frame at 270 degrees in the forest, on main
  too, where its missing surface had every case fail on a halo instead: not looked into.
- `masonryLaid.ts`: `lab masonry` reads the sunken stair's door wall in the village first (round 25: its lines, faults and pictures from up the stair and at three quarters, the free camera let under the ground; its canary built again with a stone left out), then goes down by trialTunnel's `intoChamber` (its own predated the Sunken Key, and the crack held). It reads the stairs' treads too, each step a wall seen from above, and pictures both stairs from their feet and the place most open past its mortar close up (where the rays fell through a stone's worn edge, round 19). An open place says how deep it was met.
- `memoryWaves.ts`: memory is read after a garbage collection the browser makes (`Lab.memory`, the DevTools
  protocol's `HeapProfiler.collectGarbage`: the page has no `gc`), and its heap is the JavaScript heap alone: a typed
  array's bytes are outside it, so a canary of a 2 MB `Uint8Array` a wave went unseen (it leaks plain objects). What a
  leak keeps is named by `--snapshots`' way from the root to a sample of each kind: grouped by the first holder alone,
  a node's holders are its own children's `parent` edges and named nothing (`node/fightHeap.mjs`, `stepsFromRoot`).
- `minimapPictures.ts`: `lab minimap`'s pictures: the village by day and at midnight, the crypt and the Thornwood with foes stood round the hero at the minimap's reach, the Homestead's two rooms. Each is checked drawn (its box found in the frame) and inside the window, then pictured close up round that box; `--canary` puts the minimap's column away, which every stand must catch.
- `moonleap.ts`, `moonleapSounds.ts`: the recorded sounds are read as the game starts and stops their buffer sources (`ClipTap`, the prototype's `start` and `stop` wrapped), each start's time by the game's clock with its delay added, held to the leap's moments read off the game (her aloft state's first frame and last, the mark's opacity as drawn, the battle log's headshots). The headshot's impact is its decoded buffer's first sample over a tenth of its loudest: cut at its window onset it sounded 13 ms after its hit, at its sample 2. Its sounds canary is a leap of its own (the aloft canary's leap plays no headshots): the impact 120 ms late, the float never stopped, the mark heard every frame (which fills the budget: a loose goes unplayed too).
- `moonleap.ts`: `lab moonleap` taps Nockshots through the float with the aim on the nearest husk's drawn head, and counts headshots by the battle log's sink (`setLogSink`, set back to none as it ends), not by damage numbers. A plain arrow is told from a moon arrow by `G.projectiles`: a moon arrow is an effect, never a projectile. Its canary clears the aloft state every frame of the float.
- `music.ts`: the village's lobby plays the hour's battleground's track (`biomeOfHour`): each round holds the hour to its battleground's (`HOUR_OF`), and the lab's own hour had the forest's lobby play the crypt's.
- `navField.ts`: `lab navfield` makes the foes' flow fields through `flowFieldForWasm`, the one way in both sides of
  an A/B export, the player stood at each place and the game's time moved on 0.25 s a field (past a field's refresh,
  so each is made again in the buffers it has, as in play); the time and where he stood are put back and the fields
  let go as it ends. The hashes are lines of their own and say nothing a run changes, so `--ab` names the fields a
  change moved; the times are lines apart, which differ from run to run. The run's props are rolled with a seed of
  its own: each boot rolls its own, and the first A/B's Thornwood lines differed for two arenas, not for the change.
  Its first use was the review of #1243 (the heap keyed by the cost pushed): on the lent 4080 laptop a field took
  1.05 to 3.5 ms on main, a big foe's three times a small one's, and 0.55 to 0.83 ms with it, every hash the same.
- `odoGems.ts`: the bowl's gems are 5 px each from the game's own cameras over the shoulder or from above, the hero
  or the hanging candles' ring before them, so the camera is aimed at the bowl itself (`aimAt`, `EYES`); and a frame
  drawn again at the same moment differs in some 7000 px (the grain, the candle), so it's drawn twice and what differs
  between the two is left out of what a gem changes (`steadyFrame`). Its pictures are read off the frame drawn from
  that camera (`pictureBowl`): `lab.screen` steps frames first, and the game's camera went back behind the hero, every
  picture the dark room.
- `odoHands.ts`, `odoLedger.ts`: a hand's skin is posed as it's drawn, by dual quaternions (`dualSkinned`, `dqsBlend`'s
  sum): a `Vec4` sum must start at `(0, 0, 0, 0)`, as its constructor's w is 1, and with the dual part's w off by one
  every point read 1.6 m off its hand. Each point is checked to lie on its hand (`SKIN_REACH`), which caught it; with it
  read so, nothing reached the ledger and the read passed. A point is judged by its least way out of the ledger's
  solids (`ledgerDepth`), not straight down: a fingertip squaring the book's fore-edge, a millimetre inside it, read
  10 mm into the pages.
- `odoPosture.ts`: his eyes are read on the jar he reaches for alone: the one his left hand is sent to, his hand empty
  and still where it stood on the crate. Read on any jar near his wrist, the one left on the crate as he carried
  another past it read his look 112 degrees off, and the look was found 20 degrees short only once that was gone.
- `odoTouch.ts`: a solid's deepest point is always near its middle once a hand passes through it, so a read of "0.1 cm
  off its axis" is a hand through the jar, not a point misread: say which thing (a jar's number, held or not, how far
  off its hold), where each hand is sent and the frame's task. Read so, the jar's faults were four different ones in
  turn (the shelf's nudge, a jar beside the one taken, the jar's turn swapped as it was taken, the reach a few
  centimetres short), each found by its line.
- `outlineShape.ts`, `outlines.ts`: `lab outlines` holds every kind of outline the game draws (the hall's hero, the
  hero in the village, a foe, a seat by the campfire) to the thing's silhouette, read from frames drawn at one moment
  with no outline, the thing shown and hidden: read with the outline drawn, its glow round the line went as the thing
  did and was taken for it, and every outline read 100% inside on three's commit too. Deep inside is the silhouette
  all round a line pixel within 5 px: by rays meeting the thing within 14, the gaps between his legs and his arm and
  body, which the line rightly fills, read 10% of his outline. The engine's outline is taken away through its own
  call where the commit has it (`import.meta.glob`), and a frame left with magenta in it throws. Its canaries: his
  head alone outlined (13% inside), and his outline read against his head alone (92% far): his neighbour on the dais
  outlined with him went unseen, off the screen.
- `pagePaints.ts`: every state of `lab ui` says what the page still paints itself (`page paints: N (...)`), each
  outermost element shown that paints words, a fill, a border, a shadow or a picture outside the kit's
  `.kit-mirror` and `.kit-ghost`: what is left to move onto the engine (#973), main's new UI among it. Any is a
  problem (#1251, from the owner: "we should have no native UI, only engine based by now"), but the loading
  screen and the two prompts that may show over it while it's up (`OVER_LOADING`: the update's toast and the full
  screen's prompt, drawn by the engine once it's gone). A read of a ported part waits a frame or more for the
  engine to draw it (`ui --states autoFull` read Back to window 0 px tall a moment after it showed).
- `perf.ts`, `programSwitches.ts`, `matrixWalks.ts`: each phase counts the programs switched and the objects walked as well as the draws (`gl.useProgram` and three's `updateMatrixWorld` wrapped as the page loads; no switches on WebGPU): a switch sets again every uniform a program reads that its material's don't, and the walk went down every hidden part too. Exact counts, where the page's ms moved by a millisecond or two with the shared PC's load: compare those first, then time on the lent 4080 (`--exclusive`).
- `perf.ts`, `uploads.ts`: each phase says what a frame sent the GPU: the engine's device's queue's writes
  (`writeBuffer`, `writeTexture`, `copyExternalImageToTexture`: their calls and bytes, the queue's prototype wrapped as
  the first count is asked), and the scene's buffers whose version changed, by object and attribute (each handed to the
  engine again): on a phone's GPU a buffer written while a frame queued still reads it holds the page. They were the
  WebGL context's calls, none under the engine: empty. The village at High sends some 375 to 470 KB of buffers a frame
  in 50 to 60 calls (the particles' pools the most) and a 208 KB texture every other frame. Its draws and triangles
  are the engine's (the scene's and the sun's map's), and what it calls compiled as it was timed is named: the
  village's walk at High asked for two lit pipelines at 1 sample, culling back faces, not looked into.
- `perfParts.ts`: the ways of drawing timed in turns are the engine's switches (`TUNE.depthFirst`, `nearFirst`,
  `shadows`, `shadowTurns`): three's draw order, a depth pass of three's own and three's shadow map's `autoUpdate`
  reached nothing the engine draws (it reads no `renderOrder`). What the switches ask for themselves (15 pipelines:
  the depth in one pass) is said apart from what play compiled late, which `perf` failed on. Its canary is caught
  with the GPU loaded (`--screen 2880x1800@2`) and missed at 2 Mpx, as its entry says.
- `pickGrid.ts`, `inFrame.ts`: the picked meshes are drawn by the engine (`drawRust`, flat unlit, a channel a group,
  on a layer of their own over black) and read off its canvas in the task that drew it, drawn again on the browser's
  time while their pipelines compile: three's render target and `readRenderTargetPixels` had nothing to draw into,
  and `framed` (the eyes' notes of `sheet`, `live`, `fitrest`) threw at its first frame. `framed` is async now.
- `pipelines.ts`, `pipelinesHeld.ts`, `askers.ts`: a pipeline first asked for in the boot's last step and drawn in the lobby is a problem only where a frame under the loading screen set it still compiling (`PipelineAsked.heldTheBoot`, set by the passes' `setPipeline` while `PIPELINES.booting`): judged by when it was asked alone, it failed on 11 none of which the boot waited for, 10 of them asked behind the lobby once it showed (the walk's rooms' layers) and one by the other heroes' warm-up beside the last step (`want('heroes')` in `main.ts`). Each is named by the game's functions that asked (`askerOf`, off the stack a dev build keeps on the census, `PipelineAsked.stack`: the engine asks inside its own draw and its warm-ups after an `await`, where three frames named nothing; six do), and the engine's own note of a pipeline met first in a frame's draw names its meshes (`askedInDraw`). On a cold boot here no pipeline held the boot's frames (0 of 64), so `--canary` plays the boot over in the lobby with every pipeline held back and a box of a blending of its own drawn: its pipeline must read as held.
- `pipelinesFolk.ts`, `tutorial.ts`: once every house's folk are seated, `lab pipelines` hands every room to the
  engine again: any pipeline that asks for anew was left for the engine's walk of the scene to meet in play, a problem.
  Each is named by the mesh that asked (`PipelineAsked.mesh`, the path a dev build's `Ahead` notes as it makes a
  mesh ready, `ASKING`): asked inside the frame's walk, its stack names only the walk. Named so, the back of the
  page Hollis turns was the late pipeline `lab tutorial` met on one walk in two, during the skills step, which
  `shownMaterials.ts` had guessed and ruled out in `perf`. `lab tutorial` says at each step what compiled since
  the last, by mesh. `--canary` hangs a hidden mesh of a look of its own in the library after seating. A cold boot
  (`--cold`) asks for nothing behind the lobby and seats no folk, so the check seats them itself first
  (`seatEveryFolk`, as the warm boot does, frames run with the browser let go after each) and says so in a line:
  it failed on every cold run with "not every house's folk are seated" from #1267 until #1269.
- `practice.ts`: a second cast is a fault only if it fires within the first's cooldown (`COOLDOWN_SLACK`), and the
  line says when each fired and the cooldown it found: the key is held through a drawn shot's draw, and a key held on
  past a cooldown's end casts as it ends, as the game means it to. Counted as "cast again at once" whenever it fired,
  the ranger's Briarflight (3 s, a 2 s hold and 0.95 s after) failed every case, on main too, its second shot 4.4 s
  after the first (#1042).
- `profileBudget.ts`, `profilePace.ts`: `lab profile` runs the whole profile again on a phone's pace (`phonePaced`: each of the browser's frames at least the S25's 21.7 ms, the work between frames as it ran), the game's parts and ladder with two page parts that change nothing, and fails over 60 s, or where it said at 20% of the way a whole over 35% off what it took. The lab's own profile took 37 s while the S25's took 56 to 77 (42XE-0770, 13ZW-J920), so this PC's time says nothing. Its canaries: the same profile with no time given its parts (66 to 72 s), and the pane's old count of time left (each part at all 6 rounds: 80 s said of 47). Half the scene's pixels is a stand-in there: run after a profile whose ladder drew the frame of light, its smaller scene stopped this GPU's clock (the S25 timed it in a second profile, 13ZW-J920), and a stopped clock fails the check as measuring nothing, as it ends the parts early.
- `profileLadder.ts`: `lab profile`'s checks of the profile's ladder (`src/perf/shownLadder.ts`): every rung timed over its 30 frames with a GPU time, the rung that sends nothing shown after 1 of the display's frames, none lost, the canvas and the scene left the size they were, no way that draws the frame as it is making a pipeline (each way's asks are noted and named: the quarter canvas made 8 of the other making's till the engine sized both in one call), and each rung drawn again reading the GPU's clock between two of its drawings. Two canaries, ways of their own left out of the report's lines (`asPlayed`): 30 ms of the page's work a frame which no GPU clock sees must be shown after more of the display's frames and read as work outside the clock; drawn twice with 20 ms of the page's work between the two, the GPU's clock must stand still that long less its own time (19.1 ms read for 22.1 less 2.9) and be told as the page's wait, never the GPU's work. Run it with the GPU loaded (`--screen 2880x1800@2`): at `--device phone` on Medium this PC's GPU ran out of memory, 170 ms a frame, and every check of the profile failed.
- `programCompiles.ts`: the compiles are keyed as the browser keys them, a stage's module, entry point and
  constants: the census by fields (`programs.ts`) counted 102 pipelines where 33 fragment stages were compiled and
  the rest came back from those in a millisecond or two, so a count of pipelines said nothing of what a boot pays.
  Modules are told apart by their labels (Bulwark names each shader's by its id, a joined one's apart), named by the
  game's shader (`Bridge.shaderNames`). Its canary is a look whose shader no list names, so a module of its own.
- `programCost.ts`: a time is the browser's clock's (`__labClock.realNow`): by the page's `performance.now`, the lab's,
  every compile read 0 ms. Salted by a comment at the code's end, the 80 pipelines took 21.5 s here; the same salt
  again came back in 1 ms of 519, the browser's caches keying a shader by its code. Salted alone, every pipeline
  pays its module's whole compile, which the game pays once a module: `costsShared` salts a module once for all its
  pipelines, the reading of what a boot pays (13.6 s where alone read 25.7).
- `questCard.ts`, `changedPixels.ts`: the hunt's card is read off the engine's frame, the pixels it changes shown against hidden, less what the world changes there between two frames without it (the grass, the fountain, the light adapting after a run: 11 thousand of a 36 thousand box): read off the page (`#quest`'s words and classes), `quest` passed while the page's card stood out of sight and no player saw it. Counted as its gold words alone, a phone's card over the library's lit gold wall read fewer gold pixels than the wall alone. Its canary hides the drawn card for the shown read, in the library and out of doors.
- `questCardLayout.ts`: the quest panel's parts each inside it, it inside the window, and a line's words inside its own box (`Panel.wordsWide` against its drawn width: a line wider than its box is squeezed, never spilt, so its box alone reads nothing wrong); its arrow clicked folds it (under 0.7 of its open height, its count gone, the cookie `1`) and tapped opens it (`0`), the mouse moved after so the hunt goes on out of touch mode; its open size the same at 0 and 1 of 10. Its canaries: the title on one line and longer (`QUEST_CARD.titleOneLine`), the arrow doing nothing (`QUEST_FOLD.dead`). `quest --card` stops after the first page, about 40 s a screen.
- `resizeDrag.ts`, `resizeDragRead.ts`, `resizeDragCanaries.ts`, `resizeFlicker.ts`, `dragCounts.ts`, `dragParts.ts`,
  `handDrag.ts`, `handDragRead.ts`, `kitSenders.ts`, `texturesMade.ts`: `lab resize --drag`, the window dragged a
  size a frame, or
  as the owner's hand dragged it (`--hand`), and what its frames sent, made and let go, each frame held to its size
  once it has stood (`resizeFlicker.ts`: no flicker); how it times a frame (the gap to the next or
  the GPU's wait, never the two added), its canaries and how the hand's pauses are kept is
  [`commands/resize.md`](../commands/resize.md): read it before changing it.
- `resizeHud.ts`: `lab resize --hud` reads the HUD whole through leaving full screen and coming back, under a clock
  moved 2 ms a call so the frame's paints run out; it measures only where the HUD's scale changed (texts are kept
  across scales now: it asked for the atlas emptied, which no resize does any more).
- `roomShotWhole.ts`: `lab minimap --shot`, the Homestead's minimap as he walks in, the page's time flowing and the
  browser let go every frame (`LabClock.flow`): the frames till its picture comes (1, from 37), and in again with a
  box of a blending of its own on the floor and every pipeline held back (`PIPELINES.hold`), no picture taken while
  its draw is left out. Held without the box, nothing was left out: the lab's boot makes the room's pipelines ahead,
  so a picture drawn blank as a busy GPU compiles never showed here (`--cold`, `--boot verylow` and `low` too).
  Its canary plays both as they were (`ROOM_SHOT.atOnce`, `ROOM_SHOT.whole` false).
- `rubbleAside.ts`: `lab ruinswake`'s rubble, followed frame by frame by its drawn matrices across its span (`RUBBLE_SPAN`) on the scene's clock: none hidden on the way, its turn under `STONE_TURN.most`, its steps' jolt (at most 25%), none through the stair's side or back walls under their top on its way, and by its end none in the stair or its door (`STAIR_AREA`) and each resting on what's under it (`REST`, by the game's `gapUnder`). Run on round 25's commit it fails: 13 pieces rest in the air, 1.56 m into the stair. The ruins alive read "rubble cleared" by the same test (`rubbleInWay`), and are pictured at noon too, from the court, the door and above. Its canary `vanish` hides them as the old waking did.
- `ruinsPieces.ts`: `lab trialrocks` reads every solid piece of the village's ruins as the build left it (`RUINS_LAID`, dev builds: each piece's geometry placed in the world before the village merges it), the lanterns' iron left out as hung: a foot within 4.5 cm of what's under it (a coursed block is laid 2 cm short and its underside chipped), the ground level at 0 and the stair's bed in its hole. A piece is under another only if it reaches lower than the other's middle: counted whatever, the canary's lifted block rested on the underside of the block laid on it, and a face-up test alone lost the stones cut along the door's arch. Its canary lifts the colonnade stub's lowest block 8 cm. Round 26 found the west pillar's springing stones, the door's leaves over no floor and the dormant rubble 24 cm up.
- `ruinsWake.ts` (`lab ruinswake`): the ruins dormant (no rune, light or lantern lit, door shut), E refused with
  Hollis's line, the key's prompt, every shot held at its middle (its index and his pose checked, then pictured, after
  `SHOT_SETTLE` frames so the last shot's particles are gone), the still cut, a real E-hold and skip, then the ruins
  alive. It reads the key and the stones by their world matrices (`drawnAt`): read by place, they passed while drawn
  where they were built. Canaries: the ruins drawn awake while dormant, and the lock let go.
- `rust*.ts`: the notes of `lab rustcheck`'s and `lab rust`'s checks, a bullet a module, are [`RUST.md`](RUST.md),
  moved out of this file as it passed 60k characters again: read it before changing one of them.
- `sceneMotion.ts`: what `ruinswake` and `chamberwake` read of a cutscene's motion (round 22): its smoothness, the
  cutscene run on its own clock fed a song clock stepped in 10 ms chunks as the browser's AudioContext steps
  (`chunkedSong`), a moving thing's frame-to-frame steps' worst second difference against its mean step (at most 25%);
  and his head's forward against the way to what the shot looks at (at most 40 degrees, read off his drawn head:
  `getWorldDirection` makes the matrices it reads, so a pose never drawn reads right, as round 21's arm did).
- `sceneSkip.ts`: a cutscene skipped as a player skips it (round 27): a press of Space alone, which must skip
  nothing (`pressSkipsNothing`), then E held frame by frame (`holdToSkip`, the frame's own input laid under it),
  the prompt read as drawn (`skipPrompt`: shown, its fill), held to the hold's length. `ruinswake`, `chamberwake`,
  `trialintro`, `trialshots` and `discovery` skip through it; `ruinswake --canary skip` lets a press skip at once.
- `screenCells.ts`, `trail.ts`, `fire.ts`: a frame is read off the engine's canvas in the task that drew it (`webGpuPixels`) and summed on the CPU. The sums were made on the GPU by a WebGL program of the lab's own (`gridSums.ts`, gone), and `cast`, `fire` and `trail` stopped at their first frame under the engine ("gl.readPixels is not a function"). What still meant three under the engine, and what reads the engine now: a wait for the GPU is the engine's device's queue (`gpuDone` in `core/webgpu.ts`, `engineWorkDone`: three's queue alone never waited for the engine's frame), the exposure a canary strobes is the engine's (`TUNE.exposure`: three's `toneMappingExposure` reached nothing, and `cast`'s strobe went unseen), a count of what compiled is the engine's pipelines (`PIPELINES.made`: three's `info.programs` is undefined on its WebGPU renderer, and sixteen checks read 0 whatever compiled), and a particle pool hidden by `visible` is hidden from the engine too (`engine/sprites.ts`). **The engine's first frame after the camera is aimed isn't its steady one**: `fire`'s fire put out read lit by the fire's bed (77 pixels 0.09 of white apart from the next frame), so a reading taken right after a camera cut draws a frame first and lets it go.
- `sealedDoor.ts`: `lab sealeddoor` holds E at the stair a wave short and at the wave, the say read off its label (`sealedDoorSay`: its words, box, alpha and how long it has shown, which its fade is timed by: stepped by fixed frames after the hold, the read landed past its end). The short state is read with motion reduced, as the lab's pages ask, so its say is cut at 5 s; the reached one with motion let run (`lab.reduceMotion(false)`), so it fades. The library's marker is judged by what it says, not by being on screen: from the stair its door is behind the camera. In the library the camera is turned to Hollis for his marker's picture.
- `shaderModules.ts`: `naga` reads the modules off the lab's page script's list (`__labShaderModules`), not the
  engine's census (`PIPELINES_ASKED`): the census holds the scene's pipelines alone, and a module never drawn with yet
  (an effect's, the post chain's) is still one Firefox must take. Modules of one code are checked once.
- `shadows.ts`: the hero's shadow from fewer triangles (the engine's `casterGeometry`, held whole by
  `holdShadowsWhole`) against every triangle, the pieces counted by the engine's `casters`, and his shadow taken away
  in every case: it compared his pieces cast as one (`castAsOne.ts`, since taken out) in three's shadow pass, which
  the engine never ran. Through the eyes he looks down at the ground away from the sun (`lookAtHisShadow`): level, his shadow falls
  below the view, and a check there read nothing whatever was cast (#869 failed every case through the eyes on it).
  His hidden body must cast there too (`castsUnseen`, #893: from #270 it cast nothing by design, his arms' shadow
  alone); its canary leaves it uncast. Close up, fewer triangles differ in up to 3.5% of his shadow's pixels, held
  to a share of it there (`COARSE_SHARE_EYES`).
- `shardSpin.ts`: `lab chamberwake` reads each shard's turn as the angle between its quaternions in two frames (every axis at once), through every trick from its first frame to its last and through the waking's dance on its own song clock, and says the fastest with its shard and frame: the frame named the dance's 39 rad a second as the shards' rise off their heap, a fault the tricks' fix had nothing to do with. Its canary `spin` spins the tricks by the game's clock as round 23 did: 14 rad a second at the first trick, 62 by the sixth.
- `shimmer.ts`, `thinPixels.ts`: a part is read by the frame drawn with it against the frame drawn without it,
  and **the engine shows a mesh's `visible` a frame late**: hidden and drawn at once, a part is still drawn, and
  every part read the light of the part before it. Each read draws a frame first and reads the one after
  (`settledFrame`, the first draw a pixel's box so it costs nothing). The square's curbs were kept out of what it
  hides, taken for never drawn again once hidden and shown: read so, they come back like every other part
  (`village --only curbsShownAgain`, 20 hides and shows at one moment). A slit is a dip in how far the two frames
  differ, never coverage: depth of field blurs what is near, and a board 4 m ahead read nothing as covered or not. A part is judged by its worst square of the screen
  (`TILE`): whole, the palisade's few popping slits among its steady edges flickered 0.04. The canary is a comb
  of slits as wide as the walk: one slit crossed a square in a few frames and no square read it. A thin pixel counts
  only on a line of them (`runsOn`): an edge's stair and a notch's point, which every silhouette has, read the
  palisade's tips as much as its slits once those were backed.
- `shop.ts`: a hung thing is read by rays against the room as drawn (`RoomRays`: its meshes cut into chunks, not
  what the shadow map alone draws): from each of its points nearest the wall, the wall's face behind it (the first of
  the shell's materials, `userData.shell`, a ray from the room meets: the wainscot's rail stands 7 cm proud of the
  plaster, and a shield read against the plaster's plane passed while its foot stood behind the rail) and what's
  behind it toward the wall. A resting thing is read down from points along its undersides onto what holds it (by
  its material), each ray started 2 mm up inside it and a fraction of a millimetre aside: started on the point, a
  touch at no distance was left out, and a ray through a corner two triangles share missed both (a pile's scrolls
  touch corner to corner). Points from its corners alone missed a scroll lying along a shorter one (a cylinder's
  corners are at its ends), and its lowest points by the floor's cells lost a strap's top on its peg to its runs.
  The canary moves the records' points (off the wall further than a thing is thick: they're cast from through it).
- `shownMaterials.ts`: what asked for a pipeline first in `perf`'s timed frames: the materials on meshes shown (their
  whole chain visible) at the frame against at its phase's start, and for each node under the scene they're on where
  it stands and the stack of its `scene.add` (`watchAdds`, from the measure's set-up on). A late pipeline's own
  description names its shaders, targets, depth, samples and culling, never what it's for: guessed from its `cull
  front`, the chest lid's lining and Hollis's turning page were each tried, a run apiece, and neither was it. It named
  the mage stood on the village's dais by `standHeroes` as the hall's doorway came on screen, his robe's lining
  (BackSide) the one material of his no other draw shared; the frame came in some runs alone, as the heroes' warm-up
  behind the lobby had or hadn't reached him.
- `shownWhole.ts`, `shownWholePick.ts`: `shownwhole --first` picks the hero by `closeHeroSelect`, never by a
  picture: `lab.screen` after a first visit's pick never came back, and the run hung its 60 s; its canary is the
  boot's box alone (re-opening the hero selection screen as a canary hung too). It reads the pipelines the frames
  set (`watchSet`, `setPipeline` wrapped), not the draws left out, which this GPU never shows: judged by when each
  was first asked for (`PipelineAsked.booting`) it passed the bug, the village's pipelines all asked in the boot and
  none waited for (`waitedFor` now). Read the trace's notes first: the 4 pipelines `--first` first named were the
  rooms' rounds, gated by `ROOMS`, and the trace's 16 left out were the plain levels' lit ones.
- `skillsKept.ts`: `lab skillskept` holds every skill each class lists at another commit (`--against`, origin/main;
  read by git from its class files, `node/mainSkills.mjs`) to this tree's, from Kenneth on Moonleap: "the ability
  that it replaces does not get removed from the game". A skill retired on purpose names its successor in the
  class's `replaced` (Hedgeward, Snarebloom Arrow's) and passes, said: held to the fork's older main it reads so.
  Its canary takes the class's key 3 default out of its skills and his book.
- `sparkle.ts`: a highlight is read as what a frame drawn as it is has over the same frame with the glossy materials
  made rough (their `roughness` set and put back, no pipeline made), the eye's adaptation held for both: summed as
  the brightest pixels in each bottle's box, the first readings were a candle's flame near the camera and the HUD's
  "Trade gear" prompt, which the engine draws on its canvas. The clock stands still and the camera alone moves, so
  nothing but the view changes from a frame to the next. The canary's speck is drawn in the first draw alone: a
  glowing thing drawn in both cancels out; it's a thing of its own floating before the walk's middle, as planted on a
  bottle a shelf or the bottle's own box drifting off it in a strafe hid it. Its things are found in
  `sparkleThings.ts`: a glossy material's merged meshes cut back into their things by their vertices and their
  triangles (by vertices alone the fountain's water, 300 over two metres, was 104 scraps and never read). Its places
  and walks are `sparklePlaces.ts`.
- `spotViews.ts`: `lab spotview`, every curio display spot's camera (`spotShot.ts`) at each of the menus' screens,
  with the tallest and the widest curio on it (from play, Kenneth's: "kinda blocked by fireplace collumn", once the
  Homestead was one room, #1304): rays from the shot to 27 points through the piece, held to the room's meshes cut
  into chunks, and each point inside what the dialog leaves of the screen. What is seen through isn't in the way: a
  mesh that writes no depth or adds its light (the hearth's flames read as hiding the mantel), or one thinned under
  half. Read as anything that may be transparent, the room's merged walls, which can thin from above, were left out
  and the chimney passed. The ledgers by the trophies were 9 points of 27 behind the chimney breast at every screen
  (their shot turned now, `SHOT_TURNS`). Its canary stands a box between the first spot and its camera. Under each
  ledger stack the room is read down from above, on a 2 cm grid over its ledgers (`spotGround.ts`): anything higher
  than the floor by 4 mm is a stack standing in it (Victor's review of #1309, the second's lower ledgers half sunk
  in the hearth's stone slab, 6 cm at most, which the shots' rays never met); its canary lays a slab under the first.
- `stoneTurns.ts`: the Waking Stone's turns, read frame by frame for `lab trialshots --turns` (the way there and back) and `lab chamberwake` (every trick and the dance): each shard's way round the shards' middle (`SHARD_MIDDLE`, the game's own, both last frame's place and this one's read round where it stands now, or a middle that moves reads as a turn: the measure's own middle read 2.4 where the game held 2.09), its own spin, and the black hole's whirl, each the fastest with its frame and how much its speed changed in a frame, held to `STONE_TURN.most` and 0.35 rad a second a frame. No orbit is read within 1 m of the middle (a shard flying past it swings round half a turn in centimetres), nor a frame after one it didn't read (`turnsLost`: `lab.screen` steps a frame of its own, and the full `trialshots` read two frames' turn as one at each picture, 4.29 rad a second), nor the black hole's rim, which faces the eye and turns as the camera does (58 rad a second at a cut). `chamberwake` leaves a shard's own spin to `shardSpin.ts` (the dance rights each off its heap at up to 3.2 rad a second).
- `storageReads.ts`: `perf` counts each frame's `localStorage.getItem` calls and their keys (the storage's prototype wrapped once), says them for each phase, and fails a phase that reads storage in more than 2 of its frames: counted, not timed, as the lab's small saves read in 1 ms what a player's took 150 (#1076's curio spots, some 860 reads a frame of three saves; c66d05a18 fails it in every frame of every village phase). Its canary reads a save in each frame's input. The fight and the village read none (the logo's wind once on a walk).
- `studio.ts`, `looks.ts`: the studio draws by the engine (`drawRust` with a scene and a camera of its own), its
  tile read off the engine's canvas in the task that drew it; three's `readPixels` it used before has no drawing
  buffer under the engine, and `hood`, `hands`, `weapons`, `turnaround`, `neck`, `herolooks` and `maps --pictures`
  stopped at their first picture. A picture is drawn again on the browser's time until no draw is left out for a
  pipeline still compiling (the studio's lights ask for 11 of their own), with a plain grade (no vignette, no bloom)
  and the game's particles held out (the engine draws their pools with any scene: the lobby's motes were dots on the
  backdrop). The backdrop is read as the engine draws it, its mean over an empty studio and its grain's reach as the
  slack. The `faces` look is a front material and a back-faces twin of each mesh: chosen by `gl_FrontFacing` in a
  patch of three's shader, every face drew alike, and the fist read as seen through from every side.
- `swallow.ts`: `lab swallow`, Hollow Star's fall read off the drawn root (its scale and turn) frame by frame. A foe swallowed keeps its fall's record (`Enemy.swallowed`) after the game lets it go, so its end is `removed`, not the record cleared (waited for so, every run timed out at the core). Its length is the root's height over its width to the power 2/3 (stretched `long`, thinned by its root: read as the plain ratio, 2.1 read 3.1), and a body shrunk under 3% of its size is read no more (its last frame read 0 and a jump of 5.6). The player's view is pictured in a second cast of its own (`lab.screen` steps frames the measure would miss), cast over the shoulder even `--view first`, then V into the eyes: through them the hole opens at the crosshair, 18 m out, past the foes. The close-ups (`lab.picture`) frame with a narrow lens: at 9 m from the core they showed its halo alone.
- `talkThreads.ts`: `lab talkthreads` walks Brother Hollis's talk by his card's own buttons (`talkOffered`, the replies as the card numbered them), path by path from his first node, in each state his quests stand in, and clicks each action at the end of its path. A reply is told by itself, not by its node and index: his hub's replies are one list shared by the nodes his talk opens on, and counted a node at a time, every hub reply read "never offered" at the nodes whose state hides it. The card an action leads on to (the key given) is read too, or it is a node the walk never reaches. Its canary plants a dead end and a duplicate in his nodes.
- `tapeReplayed.ts`: `lab rust --capture` replays its tape on the page by an engine of its own (Bulwark's
  `replay_tape`, the reading its native `replay` does) and holds the objects it draws to the frame's, 90% at least,
  and every record's mesh, material and set to ones the tape handed over (`unknown`). The tape wrote the page's own
  records alone, before the engine's render, while the game draws through the engine's nodes, its crowd and its kept
  records: a fight's tape of 2,621 meshes held one record and replayed nothing, which no check read. It writes the
  frame as the engine drew it now, after the render (`drawn_records`, `drawn_bodies`); `--canary` writes it as it
  was (`TAPE.pageOnly`), which must fall short. The replay draws no outline mask and no particles.
- `tavern.ts`: read the engine's `PIPELINES.made` before room entry and sample draws while still inside.
  Calling the draw sampler after the carry left the room measured the village. The first-person 10% beat
  comes before confirming Drink because the choice holds the cast at 16%. On touch, position the mug clear of
  the movement pad and put it down from an open edge within reach of the bar.
- `tavernTouch.ts`, `keeperBoostRun.ts`: the touch part leaves the game in touch mode, where E takes no mug (no
  pointer to aim it), so the boost part moves the mouse first: it passed only while a stray talk's Escape, a fault of
  the drawn buttons' (Put down's tap opening Bertram's talk), happened to end it. The choice is pictured
  (`ale-choice-touch`).
- `textOnScreen.ts`: text the kit draws is read as its lines' boxes as drawn (`drawnTextBoxes`: a line its nearest
  element that isn't inline, its runs named together), and only a line with a panel of its own (`kitDrawsItself`): a
  line not drawn yet read the dialog's box round it, and every two texts in a fresh card overlapped by 1219x487 px.
- `throws.ts`: the vine's shot lets the bow go `SHOT.loosedAfter` frames into the hold, drawn as far as it is: held for its whole draw and the quiver's fetch from the throw, the arrow left a frame after the vine let him go (on main too). Its dash canary is planted on `Player.prototype`: on the hero the command began with, it went unseen once each case's set-up built him afresh (#852), on main too.
- `tooltips.ts`, `hits.ts`: what is set on the hero before a cast is set on the hero the cast's own set-up builds (`castAt`'s `prepare`): a set-up builds him afresh (#852), and the modifiers set before `castAt` were gone by the cast, so every hit was dealt at his own stats under figures read with the modifiers, and every class failed (the ranger's crit "35%, the hero's 8%"). A given skill's figure is read on that hero too, before the canary's raise: read on the one before, the last cast's raise was in the figure already and the raised Health went unseen (the warrior's ward alone caught it). A wall is read as it rises (`watchingWalls`; a plant is asked again only until it says it's planted), and Hedgeward is cast with its foes beyond its reach (`CLEAR_OF` in `hits.ts`, out of `death`'s `STANDS`, which `death` casts): stood 2 m out, on every spot it could rise, it was refused and read a wall of none.
- `tour.ts`: `lab tour`, the game at 20 fixed stands as the player sees them (the square, the campfire, the hall
  from above, inside and after hero selection, every cottage's door, every house's room, each biome), held to another
  commit's pictures by `--ab=<commit>` (`463b90dfc` is the last drawn by three). Under three's removal the hall's
  floor, columns and dais stood at the world's middle, and no check pictured the hall from above. Each stand's frame
  is drawn twice at one moment (`drawFrame`), the eye's adaptation held, and the two held to each other: held by
  `G.paused` instead, a stand over the shoulder showed the pause menu. A door's stand is set up once and then turned:
  `inVillage` again left a run already left, its Escape opening the lobby's pause menu. A module an A/B's other
  commit hasn't got (the engine's API) isn't imported here. `--canary` hides the hero for the second draw. A room's
  stand is named by its room where its house has two (`roomName`), and every stand's name is checked to be its own
  (`oneEach` throws on two alike): since #1076 the Homestead's Hall of Records and living room were both "the
  Homestead's room from above", one picture written over the other, and `--only "Records"` found none (#1274).
- `trail.ts`: the trail is read with the engine's bloom out (`TUNE.bloom` 0): the game's `holdBloom` holds three's
  passes alone, and the trail was read with its glow.
- `trialBegin.ts`: a long task that falls between two frames is judged by the last frame drawn before it, which the screen shows while it runs (`lastBefore`): counted seen whenever it fell in no frame, the Deep's walk grid, made in a promise's turn between two dark frames as he's put down, read as a 226 ms task seen in one run in three. A task before the way's first frame is still seen.
- `trialGlow.ts`: `lab trialglow` reads what the chamber's seam and fall add to the frame from the rim (the frame drawn with them shown against hidden, each drawn twice as the engine shows `visible` a frame late, the eye's adaptation held): the pixels they change by 0.01 or more, their mean light added, the share blown and the brightest. Neither is blown even at its loudest (the grade compresses it), so the light added is what tells neon: each feature has a limit of its own (`FEATURES`), as the fall at its old brightness added less than the seam toned down.
- `trialRocks.ts`: `lab trialrocks` reads every loose piece the islands lay (`ROCKS_LAID`, dev builds) against the floor as drawn, its own lookup of the island's and the flagstones' triangles (not the game's `floorUnder.ts`, which it checks): a piece's foot is its points within 5 cm of its lowest, in the air where over a quarter of them stand 4 cm or more over the floor, over the drop where over a quarter have no floor under them, sunk whole where its top stands under 4 cm over the floor under its middle. 2.8 s for both rooms.
- `trials*.ts`, `runesOnStone.ts`: `lab trials`', `lab trialscost`'s and `lab runes`' checks' notes, a bullet a
  module, are [`TRIALS.md`](TRIALS.md),
  moved out of this file as it passed 60k characters: read it before changing one of those checks.
- `trialShots.ts`: `lab trialshots` reads the way to the Trial and back with motion (the lab's page asks for less),
  frame by frame: his chest read off him as `trialRise.ts` lifts, carries and shrinks him and the stone's middle
  from its data, so an A/B's commit before reads them alike (its canary reached through the module's namespace,
  absent there). Drawn into the stone and for half his throw out of it he's inside its black hole, so the moments he
  must show at are the rise's and the throw's last half (at 10% of the throw he read 0.00%, rightly). The skip's
  hold of E is stepped frame by frame (`holdToSkip`), as a player's comes.
- `trialStatues.ts`: `lab trialstatues` reads the Wardens' parts as the builder records them (`WARDEN_PARTS`, dev builds) and builds one again through the game's own builder for its canary (`wardenStatue`'s `skip`): the room is built at boot, so a canary planted in the room's build would need the room built again. Pictured from the rim, the statues were specks too dark to judge; they're pictured from before them over the drop, whole and close.
- `trialTunnel.ts`: `lab trialtunnel` finds the eyes outside the tunnel's passage by its rock as a body meets it
  (`TUNNEL_BOUNDS`' boxes, 0.2 m in from the walls as drawn, and the mouth's flare), its floor and its roof's top,
  never by the game's own test; at each the frame as played, him hidden, is held to the frame with the tunnel alone
  shown (its lights kept, the eye's adaptation held): read as lit pixels alone, the HUD, which the engine draws on its
  canvas, read 3% lit at every eye, and read against the bounds alone, eyes inside the drawn walls by the mouth looked
  out of it into the chamber and failed. The bounds' last box is the rubble a body stops at by the stair up, not rock.
  Him shown is his showing changing 0.04% of the frame by 0.003 or more: from above zoomed out he is some 0.1% of it,
  and counted from 0.01 he read hidden in the west leg, lit by the lantern alone. Each rule (the dark, him shown, the
  chamber seen from the stands that open onto it, the caps from above, the chamber's lights out) has its canary
  (`--canary room|chamber|caps|lights`); the chamber eases in, so each stand waits 60 frames before its turns.
- `twins.ts`: the compiles' canary is a material of a blending, side and depth none else has together (as `compiles`'s):
  a flat-shaded Phong of its own made no pipeline under the engine, and went uncaught.
- `twinsBelt.ts`: the Twins' belt skulls (`lab twins --parts belt,bomb,poison,inherit,cost,beltPictures`). A throw's record is held by itself, never by its index in `SKULLS_THROWN`: the log keeps the last 16, and `compiles` waited 300 frames for a bomb whose index had run past its end. A cloud judged through a stun is thrown to land before the blast (`CLOUD_BEFORE`): landed after it, its ticks proved nothing. The floor's pictures in each view set the view up through `lab.setup` (`setView` alone came out top-down), and found a real leak: a bomb's skull and glow stayed lying for good where a set-up cleared the effects on its fuse.
- `ui*.ts`: the notes of `lab ui`'s states and what they share, a bullet a module, are [`UI.md`](UI.md), moved
  out of this file as it passed 60k characters: read it before changing one of them.
- `upscale.ts`: `lab upscale` makes its pictures from the pixels it read and draws without stepping the game (`render`, the eye held): `lab.screen` steps a frame or more, and two layings were compared at two moments. Its notes are `commands/upscale.md`.
- `village*.ts`: the village's checks' notes, a bullet a module, are [`VILLAGE.md`](VILLAGE.md), moved out
  of this file as it neared 60k characters: read it before changing one of those checks.
- `walkHands.ts`: `lab walkhands` reads each hand's wrist, knuckles and last joints against every shown mesh of his body and clothes but his arms, placed as drawn, every frame of the chamber waking's walk. Inside only a closed mesh (an edge bounding one face alone makes it open, corners welded by place) and only where rays from the point cross it an odd count of times: by the nearest face's facing alone, a thin hem read his fingers 8 cm in and then 15 cm out a quarter second apart, and a hip pouch's edge read them 30 cm in, hanging beside it. The waking is held 20 frames at the read's start before it's read: its first frame is drawn before its pose is laid on.
- `yard.ts`, `yardCast.ts`: `lab yard` casts each skill by its key pressed over an aim, from a stand chosen on a grid inside the fence at the skill's distance with no other dummy on the line to the aim: stood back from the aim towards the yard's far corner, Nockshot and Snarebloom at the near spot put their arrows into the left dummy, 1.7 m from the bow, before a frame could see them. A dummy's hits are counted by wrapping its meter's `record` for the cast: read by the meter's burst total, a burst that ended in the lull between casts started again at 0, and Iron Bellow, Bull Rush and Glacial Nova read as striking nothing. Bloodrush's doubling cost (`costRuns`) is cleared with the cooldowns: run up by the casts before, it was refused at the empty spots for want of Energy. A shot's landing is its first volley's middle (Briarflight's fan read by its first arrow was 1.3 to 2 m off the line).
