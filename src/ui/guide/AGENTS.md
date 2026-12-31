# `src/ui/guide`

The in-game guide (`#guide` in `index.html`, styles `src/ui/styles/_guide.scss`): every foe and boss, each hero, and tips, browsed by section and entry. Opened by **G** anywhere (but over the hero selection screen or a run's summary), the pause menu's **Guide** tab (a door per section), and How to play's **Open the guide** (the notice board). Opened from elsewhere than the pause menu (`showGuide` in `main.ts`) it holds the game as the menu does till it closes, the menu itself never shown; Esc or G closes the guide first.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md); the UI's are [`src/ui/AGENTS.md`](../AGENTS.md).

- `index.ts`: the modal, its clicks, where it was left (`last-stand.guide-page` in local storage, written as it
  closes), and the dev build's warning of notes missing. `entries.ts`: its sections and entries, read from the data
  as it opens, each one's list, and a `Spot`, the place a page stands for.
- `turning.ts`, `leaves.ts`: **a page is made once and kept, and a click turns two boxes over** (from the owner: "our
  goal is <20ms", "smooth as butter, pls", "page swap cannot cost more than 0.1ms", "when I click it reloads
  everything"). Every page, list and hero's card made is a leaf of its box, `off` on all but one, painted and drawn by
  nobody, and left alone by the kit (`restUnseen`). What is likely to be clicked is made ahead of the click, a page at a
  time (`PACE`): what the mouse is over, quicker while it's pressed, then the pages a step away (`nextTo`). A click
  whose page isn't made keeps the last one up till it is, 40 frames at most; a page put up before it was whole is filled
  in first, and only then are others made. A picture that comes for a page out of sight wakes it (`leafChanged`): left
  alone as it was painted, its spinner stood for a frame of the click. What's kept is let go as the window's size
  changes. A hero's way is his weapons' till one is picked on his page: his picture is asked for as the guide opens on
  a foe, his weapons changed since. On the lent 4080, from the click to its page drawn, 18
  clicks over each control first and 18 straight on it: 36 within 20 ms, 10 at the middle and 15 at most, the swap
  0.003 ms; a page made on its click, as before, 4 of 36 within 20 ms, 207 at most. On the lent 3060, 35 of 36, 27 at
  most, against 2 and 714. Check with `npm run lab -- guidewalk --clicks`.
- `turning.ts`: prepare the other heroes' tabs in order from the current one before starting on spare weapon
  pages. Each other hero needs a new name and paintings. Putting all the mage's weapons first left the warrior
  waiting 17 frames and the ranger 15 in `lab guidewalk`. A hover or press still comes first. Keep the opening's
  batches small enough for input. The sheet and its paints each get the time in `PACE.opening`, with uploads on
  top. At 60 ms each the first frame could exceed 100 ms in `lab guide`.
- **What the pages kept hold is bounded** (`KEPT` in `turning.ts`): three screens' pixels of the label atlas, 14 MP at
  most, 1.8 screens on touch. Keep the shown, clicked and pointed pages first, then neighbours in preparation
  order, then the most recently requested. Giving every neighbour equal priority left no room for the next tip
  when other tabs were already cached. At 1080p the atlas grew from 2560 px a side to 5632 (26 to 127 MB, 51 on
  `main`), and is given back as it closes, a page a frame (`endPages`, `shrinkAtlas`; `main` stayed at 3584).
- **The guide opens in one frame, whole, and nothing in it moves after** (from the owner: "biggest issue now is first
  open of the guide, it does multiple layout shifts as its opening, should be 0"): its head, list and page are made out
  of sight (`.modal.coming`), then all shown at once (`beginAt`, `showBook`), the paused game standing meanwhile. Put
  up as it was made, it changed the screen in 13 frames after the one it came in and 38 boxes moved: an empty book,
  its list over four frames, its page line by line. Nothing shows yet, so its frames are long and few
  (`PACE.opening`), its pictures wait (`holdPortraits`) and the pause menu is not made under it, where only its edge
  showed: half of the first frames' work. Its frame and every picture stretched is painted again at its own size before it shows (`aheadPace` in
  `kit/panel.ts`), or its gilt edge turned sharp 11 frames after. On the lent 4080 on a first visit, from G: 90 to 234 ms
  by the section at 1080p (`main`'s heroes went on filling in till 408, in 19 frames, 224 boxes moving), some 600 ms on a
  phone's screen at 3x (803, 23 frames, 260 boxes) and a tablet's (545, 17, 265). Check with
  `npm run lab -- guidewalk --open heroes --cold`, at a phone's and a tablet's `--screen` too. A check that opens the
  guide waits for it (`guideUp`, `tools/lab/page/guideShown.ts`), and asks for what's shown there too: the pages kept
  are in the document, so `document.querySelector` finds another page's button first.
- `portraits.ts` drops queued Guide work on close. A model already being built or drawn finishes, as do
  pictures requested by other screens. In `stalls --scenario openings --js` the Cantor and Twins took
  167 and 285 ms frames while walking to the stash and hall after G closed. Keep the Guide's requests
  distinct from a study or talk. `lab guide` checks that closing drains the queue and reopening resumes it.
- `foes.ts`: a foe's or boss's page from `data/enemies.ts` (each foe's file in `data/foes/`; the list by where it's met, then the cheaper first, stats grown by `SCALING`, elites by `HERO`, a boss's fight by `BOSS_AI`, throws, evasion), `data/biomes.ts` (where and from which wave it comes), its blow against the hero's own armour or resistance now.
- `heroes.ts`: a hero's page, one screen (from the owner of the page before it, a column of legends, tables and cards:
  "super boring", "AI slop, it makes no sense to iterate on it"; "our guide cannot be less fancy than our readme";
  "lets not waste whitespace"; "make use of every pixel as much as possible"). He stands down its left in his scene,
  under the heroes' tabs and his steel name, over how he plays and his base figures. Beside him: a tab a way to fight,
  the chosen one's words, its plain attack's figures and its good and bad sides; the wall of eight skills, each its
  painting whole with its key (none on touch, whose buttons have no letters); the combos, each its skills' paintings
  side by side; and one card, the only thing that scrolls, under four tabs that never change: How to play, Skill,
  Combo and Gear (this way's own weapons first, then what he wears, each slot with the stats it always gives). A
  skill's card is its tooltip (`skillTooltip`: the played hero's own figures, the others' base ones), the way's other
  weapons where they change it, and its tips. His cards are kept on his page as
  they are made (`cardOf` in `turning.ts`), so a pick turns one over. An upright tablet has him over the rest and scrolls whole, his tabs in a row
  of their own above it.
- `heroWays.ts`: a hero's ways to fight, read from gear made of the class's own bases: a style where its default
  loadout differs (`STYLE_TRIES`, `BOW_TRIES`), a mage's school by his staff, and with nothing in hand. A figure a
  weapon changes comes from the skill as that weapon has it: a bow's Nockshot from `rangerShot`, as the bow in hand
  changes it and not the style (the crossbow's list once left it out).
- `heroArt.ts`, `heroScene.ts`, `guideHeroPaint.ts`: his large picture in each way's own pose, the ground behind the
  page in his banner's colour (painted small and blurred, or its steps showed as a grid), the ring, light and motes
  round him, and the paintings under the tiles, plates and card. Sizes are `guideHeroSheet.ts`'s, a value each for a
  desktop, a phone held sideways and an upright tablet (`by`). A figure's unit is outside its `<b>`: in the display
  face's capitals "2.8 m" read as 2.8 million. `POSES`' `grow` shows a hero fitted by a raised blade's tip larger. The
  page's own copy has next to no style: nothing reads its boxes, but an svg's paint is read off the page's CSS
  (`.gd-mouse-*`: with the stylesheet broken, the mouse caps are drawn blank).
- `tips.ts`: banking, loot chances, items and the lobby floor, block, daze and freeze, staying alive, waves and score, co-op, duels (`PVP`, `DUEL_WINS` and `WINS_USUAL` in `game/duel.ts`), controls, each figure from `data/balance.ts`, `data/waves.ts`, `data/items.ts` and the classes' skills.
- `portraits.ts` builds each curio portrait from the shop's materials when available, otherwise the Homestead's. Either room can finish first. Use a fresh model since the portrait draw disposes its geometry. `lab ui --states merchantCurios` checks the four pictures after switching catalogues.
- `portraits.ts` photographs each of Bertram, Hollis and Odo in each of `audio/hollis/poses.ts`'s eight poses on separate frames before disposal. Cache the 320 px squares together. `folkFace.ts` reuses a kit key per pose and matches the lip shape and expression of the speaker at work and at the chessboard. Check the first row of `lab talk` for beard roots breaking through his cheeks.
- `portraits.ts`, `heroArt.ts`: a hero's large picture (`art:<class>:<way>`). He is built **once** for all of his
  pictures, his tab's face too, and only dressed and posed again for the next (`dressed`), let go once none of his is
  left to make (`letGoBodies`). His grown head comes on him once (`headed`) and stays with him, his face at rest
  (`HeroHead.atRest`): going on from one picture to the next, some would catch him in a blink. His page asks for what it shows and all it may show next (`askPictures` in `turning.ts`):
  this way, the tabs' faces, the other heroes as their pages open, then every way of each. A click goes ahead of one
  being built for later (`stagedUnlessWanted`), whose build goes on from there. Till a way clicked is made he stands
  as last shown (`standIn`), so only a hero never seen yet has the spinner. All thirteen are 14 MB, held while the
  guide is open and one a hero after it closes; a production build keeps them in the browser too (WebP, read one at a
  time as wanted, `readBack`). From play, of a whole new hero built at each click and four pictures kept: "character
  loading taking forever when I click around in the guide", "when I click it reloads everything". On the lent 4080 a
  way took 330 to 420 ms with him gone from the page, and one seen a moment before as long again; now 80 to 230 ms the
  first time with him in sight, and some 70 after. Reopened on the heroes, the guide made every foe's picture before
  the three faces (6.1 s; now 2.2).
- **A picture waited for is paced by time, not by frames** (`SLOW_FRAME`): at a fixed 0.5 to 2 ms a frame, a PC busy
  with other work drew few frames and gave each picture little of them, so a click took seconds. Check with
  `npm run lab -- guidewalk --heroes` (every hero and way clicked on a first visit, again, and on a later one) and with
  `--slow 3`, the CPU slowed three times. It also holds each picture beside him built for it alone and settled for
  twice as long: what one pose leaves in him must not show in the next.
- `heroArt.ts` gives the shield-only block 1.6 s of simulated time before its still. With 0.8 s the stance
  after a one-handed strike differed from a fresh block in 3.2% of the picture on Very Low, now 0.3%
  (`guidewalk --heroes --boot verylow --screen 1280x720`). Other weapons keep the shorter settle.
- `portraits.ts`, `turning.ts` draw the weapon clicked as its page is being made. Starting only after the page
  showed and then waiting up to six more frames to draw it took up to 434 ms on a busy desktop. Allow two frames
  for the page before drawing even on a busy frame. Pictures made ahead still wait for spare time.
- `hallFaces.ts` uses the chosen heads that `heroesAhead` grew for the Hall. The plinths themselves can still be
  empty on a cold return. Frame each head on its eyes and draw the ready heads together during Guide layout.
  Never move a live model or wait for clothes. Keep the resulting tabs in memory by face, outside the shared
  class cache. `lab guidewalk --faces --cold` checks for filled portraits in the first visible frame.
- `hallFigure.ts` photographs the Hall's equipped hero, or the local player's rig when his plinth is empty.
  Read the visible source pieces even when a batch hides them from the camera. Freeze joints relative to
  the root and share the meshes' geometry and materials. Do not move, dress or dispose the live rig.
  The picture lasts one opening and stays separate from weapon art. Only pages that used it get two
  layers with the ring behind each figure. The kit fades them without painting every frame and skips motion
  under reduced motion. See `lab guidewalk --film --cold`.
- `portraits.ts`, `heroArt.ts` give any remaining small hero portraits the visible page's budget while Heroes is open.
  Each used to wait up to 60 frames to draw after its meshes were ready. The ranger's head and clothes come
  together from the people worker. An outfit changes its cache key, so request the starter cut when Heroes
  opens for his first weapon picture even if his tab already has a face. On a cold desktop, waiting until his
  turn added 2.77 s after his body was built. Keep `prepareStarterOutfit` in sync with how `dressed` equips him.
- `portraitBuild.ts`: one picture's model built, staged and handed to the engine, for `portraits.ts`, which says which
  and when. A hero's small one is his head and shoulders, framed on his head's joint (`headStaged`): cut from the whole
  figure by fixed shares, the mage's tab showed his chest.
- `portraits.ts`: `portraitAlone(id)` asks for one foe's picture alone and hurries it, for the library's plate (`world/plateShown.ts`), which shows a study's foe long before the guide is opened.
- `portraits.ts`: the library's Brother Hollis is pictured here too, for his talk's card (`ui/screens/talk/talk.ts`; Odo's and Bertram's cards too, `ui/folkFace.ts`): his alone, built a slice at a time as his card asks for it (the guide's are made once the guide is opened), another of him built on the library's book (`scholarBook`), posed looking into the camera with his head turned square to it, head and shoulders by a candle against a dim library (`FOLK` and `folkStaged` in `folkPortraits.ts`). Every picture's meshes are handed to the engine a few a frame before its draw (`HANDED_A_FRAME`, `handedOver`): handed over by the draw, his held a frame up 72 ms (`lab guide`: 28 ms with them handed a piece each, one mesh of his the most). Asked for before it's made, his card shows a spinner in the oval till it is (`stepPortraits(false)` steps the folk's alone while a card waits, `facesWaiting` in `folkFace.ts`, read by `main.ts`); a try that comes back empty is tried again (`retryPortrait`), and the card never shows a drawing in its place.
- `portraitDraw.ts`, `portraitMatte.ts`: keep the Guide's shared portraits square. The Settings colour preview uses its own model, a taller crop in the matte worker and a solid interior. Set its root at `groundHeight(0, 0)` before posing it. Its feet still solve against the live world's floor and crouch if the root starts inside the dais. Only draw again when the dye or turn changes. `lab ui --states pauseDye --class mage --screen 1536x864` shows the front and a quarter turn. `guideHover` checks that both portrait sizes light up and return to rest without another model build.
- `portraits.ts`: each foe's and hero's own model drawn into a picture by the engine, in a scene of its own drawn apart before a frame (`portraitDraw.ts`, `sceneApart` in `core/renderer.ts`), **made once the guide is first opened, never before** (`startPortraits`; from the owner: "I have no idea why we're
making guide anything before we even opened the guide, most users will never open it": made behind the lobby
beforehand, on a phone's WebGL each portrait's compile and pieces held the lobby's frames up 130 to 950 ms, five
times in 14 s, trace S307-J274), a piece a frame behind the lobby from then on (`game/behind.ts`; `lab guide --boot
verylow`: every picture drawn 9.3 s after G, each page's own within 47 ms of it, a spinner till then), and **first while the guide is open** (`stepPortraits` each frame it's open, from `main.ts`: `buildOnly` steps them alone, `WHILE_OPEN` of a frame, ahead of the heroes and whatever holds the lobby's building: the fight's warm-up, a run, a pause; the list's pictures first, `hurryPortraits`, the page's own before them, `hurryPortrait`): each model (a hero's in his build's own pieces), its staging, its meshes handed to the engine a few a frame (`handedOver`), and its draw by the engine in the frames after (`drawApart`: against black and against white, matted), copied into a canvas of its own (`made`) that every place showing it is drawn from: a place is a canvas (`pic` in `parts.ts`), filled the frame the picture is drawn, not an `<img>` waiting on a PNG's encoding. They are made one at a time: the engine's pipelines compile aside, so a picture is drawn again till none of its draws is left out, and nothing behind the lobby waits on it. (three's WebGL renderer drew them before #973, its compiles asked for side by side and its textures sent a piece each; the numbers below of those compiles are that era's.) A production build keeps the pictures in IndexedDB for its own build (`CACHE`, keyed by `__BUILD__`, encoded by `toBlob` off the page's thread, nothing waiting on it), another build's let go; a dev build makes them afresh. Opening the guide makes nothing. A place waiting for its picture shows a gilt spinner (`.gd-pic.waiting`, still with reduced motion); one made already is drawn before the page is painted, with no spinner.
- `portraits.ts`: a hero's picture is built in his builder's own pieces (`timedSteps`, each piece numbered in `lab guide`'s slowest: `its model built (piece 20)`), and found where the time goes by `lab guide --profile=piece` and the profile's callees. His gear is made and put on in steps after his body's last piece; each sleeve is made, then skinned, a step each, the wrists' joints one before them; each half of the tunic's cut is three steps (its points, its normals, its faces). Before, his slowest pieces read 16 to 17 ms with the PC at 91% of its CPU; after, 8 to 14 ms at 26 to 88%, and the slowest moves from piece to piece between runs: the gain is by construction, not shown apart from the noise. Still over a 144 Hz frame: read the slowest again on a quiet PC (or the lent one, `--exclusive`) before splitting further. Don't yield inside `setInSleeve` itself (a plain function shared by every coat) or between a kind's `Sculpt` and its `build()`.
- `turning.ts`: a page is made whole (`innerHTML`). **Tried and out: changing it in place** (only the nodes that differ, lined up by tag and class, as a framework's change detection does; a foe after another changed 40 to 60 of some 170 nodes): the kit follows each change's parent whole in the first frame, words straight under the page following the page whole, where a new page is made in steps of 1.5 ms, so the first frames grew. On the lent laptop, exclusive, two rounds each (`lab guidewalk --tune`): 12 and 15 of 36 pages over a 144th of a second against 4 put in whole, 11 with a node's words followed on their own and not their parent's, 9 and 11 with the paints held to a time too, against 2 and 3 put in whole with them. This PC read it better in some runs, worse in others, the same code 19 to 25: judge the guide's frames on the lent laptop. It would pay only if what changed were followed in steps as a new page is made.
- The words are `src/data/guide.ts`: how and why, **never a figure** (every number is read from the data as a page opens).

## Keeping it current

**Any change that adds or changes a foe, boss, skill, weapon style, staff school, item base or mechanic updates the guide in the same PR.** The figures follow by themselves; the words don't:

- A new foe fails the typecheck until its file in `data/foes/` has its `note` (`FoeEntry`); `FOE_NOTES` is read from those files.
- A skill or class with no note still shows from its data, and the dev build's console warns (`guide: no notes in data/guide.ts for ...`) as the guide opens. Write its `CLASS_NOTES[cls].skills[impl]`, and add it to a loadout or combo where it belongs.
- A combo names skills by `impl` and shows only in a way whose keys (or Any key) hold them all: notes for a skill still in
  an open PR can land before it, and appear as it merges.
- A new weapon style shows once its default loadout differs from the styles before it; give it a `STYLE_NOTES` entry (its tab's name, two lines of words, two or three short sides good and bad: they stand in a strip of fixed height) and a pose in `heroArt.ts` (and a `STYLE_TRIES` gear set if none of them makes it). A new school needs a `SCHOOL_NOTES` entry.
- A behaviour change that the words describe (a foe that now dodges, a skill that now dazes) means rereading its note: the notes say "slow", "dazes", "cannot be knocked back".
- A number in a behaviour's code (as the boss's summons and volleys were) belongs in the data, where the guide can read it.

## Gotchas

- **Nothing heavy may run as the guide opens or changes page** (Victor on #665: "lags for 1-2sec, unacceptable"). Made all at once as it opened, its pictures held the page 1.2 s (`lab guide --canary`); one a frame, 90 to 110 ms a frame for a second. Made behind the lobby, the opening's frame is 12 to 17 ms and the longest moment of a walk through every page, its pictures still being made, 45 to 62 ms (a hero's first draw, which sends his geometry to the card). Check with `npm run lab -- guide` (and `--canary=stall`), and `npm run lab -- behind`, whose queue the pictures share.
- **Every picture must show soon after the guide opens** (from play: "icons not loading in guide"). Made behind the lobby alone, 2 ms a frame after the heroes and never while the fight's warm-up ran, a first visit's guide showed the Voidling's picture 20 s after it opened and most of the others after a minute, the rest empty frames. They're made first while it's open (`WHILE_OPEN`). Victor then: "model renders take 5-10sec to appear", and every placeholder needs a loading indicator. What's left of the wait is the engine's pipelines for each picture's materials, compiled aside (a picture is drawn again till none of its draws is left out), the first pictures paying for the programs the others share. `lab guide` checks each page's own picture is drawn within 150 ms of its opening or of its compile's end, every picture within 20 s of G with none made before and the lobby's building held, and every waiting place's spinner (`--canary=slow`: made behind the lobby alone, which it must catch). Don't wait on a compile per picture in turn. (History: three's WebGL drew them in the guide's own context, where the browser's compiles took 8 to 21 s on the busy PC and each large texture read back to send held a frame 338 to 706 ms: the `SIDE_BY_SIDE`, `smallTextures` and `checkShaderErrors` that answered it went with the engine's drawing, 578e2532b.)
- **A key is shown one way, `keyCap` (`parts.ts`)**: a raised gilt cap with the key's letter, the mouse's keys a drawn
  mouse with its button lit, on the corner of the skill's painting. A row of chips each as wide as its words ("LEFT
  CLICK" three times a digit's), then a legend of slots a loadout, were both turned down.
- **Every part of a hero's page is sized by hand, so a longer name or one more line runs out of its place.**
  `npm run lab -- ui --states guideHeroes` opens every hero in every way and holds each part inside the part it stands
  in, the eight tiles to one size, and him drawn: run it at the sizes below after any change to the words, a name or a
  weapon (two `--screens` a run).
- **A page switch is read against 144 a second as a player makes it, and held to 20 ms a frame** (a click waited for
  is made in few frames, each longer: `PACE.waited`; `npm run lab -- guidewalk`: G in a run, so over
  the paused game, the page's time flowing, every section and entry clicked where the kit draws it; `lab guide`
  opens it in the lobby with no pictures ready and allows 100 ms). The kit draws a picture from the one made
  (`portraitMade` in `guidePaint.ts`), with no canvas in the page: each `.gd-pic` copied its 320 px picture into a
  fresh canvas of the page's, 230 ms of `drawImage` over the walk. A page is scrolled by the kit (`reveal`,
  `scrollToTop`), never the page's `scrollIntoView`, which moved nothing drawn and restyled the whole page. Ruled out on
  the way: the markup (the warrior's page made in 1.3 ms, parsed in 3.4 and put in the page in 4.1, warm) and
  parsing it in a `template` apart from the page.
- No flowchart of a run's loop (Bank or Continue) and no boss seen from above: both were taken out from play; the loop is told in words on Tips' first page.

- **The guide is drawn by the engine** (#973: `guideSheet.ts`, `guidePageSheet.ts`, `guideHeroSheet.ts`, its paints
  `guidePaint.ts`, its lengths `guideRoom.ts`), its page's markup still written by `index.ts` as before. Its page is
  made in steps and laid out as blocks (`inSteps`, `blocks`: `src/ui/kit/AGENTS.md`); the pictures' making
  begins the frame after the guide shows (`holdPortraits`). A picture's meshes are handed to the engine a few a frame before its draw (`handedOver`, `HANDED_A_FRAME` in
  `portraitBuild.ts`): handed over by its draw, a foe's model was 100 to 280 ms of the frame that drew it, and its matte
  is read off the GPU's canvas as an image bitmap, never `getImageData` on it, which waited for the GPU.
- **A page scrolled while the pictures are made keeps every line's words** (`lab guidewalk --wheel`,
  `page/guideWheel.ts`): each picture's draw fades the panels out for a frame, and a line that came into view in
  that frame stayed blank till it was scrolled away and back (from play, the ranger's last tips: "this looks
  broken"). `lab guidewalk` alone makes every picture first and never scrolls, so it missed it.
- **A picture painted into the UI is kept in memory all the way** (`willReadFrequently`): the atlas's rows are there,
  and one drawn into them from the GPU holds the frame that sends it till it is handed back. The mage's page held one
  72 ms so (his large picture and the page's ground). **The worker's canvas too** (`portraitMatte.worker.ts`): a canvas
  keeps what's drawn into it unworked till it's read, so an `ImageBitmap` handed over on the GPU was read back
  only as the UI first drew the picture, and the page stood there till the GPU's process was free: 450 to 500 ms on
  the lent 3060, whose own presents are that long at times, none on the 4080. `lab guidewalk --clicks --why` named it.
  His steel name is a filtered svg, worked whole in 14 to 21 ms of the frame the page is made in: it asks for its
  bitmap in strips, one a frame (`data-strips`, `kit/svgArt.ts`).
- **A page is swapped for the next in one frame, whole** (`lab ui --states guideSwitch`: nothing between the two drawn
  over 0.5% of the page, at every size). The heroes' section has a body of its own beside the others', as its list lies
  over his scene (`partOf`), so nothing is laid out again as a section changes.
- **Clicked faster than they're made, the pictures keep to the frame's room** (`portraits.ts`): a picture's making
  takes what the last frame left of 0.9 of a 144 Hz frame (`picturesShare`: the last frame's time less the pictures'
  own, at least `LEAST_MS`), and a picture's draw waits while the engine still hands meshes over (`stillMaking` of
  `kit/drawn`) or the last frame left under `DRAW_ROOM_MS`, 60 frames at most (`drawWaits`). From play: the foes
  clicked one a frame without waiting, the last one's picture lagged. `lab guidewalk` clicks them so twice
  (`page/guideRapid.ts`), with the pictures made and with them forgotten: on the lent laptop, made, no frame over
  6.94 ms; forgotten, 7 frames over, 8 ms at most (the engine handing meshes over, ~2 ms), the last picture in 50 ms.
  The lag of seconds wasn't seen in the lab: likely a real first visit's cold compiles.
- Its figures read `G.player` (armour, resistance, speed, the hero's own skill figures): a page is made as it opens, so open it again to see a gear change.
- The foes' pictures take a frame or more each; under the lab's clock they come slowly (its frames hold `requestAnimationFrame`, and the engine's pipelines compile aside on real time): run `live frames` a few hundred times before a picture.
- Checked at 1920x1080, 1024x700, 820x1180@2 and 832x384@2.8125 with `npm run lab -- live` (G pressed by `live eval`, a frame run before clicking its sections); its opening's cost by `npm run lab -- guide`.
