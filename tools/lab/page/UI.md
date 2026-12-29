# The UI's checks

The furniture's states' modules and their notes are [`furniture/`](furniture/AGENTS.md).

What was learned writing the states of `lab ui` and what they share (`page/ui*.ts`, `page/uiStates/`), one bullet a module, moved out of
[`AGENTS.md`](AGENTS.md) as it passed 60k characters. The rules there hold here: each note in its alphabetical
place, never at the end.

<!-- sorted -->
- `dialogLeftUp.ts`: a state that closes with a dialog still up (Play together, a talk, a trade) is the one that fails,
  and the dialog is put away for the next. Left up, it was the states after it that failed (#1632).
- `floorShards.ts`: `lab ui --states floorShards` (#1346) clicks and taps a floor shard in every case of several drops, in each view: where a click takes (below a lone shard: its reach in px and metres, where he walks on), a row of two and five 0.75 m apart (each shard clicked where nothing covers it must take its own item; a click between takes the nearer), six and nine folded (a shard of the pile takes nothing, shows no card, lets the click walk; under the plate the plate's; an opened rarity's shard takes), tags off, an item his class cannot use and a full bag (the click is eaten, saying so), and two drops by a finger. A tap in the touch pad's 52% is the pad's, so the touch case throws its drops 4 m to a side, past it. A shard under a tag is the tag's: found as a fault at first, the tag being drawn over it.
- `gearBarNarrow.ts`: the bar in a row too narrow for its keys and both orbs at the HUD's size (`gearBetween`): the
  lab's screens are mostly wider than that, so the row is held narrow (`BAR_ASIDE.rowHeld`, three quarters of what
  the keys and both orbs take) and the bar read drawn smaller, both orbs at its keys' ends, inside the row; its
  canary draws it at the HUD's size there (`fitOff`), where its orbs go. The state hung after it at first, in the
  game: the bar's pieces wanted at the narrow row's scale were let go as the row was given back, and the wait for
  every piece never ended (`allCome` in `src/ui/barPieceStore.ts`). A page hung so says nothing: the check's
  steps were found by beacons to a listener (`navigator.sendBeacon`), which leave the page though it never yields.
- `holdPlay.ts`, `holdJudge.ts`: a held button (`src/ui/holdButton.ts`) played at a set frame length, shared by
  `pauseAbandon` (`uiAbandonHeld.ts`) and `lab holdfilm`. The hold runs on the browser's own time (its events' stamps,
  its timers) and the page's frames on the lab's, so the lab's clock is let flow through a play. A slow game is played
  both ways it's slow: the page free between frames (its GPU's fault: the events come on time) and held through them
  (its own: they come late, several at once). The fill is read off the pixels as warmth over the button with no
  fill: a finger's press alone warms the whole button by 14 to 17 levels and it read full, and a least warmth over that
  read the fill short at the button's middle, warm already; so a finger's frames are held against the button lit or
  unlit, whichever its far end is nearer to, the lit one pictured before the play by a press with a hold it can't
  last out. A page held through its frames hears a finger's lift a
  whole frame late: each frame is held to the presses and lifts heard by then, the button putting itself right by the
  event's own time once it hears. One press shows nothing of the fault it was made for (the
  fill never forgot the first press): a play has three, and one whose presses and lifts weren't made near their times
  (a busy PC's frame overran one, and it was skipped) fails as no play of the button (`cameApart`).
- `kitBuiltAhead.ts`: `lab kit`'s closed menu built in steps moves `perfClock` itself: on the lab's still clock any
  menu is built in one frame, and one that never finished in play passed.
- `kitSaidAnew.ts`: `lab kit`'s line said anew reads its height from an `onFrame` of its own, within the frame: read
  after it, main's fault was never seen, the kit having laid the line again by then. A canary's problem starts with
  the canary's name and a colon (`said:`), or `kitHere` counts it as missed.
- `minimapBesideBag.ts`, `uiStates/bagMinimap.ts`: the minimap with the bag open on a desktop, in the village
  (`bagMinimap`) and between waves (`gearBetween`), read where the engine draws it against `.menu-right`: beside
  the panel, inside the window, and its glide with motion let run, the bag shut and opened by the state's own toggle
  (`BagToggle`). Where the panel spans the window there's no room and the minimap must be put away. Its canaries
  (`MINIMAP_ASIDE.under`, `.still`) are looked for only where it was read beside the panel. The choice's read
  (`gearChoiceClear.ts`) holds it clear of the minimap too, in the room's middle unless moved left of the column.
- `minimapZoomGlide.ts`, `minimapZoomPlaces.ts`: a step's glide read frame by frame with motion let run (the lab's
  pages ask for reduced motion), its canary `MINIMAP_ZOOM.still` (the step in one frame); a glide steps in 13 of
  the lab's frames, its first 1.028 times, the ground painted once or twice. A step under reduced motion begins no
  glide (`zoomStep`): read 4 frames after one, the next step's glide began from inside it, 0.92 times back in its
  first frame. `minimapZoom`'s pictures add the minimap at its default zoom by each place the owner named (the
  yard, the campfire, the portico, a portal).
- `minimapZoomRead.ts`, `uiStates/minimapZoom.ts`, `minimapZoomTouch.ts`, `minimapZoomRun.ts`: the minimap's zoom
  (`src/ui/minimapZoom.ts`) by its buttons pressed where the engine draws them and the wheel, to the closest and back,
  kept, followed and walked; canaries `dead`, `unfollowed`, `forgets` and `square`. Its buttons' click is set,
  not added: the column is built again for a phone's screen, and at 844x390@3 a press stepped twice. The map's
  corner past the bezel is read after the wheel's test, which turns the world's camera there and back: read across
  it, the world behind the corner changed 7 to 27%; the village's grass still sways up to 18%, the canary 87%.
  The corner is read three times once the buttons have reached the closest, the zoom jumped to with no glide
  (`still`) a few frames apart: at the whole place, at the closest (planted) and at the whole place again, the
  closest's change judged past the world's own between the two whole reads (5%). Read once, a step or two in
  against the closest after the buttons' some 70 frames, the grass swaying behind it read 4 to 14% changed on the
  lent 4080 laptop, as any hero, and failed run after run with the map inside its round (now at most 3%, the world
  up to 6%; the canary 64 to 66% in the village, 9% in the crypt against its 0). Planted at both reads, the grown
  village's meadow reads near the grass behind it, 23 to 29% changed, and the crypt's flagstones 8% off its floor.
- `newsAhead.ts`: `pauseNews` opens the menu with the newest build asked for afresh (`ANSWER_KEPT` at 0), as a player
  does 30 s after the last time: its status line then changes in the frame the menu opens, which is when the columns
  were worked out twice. It failed only in a long run, 30 s after a state had opened the menu, and passed alone.
  The lines painted are judged by where each stands (`farHeld`), never by their count: held to no more closed than
  open, the check passed with every one of the 233 painted both ways. The last line, unpainted, is given a narrower
  column and must break its words for it (`farBroken`).
