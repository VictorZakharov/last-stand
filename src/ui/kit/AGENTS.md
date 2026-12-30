# `src/ui/kit`

The game's UI drawn by the engine, not the page (#973: the panels move off the page one at a time). `panel.ts` is the
kit: a `Panel` is a box in a tree, laid out as CSS's flexbox lays one out (`PanelStyle`), painted by its look
(`PanelLook`: a fill or a fill from top to bottom, a border, rounded corners, an opacity, a shadow, a scroll), holding
other panels or a line of text (`say`). The engine lays the tree out and draws it in one call over its frame, after
the world's labels (Bulwark's `ui.rs` and `gpu/panels.rs`, the page's calls in `engine/ui.ts`). Moved onto it so far:
the run's target frame (`ui/targetFrame.ts`), the wave's badge (`ui/waveBadge.ts`), the choice after a wave
(`ui/decisionPanel.ts`), the bottom bar (`ui/bottomBar.ts`, `hotbarPanel.ts`, `slotFace.ts`, `frenzyPips.ts`, its ornaments
the sculpted pieces `barPieces.ts` and touch's gloss `barFrames.ts`),
the minimap's column (`ui/minimapColumn.ts`), the training's tracker (`ui/trainingPanel.ts`), the banner
(`ui/bannerPanel.ts`), the close views' crosshair, charge ring and look hint (`ui/aimMarks.ts`),
a duel's score and result (`ui/duelPanels.ts`), the party's frames (`ui/partyPanel.ts`),
the downed and watching UI (`ui/downedPanels.ts`), the overlays down the left (`ui/diagPanels.ts`,
`netLogPanels.ts`), the chat (`ui/chatPanels.ts`), the touch controls (`ui/touchPanels.ts`) and the village's
card (`ui/villageCardPanel.ts`), the status row over the health bar (`ui/statusRowPanels.ts`, a ghost of the
page's row: its tooltips are its elements' own), the inspect window and the ask to be friends
(`ui/screens/inspect/inspectSheet.ts`), the profiler's card, the update's and the full screen's prompts (`ui/toastSheet.ts`: the two that may show over
the loading screen are left to the page till it's gone), the curios' menu (`ui/screens/curios/curiosSheet.ts`),
photo mode's panel (`ui/photoSheet.ts`), a phone's turn notice (`ui/rotateSheet.ts`), the cursors drawn over mouse
look and a bow's charge (`ui/cursorSheet.ts`), the tutorial's ring (`ui/ringSheet.ts`), the dev mode's drawing for
an agent (`dev/devSheet.ts`, a ghost), the fight's loading bar
(`ui/readyingSheet.ts`), the co-op room's bar under the crest (`ui/coopBarSheet.ts`, a ghost) and the village's
crest (`ui/crestPanel.ts`: its svg kept as ghosts, drawn as a picture with its glow and shadow, as it
blows away too), the hall of heroes' tag over the hero (`ui/heroesSheet.ts`), the party's scores (`ui/scoreboardSheet.ts`, #1295: the last the page painted). Left on the page: the loading screen
alone (it shows before the engine; from the owner: "we should have no native UI, only engine based by now", "Leave
loading for now"). `lab ui`'s `page paints` line fails any other element of the page that paints, in every state.
The PR checks hold what a script can of it with no browser (`npm run check:kit`, `scripts/AGENTS.md`): a panel new
to the page's markup that no module drawing with the kit names, an element a module puts on the page unlisted, a
screen with no state of `lab ui`.
- `sheet.ts` matches selectors with `Element.matches` in sheet order. Text inherits. Inline children form
  one line of runs unless `flex` makes boxes. Grids use wrapping rows with explicit widths. Reset missing
  fields each frame (`whole`) or a once hidden card stays hidden. Shared controls live in `controlsSheet.ts`.
  For the artifact, Game in progress and Trials cards, edit `ui/panelStyles.ts` once. Bulwark emits page CSS
  in Vite and kit rules in `mirrored.ts`. Keep custom painting in each screen. Check all three with
  `lab ui --states artifact,inProgress,trials` at both heights.
- **A transition's step after a rest counts a frame's time at most** (`STEP_MOST` in `sheetParts.ts`): an element is
  stepped only while it moves, so the time since its last step is its rest's, and counted whole every change after
  the first came at once (from play, a dragged item's slide: "animates first time only and then doesn't"). The lab
  opens its pages with reduced motion, where every ease is at once: a measure of an ease turns motion on
  (`lab.reduceMotion(false)`, as `lab draglift` does), or it reads every jump as eased.
- **A class changed on an element may not reach rules naming it for what's inside**: the curios menu's tabs were
  `.cu-box.on-spots .cu-col-pieces`, and as `on-spots` changed the columns kept their look (on a phone the room's tab
  showed the cards still, #1251). Mark the element a rule is for itself (`.cu-col.tab-off`), or check the switch in
  the lab with the kit's own boxes (`drawnAt`). Why the tree passes it by isn't looked into yet.
- **A width is its whole box's, as the page's `box-sizing: border-box`**, and **a row its items fill exactly wraps
  its last by a fraction of a px**: give each item its share a hair under (`ROUNDING` in `stashSheet.ts`; the stash
  stood four to a row and the ledger's boards two where main's stood five and three). A row sized to its own items
  (a wrapping row in a column that holds its items at its start) no longer does: the engine lays out in 1/64 px steps,
  each length held down to one (`stepped` in Bulwark's `ui/style.rs`, as Blink's `LayoutUnit`), so the row's
  width and its items summed again as it breaks its lines are the same number. Before, they came out a hair apart
  and the last item wrapped under the rest, the row laid out one line tall: the Performance tab's Send last minute
  under Start recording, over the note below them, on a phone grown to full screen (`lab ui --states
  pauseReportTouch --screen 832x384@3.75`), and the pause menu's links at its foot on two lines. Held to the
  nearest step instead, two halves a hair under their share rounded up past it, and the item sheet's cards stood
  one over the other (`sheetTouch`). A length given back from a laid-out box goes through `relaidLength`
  (`engine/ui.ts`), and a border taken off one is the border as laid out (`laidLength`): given back over the scale,
  a box came a float's error short of its step and fell a whole one, and with a border styled 0.6 (laid out 38/64)
  so did its inset, so a guide page held through a switch (`standStill` in `sheetHold.ts`) stood a step up and
  left, its words a shade otherwise for a frame (0.9% of it, `guideSwitch`).
- **A button's words are kept whole** (`whole` on `.btn` and `.seg button`): left to wrap, a segmented button's
  `1 v 1` stood on three lines where CSS's sized the row to its words.
- **A page's control laid out by the page and drawn by the kit is a ghost** (`.kit-ghost`, `_base.scss`): laid out
  and taking the pointer (a finger's capture, two fingers, a press held), painting nothing by `filter: opacity(0)`,
  never `opacity: 0`, which the lab's and the game's `checkVisibility` read as hidden (`lab ui` found no pause
  button). Its panel stands at its box, read each frame. A page's SVG icon is drawn as styled (`svgArt`).
- **A press can leave the focus where it is** (`Pressable.keepsFocus`, `textField`'s last argument): the canvas
  takes every press, and its `mousedown` blurred the chat's field, whose blur shut the box under the press.
- **A button held, not clicked, says so** (`Pressable.held`: told as a press on it begins and as it ends, wherever
  it's let go): the touch revive. **A press is its own pointer's** (`HeldPress`, `heldPress.ts`, unit-tested): only
  the finger that made it lets it go, and another going down on no panel leaves it held. Any finger's lift ended it
  before: the revive held under one thumb was let go as the other left the move stick or a skill, and the raise
  stopped with the thumb still on it (#1140, "Revive in a party not working"). **A placement past the screen's safe
  area reads it** (`safeInsets`, `safeArea.ts`).
- **A gap of two values is `[across, down]`** (`gap: [8, 0]`), the reverse of CSS's `gap: row column`: Mini's
  `gap: 0 8px` written as `[0, 8]` gave its parts no room between them.
- **A line of styled runs** (`RunLine`, `runsOf` in `runs.ts`: the page's inline `b`, `em`, `small` in a line of
  words) is a wrapping row of a panel a word, each run's style given by the port; a run of `white-space: nowrap`
  is kept whole (`whole`), and a smaller inline run keeps its paragraph's line height. The overlays' monospaced
  text is the `mono` face (`overlay/paint.ts`).
- **A new state of `lab ui` runs on main's side only with `--fresh`** the first time: an A/B's kept side was run
  with the states of its day, and says nothing of one added since.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- **A panel's sizes are px of the UI's reference layout**, as the page's CSS has them, at its scale (`scaled`: the
  HUD's or the lobby's, `ui/scale.ts`): every px of its style and look is written times that scale, and written
  again when it changes. Port a panel from its SCSS rule for rule: `hud(88px)` is `88`, `margin: 0 auto` in a column
  is `alignItems: 'center'` on its parent, `position: absolute; inset: 0` is `{ position: 'absolute', inset: 0 }`.
- **What CSS lays out apart from the box, the kit lays out apart too.** A text's shadows reach past its line box
  without moving anything (`say`'s picture bleeds past its box by their reach); a ring drawn by `box-shadow: 0 0 0
  1px` is a panel round it with a border and a margin of -1 (`targetFrame.ts`); an empty `div` is no line, its margin
  kept (`say('')` drops the text: shown hidden, the frame's bar stood 4 px higher than main's).
- **Words are drawn once a shadow** (`drawText`, `overlay/paint.ts`; `drawText.test.mjs` counts them): a second pass
  over a shadow made them bolder than the page's own and cost as much again.
- **Text is a label of the overlay's** (`overlay/layer.ts`'s `Label`, never shown in the world): painted into its
  atlas with the canvas as the world's labels are, painted again at a new ratio and moved on the GPU at a repack (its look written again, `Label.moves`),
  and its slot handed to the engine as the panel's picture. Its box is its text's line box, as the page's.
- **Grid and block are laid out as flex** (Bulwark builds taffy's flexbox alone: its grid and block were 207 KB more of
  the wasm): a panel ported from a CSS grid is rows and columns of flex.
- **The page's own elements are over the engine's canvas**, so over every panel: a panel moved off the page goes
  under whatever of the page still overlaps it, until that moves too.
- **A change sends only what changed** (`style` and `look` compare the fields given): a look changed is painted
  again in the engine, a layout changed laid out again. Set a width each frame and the tree is laid out each frame
  it moves (the target frame's bar does, a microsecond a slot: `lab panels` in Bulwark).
- **A panel that takes presses stands for a button of the page's, kept out of sight** (`press.ts`, `.kit-mirror` in
  `_base.scss`): the engine's canvas takes the press, one let go on the panel it began on clicks the page's button,
  so its handler, its keyboard focus, its name for a screen reader and its `disabled` are the panel's, and the
  game's code and the lab press it as they did. A press on any panel that takes the pointer is never the world's
  (`overPanels` in `core/input.ts`: no attack, no look by a finger's drag; a right press still is, as over the
  page's HUD). A panel drawn in place of an element of the page's says so (`standIn`): `drawnAt` gives its box, and
  the lab's `boxOf` and `middleOf` (`tools/lab/page/lab.ts`) read and press it there.
- **A panel moved off the page can follow the page's element each frame** (`onFrame`): the choice and the badge read
  their words and classes off their hidden elements, so whatever writes those (the run, a duel, co-op) is as it was.
  Their CSS animations are stepped there (`motion.ts`: the page's clock, CSS's easing curves and keyframes, still
  under reduced motion, which the lab runs with: a fold read as not begun there left the choice's details at
  nought). The lab finishes them as it finishes the page's (`finishMotion`, `unfolded` in `uiDecision.ts`).
- **A text's line is as tall as the page's** (`lineHeight.ts`): its `line` times its size, or the font's normal line
  height read off a hidden element of the page's once a font; the canvas's box leaves out the line gap, and the
  choice's chips stood 4 px short. **A panel's words are drawn across its box**: a line wider than its words (a
  row's whole width, a key cap's least) holds them in a panel of their own, centred, or they stretch.
- **Lengths are laid out to fractions of a px** (Bulwark's taffy tree, rounding off): rounded, a 1 px border at a
  HUD's scale of 0.6 lost its top side. **A fill may go round a centre** (`radial`: CSS's `radial-gradient(circle
  at 50% y, a, b stop)`, sized by the box inside its border, as CSS sizes a background): the badge's gem.
- **A picture is drawn stretched over its panel's box**, as an image with a width and a height is: its pixels are
  its size rounded up to whole pixels, so in a panel of a size that isn't whole pixels at the HUD's scale (almost
  any: the scale is a share of the screen) it is squeezed by part of a pixel and blurred, its last rows by half a
  pixel. Art that must land a pixel a pixel gives its picture and its panel the size of its pixels
  (`wholeSize` in `ui/barSculptArt.ts`: the bottom bar's metalwork, whose runs are cut from its pieces' rows).
- **A panel shows a picture painted with the canvas** (`picture(key, w, h, paint)`: a skill's icon in its slot, a
  bar's fill, the Frenzy's pips), painted again only as its key changes, so paint what changes rarely and lay out
  what changes each frame (a fill's width, a cooldown's sweep) as panels. **Paint in px of the art**: the atlas's
  context is scaled to the screen already, `scale` only for what its transform doesn't scale (a shadow's blur and
  offset); scaled again, the icons were drawn 1.28 times too large, cut at their foot. A picture stretched across a
  wider box blends its ends with the atlas's empty pixels beside it: paint it its box's size (the bars' fills were
  4 px across, faded at both ends). A picture is rounded by its panel's corners (Bulwark), and so is what a panel clips
  of its children, drawn and hit alike (`Clip` in Bulwark's `ui/clip.rs`: the minimap's map slid in its round),
  and a box can be swept round from the top (`sweep`: CSS's `conic-gradient(c p, transparent 0)`, a cooldown's shade).
- **A panel that only shows a tip takes no press** (`tips` in `press.ts`: the skill bar's slots, whose press is
  the world's): the mouse over it is told to its page element as the mouse's own enter, move and leave, which the
  tooltip listens to. The Alt cursor over mouse look hovers and presses what a panel stands for
  (`standsForAt`: `elementFromPoint` finds the canvas), and the tutorial's ring rings a drawn box (`shownBox`).
- **A panel taken away is forgotten by the presses, tips and stand-ins** (`Panel.gone`): its id is the next panel's,
  and a bar rebuilt for touch otherwise kept the desktop's skill bar standing in for `#hotbar`. Taking it away again
  does nothing (`remove` on a panel gone): the tracker inside the minimap's column went with the column rebuilt for
  a phone's screen, and its own `remove` after took away the new column's minimap, whose id it had become.
- **A text's words are drawn across its box, so a text in a column stands at its start** (`alignSelf: 'start'`): left
  to stretch across the column, the training's and the objectives' titles were drawn twice as wide.
- **A panel's own shadow is drawn under its fill too** (CSS's `box-shadow` is outside the box alone): a see-through
  box with one reads dark; give it a ring round it instead (the training's ticked boxes).
- **CSS's `zoom` is the port's to carry**: a panel scales by the HUD's or the lobby's scale alone, so a part the page
  zoomed (the minimap's column at 0.85 on the shortest screens) multiplies its lengths and its text's sizes itself
  (`minimapZoom`, `zoomed` in `minimapColumn.ts`), offsets inside it too, as CSS zooms them.
- **What the page's CSS laid over its neighbours, the kit draws after them**: the skill bar is laid over the bottom
  bar's row in a room of its own size (as its z-index drew it over the bars' shadows), and the Frenzy over it.
- **Text wraps at its panel's width** (`say(text, style, align)`, `wrap.ts`): broken at spaces as CSS breaks it,
  each line under the last at its line height, standing left, centred or right. Its width is its parent's to give (a
  width, a share of a row, or stretched across a column): a wrapped text asks for no width of its own, as a width
  asked would hold its panel from narrowing with the window, so in a row with nothing to size it, it's 0 wide. It's
  broken again as that width changes (read after the layout, in the same frame). Left unwrapped, a line too long
  for its panel is squeezed across it (its words drawn across its box), never spilt past it: `lab kit` counts the
  lines. Its panel takes no padding of its own (put it on the parent): the picture is drawn across the box.
- **A panel scrolls by its style alone** (`overflow: 'scroll'` down, `'across'` along its row; `scrolls: true` or
  `'across'` in a rule, `scrolls(panel)` in code, `scroll.ts`): the engine runs it whole (Bulwark's `ui/scroll.rs`,
  checked once for every panel in its `lab scrollers` and unit tests): it clips what's inside to its box, holds it
  within what's inside it as CSS's flexbox reaches, takes the wheel over it (never the world's zoom then) and a
  finger's drag on it, either way, and steps its glides as the panels are laid out. `scroll.ts` (some 50 lines) hands
  it the page's wheel and pointer events whole (`uiInput`, on the window as it captures, registered as it loads,
  before `press.ts` and `forward.ts`, so what the engine takes goes no further) and asks where a panel stands
  (`Panel.scrolled`, `scrollRoom`, `scrollTo`); `refreshPanels` asks each frame whether a scroller moved
  (`uiScrollChanges`: the frame drawn again, `scrolledOut` looked at again). Only the browser's own events: the kit's
  copies forwarded onto the page's element under the pointer (`forward.ts`) are left out, or a move forwarded onto a
  cell said the mouse had left the canvas and no bar showed. A finger that dragged presses nothing as it lifts
  (`pressDragged`). A second scrolling panel is one line: its rule's `scrolls`.
- **A scrolling panel can show a thin bar** (`scrolls: 'bar'` in a rule, `scrollBar(panel)`, `scrollBar.ts`: the
  inventory's and the stash's grids; from play: "need to know the scroll position of each section (top, bottom
  etc), only on hover of container, otherwise hide them", "scrollbars should be draggable like in a normal window",
  "it also should be smooth scrolling"): the game gives its look alone (`BarLook`, the panel's look's `bar`: its
  width, its gap from the edge
  and the ends, the thumb's least, how much wider it's caught, a page's share, shown on hover, the wheel's glide, the
  colours); the engine draws it after the panel's inside and runs it, the thumb dragged, the track paging, the wheel
  gliding (still under reduced motion), checked once for every panel in Bulwark's `lab scrollers` (its numbers and
  canary there). `lab ui --states storesBars` holds the game's wiring alone: each grid has a bar of the look's width
  inside it, hidden off it and shown over it (its canary asks for none, `SCROLL_BARS.asked`).
- **Two panes share their room by a handle dragged between them** (`splitPanes(handle, first, second, cookie,
  onShare, leastNow)`, `split.ts`): the engine runs the split (Bulwark's `ui/split.rs`, its `lab scrollers`): the drag by the
  mouse or a finger, each pane held at exactly its first row as laid out (a least of NaN), the resize cursor over
  the handle (`press.ts`); the module names the three elements, moves the share by the arrow keys while the handle is
  focused, marks the handle `.dragging` and holds the tooltips off through a drag, and keeps the share in the cookie
  as it ends (read once and kept by the module: read each frame the panes were drawn, `document.cookie` was a
  quarter of a millisecond of every such frame, `lab bagopen`). A second split is that one call (`storeSplit.ts` is the first). **A handle out of sight splits nothing** (`seen`): the engine took a press on the stash's hidden title where it last stood, and the curio spot's Place, drawn over it with the menu stowed, did nothing once the inventory had been opened (`lab decor --turn`). `SPLITS.rowKept` is `lab ui --states
  storesSplit`'s canary.
- **A text field** (`textField(panel, input, style, placeholder)`, `field.ts`): the page's input stays on the page
  out of sight (`.kit-mirror`), holding the focus, the keys, a phone's keyboard and its name for a screen reader; a
  press on the panel focuses it at its end (`Pressable.press`, which a click of an input wouldn't), and each frame
  the panel shows its value (a password's as dots, its placeholder dimmed while it's empty) and a caret where the
  input's is while it has the focus, its words at its left half way down it.
- **A sheet's tree follows its page only when told** (`sheetDirty.ts`): a mutation in it (or of any screen's own
  element), the window, the scales, the accent, the focus, an input, a load, the hover; and the frames after one that
  sent the engine anything, till one sends nothing. Ticks and sliders follow every frame. Followed every frame, the
  pause menu cost 6.2 ms of the main thread here standing still; now every state is 0.1 to 0.2 ms
  (`npm run lab -- ui --cost`, its canary a 3 ms tick). A measure that changes the page then reads the kit steps two
  or three frames first. **Only what isn't settled is followed** (`followSome`): a node is settled once a follow
  of it read nothing laid out and its children are settled; a mutation follows the node round its target whole (its
  parent's, for a rule reading siblings) and its rounds on their own (`SheetTree.changed`), the whole tree only where
  none is found. **A rule reads a width by `Panel.width`** (a height by `Panel.height`; `widthReads.ts`), which makes its node lively
  only as the width moves, and a width that moves after it's read (including a panel first laid out, from none to
  its width) follows its readers again: read by `rect` (counted every time), the guide's hero page's legends and cells
  stayed lively for good, and each frame of its making followed again all it had made, 52 follows to 433 (`lab ui
  --states guideKeys --cost`); skipping first-layout wakeups left `#stash`'s 59 cells past #0 settled at 0 px wide on
  a sideways phone where `.menu-right` starts `display: none`.
- **A state of a whole screen that a few of its panels show is a switch, never a class in a selector**
  (`Rule.under`, `sheetReads.ts`'s `Switches`): `{ at: '#menu .panel', under: 'stowed', look: { opacity: 0 } }`
  applies while the tree's own element has the class. A class in a selector is part of the key every element under
  it is matched by, so toggling it on the tree's own element follows the whole tree again, whichever few a rule
  under it matches: `#menu.stowed .panel` had 92 of the lobby's nodes followed and some 100 changes sent as the bag
  opened and shut, for three panels' fade; as a switch, 18 and 11 to 16 (`lab bagopen`, whose canary writes a
  class of the page's own on `#menu`; `tools/lab/test/sheetReads.test.mjs`). The tree keeps which nodes a rule
  under each switch matched and wakes those alone; any other class written on its element still follows whole.
  A modal's own class is told to its own tree as a change of its root (`concerned` in `sheetDirty.ts`), so its
  switches work there too: sent on as a change round the tree, the pause menu's `news` followed all its nodes as
  What's new was chosen, some 1,800 over three frames and 34 ms of the click's frame (310 now, the two pages whose
  `off` changed; `lab ui --states pauseNews`, whose canary writes a class no rule switches, #1557).
- **A closed menu is laid out unseen** (`prepareHidden`, the pause menu at boot and again each time it closes):
  its root drawn at opacity 0 and its children followed where they change, so what its pages work out from their
  boxes is done before it opens (What's new's columns and pager; a row a run hides, set each frame while it's closed,
  `fitClosedPause` in `menus.ts`). Kept `display: none`, What's new worked its columns out and fitted its pager
  on screen as the menu first opened on it, the list moving 20 px and its lines into other columns (from the owner:
  "layout shift when it first opens"). The frame it opens it's followed whole once, as a modal was: prepared again
  as it closed and opened with its switch alone, its Abandon run took no press. Laid out so, it takes no wheel: the
  engine finds the scroller under the pointer among those drawn at some opacity alone (Bulwark's `place_scroller`),
  where before it took any laid out, and the closed menu's What's new list took every wheel turn over the canvas,
  the camera's zoom stuck everywhere (`lab ui --states worldWheel`).
- **A panel that takes no pointer for a while is `shut` at the panel** (`Rule.shut`, `uiShut` in `engine/ui.ts`),
  never `hits: false`: `hits` is handed down to every panel inside and is part of what their follow compares, so
  changing it follows and sends them all. `shut` is asked where the pointer is (`hitIn`, `uiHit`: a hit inside a
  shut panel is none). A panel at opacity 0 takes nothing already (the engine pushes a hit only where something
  shows): `shut` is for the frames it fades in. `lab practice` clicks the stowed lobby's unseen button.
- **An eased change sets off from where it rests** (`Rule.ease`, `step` in `sheetParts.ts`, `Moving.resting`): a
  panel at rest isn't followed frame by frame, so its transition's clock stood at its last follow, and the first
  step after a change was worked out from that time: the whole way at once. The curio spot's card, eased out as it
  closes, went in one frame (`lab decor --ease` read its opacity 0 in the close's first frame); from rest a step now
  sets off at the change, the move's first frame where it stood.
- `sheetDirty.ts` skips unchanged attributes (`attributeOldValue`) and `aria-*` or `title` unless a selector
  names them (`attributesNamed`, `undrawn`). Otherwise stowing the lobby wakes its panels via `aria-hidden`.
- `shownOnPage.ts` reads village bar and minimap visibility without layout. Keep `lobbyMirrorShown` in sync with `_hud.scss`, `_quest.scss` and `_heroes.scss`.
- **A mirror can be put away for the kit alone** (`putAway` in `shownOnPage.ts`, the class `kit-away`: the bottom
  bar off the yard, the minimap's column under the bag): what follows it reads it and all in it as not shown, and
  the page styles nothing again, where hiding it by `display` styled its 63 (31) elements as it went and came.
  The page still has it: `checkVisibility` alone passes an element put away. A reader of the bar's or the column's
  parts asks as the kit asks (`shownOnPage`, `drawnSeen`), the game's and the lab's alike: read by
  `checkVisibility`, `lab village --only minimapOut` said the bar was out on the square and the minimap showed
  over the inventory (`villageMinimap.ts`, `tutorial.ts`, `coopLobby.ts` and `digits.ts` ask the kit's way now).
- **A column hidden and shown often keeps its pictures painted** (`paintedUnshown` on the minimap's column and
  the tracker): let go while the bag hid them, the minimap and the tracker's lines were ten pictures painted and
  sent again in the frame the bag shut in the yard, 2 to 3 ms of it.
- **The panels are laid out once a frame, before their texts are refreshed** (`refreshPanels`: `uiLayout`, then
  every wrapped text's width read off that layout under `holdLayout`): read fresh, each text broken again laid the
  whole tree out for the next one's read, a dozen layouts of the guide's thousands of panels in a frame. A text whose
  new height moves another's width is broken again the frame after.
- **The label atlas is kept every frame the panels are** (`keepAtlas` from `refreshPanels`, as from the world's
  labels): kept in the game's step alone, a paused game (the guide over the pause menu) never packed a full atlas
  again, and the words that found no room were drawn blank (from play: the guide's Loot and rarity table's cells and
  its Items page's lines). `textsUnpainted` lists what's shown with no slot; `lab guidewalk` holds it to none, and
  its `--canary=atlas` keeps the atlas in the step alone. **A text refused a slot packs the atlas in the same
  frame** (`roomMadeNow` in `panel.ts`: the atlas kept again, the after-atlas listeners run and the panels brought up
  to date in the new one): left to the next frame's pack, a boss's first paragraph was drawn blank for a frame after
  the tips' table had filled the atlas (`lab ui --states guideTips,guideSwitch --screen 832x384@3.75`, 0.63% of the
  frame; 0.07% now).
- After a fullscreen exit or window restore, the atlas can lose its slots while the panel tree still considers its
  text and artwork settled. `Panel.refresh` keeps a deferred repaint pending and clears the old UVs until its
  replacement is ready. Each panel records the slot it sent to the engine, including when another panel repaints
  a shared label first. Check with `npm run lab -- resize --hud --cold --class warrior`.
- **A frame whose scales moved writes the panels at the new scale before its ticks read a box** (`rescaleAhead`,
  `RESIZE_AHEAD.rescale`): written as the tree was refreshed, after the ticks, a box they read was the scale
  before's, and what's laid out from it was a frame or more behind (the stash's cells sized from their grid's width
  drew the inventory's first row 4 wide in half a drag's frames; the bottom bar's width with the bag open). **The UI
  is laid out at the ratio the frame will draw at** (`pixelsWide`, `RESIZE_AHEAD.ratio`: `canvasWidthNext` in
  `engine/index.ts`): the panels are refreshed before the frame's draw resizes the canvas, and its width before
  over the window's new width drew every panel scaled and moved for that frame (the skill bar's flicker in a drag,
  #1236). `lab resize --drag --bag --canary` plants both (`docs/agents/ui-resize.md`). The canary keeps the
  previous layout width for one frame too. The canvas ratio alone no longer reliably moves the bar (#1361).
- **A frame can be asked to paint every text, however many** (`paintWhole` in `kitCounts.ts`, for the frame
  about to be painted): asked where a whole screen's pictures change at once, by `refreshPanels` when the atlas
  was emptied (`atlasRepacks.emptied`: full of slots given back, or too small) and by the bottom bar as its pieces
  are shown. A new ratio no longer empties it: a text painted at another is drawn stretched till the window's size
  stands (`mayRestale`), and one with nothing painted (broken again at its new width) is painted at once in the
  3 frames after the scales are fitted (`REFITTED_FRAMES`, #1236; `docs/agents/ui-resize.md`). **A shut panel's
  children wait while the size moves** (`followKidsOf` in `sheet.ts`): unseen, the stowed lobby's inventory and
  stash sent 90 changes a frame of a drag. Held to the frame's paints (8 once 1.5 ms are spent), a resized HUD was drawn blank in parts
  for the frames its paints took (from play: "when toggling full screen, it flashes"): one longer frame now, in a
  change of size that is the browser's own long frame already. Not for a page being made (the guide's first frames
  are what the budget is for). `lab resize --hud` holds every frame after a resize whole (its canary,
  `PAINT_PLANT.budgeted`: 6 frames with up to 50 unpainted); it runs with the performance overlay off, whose
  readings start afresh at a resize, a dozen texts each waiting a frame under the measure's slow clock.
- **The frame's render names the panels' parts** (`overFrame.part`, `perf/frameParts.ts`): their sheets followed,
  their texts painted, the texts sent, so a slow frame's trace mark and `lab guidewalk` say which.
- **A text not seen gives its atlas slot back** (`Panel.refreshTree`, `Label.release`): holding every text's slot,
  shown or not, the atlas was full after the bug report opened twice (the engine's fault banner). **A page faded out
  that comes back keeps its texts** (`keepsTexts` in its look: the pause menu's tabs): never painted while faded, a
  tab first shown drew its first frame with its texts unmeasured, wrapped narrow and squeezed, 8 to 15% of its pixels
  apart from the frame after (from play: "when clicking between sections... there is noticeable flicker"; `lab ui
  --states pauseTabSwitch`, read off the engine's canvas the frame it's switched to: `lab.screen` waits for every
  text, so it never sees this). **A panel not shown can keep its pictures painted** (`Panel.paintedUnshown(true)`,
  its subtree with it): it stays `display: none`, with no box and no hit, as every reader of `rect()`, `seen` and
  `drawnAt` expects of a hidden panel, and only its texts and pictures are painted and kept as if it showed, a few a
  frame within the frame's budget. The bottom bar is made ahead and kept so, so showing it paints nothing
  (`docs/agents/ui-bar.md`; faded to opacity 0 with `keepsTexts` instead, its boxes stayed laid out and every
  reader of where it's drawn found a bar that wasn't there). `Panel.waitsPaint` says whether anything seen so in a
  subtree is still to paint (the unseen aren't counted: `subtreeUnpainted` counts them too). It costs the atlas what
  the pictures take, shown or not: keep it for what must show whole in a frame.
- **A painted picture goes across its box as laid out where its rule gives no width** (`paintedBox` in
  `sheetNode.ts`, a button sized by its words): by the rule's width alone, Abandon run's fill as it's held was never
  painted. **A look that runs on the clock says so** (`runsOnTheClock` in `sheetDirty.ts`: the hold's fill, painted
  in steps): a frame between two steps sent nothing and the tree stood at rest where the hold began (from play: "hold
  to Abandon run button does not animate when held"; `lab ui --states pauseAbandon` reads the fill off the screen).
- **A flex box is a column unless a rule says `direction`**: CSS's row's `align-items: flex-start` (its top) is
  `justify: 'start'` here. Written as `alignItems`, a modal typed into on a phone stood against the window's left edge.
- **An absolutely placed box is hit before its in-flow siblings** (`stacked` in `sheetHits.ts`), as CSS paints a
  positioned box over them whatever its place in the markup: tried in markup order alone, the talk's ×, before his
  lines in `#talk` and placed over them, gave its press to them, and a click on it closed nothing (from play on
  #1063's preview; `lab talk`, its canary `HIT_ORDER.positionedOver` false).
- **A lifted box is taken away with the panel it was lifted from** (`anchorsIn`): it stands over the whole screen,
  outside that panel, and a markup written again while a dropdown inside it was open left the menu drawn for good,
  dead to the pointer (the save slots' Account menu at each sync; `lab cloud`'s `link` counts the menus drawn).
- **A lifted box is hit before everything else of its screen** (`lift`, `SheetTree.elementAt`): drawn over the whole
  screen, it was tried among its siblings alone, and a later column's box under it took its press (the bug report's
  picture's tick on a phone).
- **An svg drawn as a picture reaches none of the page's fonts** (`inlineFonts.ts`): `svgArt` inlines each
  `<text>`'s face as `@font-face` and waits while one loads; drawn without, the titles fell back to a serif.
- **The page's elements left on it lie over every screen the kit draws** (the hall's tag): hide them while a kit
  screen or modal shows (`_base.scss`), as main's page covered them; the ghosts and the stick take no pointer there.
- **A wrapped text asks for no width** (above), so in a wrapping row beside boxes it lets them squeeze: keep it whole
  where CSS sizes it to its words (the save slots' state, Privacy), or give the row its items' drawn widths
  (`rowOf` in `cloudSheet.ts`: taffy sizes a wrapping row narrower than its items on one line).
- **An empty field lays out no line**: give it the height its words' line would (`#sd-input`), or it's a strip.
- **Runs**: a `<br>` ends its line (a word of no width, `block`); `anywhere` breaks a long word after its dots and
  signs too (CSS's `overflow-wrap: anywhere`: an email address). `b` isn't bold of itself: its rule says so.
- **A picture of the page's SVG takes its opacity from the page's style** (`svgArt`): a rule's own opacity on top
  squares it (the save slots' gear placeholders were near unseen).
- **A mark can be a bar** (`Mark.bar`: a side's border of another colour, `border-left: 3px solid var(--cc)`), and a
  screen can have a scale of its own (`uiScales.panes`: the save slots' `--z`, the lobby's times 0.8 on an upright
  tablet). A panel's width in its own px is `rect().w / uiScales[panel.scaled]` (`savesGrid.ts`).
- **The lab's node side clicks where the kit draws** (`clickDrawn`, `middleDrawn` in `node/cloudDevice.mjs`):
  Playwright's own click waits on a page element the kit keeps out of sight (`.kit-mirror` takes no pointer).
- **A tree's panels are at the tree's scale, whatever its room's** (`SheetTree.make`): a panel takes its parent's
  scale where none is given, and a bare layer's is the HUD's. The lobby's panels and the hero selection, made in a
  layer, were drawn at the HUD's scale, which is the lobby's everywhere but an upright tablet: there, at about half.
- **An element whose children are boxes is `flex`**: without it its children are runs of its words, and a picture
  or a box in it is lost (the hero selection's arrows, a name's number in its rhombus, Back's key).
- **A control takes the pointer where its rule says `hits`**, or where a box round it does: the hero selection's
  room takes none (its backdrop's beneath), so its link, arrows, names and Back each say so.
- **A control smaller than a finger takes the presses beside it on touch** (`Rule.finger`, `sheetHits.ts`), the nearest
  of those that reach. Nothing is laid out by it, and what else is drawn there keeps its own presses.
- **A picture of the page's SVG loads on the browser's time** (`svgArt`): the trees follow again as it loads, and
  the lab waits for any still loading before picturing the screen (`picturesLoaded`, `lab.screen`): a tree at rest
  never drew the hero's name or the arrows. Each round of `lab.screen` gives pictures 30 seconds of browser time
  to load. On timeout, `stillLoading` names the pending fonts, SVGs and worker jobs so a stuck request can be
  traced to its source (#1268).
- **An element's coming in is its rule's `enters`** (CSS's `animation: name time curve` whose `from` sets an
  opacity or a `translate`: the modals' `pop`, the save slots' `sv-in`, the hero's card's `hs-in`, the loadout's
  book): played as the element takes the rule or shows again, on CSS's curves, the tree following on while it plays
  (`comingIn` in `sheet.ts`). **A spinner turns in painted steps** (`spinTurn` in `motion.ts`, 12 a turn, its key the
  step: the guide's pictures waiting, a folk face's, Continue's key while it's sent), still or slower under reduced
  motion as each stylesheet had it. **The lab runs with reduced motion, so no other check sees an animation**:
  `lab ui --states kitMotion` lets the motion back on and holds the choice's flare and sweep, the save slots' fade
  and a pane's glide to the engine's frame against the same moments stilled (its canary stills the moving side too). A fade is read
  pixel by pixel against its own rest: read as a mean light, a dark screen fading in over a scene as dark (the
  lobby after the hall of heroes) read 1.5 levels. **What the page moves by Web Animations is its rule's
  `animated`** (`element.animate`, which the mirror's `animation: none` doesn't stop: the save slots' panes gliding as
  the cloud moves them, the cloud's mark): while one runs its transform's move and opacity are read off the computed
  style (`animatedNow` in `sheetParts.ts`) and the tree follows on.
- **A dashed border is its look's `dash`** (CSS's `border-style: dashed`, each dash 3 times a thin border's width:
  the empty co-op cards, the guide's empty key chip, the records' new slot, the spellbook): Bulwark lays its dashes
  along each side (`dashed` in `panels.wgsl`). `lab kit` reads a dashed box's top edge about half lit (its canary
  draws it solid). A `ring` stays solid: the own hair's dashed ring and the stash's dashed outline as an item's
  dragged over it are drawn solid.
- **A border on some sides alone is its box's `border` as four widths** (`[0, 0, 1, 0]`: a row's rule under it, a
  tab's sides and top), one colour for them all. Of a pixel an edge crosses, the fill covers what the box inside its
  border covers and the border what is left of the box's own cover (`panels.wgsl`). The two were multiplied till
  #1298: on a side with no border, where the two edges are one, a pixel crossed half way got a quarter of the
  border's colour, a hairline up every side that had none wherever the edge fell between two pixels (most HUD
  scales: every row of the co-op room and of the party's scores), and a quarter of the fill where it should get
  half, so every fill's edge was a little thin. `lab kit` holds both on a box stood half a pixel off (`--canary
  rule`).
- **Marks can be the rule's to work out** (`marks: (element) => [...]`: a cold hero's bar, filled to his share) and a
  bar a height (a tab's line along its top, the panel's corner brackets in the hero's colour); a painted picture can
  be painted small and stretched (`Painted.size`: the hero selection's shade over the whole screen, 1/8 its size).
- **A canary planted on an element the kit draws goes through the kit** (`tools/lab/page/kitPlant.ts`, `plantLayout`):
  the kit reads no inline style and no stylesheet of the lab's, so the talk's card made twice the window's height and
  its Leave stood off the window went unseen; it lays the plant on the panel drawn for the element (`drawnFor`).
- **A list scrolled to its end by the page is held there by the kit** (`scrollToEnd` in `drawn.ts`): the page's
  `scrollTop` reached the panel a frame before its new lines were laid out, and the talk's newest line stood below
  its edge.
- **A world's pick by the canvas asks `overPanels` first** (`bindPointer` in `game/village.ts`, the floor's names,
  the keeper's mugs): a button the page drew took the press, but a drawn one leaves its target the canvas, and the
  ale's Put down over Bertram opened his talk as it put the mug down (`lab tavern --parts touch`). A page's element
  the screens are drawn over (`seeThrough`: the touch stick's pad) is the canvas's to the lab's `elementUnder` too.
- **A forwarded drag off all panels over the canvas targets the canvas itself** (`moveDrag` in `forward.ts`):
  falling back to `document.body` broke dragging stash and worn items out onto the floor, because `menus.ts` only
  accepts floor `dragover`/`drop` events targeting `G.renderer.domElement` (checked by `lab village --only
  itemsDroppedToFloor`). Refresh the drag target on `pointerup` before dropping, suppress the trailing canvas click
  and refresh hover, and cancel without dropping on `pointercancel`.
- **The tooltip pinned on touch takes the pointer over a drawn modal** (`_base.scss`): a ghost under a modal takes
  none, and the trade's Offer in a pinned tooltip's foot, drawn over the window, took no tap.
- **A page's grid of areas is wrapped in the markup** (Odo's columns: `.mc-left`, `.mc-right`, `display: contents`
  on the page, whose grid takes their children as its own) and laid out as flex here.
- **A length in `vh` inside a zoomed box is the window's share in the box's own px** (Odo's stash, `40vh`): divided
  by the scale as a share of the window is elsewhere, it stood two rows short of main's.
- **A list the page scrolls to its top or end is scrolled where the kit draws it** (`scrollToTop`, `scrollToEnd`
  in `drawn.ts`): Odo's stash after Auto-fill stood scrolled past its new end, empty. The lab's `clickOn` scrolls
  where the kit draws (`revealOf`): the page's `scrollIntoView` moved nothing, and a piece below the fold lay off
  the screen.
- **What the page moves by a transform the kit reads off its style** (the map's panels' `translate` and `scaleX`,
  the hero's arrow's `rotate`, painted in steps of 3°) and its names' boxes off the page's own layout, laid out by
  `layNames` as before. A large picture is the atlas's too (the map's four panels, each its canvas): its edge blends
  with the atlas's empty pixels, so a panel's picture bleeds a pixel of its own edge past its box.
- **A canary of a style the game writes each frame refuses the write** (`uiVillageMap.ts`): a lab step runs the
  game's frame and the kit's in one task, and an observer that took the write away never ran between them.
- **A line of runs is one panel and one picture** (`RunLine`, `runLayout.ts`): its words broken at its width as CSS
  breaks a paragraph, each in its run's style, drawn as one label. A panel a word, a guide's hero page was 2,000
  panels and labels, its first frame 300 to 500 ms. The line asks its one line's width (CSS's max-content) and holds
  its widest word (min-content); the sheet gives the text's own box `maxWidth: '100%'` and its line's least width
  plus its padding and border (`acrossOf` in `sheet.ts`), or a column centring it never narrowed it (the talk's
  name plate) and a row never shrank it (a guide entry's words), and a tab shrank into its padding. A line is as tall
  as its line height, never its font's box (the name plate's two lines stood 4 px apart too far).
- **A line's words give its box their least width as they're said** (`fitSaid` in `sheetFlow.ts`): taken from the line
  as last said, a card's words first shown gave none, the row held them on one line, and the buttons beside them stood
  past the card's edge till it was shown again (the lobby's save card). `lab kit` (`--canary row`).
- **Margins collapse where a rule says `blocks`** (`sheetFlow.ts`, `marginCollapse.ts`, unit tests in
  `tools/lab/test`): the kit lays a block out as a flex column, whose margins add, and a guide page of paragraphs
  stood a sixth taller than main's. Inside such a panel each element's CSS display is read once off the page
  (`getComputedStyle`), siblings stand the larger margin apart and a first or last child's goes through a block
  nothing keeps it in. Its collapsed margins are given before the frame's style is sent, so a frame that changes
  nothing sends nothing. Only the guide's page asks for it: the other screens were ported with their margins as
  their flex layout adds them.
- **A long page is made in steps where its rule says `inSteps`** (`FIRST_A_FRAME` in `sheet.ts`, at least 8
  elements a frame and on until 1.5 ms are spent, `STEPS_MS`, 50 at most, its top first, beginning the frame after
  the panel's own first; under a harness's still clock, 50): only where what's above doesn't move as it fills. 50 a
  frame were 8 ms of each frame the guide's hero page was made in. Over every scrolling panel, the pause menu,
  centred on its contents, moved for three frames as it filled. **At most 90 texts are painted a frame** (`PAINTS_A_FRAME` in `kitCounts.ts`), and none past 1.5 ms of it once 8 are (`PAINTS` in `kitCounts.ts`, `--tune kitPaints.ms,least`; on the page's clock, so a harness's still clock leaves the count alone), the rest the frames after: 90 were 7 to 18 ms of a guide page's first frame, and the lent laptop's `lab guidewalk` went from 4 of 36 pages over a 144th of a second to 2 or 3. Tried and out, the lent laptop's walk, exclusive, two rounds each against 2 and 2: held only inside a panel made in steps (4 and 5), inside a scrolling panel (5 and 3), in a sheet with a page made in steps (5 and 5), after 30 texts in place of 8 (5 and 4: a foe list's first frame is some 30 texts, 5 ms), and from the kit's frame's start in place of the paints' (3, 3 and 4 of 36 at 3, 4 and 5 ms): the guide's first frames paint what any of them leaves out. A text that found no slot of a full atlas as it was painted counts as waiting (`paintMissed`, `Label.refused`), so the lab reads its page made only once it's drawn; counted for every paint that didn't take (a text with nothing to paint yet too), it held `lab ui --states coopSwitch` a frame. Run after `guideSwitch`, `coopSwitch` still reads 4 frames: the guide leaves the atlas full and a Create room text is drawn blank a frame till the next frame's repack, which the lab didn't see before; alone it passes; the lab waits for both before it reads a screen (`lab.madeWhole`, `stillMaking` in `drawn.ts`): read
  mid-build, the pause menu's buttons stood 26 px off where they're drawn.
- **A sheet's rules are found by an index** (`ruleIndex.ts`): by the last part of each selector (its id, a class,
  its tag), so an element is tested against the rules that could match it alone, non-positional rule lists are
  shared across elements with the same ancestor+own key, and `ancestorClasses` filters non-ancestor classes out of the
  key passed to children (`ownKey`); the same rules as testing every one over 13,216 elements. `sheetDirty.ts`
  deduplicates mutation targets per batch and walks up `treeByEl` in O(depth), `panelCompare.ts` compares fields
  structurally without `JSON.stringify`, hidden `lift: true` nodes skip `round.panel.rect()` so they stay settled,
  settled nodes with class-only mutations take a marks-only fast path (`onlyMarksDiffer`) skipping `gather` and child
  traversal, `panel.ts` skips unchanged/hidden/textless subtrees in `releaseTree` and `refreshTree` (gating `uiLayout`
  and `scrolledOut` on `layoutGen`, not pure look changes), and `labelPool.ts` shares and LRU-caches atlas slots for
  shared pictures (`picture(..., true)`), short single-line strings, and short `sayRuns` (drained before repacks via
  `onAtlasDrain`). A box read while a tree follows its page is as last laid out (`holdLayout` in `engine/ui.ts`):
  each read after a change laid the whole tree out again, 143 ms of a guide page's first frame. So are the bottom bar's
  room and row reads (`bottomBar.ts`), the minimap's box as it follows the camera (`minimapColumn.ts`), and the
  scrolled panels' views each frame (`scrolledOut.ts`): read fresh, each laid out every panel there was in a fight,
  234 ms of wave 36's profiled run for the minimap alone, 80 now. The one layout a frame left is `wrapAgain`'s, which
  needs the frame's widths.
- **A page's box not laid out yet is asked for again** (`readUnlaid`, `takeUnlaid` in `sheetDirty.ts`): a width
  read off a box the engine hasn't laid out is 0, and the tree follows again the next frame (the guide's tiles stood
  0 px wide after a page opened).
- **An SVG's paint is written on its clone, each element's as computed, but a gradient's** (`paintOn` in
  `svgArt.ts`): computed, `url(#id)` names the page's whole address, which an image drawn alone can't reach, and the
  pause menu's title lost its steel, its glow drawn alone.
- **A rule's match is cached by its element's key and its parents'** (`rulesOf` in `sheet.ts`): a `:has()` on
  what's inside a kept element (`.modal-box:has(.coop-pages)`) keeps the answer it first had, and Play together's
  box filled the window in a room. Ask such a question in a box function (`box: (element) => ...`, a
  `querySelector` inside), which runs each frame. **The later rule wins, never the more specific**: order a port's
  rules as CSS's specificity orders them (the room's code in its head stood at the plain code's size).
- **A word box holds its widest word** (`sayWords`: `minWidth` its line's least, `maxWidth: '100%'`): beside a link
  in a wrapping row, an intro's words ran past their column. A line of a lone `&nbsp;` trims to nothing and lays out
  no height: give it its line's (`.coop-friend-note`), or what's under it moves as it fills.
- **A lab canary plants rules in a sheet's tree** (`SheetTree.plant(rules)`, which returns the call that takes them
  out; every element matched afresh): Play together's are `plantInCoop` (`ui/coopSheet.ts`, found by the lab by its
  path, `tools/lab/page/coopPlant.ts`).
- **Check a panel against main's page with `npm run lab -- ui --states <state> --ab`**: its box's lines and its
  pictures beside main's (`ui --states target`: the frame's box 384x52 at 113 on both, its name and line read off
  the engine's frame where the tree has it, off `#target` on main's).

## Notes by module

- `formControls.ts`: an input with `data-pulse-on-check` lights up once as it becomes checked. Follow
  controls even on frames that visit only unsettled branches. The server checkbox stayed visually empty
  while the room page animated, although the footer already said 64. `lab ui --states coopLarge` checks
  the drawn tick grows and settles, then repeats under reduced motion and checks it stays still.
- `panel.ts`: a layout a panel misses while it isn't seen is kept for the frame it's seen again (`wrapMissed`):
  `refreshTree` skips an unseen panel, and a line said into the shut chat's log, faded to nothing, was laid at its
  one-line width with the wrap skipped, then drawn squeezed into its box for good, as no layout came after (from
  play: "you didn't fix the unreadable message"). `lab invite` lets the chat go quiet first and holds every line's
  laid width to its box (`chatLinesLaid` in `ui/chatPanels.ts`).
- `panel.ts`: new words said on a line that stood as wide as its words are laid at their own one line's width at once
  (`keptWidth`, `RUNS_FIT`). Laid at the last words' width till the frame's panels were brought up to date, longer
  ones stood two lines tall for whatever read the page earlier in the frame (`onFrame`): "Latest version" turned
  "Checking for updates…" as the pause menu opened, What's new over it read its list 15 px shorter and worked out its
  columns twice. A wrong size within a frame shows only to what follows the layout there, never in the picture, so
  `lab kit --canary said` reads it from an `onFrame` of its own.
- `panel.ts`: a text taller than the atlas's tallest slot is painted at fewer pixels and drawn a little soft
  (`paintable`): it got no slot, and the guide's tip on Odo's curios, one paragraph of 7,300 characters, was a blank
  page on live. Break such a text into paragraphs: every state of `lab ui` lists them, and any drawn blank
  (`textsSoftened`, `tools/lab/page/textsWhole.ts`).
- `panel.ts`: what stands at opacity 0 waits while the window's size moves (`heldWhileMoving`: the closed pause
  menu, laid out unseen) and is woken as the size stands (`sizeStood`). Let go at the size it began, a drag changed
  nothing as it stood, and the 43 lines of What's new that had given their slots back on the way were never painted
  again (`lab resize --drag` counts them, unseen as they are; `--hud` only what a frame draws). Whether it moves is
  asked once a frame (`movingNow`): asked at each use, one frame held the lines, then went to paint them.
- `press.ts` returns the nearest ancestor from `drawnFor` while a child has no panel yet. A layout that
  needs the child's own dimensions checks `drawsItself` first. In WWDY-XY97's replay, looking for every
  missing date among thousands of stand-ins cost several ms per village frame.
- `scrolledOut.ts`: on glides compare only moved and enclosing clips. Release outgoing labels before waking arrivals (`lab bagopen --scroll`). Recheck all on layout changes.
- `scrolledOut.ts`: what lies far past a list's box holds no slot of the atlas, whether the list scrolls down or
  across, and while its screen is closed but kept painted. A list that scrolls only once its tab is shown says so
  (`cutsTexts` in its look). Asked only of the lists seen that scroll down, What's new held all of its 233 lines,
  one more a PR, 45% of a phone's atlas with the pause menu closed, and a dialog's words over it went blank (`lab
  decor`). A quarter of a view is kept up and down, a whole one across, as far as a turn of the pager goes: `lab ui
  --states pauseNews` holds no line further out painted, and none in view blank in any frame of a glide. Such a text
  is still broken at its width (`wrapFar` in `panel.ts`): its height places what stands in view.
- `sheet.ts` builds a closed menu once (`making`, `lab kit`). Resume at `paceRound` and retry passed rows only
  on new changes. Otherwise the pause menu repeats forever (`lab bagopen`). See `menus.ts` `writePauseAhead`.
- `sheet.ts` exposes `unfinishedLayout` so What's new waits for complete rows. Partial rows changed the breaks
  15 times after choosing a hero (`lab heropick --startup`). The closed pause menu's first pass changes only
  `inSteps`. Wake just the root to avoid revisiting settled controls and dates in the village. Check with
  `lab heropick --returning` and `lab ui --states pauseNews`.
- `sheet.ts`: when a container becomes a line, `sayText` must retire its old children. It skips `followKids`
  entirely. The DEV button kept drawing the flicker test's three removed labels in every later screenshot.
  `lab ui --states coopCreate,coopAiHeroes` checks the removed elements have no drawn box after the rewrite.
- `sheet.ts` drops rewrite holds in `prepareHidden`. Holding the closed pause menu bypassed its budget for
  a 67.8 ms pass after choosing a hero. `lab behind` checks for a hold there.
- `sheetAdopt.ts`: elements written again as they were take the old ones' nodes, their panels drawn on (from
  play, Play together: "bug when creating the room, it flickers a few times", "also when restoring the tab, it
  flickers too"; then "we should have guardrails to prevent this issue by design"). Screens render by writing
  their markup afresh, and their timers and events render them again with nothing new; each write was new
  elements, every panel made again and drawn a frame or more late. A tree's children are taken whole or not at
  all: each the same element, or one written the same (`outerHTML`) where the old was taken off the page, nothing
  bound to its old element (a field or a control holds its input) and a box for each child it made. Anything else
  is made afresh as before, held while it gets ready (`sheetHold.ts`: the hold can't keep a scrolled panel's).
  `lab ui` holds every state to it (`tools/lab/page/uiStill.ts`: standing still, the tab looked at again, a part
  written again the same, each counting the panels taken away); `KIT_ADOPT` off is its canary.
- `sheetBody.ts` omits `in-hall` from mutation, ancestry and accent keys. HUD, touch and rotate observe it separately.
- `sheetHold.ts`: a rewrite is held till its words are painted and its painted pictures made (`awaitedBoxes` in
  `sheetNode.ts`: a bevel, an arrow or a picture sized by its box is made only the follow after the box is laid
  out). Waiting for the words alone, Play together's tabs showed a frame of words with no buttons' bevels, no
  dropdown arrows and no campfire (`lab ui --states coopSwitch`: 2.41% of the frame apart, on main too; 0.00% now,
  each tab still shown in 2 frames). The boxes round what's held (the box whose children it holds and each out to
  the tree's root) stand at their drawn size till it lets go (`holdSizes`): sized by their contents, they took the
  new page's size at once, and opening a room in Play together drew the room's page in a box the size of Create
  room's, its foot half way up it (from play: "switching screens seems to flicker with layout shift for previous
  screen"; `lab ui --states coopOpenRoom`, 13.6% of the frame, 0.38% now). Run after `attrsHealed`, the wait for
  pictures put a repack on a frame that shows, and `guideSwitch` drew the gold edge blank a frame (2.16%), as a repack
  dropped every label painted before a font loaded (`REPACK_STALE`, `overlay/AGENTS.md`; 0.04% now).
