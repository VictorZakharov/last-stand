# Versus: heroes against players playing the foes

Paths are the repository's. The owner's brief: "4 players against mobs... but mobs can be possessed by human players
on the other team... human players playing as mobs spawn in black/white, top down view... free cam mode... the can
point to any enemy and possess it, once possessed, color returns, and they plan from that enemy, in any mode, top
down, first person or 3rd person, with same attacks an enemy can already perform"; "versus will be an option, not a
requirement... games will ask how they would like to be created, if they were PvE, then no versus". Bosses too. The
protocol's part `versus-1`.

## The room and its sides

- **A room is PvE or Versus as its host opens it** (`ui/coop.ts`'s create page, Mode; `RoomPlan.versus`), and every
  guest hears it in the welcome (`vs`, `versusWelcome`, `readVersusWelcome` in `net/versus.ts`). A room opened afresh
  forgets it (`versusReset`).
- **Each player picks Hero or Foes at the campfire** (the room view's `sideHtml` in `ui/coop.ts`), said in his state
  (`StateMsg.vm`, `versusSaid`, `heardSide`). Hero is held off once four others are heroes (`VERSUS.heroes`).
- **A Versus room always departs by portal groups** (`takePortal`, `arrange` in `net/session.ts`): main.ts's whole-room
  start carries no mobs, so `start()` skips it while `versusOn()`. A mob player at a portal is told a party of heroes
  takes him along, and the party picker (`ui/screens/expedition/`) can't pick him (`onMobSide`). The room's host
  turns away a party naming one (`arrange`).
- **Every mob player free in the village goes with the group** (`mobPlayers`: `Departure.mobs`, reserved as its party
  is, `net/expeditions.ts`), with slots after the heroes'. A Versus group never goes to a fight server: its leader's
  game simulates it, as possession is the simulator's to rule.

## Playing the foes

- **A mob player is in the run with his hero out** (`startRun`'s `watching`, `goesAsMob`), its spectating bar left
  off (`playsMobs` in `ui/coop.ts`'s run HUD). `game/versus.ts`'s `versusFocus` is the camera's first word
  (`cameraFocus` in main.ts): a free camera from above, flown with the hero's keys at `FLY` m/s inside the arena, the
  world greyed (`engine/greyGrade.ts`: the grade's saturation, a uniform, so nothing compiles), eased back to colour
  at `GREY_RATE` a second as a foe is taken.
- **Possession is the simulator's** (`net/versus.ts`): the mob player asks (`vs?`), the simulating game answers
  (`vsy`, or `vsn` with why: taken, dead, a duel's stand-in...), and tells everyone who plays which foe; his controls go
  at 20 Hz (`vsc`, `CONTROL.every`), and a foe dead, let go (`vsx`) or unheard for 3 s (`CONTROL.lost`) is released.
  Every message names the departure's key and is dropped on any other run's game.
- **A possessed foe thinks no more** (`entities/possessed.ts`'s `drive`, from `Enemy.tickAi`): it walks where its
  player steers and faces his aim, and makes the move he presses (`vsc`'s `m`). Its lure is dropped as it's taken. It
  runs the JS path (`updatePreWasm`), as the batched path has no player's steering.
- **Every move it has is on a key of its own** (`entities/foeMoves.ts`; from the owner: "player need to have full
  control over their mob... including all possible attacks they can launch at any given time", "with reasonable
  cooldown ofc, no skill spamming"): a way of fighting's moves by its `ai` kind (`foeMoves`), the core kinds' in that
  file (a strike, a bolt, the witch's blink and the sporecaller's duck, a brute's slam and throw, a boss's slam, volley
  and summon), each boss's in its own module, registered by its `entities/bosses/` file as its AI is (the Bell-Warden,
  the Cantor, the Guardian and its Sentinels, the Rootmother, the Stag, the Twins). A move starts the attack its AI
  would, aimed where the player aims, through the same `fx()`, `telegraphed` and `claimBeat`, and is held to its own
  cooldown (`makeMove`, kept in the foe's `brain`), never shorter than its AI keeps to; a phase's move shows from its
  phase (`FoeMove.can`). The left button or Space the first, the right the second, then keys 1 to 4 the rest (a hero's bar's order; 1 and 2 once doubled the buttons and the third sat on 3) (`MOVE_KEYS` in
  `game/versus.ts`), a press held 0.15 s so a send carries it (`pressMove`). The simulator says each move's cooldown
  back (`vsm`), which the bar counts down (`moveReadyIn`).
- **Energy** (`FOE_ENERGY` in `entities/foeMoves.ts`; from the owner: "for mobs, do we need energy at all ? we need
  to find use for it, then implement proper energy bar"): what keeps a mob player from making his strong moves back
  to back as each cooldown ends. A played foe has a pool of 100, full as it's taken (`fillEnergy`), filling at 6 a
  second; every move but its first costs 6 times its cooldown, 15 at least and 60 at most (`moveCost`: a witch's
  Blink 24, a boss's big moves 60), and `makeMove` refuses one it can't pay for. Its first move, its plain attack,
  is free, so a foe is never left with nothing to do. The simulator keeps it in the foe's `brain` and says what's
  left with each move it makes (`vsm`'s `en`); the mob player's game fills it on between (`energyHere`). The right
  orb reads it, a slot it can't pay for is dimmed as a hero's out of energy (`nomana`), and its card says its cost. A way of fighting with no moves (none yet) has its AI run
  at the hero nearest the aim while the first is held. A guardian asleep till its trial wakes it can't be taken.
- **The views** (V, as a hero's): a mob player's run begins from above (`takeTopView`, read by main.ts's
  `syncView`: set on the camera alone, its view was put back the next frame). Through a foe's eyes its body is hidden
  (`hideThroughEyes`: its head and arms filled the view), and the crosshair the watching HUD hides comes back while
  a foe is played (`#hud.plays-foe`). A boss's own clock keeps running while it's played (`foeFrames`: the
  Rootmother's heart opens its weak window on time, `rootmotherFrame`).
- **Each game shows who plays a foe** (`updateVersusTags`): the player's name tag and the foe's life over its head;
  his own game hides his tag through the foe's eyes.
- **Loot** (`giveLoot` in `game/run.ts`): each find has a `versusLootBonus()` chance of a second, a quarter a mob
  player, up to `VERSUS.fullBonusAt` (twice as much); the mob side finds nothing.
- **The bar** (`ui/screens/versus/`): a foe played has the hero's own sculpted bottom bar (from the owner: "we need
  a professional HUD similar to character HUD, can reuse same code"; a plain row of boxes before it). `hud.ts` lends
  it (`lendBottomBar`: the hero's bars and slots left alone, his slots built again as it's given back) and the screen
  writes the page's `#bottombar`, which the engine's bar follows: the left orb the foe's health, the right one its
  energy, a slot a move in `makeSkillSlot`'s markup (its painted icon, `moveArt` in `moveFaces.ts`, else a glyph by
  its name's words; LMB and RMB for the first two, then its number; its cooldown's sweep and seconds; its card by hover,
  from the owner: "attacks should reflect on the skill bar too, with descriptions"). `#hud.watching.plays-foe` shows
  the bar the watching HUD hides. Touch's bottom bar has no slots, so there the moves stay a row of buttons a tap
  makes. Over the bar stands what the mob player does now and its keys (placed over the bar's drawn top,
  `barTopNow`), and on touch Possess and Let go.
- **The icons** (from the owner: "we need fancier icons, use codex image generation, match player skills fidelity"):
  a painted icon a move, 38 in all, `src/ui/skillArt/foes/foe-<art>.webp`, painted by Codex as the heroes' were (two
  designs each, judged at a slot's size; their originals are `.tmp/icon-art/foes-*`) and made by `npm run icons --
  add <art> <picture> --foe` (`check --foes` their fit in the round buttons). A move's art is its name's
  (`ART_OF`), by the foe's model where two foes make it differently (a Sporecaller's Bolt is a spore, a Hulk's Throw
  a vine). Named `foe-`, the install leaves them out of its download (`scripts/pwa.ts`): each is fetched as a slot
  first shows it and kept for offline after.
- **Over the shoulder the foe stands left of the crosshair** (`frameShoulderOf` in `core/renderer.ts`; from the
  owner, on the Elder Thornheart filling the view: "in 3rd person should be more to the left, so I can see anything in
  center"): the camera's side offset grows with the foe's radius (`SHOULDER_FRAMING.past` of it and `more`, never
  less than a hero's) and its boom with its height over a hero's. Framed as a hero is, the Deepstone covered 79% of
  the screen's middle; at 1.5 times its radius the Thornheart's arm still covered 45%; at 2.2, 3%.

## Checking it

- `npm run lab -- coop --scenarios versus` (`--canary`, `--pictures`): two pages over the lab's link, the guest on
  the mob side; out and grey as the host's run starts, a foe taken (its tag on both screens, the colour back, the
  bottom bar's slots its moves), a move made and held to its cooldown (its canary forgets the cooldowns and lets the
  foe's action go: the Husk's swing alone holds a press as long as its cooldown does), let go, both back. It opens
  its room in the village, ahead of the run every other scenario starts first.
- `npm run lab -- versusviews` (`--only <name>`, `--canary`): every foe and boss possessed alone in its
  battleground and pictured from above, over its shoulder and through its eyes, each frame held to be coloured
  against the free camera's grey, its bar its moves and its body hidden through its eyes alone (its canary leaves
  the world grey). The pictures are the PR's. Over the shoulder it reads how much of the screen's middle (a box of
  12% by 24% round the crosshair) the foe covers, the frame drawn with it against without it, and fails one over 15%
  (`versusMiddle.ts`; pixels changed by 0.08 of white or more: at 0.02 the Deepstone's own lanterns, hidden with it,
  read its clear middle 15.5% covered); its canary frames every foe as a hero is (`frameAsHero`). Every foe 0 to 12%.

- `tools/lab/page/uiVersus.ts`: `lab ui --states versus`, a Rift Witch possessed in a run by the page's own mob
  team, the bottom bar's slots its moves, each with its painted icon, and the line over it saying what's played; the session's Versus link is put
  back as it closes (`versusNetNow`). Its canary gives the bar back to the hero (`lendBottomBar(false)`). Its
  energy first (`uiVersusEnergy.ts`): full as it's taken, a Blink (made as the simulator makes a press:
  `makeMove`, aimed at open ground) spending its cost and the orb reading what's left, then the energy planted at
  none: the slot dimmed and the Blink refused. The witch rises at open ground near the arena's middle: by the hero,
  in the crypt's lab spot, every blink spot was in a prop and the Blink was never made. Its canary fills the energy
  every frame.
- `tools/lab/page/versusViews.ts`: `lab versusviews` stands each foe alone by `lab.spawnFoe` (a foe the measure didn't spawn is
  cleared by the set-up's hold of the wave: spawned by the game's own call it was gone a frame later, "still
  rising" for good), the lab's own game its mob team (`ownMobTeam`), and changes the view by V (`lab.useView`: set
  on the camera alone, main.ts's view put it back the next frame and every picture was top-down). The hero stays in
  the run (solo, a run with nobody in it ends), so his effects and spoils are hidden by hand (`heroHudShown`) as a mob player's are: solo, the game takes
  `#hud.watching` off every frame (`hideRunBits`). The bar's moves are read off `#hotbar`'s slots (`data-move`):
  the hero's bottom bar is lent to the foe.

## Not yet

- AI heroes (a count of 1 to 4 and Easy to Expert) are the next PR: `Player` reads the global input, and about 210
  places take the local hero as `G.player`.
- A possessed foe on its own player's game is a copy moved by the simulator's reports, so it answers his keys a round
  trip late. Predicting it there is a follow-up.