- `newsFits.ts`: `pauseNews` fits What's new's list to a line of its first column within 0.3 px either way
  (`columnsFit`): whether a column falls half a pixel over is the day's own lines' and the window's to say, and
  `pauseNews` passed for days, then failed on every PC once three lines were added.
- `pauseNews.ts`: the date clicked is one whose lines run on into the view, looked for by turning Older on
  (`olderToRunningOn`): the entries are the game's own, and on Dec 22 the first turn ended with a day, so the check
  failed on "no day runs on into the view" with nothing wrong. A date the pager hides is drawn one frame more as it
  moves on, so only one hidden a frame ago and still drawn is a stray. Which were hidden is read afresh as each glide
  begins (`readHiddenAfresh`): kept from the glide before, it blamed a date the frame it hid (820x1180).
- `textsWhole.ts`: every state counts the kit's texts shown that are blank (a problem) and those too tall for a slot
  (drawn soft, a problem); its canary takes the tallest slot for 1 px, so every text shown must read too tall.
- `ui.ts`: a state's held keys (`held.keys`) are in `lab.keysHeld` from its opening to its close, through its
  picture, its `page paints`, its digits and its check: held for the picture alone, the scores (Tab held) were
  closed before anything read them, and `page paints: 0` passed over a board the page painted (#1295). A state that
  throws has its watches (`lab.beforeFrame`) and its held keys taken off and the page's motion put back
  (`leavingNothingOn.ts`): a chess state's watch on its camera, left on, threw in every state after it in the run, and
  with motion left running `chessHome`'s camera still glided as it was held to stand. It's closed as it closes itself
  too, and any window still up put away (`putStateAway`): `furnitureCredit` left the saves' window over Odo's shop and
  its account signed in, and ten states after it failed on them.
- `uiArmSkin.ts`: a bare forearm's skin against its hand's where they meet, the map open through his eyes: each
  one's pixels what hiding it changes in the plain frame, those within 40 pixels of the other's, skin bright
  (not the runes' ink); its plain colour's median within 0.08 of the hand's (from the owner: "why does his forearm look like
  he's wearing something"): the mage reads 0.06 and 0.07 apart, and its canary, the forearm's maps taken off (the
  plain skin it had), is past it. By the mean, the crease at the thumb's root read as another skin. Its grain (its light's step to its neighbours over its light) is said, not
  judged: in the hands' skin 0.52 to 0.75 of the hand's from run to run (the hand's nails and creases add to its
  own), in the plain skin 0.40 and 0.45. Judged where the forearm is bare alone (`userData.armSkin`).
- `uiBars.ts`: the bottom bar as a fight leaves it (`barsBusy`, `barsBusyTouch`): the health set by the lab's own
  hold (`lab.lifeShare`: set on the hero, it was full again at the next frame), each fill as drawn held to the
  page's share, its canary planted where the engine draws the bar alone and put back after (left, the touch
  state after it read the planted share as the page's, and passed).
- `uiChat.ts`, `uiStates/chat.ts`, `chatOpen.ts`, `chatTouch.ts`: the chat's button is held to its side at the
  touch controls' scale (`BUTTON_SIDE` times `--touch`, `touchScale`): on a phone (832x384@3.75) touch draws it
  at 35 px, and the check, held to the desktop's side, failed there. Every problem is led by the state's own
  name (`chatChecked(state, ...)`), as the three states share the check: one said under another's name was
  looked for in the wrong state.
- `uiCloudIdentity` uses explicit account snapshots with the real identity renderer inside Save Slots: Google email/logo, linked methods, passkey/code distinction, legacy Google sessions and hostile email text. Its canary removes the email; service OAuth/session persistence is checked separately in `server/saves/test/google.test.mjs`.
- `uiCloudIdentity.ts`: the service's health is asked once a visit (`serviceHealth` in `loot/cloudApi.ts`), so the state forgets it before and after its stub answers: a state before it asked the lab's server, and Google's button stayed hidden in a run of every state, alone it passed.
- `uiCoop.ts`: a state that picks a colour picks one the hero doesn't wear already (`pickFor`, the hero's own
  colour or his class's native dye counted taken): a warrior's Blue, his own, drew no change and failed
  `coopTouch`. Touch mode is entered by a tap on the dialog's own corner (`CORNER_IN`), never the world: a tap
  on the village walked him to the campfire, whose use opened the dialog again offline and asked production.
- `uiCoopAi.ts`, `uiStates/coopAiHeroes.ts`: the create page's AI heroes rows, Versus, 4 and Expert clicked as a
  player clicks them (`lab.clickOn`, the dialog's selectors without `#coop`: `onItsPage` adds it), each row inside the
  dialog and its picked button the one lit. Its first run found both faults the rows had: the room's size buttons'
  loops in `ui/coop.ts` took every `.coop-size`, the AI buttons too, so a click on one set the room's size to NaN and
  every light in the rows was put out (`[data-max]` now). Its canary widens the counts past the dialog: squeezed to
  30 px, the row's least width held it and nothing spilt. Open the room must be drawn whole inside the create page
  (`hostShown`): one row of AI heroes still left it cut at the page's foot on a 1080p screen, so the settings scroll
  in a body of their own now.
- `uiCoopColour.ts`, `uiStates/coopColourDrop.ts`: Play together's colour dropdown opened by a click on its button,
  the hero's page shown by the portrait's picker under it (`onItsPage` asked for the colour's own button opens its
  dropdown too, and the click after shut it again): the portrait's picker not moved, the palette under its button,
  as wide as it and inside the window; then a colour picked from it folds it, nothing drawn where the palette was
  (read by `elementUnder`). Its canaries lay the palette in the column (`COLOUR_DROP.over` off) and fold it after
  the pick's render (`PICK_FOLD.first` off). Play together's states put the performance report's prompt away as
  they open (`openCoopDialog`): on a loaded PC it came up over the dialog at 844x390 and took the clicks.
- `uiCoopServerTick.ts`: Open the room is read where the engine draws it, a few frames after each tick: read off the
  page's out-of-sight dialog it never moved, and the canary went unseen at every screen. The why is taken out by
  `hidden` (the kit leaves out an inline run by that, never by `style.display`), and only where its note is drawn:
  a short screen's create page leaves the note out (`coopSheet.ts`), so nothing there can move the button.
- `uiCoopStill.ts`: Play together rendered again with nothing new rewrites nothing and dims no pane, out of a
  room and in one (`rendersStill`, from `coopShown` and `coopRoomShown`): the friends' views render it every 8 s,
  as the tab is looked at again and as a room opens, and each wrote the dialog afresh; out of a room each check
  of the server drew its panes dimmed while it asked (`checkServer` keeps a server found up so while it asks
  again). Its canary turns `COOP_STILL` off, the dialog written and dimmed as before.
- `uiCrest.ts`: let the village title finish fading before putting the loading screen back or entering the
  library. The page paints its two SVGs during the fade, even behind an opaque loading screen.
- `uiDecision.ts`: the choice drawn by the kit is read off its panels (`decisionShown`), its unfolding finished by
  the kit's clock (`unfolded`: `finishMotion` and three frames; 60 frames stepped moved the scene behind it). The
  mouse over Bank is read right after `lab.mouseTo`, before any step: `lab.step` writes the lab's own mouse into
  the game's, and the game counted it over no UI; it moves the mouse beside Bank first, as a touch state before it
  leaves the game in touch mode, which a mouse's first move only ends. Its canary makes Bank unpressable
  (`POINTER_CANARY`). Plant the longest stakes in the mirror and read the fitted text and both button positions
  after layout. Adding up unfitted text widths predicted two rows even on main at 1024×700 with touch.
- `uiExchange.ts`, `uiStates/storesExchange.ts`, `storesExchangeTouch.ts`: both stores full, an item of the stash
  exchanged with one of the inventory (#1144) by a mouse's drag (the kit's forwarded drag and drop) and by touch (the
  sheet's Exchange, then a tap on the inventory's item), the picked cell marked and the inventory's title asking for
  the tap inside the panel ("tap an item to exchange" ran past its edge at 1920 by 1080). The tap that puts the page
  in touch mode lands on the ground, which walks him there: the stash closed as he left the chest mid-exchange, so
  the state stops that walk. Its canary turns the exchange off (`STORE_EXCHANGE.on`).
- `uiFullScreen` also checks the `?keyboardLock=0` comparison with a lock-capable browser spy: no lock call, fullscreen remains available, and browser-owned Escape still opens pause. The lab never engages a real native keyboard hook; passing it cannot rule out a native Chrome input delay.
- `uiFullScreen` checks both manual fullscreen controls at the activating pointer event and their click. The auto listener must make no request on either control; the control makes exactly one. Keep each touch phase's request count relative to the start of that phase, because earlier manual requests are counted by the same spy.
- `uiGearBetween.ts`, `uiStates/gearBetween.ts`: the bar and the choice are read against the bag's panel only where
  the game stands them beside it (`barLayout` in `src/ui/menus.ts`: panels side by side, played with the mouse), and
  only there are their canaries planted (`gearCanariesCaught`). On a short screen with the mouse (832x384) the panel
  spans the screen, one at a time, and the bar and the choice stay under it as on touch: read as a desktop's, they
  lay "under the bag" there on main and on every branch since #1224, and their four canaries went unseen.
  The choice's glide canary (`gearChoiceClear.ts`) holds the minimap's column still with the choice: in a 628 px
  window the choice stands left of the column and moves as it glides, so held alone it still glided, and the
  canary went unseen at 628x545@1.25 on main too.
- `uiGlow.ts`: the glow's canaries are planted on the focal item (`.focal`), not `:hover`, which the lab's
  mouse no longer gives once a touch state before it ran; the fade's canary sets its `transition` important,
  as `.kit-mirror *` takes every transition off, and its loop runs on a child of the glow, cancelled as it's
  put back. Its store is read seen by `seenOf` (as `uiExchange.ts`'s): a kit panel's element is out of sight
  and always "visible" to `checkVisibility`.
- `uiHeroes.ts`, `uiStates/heroes.ts`: read the heroes by their plinths' X. On a cold boot the warrior joined the
  scene before the mage on his left, which reversed the drag's sign and its expected destination. On upright phones
  move above the gap between plinths to leave him. The top edge can still be inside the reach above his head,
  and the neighbouring heroes' reach can extend into the sides.
  The canary names each of its plants it missed (`heroesCanaryMissed`): said
  together as "not all seen", a whole run's miss couldn't be told. The choice off the hero is planted through the
  game's own hold (`CHOICE_PLACE.aside` in `src/ui/heroSelect.ts`, half his height): the game places the choice by
  its transform every frame and the kit reads its place from that alone, so a transform planted on the page was put
  back, and its fixed 60 px lay within the check's reach (15% of his height) of a hero drawn at 58% of the window's.
- `uiHoldWords.ts`: a held button's label and hint, held to one font as they're drawn (`Panel.words`). A panel's `said`
  is no sign of words: a picture's key is in it too, and the button's own panel holds its rim.
- `uiHudApart.ts`, `uiStates/hudApart.ts`, `uiStates/hudApartTouch.ts`: the run's HUD at its choice after a wave,
  the run held there as a wave's clearing leaves it (`lab.holdChoice`: the between-waves Bag shows on touch), the
  performance overlay open: every part (`PARTS`) clear of every other, a round one read as its circle (the skill
  buttons' arc: their boxes' corners meet where they don't). A part the kit keeps out of sight counts only where it
  draws a panel in its own place (`kitDrawsItself`): the training's and the quest's cards read as the minimap's
  whole column. `decisionTouch` read the choice with the run in its countdown, where the Bag never shows, and missed
  the owner's phone. The canary widens the choice past the window, its overlaps tagged so a real one can't pass it.
- `uiInspect.ts`: Inspect is opened before touch mode is entered, by a tap on its own dialog's corner
  (`CORNER_IN`): the tap at a fixed point that came first landed on the world after the village states.
- `uiKit.ts`: a state that needs a screen of its own names it (`Steps.screen`, `screen: '960x544@1'`, one line
  `node/commands/ui.mjs` reads from its text), and `ui` puts the page on it for that state alone where `--screen`
  and `--screens` give none, then back on the boot's. Said in its header comment alone, a run of the furniture's
  films at the boot's 1920x1080 sent the lab a message too large for Node to read (ERR_STRING_TOO_LONG), its
  server stopped (pictures come one a message since, `node/pictureHold.mjs`: a film on any screen is only slower). `--states furniture*` names every state starting so (`expandPrefixes` in `node/options.mjs`).
- `uiKit.ts`: a canary must reach what the engine draws. Ten were unseen at 832x384, nine at 1920x1080 too, each
  planted on the page's out-of-sight copy of a panel the kit draws (`.kit-mirror`: 1 px, laid out strictly, never
  wrapping) or read before a frame had drawn it: a width, a height, a `translate` or a `top` the kit never reads.
  A plant goes through what the kit follows (a class, `hidden`, an inline style its sheet reads, a hold of the
  game's), the read comes a few frames on, through `boxOf`; and a canary of a layout a screen doesn't use (the bag's
  bar on a short screen) is planted and looked for only where it's used.
- `uiLog.ts`, `uiStates/log.ts`, `logLobby.ts`, `logTouch.ts`: the log is read once it has settled
  (`logSettled`: its drawn box unchanged frame to frame, 120 frames at most, else it throws), each element by
  `seenOf` (its kit panel's element is never hidden to the page), and each problem led by the state's name
  (`logShown(state)`). On touch the log stands at the left edge's middle, where developer mode's DEV tab stood
  over it: the tab stands at the left edge's foot on touch (`src/dev/dev.scss`).
- `uiMapArmsSeen.ts`: `villageMapSwap`'s read of his arms over the sheet, every frame from M to the sheet open and
  back (from play, of the mage and the ranger: "ensure no slop like this, just for few frames but annoying": both
  forearms across the frame's foot over the sheet's lower third for some nine frames of the unfolding, then back
  out in one). Three frames drawn in plain colours at one moment: as it is, his body's meshes hidden, the sheet
  hidden too; his pixels are what the first hiding changes, the sheet's what the second does, and his arms over
  the sheet are both, a share of the frame held to 1.5% more than once the hold stands (his thumbs and the heels
  of his hands lie on it: 1.2% of the frame, a fighter's 3.4%, and 0.5 to 1.1% more as they bring the packet up;
  the mage's forearms were 5.8%). Three readings were tried first and dropped: his pixels in the frame's foot (the
  fighter's arms bringing the packet up fill 40% of it, more than the mage's fault's 46% is over his own), a fall
  of them in a frame (the ranger's bow arm swinging down is one), and the same in the foot's middle (65% as the
  packet comes up through it). `villageMapHeld` reads his hands every other frame from 20 past the swing and
  pictures four, and no check of it read where his forearms lie: the fault stood through eleven rounds. Its canary
  hangs a slab in his model across the sheet's foot, nearer than the sheet, for eight frames of the unfolding. Each
  elbow's own place drawn in before his chest (`mapHold.elbow`) was the plant first: the fighter's arms are all but
  at their reach as he holds it, his elbows have nowhere else to be, and his read went unchanged. The two-hander's
  grip's canary isn't judged for a hero who holds none (it went unseen in every run of the mage's and the ranger's).
- `uiMapSwap.ts`, `uiStates/villageMapSwap.ts`: what he held (whatever hangs from his wrists but his hands) out of
  his sight as the map takes its place and as it gives it back, read frame by frame through his arms' swing: its
  pixels are what hiding it changes in the frame drawn in plain colours, read on the last frame before it's put away
  and the first it's drawn again, 20 at the most (a single pixel came and went at the end of the warrior's swing from
  run to run), and the frames it's seen moving (more than a tenth off its pixels at rest, and more than the grain),
  9 at the least each way: counted with the grain's few pixels where nothing was, the same code read 13 to 16.
  Swung 1.3 rad the ranger's bow still showed 3059 pixels as it went, 0.8 rad 21521; 1.6 rad clears every hero's.
  Swung evenly in 0.4 s the fighter's axe was seen moving 4 frames, as a review saw it ("the axe vanishes on opening
  and snaps into view on closing"); eased in over 0.5 s, 10 each way, slowly over 7 and out at the screen's foot in 2
  (the bow 17). Its readings print each frame's pixels in thousands where it's seen moving. Its canary is none of the swing (`mapLower.swing` 0).
  **How far it turns over** (its head led down: his wrists' tip and his arms' lift, `mapLower.lead`; a review saw
  the axe and the staff "on a straight vertical rail") is the twist about his eyes' left-right line of what he
  holds' turn from its turn at rest, over the same frame of a second read with none of the lead, at the most among
  the frames it still stands up the frame (its highest pixel in the upper three fifths, a tenth of its pixels
  seen): 21 degrees at the least, every hero 25 and 26. What's seen of a turn is what of it comes before the
  frame's foot cuts the thing: tipped 0.6 rad as slowly as his arms fell (the first try), the axe read 17 and 18
  and two reviews saw no difference from none; `--tune "mapLower.lift=0;mapLower.lead=0.85;mapLower.tip=0.6"`
  plays that try, and must fail on the warrior. Six readings failed first: one pitch held to a limit (the bow
  reads 76 degrees with no lead, the axe 33); its depth from his eyes (the middle comes nearer either way: 0 cm);
  the pitch by the last sliver seen (the staff 76 against 76 coming back); the pitch on the frame half its pixels
  are gone, and what's added with a tenth or two fifths of its pixels seen (a head turned end on shows few pixels
  without leaving his sight, which is the turn itself: the staff failed at two fifths where its pictures show it
  turned over most); and its highest pixel alone (a pixel of the grain high in the frame counted frame 29, the
  axe all but gone and pitched 119 degrees). Its canary is none of the lead.
  **A two-hander's lower hand** (`uiMapSwapGrip.ts`: the warrior given a Greataxe, his own gear put back after) is
  read on his right hand's frame while the axe is in his hands, 1.5 cm from its place at rest at the most: each
  wrist tipped about its own joint, it slid 10.2 cm along the haft (its canary, `mapLower.carry` 0); carried with
  the haft by the arm's IK it still fell 2.1 cm short till that solve was kept out of the arm's memory
  (`remember: false`: the warrior's own solve of the next frame started from its elbow); 0.0 and 0.5 now, as the
  swing alone reads. Its swing is pictured too (`greataxe-going-down-frame-N.png`). The held map's frames are
  counted past the swing (`SWING_FRAMES`, from `LOWER_TIME`), and its pictures, here and in `villageMapHeld`, are named by the frame
  the lab's clock says they show (`picturedAt`): `lab.screen` steps a frame or more for each, and named by the
  frames asked for, the axe was gone in the picture named frame 12 while it was in sight till frame 20. The held
  map's states hold the village's hour at noon (`HELD_HOUR`): the village follows the player's clock, and the
  skin's readings went with it (the mage's hands 152 lit in steps by day, 362 at night under a lamp's light).
- `uiNet.ts`, `uiStates/net.ts`: the network overlay's words are held to their own widths (`Panel.wordsWide`
  against the panel's drawn box): the kit draws a panel's words across its box, and its "Server" and "Partners",
  said by the full-width panel that draws the rule over them, were stretched ×2.2 across the overlay (from play on a
  phone, "boss panes messed up"). No state showed the overlay, so nothing read it. Words that stand in a column go
  in a panel of their own inside a row. Its canary says a heading the old way.
- `uiPartsApart.ts`, `uiStates/pauseReportTouch.ts`: every part of the Performance tab a player reads or presses
  (a row's name, a button, a choice, a note, a listed line) clear of every other, in every state that shows the tab
  (`pauseShown`): on the owner's phone (832x384@3.75, touch) the recording note lay over Send last minute and the
  Profiler's name on its lower edge, while each button stood inside the box and the two apart. It showed only once
  the menu was opened on the window before full screen (751x298) and the window grown, as the game goes full screen
  at a first tap: opened at 832x384 the row's lengths summed the other way and it held. `pauseReportTouch` opens it
  so, a profile sent; its canary plants a rule pulling the note up (`plantInPause`). At 751x298 itself the tab with
  a profile sent scrolls some 32 px, on main too (13.75 px with developer mode's label set aside as well).
  `pausePerformanceTouch` opens it in touch mode with a profile listed, on the short screens a phone has: the
  recording's row stands in the first column under the network's, and developer mode's label is hidden there
  (`SHORT` in `ui/pauseSheet.ts`), so it fits 832x384 and 751x298 without a scroll.
- `uiPause.openPause`: on Controls, which has no row of its own, the canary makes the page itself too tall: a row of
  Settings, the plant before, stood in a page the engine leaves out while hidden (the page's pages shared one cell).
- `uiPause.pauseColourChecked` checks all twelve solo colour swatches plus Any, actual 40 px touch targets, and a real Settings pick being selected/saved/worn. A touch fixture must tap: switching to mouse input changes touch sizing before its press lands. `coopPickColour` drives the live party picker, while its explicit request mode tests a competing request that became occupied in flight.
- `uiPause.pauseShown` reads the pages' own cell (`.pb-pages`), which is what scrolls: the box round it never does, and read alone it called every tab unscrolled, its canary's row twice the window's height unseen on every tab. Developer mode's help on the Controls page (`.dv-help`, 240 px, dev builds and previews alone) is set aside while it measures: the lab's is a dev build, and with it every tab scrolled here where no player's does. On a phone held sideways the Performance tab with a profile listed scrolled 23 px, on main too: Send the report stands beside Profile this spot now (`ui --states pausePerformance --screen 844x390@3`).
- `uiPause.ts`, `uiStates/pauseReport.ts`: the Performance tab as it opens (`pauseReport`: Start recording and Send
  last minute shown, ready and clear of each other; `pausePerformance` is the tab mid-review, where Send last minute
  is hidden). A button the game gained is read with `?.` where a state hides or shows it by hand, and skipped in
  `INSIDE` where it isn't there: an A/B copies these modules into the other commit's tree, whose page has none, and
  `ui --states pausePerformance --ab` stopped on main's side at a null. A state added while the lab's server was up was left out of its `--states`
  without a word (the server had read the folder as it started): the folder is in the server's stamp now
  (`node/codeStamp.mjs`), so the next command restarts it.
- `uiPerfAsk.ts`, `uiStates/decisionTouch.ts`: a canary's plant must land where it's judged: the prompt's takes no heed of the choice, so it stands on it (`PERF_ASK_PLACE.clearsChoice`; moved down to the middle it left the choice on a 1080 screen, and went unseen on main), and the choice's padding is planted and judged on a short screen alone. The prompt is up before the choice opens, the order a slow fight's end brings them in: opened after it, as it was, the second it lay over Bank went unread. The game's own slow stretch (`recorder.pending()`) puts away a prompt asked for another, so `openPerfAsk`
  lets it go first (`recorder.release()`): after the fight's states the prompt was put away the frame it came. Its buttons are read where the engine draws them (`buttonRead`): their height,
  their box inside the prompt's, and their words' boxes inside theirs (`wordsSpill`). Read
  off the page's out-of-sight copy, every reading was the copy's. A button's words are a line of runs kept whole and
  centred, so a label too long is neither wrapped nor squeezed: the canary's (Not now, four times over) stood one
  line, as wide as its words, 1629 px of them in a 525 px button, drawn out past both its sides; only the spill
  reads it.
- `uiPerfLow.ts`, `uiStates/perfLow.ts`: the overlay's panels are found by the page's elements they're drawn for
  (`drawnFor` in `ui/kit/press.ts`), which main has, so `--ab` measures main's overlay too: through an export of
  `diagPanels.ts` of its own, main's side read "no overlay" and passed. Its rates are frames on the lab's clock's
  grid (15.625, 80 and 250 ms): at 1000/60 one side read 60 and the other 61. Mini's frame rate is said wrapped, so it
  has no `wordsWide`: its box is held to its words measured (`measure` in `overlay/paint.ts`).
- `uiPerfParty.ts`: the canary sets the overlays' offset from their corner (`#diag`'s `--clear-x`, `--clear-y`,
  which the engine draws them by) to none, which `clearOverlays` leaves be till its clearance changes.
- `uiPromptLoading.ts`: the full screen prompt over the loading screen is the page's own painting, which no state
  looked at (`popups` reads it over the game, where the engine draws it): its badge had no rim and no sign there. The
  two are pictured and held to the same share of gold.
- `uiReadying.ts`, `uiStates/readying.ts`: the label's lines are counted by its drawn height (`drawnLines`), and the
  canary narrows it through the game's hold (`READYING_HOLD` in `readyingSheet.ts`). `readyingHeroes`' check of
  every label the bar can say lays each out as the kit wraps it (`linesIfSaid`: `wrapText` in the room the drawn box
  can take, the window less the page's padding and the box's chrome as drawn), held to the shown label's drawn lines;
  laid out on the page's copy, which never wraps, it read one line whatever the width. It draws no frame (the lobby's
  zoom would move every later state's picture). Its canary adds a label wider than any screen.
- `uiScores.ts`, `uiStates/scores.ts`, `scoresParty.ts`, `scoresTouch.ts`: the party's scores as drawn: alone, a
  party of four planted through the game's own hold (`SCORES_ROWS.planted`: a host, a partner down, one banked
  at 310 ms, one fallen with no ping and the longest name), and pinned by its button on touch. The board inside
  the window, each row inside it and none over another, each cell in line with its title, each line of words
  inside its cell and not squeezed (`wordsWide`), a graph for each row with pings, 8 columns or 7 where narrow.
  Its canaries: the board a window's height down, and the scores let go. It imports the game's module whole
  (`import * as`): a named import of what main hasn't got stopped an A/B's other side loading.
- `uiScreens.ts`, `uiStates/artifact.ts`, `curios.ts`, `curioSpot.ts`, `decor.ts`, `drink.ts`, `inProgress.ts`,
  `merchant.ts`, `trade.ts`: a state for each screen that had none (#1296, found by `check:kit`), each opened as
  the game opens it and held to one reading (`screenShown`): shown, its box inside the window, each control
  drawn inside it and the element at its own middle, a least count of controls; the canary puts the box a
  window's height down. A control laid out but faded away (the buy card's list's Done under the card) is no
  control drawn (`kitDrawsItself` and `seenOf`). Three are held open against the game: Game in progress hides
  itself each frame unless the session is joined (the status is set for its time), the tavern keeper writes
  the drink's choice off each frame without a mug in hand (`holdChoiceOffered` refuses the write: taking a mug
  as a player does is `lab tavern`'s), and the trade is opened against a partner of the lab's own
  (`setTradeNet`). The profile's inventory and decor are put back as each closes. The curios in a display
  spot's dialog are pictured on the browser's time, so some may still be spinners in its picture.
- `uiSheet.ts`: `touchGear` enters touch mode by a tap on a shown panel's corner (`TAPPED_PANELS`, the stash,
  the equipment, the rail), never the world, and says what lay under its press when it finds no item there
  (`elementUnder`, the stash seen, the rail turned): `sheetTouch` stopped in the full run, alone it passed.
- `uiSkillTips.ts`, `uiStates/skillTips.ts`: a slot the engine draws is reached where nothing of the page lies over
  its canvas (`reachable`). The state moves the mouse first, a move that moves (the mouse was left in the middle):
  after a touch state the game stayed in touch mode, the skill bar hidden, and main's side found 0 of 0 skills and
  passed.
- `uiSkinDark.ts`: each hand's skin drawn black through his eyes as he holds the map, read off the frame at
  five moments of the unfold (`DARK_AT`). A hand's pixels are those its own meshes' hiding changes in the frame
  drawn in plain colours (`TUNE.debug` 3: no light, so not its shadow on his forearm, whose tattoos read black;
  its `vis` carries the forearm too, so its meshes alone are hidden), black where the lit frame is under 0.05 of
  white and the plain one isn't (the tattoos are black in their own colour), 4 pixels in from the hand's rim
  (its rim over the dark fence read black) and in a patch 5 across (the crease where a palm turns from the eye
  read 400 to 1900 pixels, a thumb's shadow on its palm 240). On the engine before its fix the mage's hole read
  796, with it 0 open and under 100 mid-unfold (specks in a palm's shade): at most 200. The check's darkest
  read is pictured (`skin-dark-frame-N-counted`, what it counted in magenta, the rest dimmed, beside the plain
  frame): read again at the pictures' own moments, frame 36 counted 5 where the check's had counted 224. Its
  canary colours one hand's skin black for the lit frame alone. It reads the hand lit in steps too: a pixel whose
  light (its lit colour over its plain one) is 1.5 times its neighbour's or more, their plain colours within 10%
  (a tattoo's or a nail's edge is its colour's) and the brighter lit 0.3 or more (in the shade the frame's grain
  steps), 4 pixels in, over the hand's bare skin alone (a glove's leather has a relief of its own: the ranger's
  pebbled gloves read 4400 to 8700). Lit by its faces (the engine's first fix of the hole) the mage's hands read 335 and 474,
  the pale torn band where the thumb's ball folds into the palm; lifted onto the eye 154 and 89: at most 250.
  Its canary lays facets on the frame read over one hand's bare skin (a square of 6 pixels in two lit 1.6 times
  the rest), so it holds the read and its mask: no fault planted in the hand as drawn reached it (shaded flat, the
  hands' look rebuilds the normal after the engine's flat branch; normals scattered, a skinned mesh's reach the
  GPU once; its relief raised 12 times, the ranger read 106 and the warrior none). Shaded flat, the mage's own
  152 had "caught" it over the first limit of 100. Pictured as `skin in steps`.
- `uiStates/arrangeLoad.ts`, `uiStates/arrangeWheel.ts`: Arrange Home from the review of #1463. `arrangeWheel`
  chooses the War Table and sends a swipe of 3 wheel events of 40 px with no frame between (a touchpad's): one
  step, read wrapped to -3..4 (8 events of 15 px turned a step each under the canary and read as none, wrapped
  round); then Esc lets the piece go and keeps the editor open. Its canary turns for every event
  (`ARRANGE_WHEEL.notched` off): 3 steps. `arrangeLoad` reads back a saved plan with the War Table on the stairs:
  the table goes back to its place, the stored drawers and the chosen floor are kept, and what's kept passes
  `problem`; its canary refuses a failing plan whole (`READ_LAYOUT.pieceByPiece` off), as it was.
- `uiStates/arrangeReview.ts`: `lab ui --states arrangeReview --cold` builds just the Homestead before opening
  its door. Pairs of runs give thirty numbered views of drops, recovery and editing. Read the hint count too,
  since the status line shows only the first. Cases 02, 14, 21 and 22 record moves five frames apart (12 fps).
  Cases 21–30 cover round footprints, rug turns, seat and flight approaches, blocked stools, a turn across
  floors, a second touch, a four-piece cycle and a reset after undo.
  With the wheel canary on, even a partial notch turns the War Table after changing selection.
- `uiStates/arrangeWalls.ts` turns the Furnish camera through three swipes per floor. Each outside wall
  must be replaced by its oak edge. The three back panels leave with the editor. At 960×600 the ground
  turn is a six-second film (20 fps, frames 000–120 including the return). Other sizes and the loft keep
  the eight compass views and the return. The canary withholds the swipes.
- `uiStates/bagBar.ts`: the canary is planted and looked for only where the bar is the bag's (`barLayout`).
- `uiStates/cardWarTable.ts`: the page is given back to the mouse after the map marker's tap (`mouseBack`): in touch
  mode the rules' two buttons are a finger tall, and the first challenge measured so read the rules 6.7 px off every
  later one's, the mouse having taken the page out of it meanwhile. A move says which part over the rules grew, and at
  which challenge.
- `uiStates/chess.ts`, `uiStates/chessReach.ts`: `closeChess` presses Escape twice and says where each led: since a
  finished game goes back to the choice of opponents, one Escape left the panel open as he was carried out, its camera
  held, and `chessReach` waited for first person in vain. `chessReach` holds a pawn over a8 for 480 frames (a
  glance comes within 7 s) and reads how far his head turns from it and his thumb slides on it: what he does
  meanwhile hung on when the check looked, so `chessHollis`, whose start waits for a recording to load, failed on
  some runs and passed on others. Its canary lets him glance as he did (39 degrees).
- `uiStates/chessDrag.ts`: a tap is let go where it was pressed (`PRESSED_AT`, a piece's own height over its square).
  Let go at the board's height it was over 5 px off from the top view, a drag onto its own square, which puts the
  king down again: castling by two taps failed, and the board left open failed the states after it.
- `uiStates/chessEmotes.ts` plays all six gestures from the same picker with Reaction cam off and on. Think's
  head must hold still once the hand reaches the chin. Count its first eight samples from the start of the gesture,
  since the camera travels to the room view before the seated hero starts moving. At 960×540 the lab films Think
  in both modes, one frame in four.
- `uiStates/chessWhole.ts`: each chess set met from its room's door, where the game draws it from fewer triangles
  (`src/world/chessFar.ts`), then from the seat, where it must have every one: 0.84 m off, a millimetre is 3 pixels at
  1080p. The tavern's is sat down at with E, the others read by the chess screen's camera. Written when close pictures of
  the fewer triangles in #1746's description were taken for the game's: nothing had read a set at the seat.
- `uiStates/coopOpenRoom.ts`: a room opened from Play together as a player opens it, each step read off the whole
  screen frame by frame (`switchesShown`): Create room, the room opening, open, left. The session is set as the
  room's would be and the dialog rendered as its events render it, no relay asked. Opening and leaving a room
  drew the old page in a box already the new one's size, its foot half way up it (9.8% and 13.6% of the frame);
  0.02% and 0.38% now. Its canary lets the boxes round a held page take the new size at once (`HOLD_SIZES` off).
- `uiStates/guideFontRepack.ts`: the guide's Tips page open as a font finishes loading (`loadingdone` sent as the
  browser sends it) and the atlas is packed again, each read off the guide's box frame by frame. The pack runs from
  the lab's `beforeFrame`, not the switch: the harness plants its canary after a switch's `go`, and a pack in `go`
  came before the plant. The Tips page shows more texts than a frame paints (90), so what a pack drops can't all be
  painted again before the frame; on the Bosses page it could, and the canary (`REPACK_STALE` off) went unseen.
- `uiStates/roomsHeld.ts`: each house's opening is said by its phases where the commit times them (`its opening`,
  `its build's finish`, read through `import.meta.glob` or a namespace: main has neither), and on both sides when
  its room was built against when it showed (`built at`, read each frame), and each piece of 5 ms or more by the
  stages it ran in (`PIECES_NAMED`, #1522). Odo's shop is opened on a day that stocks the Marble Bust
  (`dayWithBust`), the piece his room builds on the page. A door is held by E (`holdDoor`), and read as opening, not
  shut, while its room is made ready before its bar comes (`roomOpeningNow`, through the module: main hasn't it); its
  `built at` is read only from the hold's end, so a room built in the hold reads as built then. What's queued
  behind the lobby is built before each hold (`behindBuilt`, `BuildingWait`):
  the other heroes, queued as he nears the hall, build in what a frame leaves. A room built on the page left them no
  time, and one built in a worker leaves most of each frame: built in the Homestead's hold, their pieces (a 230 ms
  frame) and the mage's three pipelines were read as the room's, the hold 4.5 s (#1506). Each hold names the
  textures it left held after he walked off (`keptLines`: the Homestead's curios' paintings, crossed twice, 14 MB) and
  the frames whose new meshes the engine took slowly (`heldMeshes.ts`, `slowMeshes`): one mesh can't be paced. Its
  longest task is any of the page's, the game's own frame among them: on a loaded PC the hero's animation and the
  heroes built behind the lobby read as a hold's long task, so a profile says whose it is.
- `uiStates/summaryLong.ts`: the canary lists the bank one item a chip (`groupPlant` in `bankGroups.ts`): as groups,
  120 items are 7 chips, too few to push the button anywhere, and the box scrolling whole went unseen.
- `uiStatusMany.ts`, `statusRowPlace.ts`, `uiStates/statusMany.ts`, `statusManyTouch.ts`: the status row with every
  effect a hero can have at once, twelve where `status` shows three, and the Frenzy's pips at their widest (ten,
  lit, under Unchained: the lab's armed warrior's bar shows none, so his first key's skill is made a Frenzy builder
  while the state holds). An icon's box is the page's (the row is a `.kit-ghost`, laid out where the engine draws
  it) with its time left under it; what it must clear is read where the engine draws it (`boxOf`): the bars' own
  boxes and the hotbar's, never `#bottombar`'s, the 90 px row, which is taller than a bar and called every icon over
  a bar on it. The orbs have no element of the page's to read them by: judge the row over an orb by the picture
  (`--screen 628x545@1.25`). A desktop's row must stand in the window's bottom left corner, left of the bar's box
  and two across at most, where the bar's box leaves the corner 94 px of the HUD (the lab's own figure); else start
  over the health's side of the bar as drawn, from the bar's left edge to the keys' (`--screen 720x545@1`). Three
  canaries (the row moved onto the bars, its lines stacked the other way, the row out of its place: off the bar's
  end, or six across in the corner; touch has the first two). `statusManyChat` shows the co-op chat's lines with
  it, which no icon may lie on (its canary moves the row onto them).
- `uiStill.ts`: every state, once checked and pictured, is held still for 30 frames, brought back from another
  tab (`visibilitychange` and the window's `focus`) and has a part planted in each screen drawn written again the
  same, each moment counting the panels the kit took away (`panelsRemoved`) and reading each element whose
  children were written as written the same or changed. Panels taken away where something was written the same are
  a flicker the kit's take missed (a field or a control in it); a change of what shows is said, never judged
  (`attrsHealed`: the heal let go as it stands, its icon gone, which it should). The planted part
  is three lines in a `div`, so the kit makes it as boxes (an element of words alone is one line, and its
  rewrite takes no panel away). Its canary turns `KIT_ADOPT` off, which every state must catch.
- `uiStudyCards.ts`, `uiStates/studyCards.ts`: each card that comes by itself at the top's middle shown over a study's
  tracker, the report's prompt asked for as the game asks and the others by their class. A new one joins the game's
  `TOP_CARDS`. `uiStates/cardsTogether.ts` shows every two of them at once: none over another, both in the window.
- `uiStudyTrack.ts`: give the browser frames on first entry. On a cold boot the library opened after the lab had
  stepped all 900 frames of its wait, leaving the next check inside the library. Wait out the village crest before
  walking in, too. The hero screen restarts its entrance and its SVGs paint on the page during the fade.
- `uiTabFilled.ts`: the options are given wrong values before the tab opens: read as an earlier state left them, a tab
  that fills nothing passed once any state had opened Settings (`pauseStable` alone met it, as a row growing).
- `uiTouch.ts`: `touchMode` taps the world where the mouse finds nothing of the village's to use (`clearTap`). At a
  phone's size its one spot lay on the campfire he may start beside: Play together opened over `skillTipsTouch`'s book
  and `buttonsTouch`'s buttons (#1632).
- `uiTouch.ts`: after each state closes, `ui.ts` gives the mouse back (`mouseBack`: a move that moves, out of
  touch mode): a touch state left the game in touch mode, and the states after it read the touch layout, the
  skill bar hidden.
- `uiVillageCard.ts`: the wave selector's frame is read off the drawn frame, over a key and over the number.
- `uiVillageHud.ts`: the tracker's canary is read a few frames after its height is set: the engine follows the
  page's `#training` a frame later (`trainingPanel.ts`), and read at once it went unseen at every screen.
- `uiVillageMapArms.ts`: the world seen through his arms as he holds the map, in the `faces` look with the sheet
  hidden. The engine draws the HUD and the map's labels into the same frame, and read as drawn their letters and
  the bar's pockets closed round the world as his arms would (0.2 to 0.6% of him, none his): his pixels are those
  that change as his meshes are hidden, each channel within 24 (the frame's light adapts to him: a label's paper
  read 15 darker without him). Hiding his model's root took the labels with it. Backs are drawn only where the
  game draws them (`FACES_BACKS`, `looks.ts`): with every back drawn red, the inside of the warrior's wrap's loop
  round his hand, which the game culls, read as filled, and the world seen through it there (1.0% of him) passed
  as 0. Its canary is a ring hung before
  his eyes, not the warrior's old wrist: the wrap is built once, so no tunable reaches it; with it taken out of
  the source by hand, frames 54 and 80 read 0.57 and 0.64%.
- `uiVillageMapElbows.ts`, `uiVillageMapSwivel.ts`, `uiStates/villageMapElbows.ts`: his elbows as the map comes
  into his hands and goes, read where the hold stands on its own (`STANDS_AFTER` frames past his arms' swing:
  before it they're part way from the swing's pose, their wrists past range by design). An elbow's jump is the
  difference between its move in a frame and its move in the frame before: by its move alone, a fast rise read
  as a jump. It reads the wrists' and forearms' ranges too: a hold that pinned the elbows out passed the elbows'
  lines and wrung the wrists 63 degrees, which `villageMapHeld` found two minutes later. The swivel map is what
  found the fault, where trying the solve's weights one after another had not (from the owner: "use comp sci
  methods and engineering, no brute force"): the hand's place and turn kept as the game has them, the elbow
  pinned at each of 24 places round its circle by the arm's own solve (a pole worth more than any range, no
  memory), and the ranges' excess read at each. A line a frame: a dot a place within the ranges, a digit the tens
  of degrees past, then which range (`p` the forearm's turn, `f` the wrist's bend, `r` to its side), the palm's
  slant chosen, his elbow's angle and the one the hold would rather. On main the dots are two runs that never
  share a frame's place (in under the sheet till frame 52, out beside it from 54): the elbow has to jump. The
  game says each arm's slant and pole for it (`MAP_ARMS` in `src/entities/heldMap.ts`), read only where the
  commit has it, so `--ab` maps main too. The mage's and the ranger's maps are the same line for line (one build
  of arm); the fighter's differs. The palm's slant held (`--tune mapHold.eased=0`) is the fault itself on the mage and the
  ranger (an elbow 13 to 16 cm inside, a 48 cm jump) and none on the fighter, whose arms have room either way,
  so the canary is the elbow's own place mirrored in under the sheet (`mapHold.swivel`), caught on all three.
  The reviewer of its pictures named the elbows' swing out over the hold's first frames: the wrist's bend
  weighed in the elbow's choice (`HOLD.wristW`, gone) hung them under the hands as the packet came up.
- `uiVillageMapHeld.ts`, `uiStates/villageMapHeld.ts`: a point of his hand is judged against the leaf nearest the
  eye on the line of sight to it, by how far off that leaf's plane it stands: against the furthest leaf, his
  fingers read 115 mm before the half folded behind the sheet as it swung up behind them, out of sight; and
  measured along the line of sight, a thumb lying on a leaf turned 75 degrees read 39 mm off it. Mage and ranger
  read alike (one build of hand and arm); the fighter's differ. The heel is the nearer to the eye of the wrist and
  the thumb's root: a line crossing the paper from the thumb's root to its tip went unseen for a hold 6 to 10 mm
  in, the heel behind the paper caught it. Each thumb's nail is read as the angle between its last bone's +z and
  the line from its tip to the eye (the sheet's node's origin), the open frames' worst at most 50 degrees: capped at
  0.7 rad of roll the nails stood 84 to 90 degrees off, the owner's "nails pointing in the proper direction"; now 12
  to 29. Its canaries are planted as tunables (`plantedFound`), each set back after its read; the nail's is that cap.
- `uiVillageMapResized.ts`: a window resized with the map open is the game's to follow (`laidAtScale` in
  `src/ui/villageMap.ts`). `villageMap` once read its names up to 56 px off for another reason: the state before it had
  a screen of its own, and the window's change of size arrived as the map opened (`windowStands.ts`).
- `uiVillageMapRims.ts`: the rim is read with the moment frozen (`momentDrawn`: the frame drawn again with nothing
  moved on), with the panels, without them and without them again. Read across two frames, the grass that had moved in
  between counted as the paper's rim. A point counts only where a point 3 px beside it, across the rim, changes less:
  the sheet's soft shade on a signboard close behind it read as a line along 7% of the rim. A read over the limit is
  pictured close up (`rimPairs`).
- `uiVillageMapSheet.ts`: the map's parchment read off the engine's frame, its share of the sheet's box (the
  fixed map about 30%, the bare one 3%: the grass under it), read standing (walked with, it's seen through). The
  check read the names alone and passed while the map opened with no sheet (#1257). Its canary empties the
  panels' canvases for its read and puts their pictures back.
- `uiVillageMapViews.ts`, `uiStates/villageMapViews.ts`: M pressed 120 times at seeded gaps, V among them, and
  every frame the flat sheet's opacity as the kit draws it (`drawnOpacity`) against the share the game asked: read
  off the page's style it agreed, the kit being what hadn't followed it. A player's report of a second map under
  the map was reproduced only by the owner's way, M pressed again and again from above; one clean open and close
  shows it too once the drawn opacity is read. The rim's read is `uiVillageMapRims.ts`'s, taken over the shoulder
  where the fault shows, from `RIM_STAND`, the far wood beyond the sheet: where the page had left him, by the
  campfire, a signpost stood before the camera, and the canary read hardly more than the plain sheet. Its canaries:
  `MAP_FOLLOWED.onItsWay` off, and `paperCutAt(0)`.
- `uiVillageMapWrist.ts`: a bare forearm's skin at the hand's rim (`WRIST_TOP`) as drawn, read where the
  triangles' edges cross the rim's height (the tube's rings lie either side of it), against where the drawn hand's
  own frame carries the same points. Read against the forearm chain's last joint, the canary, which turns that
  joint too, moved the reference with the skin and read 9.4 mm against the fault's 9.7. A point drawn is summed off
  its bones in their own world, before the mesh's matrix (through his eyes the arms' view), and a mesh is one whose
  points a `bare` joint carries: a skeleton is shared, and every mesh on it names them. A hero with a cuff or a wrap
  over each wrist says so and reads nothing.
- `uiVillagerChess.ts`: a level of the Wisp's is looked up at each click (`stopsNow`): the picker is made anew as the
  panel is drawn again, and a click on the one before it picked nothing ("Missing Wisp score 900" on some runs).
- `uiVillagerChess.ts`: the way to the seat is asked for before he walks it (`wayToSeat`): with none the walk goes
  straight at the chair, and all the run said was "Odo lost seat" 2 s later. Its canary turns the rooms' second look
  off (`CLOSER` in `src/world/walkPath.ts`), and Odo's seat must read as having no way to it.
- `uiVillagerChess.ts`: the villager's hand is followed home as he lets the piece go, in `open`: it takes 46 frames.
  Followed in `close`, it was home before the check looked, once `lab ui` read more of a state in between ("Skipped
  hand return"). A villager's goodbye is told by its recording: it is a scene of its own since the villagers walk back
  as they say it, and asked for as the `chess` scene's it was never found.
- `uiWorldWheel.ts`, `uiStates/worldWheel.ts`: the wheel turned three notches in over the world, from above in the
  village, at the screen's middle and left of the hero, after the pause menu has opened and closed: the zoom must
  come in by a fifth. From #1557 the closed menu was laid out unseen at opacity 0, and the engine placed its What's
  new list, over the whole screen, for the wheel all the same: no turn of the wheel over the canvas zoomed the
  camera anywhere, and no check turned it (`lab trialzoom` does, a PR's own; from play: "why I cannot zoom in
  anymore ?"). Fixed in Bulwark (a scroller drawn at no opacity takes no wheel, `place_scroller`). Its canary lays a
  faint list the engine scrolls over the screen, which takes the wheel as a seen one should.
