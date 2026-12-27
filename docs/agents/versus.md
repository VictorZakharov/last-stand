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
  is, `net/expeditions.ts`), with slots after the heroes'. A spare dedicated server can take a human party and
  its mob team, even one hero against one mob player. `FightStart.versus` names the departure and the mob players
  separately from the heroes. The same possession rules run on either simulator. A party with AI heroes still
  needs its leader's game to drive them. Check both with `lab coop --scenarios server-versus` and `versus`.

## Playing the foes

- **A mob player is in the run with his hero out** (`startRun`'s `watching`, `goesAsMob`), its spectating bar left
  off (`playsMobs` in `ui/coop.ts`'s run HUD). `game/versus.ts`'s `versusFocus` is the camera's first word
  (`cameraFocus` in main.ts): a free camera from above, flown with the hero's keys at `FLY` m/s inside the arena, the
  world greyed (`engine/greyGrade.ts`: the grade's saturation, a uniform, so nothing compiles), eased back to colour
  at `GREY_RATE` a second as a foe is taken. **The heroes and foes keep their colour in it** (from play: "highlight
  all foes and hero in their natural color, to make it easier to see, but keep environment greyscale"): while it's
  grey a body built from a kit has its records flagged `KEEPS_COLOUR` (`engine/draws.ts`, the frame's key moved so
  every mesh is written again as it greys and comes back), and Bulwark's lit pass writes such a pixel's alpha a half
  in the frame of light (`lettered`), which its grade reads to leave that pixel's saturation and grey
  (`colour_kept` in post.wgsl): no pipeline is made, what blends over a body greys it by its own cover.
- **A ghost picks his foe from the HUD, wherever he flies** (`ui/screens/warband/`; from the owner: "strategic UI for
  when not possessed.... use war map as inspiration", "enemy cards to pick at the bottom... pointers at enemies off
  screen, their health"): a card a kind along the foot (`roster.ts`), in an order that holds for the wave, so none
  moves under the pointer. The left button takes the kind's healthiest, the right waits for the next to spawn (Autoplay),
  the hover lists every foe of the kind (`foeList.ts`) in one row of cells over the card, each keeping its place
  while it's open, Autoplay last with the mouse's right button drawn on it. On touch a tap opens the list and a second
  tap takes the healthiest. A card is the foe's painting whole (`ui/foeCards.ts`, `npm run foes:cards`; "use full
  card size for rendering them, overlay text on top", "drop the title from card, people should know it"), with how it
  fights (a sword, a bow) and how strong it is (chevrons by what a wave pays for one, a boss's crown) in its corners. The strip is one
  low band of flat ink, the kinds told apart by a hairline and gold kept for the one open or waited for: each card in a
  gilt frame with a seal and a jewel, a list row two lines high, was turned down ("make UI more vertically compact",
  "make it look less like AI slop"). The edge markers (`pointers.ts`) are overlay labels, which take no
  pointer: the mouse's is `pointAt`'s in `game/versus.ts` (`pickAtEdge`), a finger's its own listener as the press is
  captured, over the move stick's pad. Only a foe out of sight has one (off the window or behind the cards,
  `inSight`), clear of the minimap as the engine draws it (`offMinimap` in `ui/ping.ts`). What a card or row points at goes through `hudPoints`, so the outline and E are
  the ghost's own. The Versus line stands over the cards and only while it has something to
  say: a row of its own under them, with touch's buttons, was "wasting vertical space". The heroes' co-op cards stand
  at the top left, in a game with no room too (`updateCoopHud`: the AI heroes').
- **A foe still to come is waited for** (`net/versusMuster.ts`; "mobs that did not appear yet on that wave should have
  an autopossess option"): one wish a player, held by the game that simulates the fight, which also tells what the
  wave has still to send (a guest's run doesn't know). `main.ts` ticks it and `versusTick` each frame, whoever plays
  there: from `versusFocus` alone a hero hosting the fight never ran either. Several waiting, a roll decides
  (`net/musterRoll.ts`, `musterRoll.test.mjs`): each one's weight is one over the mean worth of what he has played,
  by its time played, so who played trash is favoured and nobody is shut out. The losers go on waiting.
- **Mouse look is a mob player's as it is a hero's** (`syncView` in main.ts: `playing` is his hero in the run or a
  foe possessed here): his hero is out of the fight, so the close views never held the pointer, and the camera
  turned with nothing (from play: "after possessing a foe, I dont have camera control with mouse in 3rd or 1st
  person").
- **On touch the heroes' cards stand at the top left while he holds no foe** (`touchDown` in `ui/partyPanel.ts`):
  a hero's own bars go over them there and a ghost has none (from the owner: "why not push hero cards up, nothing
  there"). They come down as he possesses a foe, whose bars show, and stay down where they'd reach the wave's badge.
- **A portal's card says the Versus room's sides** (`ui/versusCard.ts`, `villageCard.ts`'s `portalSub`, said again
  as the lobby's options render): "Versus against AI: 4 foe players against 1 AI hero (Expert)", the AI heroes
  those that fill the heroes' places left as the run's start fills them (from play: "portal dialog/pane should say
  something like Play Versus against AI... show some stats who is playing against whom there, at least numbers").
  `lab coop --scenarios ai-heroes` reads it on the host's card before the portal (its canary, `PORTAL_SIDES.said`
  off, has it say the run's rule).
- **Possession is the simulator's** (`net/versus.ts`): the mob player asks (`vs?`), the simulating game answers
  (`vsy`, or `vsn` with why: taken, dead, a duel's stand-in...), and tells everyone who plays which foe; his controls go
  at 20 Hz (`vsc`, `CONTROL.every`), and a foe dead, let go (`vsx`) or unheard for 3 s (`CONTROL.lost`) is released.
  Every message names the departure's key and is dropped on any other run's game.
- **A possessed foe walks on its own player's screen as he steers it** (`net/ownFoeLead.ts`, from `sync.ts`'s
  `playWorld`): there it's a copy the simulator's reports move, and his steering reached it a round trip and the
  play-out's wait late (31 frames at the lab's 300 ms). His steering walks the copy from the frame he steers, eased
  onto where the reports have it plus the walk they haven't shown yet (his steering over the lag, measured from his
  steering's start to the reports' walk, and never longer than he has steered: led a whole lag ahead from the first
  frame, it rushed there at twice its pace); his aim turns it at once. Stood still, the reports catch it up where it
  stopped. Its moves, its life and every hit stay the simulator's: only where it stands and faces is led. On the
  simulator's own game a mob player's foe is driven there, with nothing to lead.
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
- **A played foe has no reflexes of its own** (`canEvade` in `entities/evade.ts`, `playedByPlayer` in
  `net/versus.ts`; from play: "mushrooms have autohide that doesn't trigger a cooldown.... when possessed it should be
  up to player to autohide, check witches too... they should not autoteleport"): the sporecaller's duck and the
  witch's blink out of a hero's attack it sees coming are its player's keys alone while it's possessed, on their
  cooldowns and energy; it ducked and blinked by itself, free, as an unplayed one does.
- **The line over the bar stands clear of its slots** (`footRoom`, `followVersusFoot` in
  `ui/screens/versus/versusSheet.ts`): its foot is laid by the lent bar's row as drawn (`barTopNow`), and the
  sheet's tree is told to lay it out again as that changes; read once, before the bar was lent, the line stood at the
  screen's foot over LMB, RMB and 1 (from play: "Playing The Elder Thornheart" over the keys).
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
  Rootmother's heart opens its weak window on time, `rootmotherFrame`). **With no foe (a ghost) he sees from above
  alone** (`ghostSeesFromAbove` in `game/versus.ts`, read by main.ts's `syncView` and its V): his foe killed or let
  go under him over its shoulder or through its eyes, the view goes back from above, and V turns nothing till he
  takes another (from play: "being killed in 3rd person or 1st, should move back to top down view.... while in ghost
  mode should not be possible to change to 3rd or 1st").
- **Every list names a foe player by his side, never his hero's class** (`ui/versusRoles.ts`: `playsFoes`,
  `roleOf`, `foesStateOf`; from play: "it shows "watching" at the top... but I'm not a spectator in versus mode",
  "when selecting to play as foes.... it still shows I'm a mage in the list of players"). His party card says Foes in
  the foes' colour with a horned mark in place of the class's (`CLASS_MARKS.foes`), the foe he plays ("Playing Hollow
  Husk", "Choosing a foe") in place of Watching, and keeps his hero's Health bar's room unseen (`Card.foes`: every
  card stays one height); the room's cards, the choice's line ("plays the foes"), the scores and the party picker say
  the same. **Every game lists the run's foe players** (`foePlayersOut` in `ui/coop.ts`, from `mobTeam()`): a run's
  start drops every player outside the heroes' party from `G.players` (`net/session.ts`), so a hero's game had no
  card for them at all while theirs showed the heroes.
- **A portal's button says what a foe player's press does** (`portalFoeStart` in `ui/menus.ts`): "Lead the foes in"
  where the room has AI heroes, else "Waiting for the heroes", held off (a heroes' party takes him along); never
  "Choose party" (from play: "to play before portal I need to "choose party" this is also false").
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

## AI heroes

From the owner: "should be possible to play as mobs against AI playing characters, and choose difficulty level of how
smart/accurate AI plays... Easy, Medium, Hard, Expert", "should be possible to put 4 human mob players against 1 AI
controlled character", and of their play: "AI should be fair tho.... they should not dodge projectiles they cannot
see". The protocol's part `ai-heroes-1`.

- **The room's host chooses them** (`ui/coop.ts`'s create page: AI heroes 0 to 4, its level; `RoomPlan.ai`,
  `aiLevel`), told every guest in the welcome (`vai`, `val`, `versusRoom`). A group's heroes are its party and
  then AI heroes up to `VERSUS.heroes` (`arrange`: `Departure.ai`, `aiLevel`, made by `aiHeroSpecs`: a class in
  turn from the departure's seed, gear of the level's rarity at the wave in every slot). **A mob player leads a group
  of AI heroes alone** (`takePortal([], ...)` from `start()` in main.ts, `aiLed` in `arrange`): the mob team goes
  through with no human hero, `leaderOf` its first mob player, whose game simulates the fight.
- **Every game builds them with the run** (`startAiHeroes`, `game/aiHeroes.ts`), each a `Player` in a slot after the
  human heroes'. **The simulator drives them** (`Player.driveBy`: keys of their own, `entities/heroKeys.ts`'s
  `BrainKeys`, in place of the page's `PAGE_KEYS`, and a `tell` for what they did): they walk, cast, are struck and
  fall there as a player's hero does on his own game, so every check that was `local` is `driven` (`local || bot`:
  `dealsDamage`, `healsHere`, `hurtPlayer`, `heroesJudgedHere`). It tells the group their state on ctl `aip` at the
  send rate and their actions on `aie` as they come, and every other game plays a copy out on a timeline of its own,
  as a partner is (`net/timeline.ts`). They choose Continue after every wave, never Bank, and find no loot.
- **The brain** (`entities/heroBrain.ts`: its decisions and its keys; `heroSight.ts` the foes about him, `heroFeet.ts`
  where he walks, `heroAim.ts` where he aims, `heroUses.ts` what a skill is for; its levels `data/aiHeroes.ts`'s
  `AI_LEVELS`, shared numbers `AI_HERO`): a foe picked in reach, the current one kept; a melee hero walks in, a
  ranged one keeps its distance at every level (one of Easy's who stood among the foes lost as much as he dealt);
  skills by cooldown; low on Health he retreats (below). At every level a skill wanted waits for the blow or cast under way, a
  stagger or a dash that shuts casting (`busy`).
- **Alone against a boss** (`lab aifights --bosses --rounds 8`) an Expert
  hero fells all six at their first waves: the ranger 8 of 8, the mage 7 or 8 (the Cantor 4), the warrior 5 to 8. The
  Hard mage fells the Stag 6 of 8 and the Twins 2. He aims at a boss's body: its head takes no headshot.
  - **A ranged hero, Hard up, keeps out of what he sees coming** (`AiLevel.dodges`, `heroDangers.ts`): at each decision
    he looks 1.3 s along the way he walks and twelve others, at what is marked or burns on the floor
    (`combat/dangers.ts`, noted by each effect as it draws it: slams' and charges' marks, embers, bombs, fire, lava,
    poison) and at the shots in his sight, on their arcs (`Projectile.bend`), and takes the way that costs least. What
    holds him slow (a beam at 0.35 of his pace) is let go only where it would hold him in it. A new hazard on the
    floor says so there (`blowMarked`, `groundHurts`), or he stands in it. Without it the Expert mage felled the Twins 0
    of 8 (their skulls took 84 of his Health a second: he stood nearly still, casting, as they came) and the Stag 4
    (its fire 29 a second, its charge 22); with it 7 and 8, the Hard ranger 3 to 8 and 4 to 7.
  - What went wrong on the way: looking 1 s ahead he left a slam's ring late (its warning is 1.2 s; the Hard mage fell
    to the Colossus 11 times of 24, from 4); the arena's wall counted as a danger, so he turned from it with nothing
    coming and let his beams go, 5% of what he traded; and he judged his way out at his whole pace with a beam in hand.
  - Before, he felled Colossus and Thornheart 4 of 16. Three faults: Hard and Expert kept every area and beam for
    crowds, so a lone boss met bolts alone (a boss counts as `AI_HERO.bossWorth` foes now); Starfall has no `range`
    in its data, so `isArea` took it for a burst round himself (`aimed` tells it now, at every level); and he stood
    9 m from a boss who looses fans of bolts at whoever is out of its slam (`volleysAfar`), which took 64 to 90 of
    his Health a second. Hard and Expert fight those two from `slammer.stand` m, step out of a slam's marked ring
    (a brute's too) and stay there when low, as a run from them is a run through their fans.
- **He shoots at what he can hit** (`heroCover.ts`, `AI_HERO.cover`; from the owner: "need to improve character AI,
  they shoot into obstacles, until broken"): a shot or a beam a prop stops (`stopsAtProps`: never what's called down,
  a wave or a blow) isn't begun with one in its way, and one drawn whose way shuts is held up to `holds` s more. At each
  decision he walks to the nearest of the spots round him with a clear shot, else round the props to his foe
  (`navTarget`, in a field of his own slot); a foe behind a prop is picked `behind` m later than one in the open. With
  no way round at all (the Rootmother's cage) he shoots what shuts him in. Every level does it.
  `lab aifights --cover`: main's ranger put 7 to 8 shots a stand into the prop and never touched the foe, now 0 to 0.6
  and it's hurt after 2.2 to 4.8 s; the Expert mage 24, now none (Easy's strays 2, and bursts still break what a foe
  stands by).
  - An arrow is judged at its own height over each prop, as it rises to a tall foe's chest: taken as level, the ranger
    walked round stones he could shoot over and felled the Rootmother 11 of 20, from 17. A clear line's `pad` is
    narrow, since a stone is drawn slimmer than its circle, and the spot he walks to clears it by `room` more.
  - `BrainKeys.foePoint` is a height over the floor under it, as `input.foePoint` is: given the world's, the floor
    counted twice and every arrow at a foe on the dais went over its head.
- **Low on Health he retreats and heals** (from the owner: "AI as character fights to death, he's supposed to retreat
  and heal up when low on health"): under his level's `heals` (0.35, 0.4, 0.45, 0.5, Easy to Expert) he lets go of what he
  has in hand and gets away by the way of twelve that leaves the foes farthest (`HeroFeet.retreat`,
  `AI_HERO.retreat`), drinks the moment his hands are free (`recover`), covers it with a skill that draws foes off him
  (`SkillDef.lures`: the Strawman) or takes him away (`dashes`: Veilstep, Bull Rush), strikes only what has caught him or
  what he has room to shoot, and turns back once he has `retreat.back` more. With the draught not ready he keeps away
  till it is. It only drank before, where it stood, and mostly not even that: the key was pressed 0.12 s while a blow
  still swung, and the cast refused. A ranged hero caught who only walked fared worse than one who stood: a voidling
  keeps up with him, so what is within `caught` is shot. `lab aifights --mortal` holds it; the ranked fights hold his
  Health at its most and never see it.
  - It found the mage's Medium outliving fewer stands than Easy (7 of 32 to 16): Veilstep's key was held as an area's is
    (`holdFor`, 0.42 s at Medium), past the 0.3 s his aim is turned from the foe, so he blinked in among them. A dash is
    a press now.
- **What a level sets:** how slowly it thinks, how far its aim misses, leads and lags, how many of its chances it takes
  for a skill, how near a drawn shot is loosed to its full draw (`timing`), its gear, and from which level up each of
  these: `heads`, the share of its arrows for the head; `lines` (Medium up), an arrow, a beam or an area aimed where
  it does the most (`bestMark`: `combat/shotReach.ts`'s `shotWorth`, the foes in line for an arrow that goes
  through them, the arrows home for a fan); `crowd`, the share of the time a melee hero steps out of a crowd on him;
  `picks` and `strafe` (Hard up): the weakest foe in reach first, a ranged hero backs off by the way that leaves him
  the most room of twelve (`clearestWay`: off the foe he aims at alone, he walked into those nearer him) and strafes only
  while a foe who shoots has him in reach (from foes who must walk up to him it took him to the next of them, 1553 a
  round of the mage's trade), a melee hero swings where his blow strikes the most foes, the one he fights among them
  (`bestSwing`, `widestSwing` in `combat/blowReach.ts`: turned within 0.7 of half its arc and only where that strikes
  more than he would as he stands), an area put down is for 3 or more foes (`areaFor`), a beam or
  a rolling storm for 4 (`beamFor`: at 3 for both the Expert mage traded 1205 a round less, at 4 for both 512 less),
  a boss counted as 4, and a beam held on while it passes through as many (`keepBeam`), and a spin for two more than a blow would strike (`spinFor`).
- **Where he aims** (`heroAim.ts`): the aim is for the skill in hand (`inHand`: a charge or a shot goes straight at
  its foe, never turned as a blow is). An arrow is aimed in the air, at the foe's body or his head
  (`BrainKeys.aimThrough`; aimed at the floor by the foe, as every other skill is, one went over or under what it was
  meant for), led by its flight; a blow turns with the aim till it lands, a beam is there at once, and a bolt that seeks
  (`SkillDef.homing`) goes for the foe whose body the aim is on, so led it locks on none. What is called down from the
  sky (`SkillDef.falls`) is led by its cast and its fall, no nearer than where a foe who comes at him will stop. The
  aim is carried along with a foe it follows (`lead`), or it always trailed one who ran.
- **How strong each is** (a round's trade, damage dealt less Health lost, of `lab aifights --deals 3`: eight foes of
  wave 30, 20 s, 24 rounds; from the owner: "ranger AI needs improvement, its a very strong class with high damage,
  if he shoots well", "and mage easy cannot be 10x worse than warrior"):

  | Hero | Easy | Medium | Hard | Expert |
  | --- | --- | --- | --- | --- |
  | Ranger | 3780 (was -1824) | 5523 (3578) | 6584 (4986) | 7728 (5477) |
  | Mage | 6615 (27) | 9959 (8812) | 10673 (8824) | 11690 (9610) |
  | Warrior | 8760 (6944) | 11407 (13794) | 13242 (14882) | 14623 (14787) |

  Every step is over its own spread on two sets of deals. The ring stands round him from the start, a warrior's
  ground: a hero is held to a third of the strongest at his level (`LEAST_OF_STRONGEST`), the ranger now 0.43 to
  0.53, the mage 0.76 to 0.87. On deals 3 to 5
  the Easy ranger stands at 0.33, a hair under it.
- **Fair play:** a ranged hero, Hard up, dodges what is marked on the floor and the shots inside his sight with no prop
  between, as late as his level's `think`; no other level or hero dodges. A guard is raised only for a blow wound up within `swingReach` and inside its
  sight (`AI_HERO.sight`, 60 degrees of its facing), when hurt below `guardBelow`.
- **Leaving:** the mob player whose game simulates the fight (the mob team's first, `leaderOf`) leaving the run or
  the room hands the fight on to the next of the team still in it (`aiFightHandedOn` in `net/session.ts`, from
  `returned` and `peerLeft` on every game alike): he's off `d.mobs`, so `simulator()` and Versus's own are the
  next's, whose game takes its copies of the foes as its own (`fightHandedOn`, as a group's server gone hands it on)
  and drives the AI heroes from where its copies stand (`aiHeroesHandedOn`: a brain each, seeded afresh from the
  departure's), and keeps the foe he plays himself, driven by his keys on his own game now (`resumePossessions`: it
  stood still, waiting for reports of itself); every other game begins each copy's timeline again, the reports now stamped by another game's clock,
  and the foes he possessed are let go (`possessionsLeft`). His own game just goes back to the village
  (`mobTeamFightsOn` in main.ts's abandon). Only the last of the mob team takes the AI heroes out with him
  (`aiHeroesLeave`, `playerOut` 'banked'): with no hero left the run is over. An AI hero is no partner fighting
  on (`runsOthersFight` passes over `bot`). Another mob player's Leave takes him alone back.
- **The bosses judge every hero driven here** (`heroesJudgedHere`, `heroJudgedNear` in `net/role.ts`): every
  attack that kept a state of its own and judged `G.player` alone (the Bell-Warden's toll and dive, the Deepstone's
  smite, lanes, beam, lights, quake and shards, the Rootmother's thorns, eruptions, bramble, branches and spores, her
  root cage's crush, the Stag's gore, stamp, kick, toss, breath, fire, embers, burning wood and shed, the Twins'
  charge, chain, bombs and poison, the Cantor's shove) keeps it a hero (`Set<Player>`, `WeakMap<Player, number>`,
  `Map<Player, ...>`), so the simulator's AI heroes meet them as a player's hero does on his own game. What the
  lab reads of them (`BLOWS`, `BREATHS`, `tossed`, `thrown.struck`, the cage's log) stays this game's own hero's.

- **On Patch the room's server plays them** (`server/patch/aiParty.ts`; #1663): the same heroes and brains, stepped
  with the fight, no page driving or handing on (`mobTeamFightsOn` and `aiFightHandedOn` are for a fight a player's
  game simulates). A leader, a host or every human hero may go and the fight stands while anyone, hero or foe player,
  is in it. A lost server takes them up from its checkpoint, and each page begins their timelines afresh
  (`aiHeroesTakenUp`). The native fight server has none of this: there a room with AI heroes is still a player's game's.

## Checking it

- `npm run lab -- ui --states warband,warbandTouch` (`--canary`): the ghost's cards, list and markers in a wave of the
  lab's own, each way of taking a foe played by the mouse's or a finger's own events, the boss waited for and risen.
- `npm run lab -- ui --states warbandAuto` (`--canary`): the light running round a card on Autoplay (`autoRun.ts`; from
  the owner: "autoplay needs to animate border like in most games with autoplay cast"), read where the engine draws it
  over a lap, none under reduced motion, and the lap filmed. Its streaks are pictures slid along four strips that cut
  them off, so nothing is painted again as they go.
- `npm run lab -- aiheroes` (`--class`, `--canary`; `tools/lab/commands/aiheroes.md`): an AI hero of each level
  alone against a ring of foes, eight seeded rounds a level, ranked by what it traded (damage dealt less Health
  lost): each level must gain on the one below, round against round, by more than the gain's own spread, Expert
  over Hard too, once three deals are played (one tells only a level that stands clearly under the one below).
  `--parts <level>` says what each of a level's settings is worth. Its canary plays Medium's brain at every level.
- `npm run lab -- aifights` (`tools/lab/commands/aifights.md`): the same rounds in Node on the fight the Patch server
  runs, every hero at every level over three deals in about a minute and a half, and each hero held to the strongest.
  Tune here, then hold it in the browser. What it found: arrows aimed at the floor by the foe went over and under him; a fan was
  loosed at one foe across the field, one arrow of five home in more than a full shot's time (`worthIt`); an area let
  go before the aim had come to its pack (`aimFor`); a hero of Easy's standing among the foes; the aim that trailed a
  runner; Starfall led by nothing, though it lands a cast and a fall later.
- `npm run lab -- coop --scenarios ai-heroes` (`--canary`): a Versus room with an Expert AI hero, both pages on the
  foes' side: the portal's card reads the sides in numbers and its button "Lead the foes in" (its canary: the card
  saying the run's rule and the button asking for a party, `PORTAL_SIDES`, `FOES_SHOWN`); the host's portal takes both in, the AI hero driven on the host's game, walking and striking, his copy
  on the guest's kept to his way; the host's Leave hands the fight on, the guest's game driving the AI hero, who
  walks and strikes there, and the foe the guest plays his still, walking by his keys (its own canary lets go of
  the foe, `unsteer`); the guest's Leave, the last of the team, ends the run for both. Its canary leaves his keys
  dead (his Health kept up) and has the leader's Leave end the run as it did before (`aiHandOnFaults`).
- `npm run lab -- patch --player --part versus` and `--part party` (after both builds): the server's AI heroes on two
  pages of the Patch player; `lab patch --ai` what they cost, `server/patch/ai*.test.mjs` their recovery.
- `npm run lab -- aiheroes --blows` (`--canary`): an AI hero stood 14 m from this game's own hero, seven boss
  attacks played at his feet (the Deepstone's smite, the Rootmother's eruption and thorns, the cage's crush, the
  Twins' chain, the Stag's fire and ember): each must hurt him and leave the own hero whole. Its canary leaves him
  undriven, so every one passes him by.
- `npm run lab -- coop --scenarios versus` (`--canary`, `--pictures`): two pages over the lab's link, the guest on
  the mob side; out and grey as the host's run starts, a foe taken (its tag on both screens, the colour back, the
  bottom bar's slots its moves), steered a second (walking on the guest's screen within 3 frames, 2 against the
  host's 17, and once stood still within 30 cm of the host's; its canary turns the lead off, 31 frames late), a move
  made and held to its cooldown (its canary forgets the cooldowns and lets the
  foe's action go: the Husk's swing alone holds a press as long as its cooldown does), let go, both back. Before
  the steering the guest's game must want the pointer for mouse look over the foe's shoulder and through its eyes,
  and not from above (`looksAround`). It opens
  its room in the village, ahead of the run every other scenario starts first.
- `lab coop --scenarios versus`'s sides (`node/coopVersusSides.mjs`, `page/coopVersusSides.ts`): the guest's party
  card on both games says Foes with the horned mark and what it plays, never Watching, and the host's its class; V
  pressed as a ghost leaves the view from above; a foe taken again and killed on the host's game under the guest's
  view over its shoulder brings it back from above. Its canaries name the foe player by his class (`FOES_SHOWN` off)
  and free the ghost's view (`GHOST_VIEW` off): before, his card read "Ranger", "Watching" and the host's game had
  none, and the view stayed over the shoulder through the foe's death.
- `npm run lab -- versusviews` (`--only <name>`, `--canary`): every foe and boss possessed alone in its
  battleground and pictured from above, over its shoulder and through its eyes, each frame held to be coloured
  against the free camera's grey, its bar its moves and its body hidden through its eyes alone (its canary leaves
  the world grey). The pictures are the PR's. Over the shoulder it reads how much of the screen's middle (a box of
  12% by 24% round the crosshair) the foe covers, and each foe let go is read in the grey world, its frame's colour
  with the bodies kept in theirs over the same frame with them drained too (1.1 times at least; its canary drains
  them), the frame drawn with it against without it, and fails one over 15%
  (`versusMiddle.ts`; pixels changed by 0.08 of white or more: at 0.02 the Deepstone's own lanterns, hidden with it,
  read its clear middle 15.5% covered); its canary frames every foe as a hero is (`frameAsHero`). Every foe 0 to 12%.

- `tools/lab/page/uiVersus.ts`: `lab ui --states versus`, a Rift Witch possessed in a run by the page's own mob
  team, the bottom bar's slots its moves, each with its painted icon, and the line over it saying what's played; the session's Versus link is put
  back as it closes (`versusNetNow`). Its canary gives the bar back to the hero (`lendBottomBar(false)`). Its
  energy first (`uiVersusEnergy.ts`): full as it's taken, a Blink (made as the simulator makes a press:
  `makeMove`, aimed at open ground) spending its cost and the orb reading what's left, then the energy planted at
  none: the slot dimmed and the Blink refused. The witch rises at open ground near the arena's middle: by the hero,
  in the crypt's lab spot, every blink spot was in a prop and the Blink was never made. Its canary fills the energy
  every frame. Then its Bolt pressed as its player presses it (`uiVersusCooldown.ts`, `pressMove`) and its slot's
  seconds and sweep read, a picture of the bar mid-cooldown with them (`versus-cooldown.png`; canary: `moveMade.tell`
  silenced); the played witch shot at 12 times in her sight, never evading (`uiVersusEvade.ts`; canary:
  `EVADE_PLAYED.left` off, 7 of 12 evaded); and the line over the bar's foot above the slots' top (canary:
  `FOOT_KEPT.over` off).
- `tools/lab/page/versusViews.ts`: `lab versusviews` stands each foe alone by `lab.spawnFoe` (a foe the measure didn't spawn is
  cleared by the set-up's hold of the wave: spawned by the game's own call it was gone a frame later, "still
  rising" for good), the lab's own game its mob team (`ownMobTeam`), and changes the view by V (`lab.useView`: set
  on the camera alone, main.ts's view put it back the next frame and every picture was top-down). The hero stays in
  the run (solo, a run with nobody in it ends), so his effects and spoils are hidden by hand (`heroHudShown`) as a mob player's are: solo, the game takes
  `#hud.watching` off every frame (`hideRunBits`). The bar's moves are read off `#hotbar`'s slots (`data-move`):
  the hero's bottom bar is lent to the foe.

## Not yet

- A possessed foe's moves (a swing, a bolt, a blink) still begin on its player's screen as the simulator's reports
  show them, a round trip after his key: only its walk and its facing are led (`net/ownFoeLead.ts`).
