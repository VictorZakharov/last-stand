# HUD, decisions, performance panels, scoreboard and status row

Part of [`src/ui/AGENTS.md`](../../src/ui/AGENTS.md). Paths below are relative to `src/ui/` unless given from the repository root.

- **A stowed lobby's panels take nothing** (`lobbyStowed.ts`, called by `openPanels` in `menus.ts`): faded out
  while none is open, they take no pointer (the page's are the kit's mirrors, `.kit-mirror`, and the drawn ones'
  sheet rule is `shut`, under the tree's switch `stowed`: `kit/AGENTS.md`), no key (a focus that lands in one is given back at once) and no screen reader
  (`aria-hidden`). Enter the Arena, unseen, once started a fight when clicked where it lies (from play: "arena
  fight can be started by clicking on that button while that pane is hidden"). Never by `inert`, nor by a rule on
  everything in them: each styled the 500 elements under them again as the bag opened and shut
  ([`docs/agents/ui-bag-open.md`](ui-bag-open.md)). Anything hidden by opacity alone needs
  this: opacity hides nothing from a click, a key or the focus. `npm run lab -- practice` clicks the unseen
  button and presses Enter with it focused.
- **The lobby's practice keeps the hotbar it built** (`hud.ts` `buildHotbar`): it's built again only for another hero or other skills in its slots. Built each time the lobby went into practice and back, each slot was laid out and its icon painted afresh: 34 to 41 ms of the browser's work after each.
- **The overlays down the left move by the compositor** (`#diag`'s `translate`, `menus.ts` `clearOverlays`), kept clear of the lobby's panels every frame while one is shown, and in a run under the party frames (`partyClearance`, their box read again only as the party, the window, the HUD's look or touch mode changes, or the frames' own size: the mini performance overlay lay over a partner's frame, #492). Placed by `left`, every move laid them out and painted them again, and the fold tab's box read every frame forced a layout as the panels slid (Space pressed rapidly kept them sliding). Their clearance is read from the page until the panels rest in a way they're laid out (`restKey`: the window, a short screen's panel), then remembered, and forgotten when a panel's size changes. On touch a finger held still on the performance overlay (`HOLD_MS` in `touch.ts`, longer than a tap's `TAP_MS`) lifts them, moved with it and left where it lets go (`overlayPlace.ts`, kept in the cookie `last-stand-overlays-place`, the performance overlay whole inside the window at any size), in place of the corner while the lobby's panels are out of the way; a finger that slides at once from the panel walks the hero (#245: "tap, hold and drag"). Check with `npm run lab -- touchpad --screen 832x384@3.75`.
- **Digits are lining** (`font-variant-numeric: lining-nums` on the page, `_base.scss`): the body face's own are old-style, rising and dropping along a row of numbers as lower-case letters do ("digits are all jumping up and down in the same line"). The property replaces, not adds: a rule that sets it keeps `lining-nums` (`lining-nums tabular-nums`), and the controls, whose browser style sets their font afresh, inherit it. The world's labels paint in the body face's lining twin (`overlay/AGENTS.md`). `npm run lab -- ui` checks every state: each look of the page's text showing digits, set out alone and pictured, and each font of the labels, with their digits' tops and bottoms on a line.

- `barPieces.ts`, `barSculpt.ts`, `barSculptArt.ts`, `slotSculpt.ts`: the bottom bar's sculpted pieces, their forms,
  and the game's side of them (made in a worker a scale, a set kept for each of up to three scales and the full
  screen's made ahead, `barPieceStore.ts` and `barPiecesAhead.ts`, painted again as they come). A picture is drawn
  stretched over its panel's box, so a piece's panel is as large as its pixels and a moulding's run lies on its
  piece's own pixel rows; every ornament that stands on a middle is held on it (`lab ui --states skillBar`,
  `tools/lab/test/barOrnaments.test.mjs`), and the bar is whole in the first frame it shows and after every change
  of the window (`lab barshow`). All of it: [`docs/agents/ui-bar.md`](ui-bar.md).
- `barReading.ts`: the bottom bar's readings ("5739 / 5739") say their most rounded to the nearest, the value
  rounded up for the health (a sliver left reads 1) and down for the energy, never over the most and the most when
  full: the health's rounded up over a most rounded to the nearest read "5740 / 5739" at full health (from play),
  and the energy read 99 / 100 full on a most of 99.6. Unit-tested (`tools/lab/test/barReading.test.mjs`); `lab ui
  --states barsFull` reads both full on maxima that aren't whole.

- `decisionAside.ts`: with the inventory open between waves on a desktop the choice after a wave stands in the
  middle of the room the bag's panel leaves, as the bottom bar does (`besideBag`, `roomNow` in `barRoom.ts`), no
  wider than that room, and glides there and back over 0.3 s, at once under reduced motion (from the owner: "if we
  are moving skills bar when inventory open, why not move the popup too", "maybe even animate it"). In the window's
  middle a 628 px window's bag lay over its Continue button. Touch keeps its own place (`touchPlace`). `lab ui
  --states gearBetween` reads it clear of the panel, on the room's middle, and its glide with motion let run (the
  lab's pages ask for reduced motion); `--canary` leaves it in the window's middle and places it with no glide.
- `decisionPanel.ts`: level the fern’s 7 px rise over 48 px before shrinking the laurels. Stakes use 2 px of
  button padding. On touch `touchPlace` centres the panel between the bars and top right buttons or below
  the bars if narrow. Test the bottom edge as if at the top to prevent jumping.
  Between waves the Bag (and Use) stand in a column under pause and full screen,
  its right edge pause's (`#touch-village.between-waves`, `_touch.scss`, by the run's `--mm-room`, set on `#touch`
  too): in the village's row beside full screen, on a phone held sideways (the owner's S25 Edge, 832x384@3.75) the
  choice lay over Bag and full screen over Bag's end, the row placed by the village's minimap room, not the run's.
  `lab ui --states hudApart,hudApartTouch` holds every part of the run's HUD at its choice clear of every other.
- `diagPanels.ts`: the overlays down the left are drawn over every window, in a layer of their own (`LAYERS.panes`; from
  the owner: "FPS pane should overlay the map (and anything)"): in the HUD's they lay under the large map, the pause
  menu and the rest. The mouse on one is the overlay's (a click copies its report, no window under it is pressed or dragged);
  the wheel, and a finger, whose buttons it lies over on a phone, are the window's under it (`elementAt` and `windowAt`
  in `kit/forward.ts`, `pressableAt` in `kit/press.ts`). `lab ui --states panesOver` opens each window under it.
- `diagPanels.ts`: the performance overlay's frame rate and its unit never shrink (`shrink: 0`), and its timings
  stand in two lines at the head's top right, "15.6 ms" over "P95 80.0" (from the owner). Under 20 frames a second
  the rate is said to a tenth, and in one line beside the timings "12.0" took the row past the overlay's 212 px, so
  the kit squeezed its box and drew its digits out of their shape (from play: "FPS <20 shows in another style", "it
  was skewed not maintaining aspect ratio"). Mini's rate keeps room for as many digits as it says, two at least: in
  two, "4.0" was drawn crammed into its box in a real browser at 4 fps (cut to "4." on the lab's clock). `lab ui
  --states perfLow` holds both.
- `diagPanels.ts`: mini's row never wraps unless its hint shows (`wrap: said`): wrapping, the graph was put under the frame rate at a window's 1.25 ratio (#1183: the overlay's frame stayed one row tall, so the graph, a flat line at its edge, and its "60" lay outside it, cut). `lab ui --states perfMini --screen 1366x768@1.25` holds the graph inside the frame and its label inside the graph.
- `downedPanels.ts`, `duelPanels.ts`: in a duel watched the watching bar stands under the duel's score (`duelScoreFoot`, its drawn foot, and a gap), not at its own top: there the score's "0 : 0" and its time lay over "Watching David" (from play, Kenneth). The score shows from the duel's start, so the bar never moves once watching begins; outside a duel it stands where it did. `lab ui --states duelWatching,duelWatchingTouch` holds it clear under the score at every screen above (its canary, `WATCH_PLACE.clearsDuel`, lays it at the old place).

- `floaters.ts`: a headshot's number (#750, `damageNumber`'s `head`) is a crit's, larger (32 against 26), with HEADSHOT in pale gold over it (17 px, about half the digits' height, its ink set a third of its size over theirs: stacked as two lines' boxes, the gap between them was larger than the label, and an adversarial review read them as two things; its offsets are px of the art, the canvas already scaled to its ratio, and scaled again they split the two at a phone's ratio 3), drawn once as it appears and gone a little later (1.3 s), as every number: nothing flashes or pulses (the owner's choice of its feedback: no hit marker or sound).

- `perfHud.ts`: on WebGL the GPU's name and timer were read as the renderer was made (`readGpuAhead` from `main.ts`, taken out with it), before
  anything compiles: each a round trip to the GPU's process, read in `initPerfHud` they waited 1.9 s behind the
  lobby's compiles on the same slowed boot. Any read of WebGL's that waits on the GPU's process (`getParameter`, a
  context made, a link's status) waits behind every compile queued before it: ask it at the boot's start.

- `scoreboard.ts`, `scoreboardSheet.ts`: the party's scores (Tab held, a button on touch) drawn by the engine
  (#1295: `check:kit` found it the last panel the page painted, its `lab ui` state passing with the board never
  opened). The markup is divs a row and a cell (a sheet lays out no table), written in place (`patched`: a
  cell's words set only where they changed, so a second's update moves no other panel), the graph painted on a
  canvas from the row's `data-pings`. The numbers' columns are a set width and the name takes the rest, where
  the table shared its spare width among all its columns: the columns stand still as the numbers grow. The
  rows are cut off by the table, not the board (`overflow` on `.sb-table`): the board's outline stands outside
  its box, and a box that hides its overflow hides it. `lab ui --states scores,scoresParty,scoresTouch` holds
  it (`tools/lab/page/UI.md`). Its rows are ruled under alone, and need nothing more since #1298's fix: before
  it they stood 2 px past the table's sides, as the engine drew a hairline of a rule's colour up a box's other
  sides.

- `statusRow.ts`, `statusList.ts`: the hero's status effects over the health bar in a fight alone (`#buffs`; from
  play: "should display current status effects on hero.. and their count, for example how many vines (why they
  cannot move) etc ... in fights only ofc... above health bar"), under the bars on touch at the touch controls'
  scale, 32 css px an icon there at least. Each effect is `data/statusEffects.ts`'s (its name, its words, its icon as
  a stroked SVG path), what holds him first: vines with how many hold him (`Player.vines`), the Rootmother's cage
  (asked through `entities/heroHolds.ts`: her code loads with her wave), stunned, seized, a broken guard, a crowd's
  drag from 10% of his pace, a duel's chill and hold, then his ward (what it still takes), Unchained, a heal coming in
  and the ale. A count inside the icon's corner (a pill over it lay on the next icon and the energy bar on a phone),
  its time left under it; its tooltip by hover, by a tap, and in the close views under the Alt cursor, its words
  the hero's own (`statusWords.ts`: the way out by the skills on his bar, read as it opens, `SkillBase.dashes`,
  `cutsVines`, `blinks`, `SkillDef.ripsThrough`, his shield; from play, of a mage told "an arrow cuts a vine":
  "tooltips need to be relevant to the current class being played"; `tools/lab/test/statusWords.test.mjs`). Each effect's
  element is made as it comes and its texts set only as they change (`statusesOf` pure, unit-tested in
  `tools/lab/test/statusList.test.mjs`). It replaced the ward and ale row, whose timer stood under the health bar
  and which showed in the village's practice too. `lab ui --states status,statusTouch,statusLobby,statusAlt,statusGuard` (three real
  vines, their count and time read against the game's; its canary writes the count one short).
- `statusRowAt.ts`: where the status row stands on a desktop, told by `bottomBar.ts` each frame from the bar's row as
  drawn (its header has the cases): in the window's bottom left corner, two columns stacking up beside the bar (from
  the owner: "lets try showing status effects in 2 columns in bottom left corner, there is space there"), where the
  bar leaves the corner 94 px of the HUD; else over the health's bar, ending at the keys; in a narrow window, where
  the bar is its orbs alone and the corner has no room, at the bar's left edge over the orb and a little higher;
  over the Frenzy's pips where it reaches under them. In a fight the co-op chat's lines start right of the corner's
  columns (`cornerKept`, read by `chatPanels.ts`), which stack up to where they stood. At a fixed 470 px left of the
  window's middle it hung beside the orbs, attached to nothing (from play: "status effects dont fit on the new
  skills bar"). On touch a further line stacks down from the bars (`_touch.scss`). `lab ui --states
  statusMany,statusManyChat,statusManyTouch` (twelve effects; `--screen 628x545@1.25` and `720x545@1`, which has no
  room in the corner), `tools/lab/test/statusRowAt.test.mjs`.
