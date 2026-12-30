# `ui`

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes) for its size.

`npm run lab -- ui --redraw` opens the states in normal order and counts twelve frames each, after four
settling frames. It omits pictures and state-specific actions and checks. Look for sheets followed, panels
removed, visibility traversals, changes sent and pictures painted relative to the size of the UI. Layout writes
are grouped by positioning and the fields that changed. When only the chess slider reflection moves, the
sample flags more label visits than there are panels on the screen. Animation,
progress and live game data can legitimately change each frame. Use `--states` to isolate a case and run
the normal UI check for appearance. With `--canary` a forced full sheet pass must be counted.

A state is a module of its own, `page/uiStates/<state>.ts` (`page/AGENTS.md`): adding one touches no shared list, its
`order` line placing it in the run and in `--states`.

`npm run lab -- ui --states help,heroes --resize 1920x1080@1,1180x820@1,628x545@1.25` boots one page.
The lab opens, checks and closes Help at each size, then does the same for the hall. Each picture and problem
names its size. Pick states that can be used again in the same game. A choice like playing a different save
slot carries over. Use `--screens` for a comparison with a fresh page per side.

It runs as the warrior unless `--class` says otherwise (`attrsLive` and `bagBar` need him): by the hero last used, as
the other commands default, a whole run stopped at `attrsLive` or passed as whoever ran before it. The contributors'
pictures are the lab's, a flat colour a login (`node/avatars.mjs`), never GitHub's: fetched, they changed with each
contributor's picture, and on the lent laptops, whose jobs reach only the hosts their owner lists, each refused one
was an error in the page. `contributors` and `contributorsTouch` hold every face pictured, their canary one that
can't be read.

`pauseAdvancedGraphics` and `pauseAdvancedGraphicsTouch` open the Settings disclosure with mouse and touch input.
They check the selected buttons and the typed cookie values for all six choices, then switch presets and restore
Auto. Bloom, lamp shadows and particle output are checked in the running game. The canary plants the wrong selected
Bloom button.

Production, every state (#595): no state may reach production's host (`node/production.mjs`: the saves service, the
co-op relay, the traces service). Each state's report ends with what it asked there, refused by the lab's guard (`asked
of production: nothing`), and each ask is a problem of that state's; asks made as the page booted are the boot's. The
save slots screen (`saves`) asks the saves service for its health as it opens, answered by the lab in production's
place (no Google sign-in): asked of production itself, it was refused a page on localhost (CORS) and failed the whole
run. `--canary` lifts that answer for the run, so the save slots ask production's host again, which must be caught at
`saves` (refused, so nothing reaches it; a run without `saves` says the canary wasn't judged).

A state's limit, every state (#386): each state's work on the page may take 4 minutes, and one run only by name (its
`whenNamed`: the films) 12 (`LAB_UI_STATE_TIMEOUT_MS` sets another, never past every command's 20, `LAB_COMMAND_TIMEOUT_MS`: `commandLimitOf` in `node/side.mjs`). A state past
it fails naming itself and the last step its page said it started, with how long before (`stepSaid` in `page/ui.ts`:
loading its steps, setting the run up, opening, making the kit whole, picturing, timing its cost, checking, taking its
pictures, reading its cursors, paints and digits, closing, giving the mouse back; `lab check`'s progress lines show the
same as it runs), and its page is closed, so the server goes on to the next command. A state takes about 50 s alone with
its page's boot. With only every command's limit, every state on a phone's screen (`--screen 832x384@2.8125`) never
finished in 8 to 14 minutes and held the lab's server, and the nine states
`help,saves,coop,coopRename,coopTouch,sheetTouch,pause,pauseSettings,summary` there hung within 5 minutes, with or
without #385's modal rule and with the GPU free, though each passed alone, as did the pairs tried (`help,saves`,
`coopTouch,sheetTouch`, `coopTouch,pause`), and every state at 1920x1080 passed. Which state and step holds isn't known
yet: the nine run again now fail at the one that holds, naming its step; then the first five and the last four apart,
and `--ab` for whether main holds there too.

`behindProps`: the dummies' labels behind a prop (#288: they showed through an obelisk). A column is planted half way
along the line from the camera to each label (an obstacle, `G.arena.obstacles`, for a frame): every label must hide,
and every one show again with the columns gone. `--canary` plants each column 3 m beside its line, where at least one
label shows through, which must be caught.

`summaryGroups` (`uiStates/summaryGroups.ts`; from the owner: "if we have too many items lets summarize into groups like 10x legendary, 5x epics.... and tooltips on each that shows details, list of items contained in it"): a bank of 120 items rolled at wave 47, shown as a chip a rarity, the best first, each saying its count ("67 × Rare"); the best group's card opened by the mouse and the largest's by a tap, each naming its group, its items (10 at most) and the rest counted, inside the window. Opened alone, cards of one item passed while the largest ran past a phone's screen held sideways. Its canary lists the bank item by item (`groupPlant.off`). `summarySkip`'s 90 items are groups now too: its canary reads 5 chips still opening.
`summaryItems` (`uiStates/summaryItems.ts`) banks 20 items, the last haul shown individually. It scrolls to the final reward and checks that Return stays in place and clear of the list. The canary removes one reward.
`summarySkip` (`uiStates/summarySkip.ts`, #734): a bank of 90 items, its reveal ending within 3.8 s whatever the bag holds (the last chip's delay: 3.76 s, 19.9 s at a fixed 0.22 s a chip), and a click on the summary's title as they open opening every chip still to open (none left running; its canary leaves the click out, 90 still opening). Reduced motion is let go for it: the reveal is its motion.
`summaryLong` (`uiStates/summaryLong.ts`; from play, wave 47 banked with some 120 items: "Issue, gear does not load, loads eventually when you wait for a bit though"): a bank of 120 items rolled at wave 47, the summary left alone with nothing pressed for 6 s of the page's clock, its chips read off the panels the engine draws each frame (`drawnFor`, their opacity): the first drawn within 0.8 s of Bank and the last within 4.3 s (0.55 and 4.02 s). On main none was drawn in the 6 s: the kit's tree rested once the box's fade ended, and a chip waiting on the clock never opened till something woke it (a mouse moved over it). `summary` and `summarySkip` finish or click the reveal, so neither saw it. Return to the Sanctuary must be drawn inside the window, the list scrolling inside the box: on main the whole box scrolled, the button at 1955 px of a 1080 px window (from the owner: "where is continue button ?"). Its canary leaves the tree at rest, none drawn, and the box scrolling whole (`summaryPlant` in `src/ui/summaryPanel.ts`).
`floorDespawn` (`uiStates/floorDespawn.ts`, #736): an item thrown on the lobby's floor, pictured with its name and time left (2:00), then the game's minutes run at 20 frames a second: about 59 s left after one, gone after two (its canary holds the floor's clock, the drop still there).
`waveAfterDuel` (`uiStates/waveAfterDuel.ts`, #855: "players sometimes see the wrong wave number (often wave 1)"): the run's wave set to 7, the badge written over with "1" as a duel writes its round there (`ui/duelHud.ts`), and two frames later it must show 7 again (main's HUD skipped the write, as what it last wrote was 7, and showed 1). Its canary writes the round over it again after those frames.

`skillBar` (`page/uiStates/skillBar.ts`): the run's bottom bar in close-up, for judging its look (the skill bar redesign: its orbs, housings, frame and bevels, which the whole screen's picture shrinks): the band along the screen's foot whole, then its left end, middle and right end at twice their pixels. Pictures alone, no checks: its fit is `run`'s, `status`'s and `bagBar`'s.

`barsBusy`, `barsBusyTouch`: the run's bottom bar as a fight leaves it (`page/uiBars.ts`): the health at a quarter
and pulsing low, the energy short of every skill, a skill cooling down, the warrior's Frenzy part lit where his bar
has it. Its lines are the page's (each fill's share, the countdown, the slots short of energy) and compare with
main's; where the engine draws the bar (`src/ui/bottomBar.ts`), each fill as drawn is held to the page's share.
`--canary` writes a share the drawn bar hasn't followed, which must be found.

`barsFull` (`page/uiBarsFull.ts`): the bottom bar's readings with the hero full on maxima that aren't whole (Health
5739.4, energy 99.6, `src/ui/barReading.ts`): each must say its most, never more. From play, "5740 / 5739": the
health rounded its value up and its most to the nearest, and the energy rounded down, reading 99 / 100 full.
`--canary` writes the health's reading the old way, which must be found.

`guideHeroes` (`page/uiGuideHeroes.ts`): every hero's page of the guide in every one of his ways to fight, each
opened and chosen in turn. Every part of the page is sized by hand, so each is read where the kit draws it and held
inside the part it stands in (a name in its tile, a line in its strip), the eight tiles held to one size, and the hero
must be drawn. Each hero is pictured in his first way, and a skill, a combo and How to play each on the card once.
`--canary` moves a skill's name out of its tile. Two screens a run: `--screens 1920x1080@1,844x390@3`.

`invite`, `inviteTouch`, `inviteRun`, `inviteRunTouch` (`page/uiInvite.ts`; from Kenneth: a toast sliding down from the top when someone invites you to their party, who invited you, Accept and Decline by a key or a tap, fading after a while, never over the run's HUD): a friend's invite handed to the toast as the saves service hands one (`showInvite`), over the village and over a run, by the mouse and by touch; in a run with two partners' frames shown, and kept clear of the band a boss's frame under the aim takes (the engine's, `targetFrame.ts`, read where it stands; what's beside it read where the engine draws it, the minimap's column, the wave's badge). The toast must be slid in, inside the window, naming who invites, each button on one line, a finger's 44 css px on touch, its keys (Y, N) said with a mouse alone, and over none of the village's name, the room's badge (shown as a room's), the wave's badge, the foe's frame, the partners' frames, the minimap, the watching bar, the bars, the buffs or the touch buttons; hidden under the pause menu and back after it; then N declines it (gone, no join kept), Y in a run says the join waits for the run's end (the run kept, the room kept to join), and left alone on touch it's there just before its 20 s and faded after. `--canary` moves it up to the screen's top, onto the wave's badge in a run and the village's name in the village, which must be found. `lab friends` plays a real invite through to Y. `online`, `onlineTouch`, `onlineRun`, `onlineRunTouch`: a friend come online in the same toast's smaller look (`showOnline`; from Kenneth, "notification in game if a friend is online, and option to invite"), held to the same, its buttons Invite and Not now: N lets it go, Y in a solo run keeps the invite for the run's end, and left alone on touch it fades after its 8 s; the same canaries.

`pauseVillage`, `pauseParty` (`page/uiPauseFullest.ts`): the pause menu with every row it may have, its Controls, Settings, Performance and Guide tabs each read for a scroll. The other pause states open it in a run played alone, where it's at its emptiest: in the village it offers Install and the time of day, and a party's has a note over its tabs. Fitted alone, the tabs scrolled in both (`docs/agents/ui-menus.md`). `--canary` is `pause`'s, a row too tall.

`popups`, `popupsTouch` (`page/uiPopups.ts`): every small card that pops up over the game shown in turn with its longest usual words and pictured alone (from Kenneth: "This UI needs to look better, for all the pop ups"): each inside the window, its badge and buttons inside it and apart, a finger's height on touch.

`sitHint`: the hint to sit, E Sit (`src/ui/sitHint.ts`; from play: "when pointing at object to sit on, we need to display a hint like E Sit"). The mouse is put on the lobby's seat nearest the hero that shows on the screen: the seat outlined at once, the prompt (the village's objects' own, drawn over the world) shown and within the window; then on the floor beside him, and the prompt gone (`uiSitHint.ts`). Pause and Play together must drop the outline and prompt, block a new selection and restore picking on return. `--canary` makes the shown prompt clear, which must be caught.

`warband`, `warbandTouch`, `warbandAuto` (`page/uiWarband.ts`, `page/uiWarbandAuto.ts`): a Versus ghost's cards,
their list, the edge markers and the light round a card on Autoplay
(`docs/agents/versus.md`).

`status`, `statusTouch`, `statusLobby`, `statusAlt`, `statusGuard` (`page/uiStatus.ts`, `page/uiStatusAlt.ts`, `page/uiStatusGuard.ts`): the HUD's status row over the health bar (`src/ui/statusRow.ts`; from play: "should display current status effects on hero.. and their count, for example how many vines (why they cannot move) etc ... in fights only ofc... above health bar"). In a run three of the Barkhide Hulk's vines are laid across the hero by the game's own `vineAt`, with a ward and the ale on him: the row must show the game's effects and no other, vines first with `Player.vines` (×3) and the time `rootedUntil` leaves, within the window, over none of the bars, the hotbar, the Frenzy's pips or the touch controls, above the health bar on a desktop with no time left under it (the old row's ward timer was), each icon's count within its icon and no count or time left on another icon or a bar (a count's pill over the corner lay on the next icon and the energy bar on a phone), each icon 32 css px at least on touch; the vines' tooltip opened by the mouse moved over it (a finger's tap on touch) must name them, and its words each skill on the hero's bar that frees him (a dash, a shot that cuts a vine) and no shot or arrow where his bar has none (run it with `--class warrior`, `mage` and `ranger`); over 30 frames it may write the page only as often as what it shows changes, and a frame's call is timed by the browser's clock (0.07 ms at the median at most). In the village a vine holds him and the row stays empty. `statusAlt`: over the shoulder, the pointer locked as a player's click takes it, Alt held and the mouse moved onto the vines' icon in hops (`cursor`'s `hopsTo`, `takeLock`): the game's drawn cursor must open the vines' tooltip (pictured). `statusGuard`: his guard broken, the mouse moved onto its icon: the tooltip must name it and speak of raising a shield exactly when he holds one (pictured; run it with `--class warrior` and `mage`), its canary judging the other hero's words. `--canary` writes the row's vine count one short (a row behind the game), judges the vines' words every hero once read ("Any dash tears you free; an arrow cuts a vine", whatever his bar), brings the row up in the village, and holds Ctrl in Alt's place over the shoulder (no tooltip opens), each of which must be found. A canary run reports its plants alone: run it without `--canary` for the row's own verdict.

`statusMany`, `statusManyChat`, `statusManyTouch` (`page/uiStatusMany.ts`, `page/statusRowPlace.ts`): the status row with every effect a hero can have at once (from play: "status effects dont fit on the new skills bar"): three vines, the Rootmother's cage, a stun, a seize, a broken guard, a crowd's drag, a chill, a daze, a ward, Unchained, a heal coming in and the ale, twelve icons in two lines, with the Frenzy's ten pips lit over the keys. Each icon with its time left must stand in the window, on no other icon and on none of the health bar, the energy bar, the hotbar, the Frenzy's pips, the minimap's column, the party's frames and the touch controls; what hinders him stands in the line nearest the bars (a further line stacks away from them); and a desktop's row stands in the window's bottom left corner, two across, left of the bar, where the bar leaves the corner the room (`statusManyChat`: with the co-op chat's lines beside it, none under an icon), else starts over the health's side of the bottom bar as it's drawn, which in a narrow window is its orb alone (`--screen 628x545@1.25`: the row stood 60 css px left of the orb, over nothing). `--canary` stands the row on the bars, stacks its lines the other way and moves it off the bar's end (touch: the first two).

`talk`, `talkTouch` (`page/uiTalk.ts`): Brother Hollis's talk opened as a hero who's fought opens it, his lines shown by Enter (on touch, a tap on them; the tap that put the page in touch mode walked him to the Party Board, whose co-op dialog then opened over the talk: he's stopped where he stands), six replies offered: his portrait's picture made behind the lobby and shown in the oval, the card, his portrait and name and every reply within the window, each reply the element at its middle, on touch each a finger's 32 css px tall at least. `--canary` makes the card twice the window's height, which must be found.

`ui`: the game's UI as the player sees it, in its states (`--states lobby,tooltip,glow,help,guideHeroes,saves,heroes,readying,
readyingHeroes,clicked,views,behindProps,sitHint,floorDespawn,logLobby,perfAsk,pauseLobby,coop,coopRename,bugReport,skillTipsTouch,sheetTouch,litTouch,coopTouch,autoFull,
run,barsBusy,barsFull,waveAfterDuel,scores,perf,perfMini,perfLow,perfGraph,perfParty,decision,perfAskBreak,pause,pauseSettings,pauseAdvancedGraphics,
pauseAdvancedGraphicsTouch,pausePerformance,pauseReport,pauseReportTouch,pausePerformanceTouch,profiling,pauseNews,pauseVolume,pauseTabSwitch,pauseTabKept,pauseAbandon,summary,summarySkip,skillTips,log,logTouch,hudTouch,
decisionTouch,barsBusyTouch,perfAskTouch,buttonsTouch,buttonsRunTouch,bugReportTouch`, every one by default (the bug report's form,
`page/uiBugReport.ts`: `bugReport` opens it from the lobby's pause menu by a click on Report a bug and makes a report
as a player does, `bugReportTouch` opens it over a run by a tap: the form within the window and not scrolling, every
kind and control found at its middle, the picture of the game taken, not blank and under the server's 600 KB, an
empty form's Send refused, a kind pressed the one marked, a key pressed in the field kept from the game, the report
shown whole holding what was typed and where the player was, Send failed once by the server (a 503) said so with the
form kept and Try again offered, Try again sending it to a reports service the command starts for the page's origin
(`node/tracesService.mjs`, `server/traces`'s `/traces/reports`) and the report read back from it with its token, its
kind, text, facts and picture as sent, Done giving the game back, the form empty after a send, what's typed kept
through Esc, Copy report copying it; on touch each kind 36 css px tall, each button 40 and each field's text 16 at
least; the clipboard is stood in for, a new tab caught, and every report's POST must go to the lab's service, or the
page turns it away (never production's); nothing of the page may lie over the form (looked for every 10 css px across it, as it opens,
shown whole and opened again: a notice at the window's top once lay over its title on a phone held sideways, and the controls' own checks,
each at its middle, missed it); `--canary` makes the form's box twice the window's height, which must be found, lays a
panel over the touch state's form, which must be found too, and drops the report's picture on its way to the service,
which the read-back must find; the Play together dialog,
`page/uiCoop.ts`: opened by its button with the co-op server found up (the local link), as a joiner refused for its
name tag sees it, and on touch with its name tag field tapped: the dialog within the window, its name tag field, Open
a room, the room's code and Join each found at its middle; asked to rename, the taken tag marked, named in the
refusal and focused, the room's code kept; on touch, the tap focusing the field; what's typed kept through the
dialog's renders (a tag typed and a code pasted, a colour picked and the dialog rendered with the code focused; the
taken tag retyped and rendered again: #555), and Open a room and Join pressed with the heroes cold each saying it waits,
both choices and the fields waiting, what was typed kept, then the room's view saying it opens or joins, and the
choices back as they were once left or cancelled; `--canary` moves Open a room off the window's foot, which must be found; the
performance report's prompt, `page/uiPerfAsk.ts`: over the lobby, under the choice after a wave and so on touch, inside
the window, each button on one line, a finger's 28 px tall on touch, over none of the choice, the wave's badge, the
bars or the touch HUD's corners; `--canary` moves it down onto the choice, which must be found):
the lobby, an item's tooltip, the stash given 60 items (more than its view shows, on most screens) and a weapon
among them hovered by the mouse, those that fit its slot lit (`page/uiGlow.ts`: a short screen's rail turned to the
gear first; pictured round the stash, its tooltip put away, at 400, 1000 and 1600 ms into the
glow's loops, each held there, so `--ab` pictures the same moment on both sides; every loop a lit item runs must
animate only what the compositor moves, a layer's transform or opacity, and each that animates anything else, read
off its `@keyframes`, is a problem: its shadow, gradient and background animated, a full stash lit dropped the lobby
from 145 frames a second to 44, #267; and each loop on a stash item not hovered is a problem: 30 lit items' 90
loops, composited, still halved the frames while the mouse moved between them; and each part of the hovered item's
glow shown with a mask within another mask round it is a problem: a pass of the compositor's own within another,
drawn again every frame (the arc kept to the border's ring by one, within the stash's fading mask, raised the GPU's
time a frame from 5.4 ms to 6.3 moving between items (the owner's rose from 5 to 14 as the frames fell to 30), where
either mask alone raised it by 0.1 at the most, `npm run stalls -- --scenario sweep --perf`); and the stash's fade, the panel's colour laid over a
row its scroll cuts (its tab page's `::after`, shown by the stash's scroll), read at the stash's top and its end, the
mouse off the stash meanwhile: not shown at the top with a row cut is a problem, and so is shown at the end or over a
stash that fits (a dark band over the bare panel); `--canary` loops a shadow on the hovered item, turns a lit one's
glow not hovered, masks the hovered item's steady glow within a mask on the stash and holds the fade shown, each of
which must be found),
How to play, the save slots, the hero selection screen over the hall of heroes (`page/uiHeroes.ts`: opened by the
lobby's Change hero clicked with the mouse and pictured once the camera has come to the hero and his showcase is over:
the screen and the hall up, the hero in focus the lobby's own, his card alone shown, the hero in the room the panel
leaves (his middle clear of the panel, the arrows and the heroes' names, his feet clear of the panel, head to feet
within the window, 40% of its height at the least), the screen's parts within the window and none over another, the choice within reach and its
words within its padding (on a phone the buttons' own 24 px ran past it), the choice standing on the hero in focus
and shown as the mouse comes over him, hidden once it leaves him (always shown on a screen with no hover), the label on him and on the hero beside him
under the mouse in that hero's colour (his class's accent, as his name below; each pictured,
`heroes-the-label-on-the-<class>.png`), the hero
beside him clicked and in focus, the save slot under the title clicked (the save slots over the screen, Esc taking
them alone away), each hero's name clicked in turn with the card's parts kept in their places in the
panel (the ranger's tagline on two lines put his traits 30 px lower) and held still by the card's entrance (motion
on, its animations held at their start and end: it slid up 10 px, which read as the panel shifting "like its
adjusting font"), the panel's tabs (`page/uiHeroPages.ts`: each clicked showing its page alone, the equipment
the hero in focus's, slot by slot, and his stash's count, an item's card over it on hover or a tap, nothing draggable
and a click on his items changing nothing, the attributes his, the page chosen still shown as the screen opens again),
a finger dragged across the scene 1.6 heroes' spacing (short of the room), once the camera rests
on the hero, with the camera following it and the hero it carried the row to in focus as it lifts, save slot 2
played from the screen (the screen still up on slot 2's heroes, the lobby's new hero hidden), Esc back to the lobby
with its hero; `--canary` lays Back over the heroes' names, pushes a card's traits down, puts the choice in the
window's corner and in the old gold, puts a glow by the hidden lobby hero's hand, makes one of the focused hero's items draggable and
lets a click through the save slot, which must all be found), the fight's
loading bar over the lobby as a press waiting for the fight's programs
shows it (`ui/readying.ts`, 40% along: within the window, its label on one line, its fill as far as painted;
`--canary` gives the label a letter's width, whose wrap must be found), Change hero clicked with the mouse while
the heroes' programs are kept cold (`game/warm.ts` `chill`), its bar saying it readies the heroes and every label the
bar can show (`readyingLabels`) on one line on this screen (`--canary` puts back the page's own "Readying the fight",
which a class pick once said, and it must be found; a tree from before it can't keep them cold, and says so), the
crypt's portal card (the hero put at its stand and the portal used) left by its Leave clicked with the mouse and a
key pressed after it as the browser gets them, the hero put back after (where the
focus went and whether the browser shows its ring: a problem when the button kept it), the lobby's camera switched with V through every
view and back, each glide played and drawn (every frame, each label over the dummies against where its anchor shows
by the camera as the frame draws it: off by more than a pixel is a problem; placed with the camera's turn of the
frame before, they were up to 1442 px off as a glide set off), the battle log over the lobby with a training dummy
struck (clear of its panels: it first lay over the hero panel, as the performance stats did), each skill's tooltip
in the lobby opened by a finger's tap (the class card's and the skill book's, the book opened by taps: a short
screen's rail turned to the skills, the book's toggle; each tooltip pinned and within the window, the tallest
pictured; the mouse then puts the page back in mouse mode), a stash item's sheet opened by a finger's tap
(`page/uiSheet.ts`: a magic shield beside the common one worn, each card with the block's long note, as on the
owner's phone held sideways, where the sheet scrolled its buttons below the screen with the cards: each button within
the window and within the sheet as it shows, 28 px tall at least, and again with a block three windows tall planted
at the cards' end, their text scrolling and the buttons staying; `--canary` keeps the long cards from scrolling, which
must be found), a worn weapon pressed long by a finger (0.7 s) with the stash holding weapons and other items: every
weapon lit 1.2 s after the finger lifted (it went out with it), still lit after a lit one's sheet is opened by a tap
and closed, put out by a tap on an empty stash cell, then a stash weapon pressed long, lighting them again; neither
long press may open a card, its sheet or the tap's tooltip (the browser clicks after one, and a stash item's sheet
opened with the light; the moment after the stash weapon's is pictured, card and all), then a slow page's presses: a
120 ms tap whose lift is heard 500 ms after it began opens the sheet and leaves nothing lit, and a 350 ms press heard as
late lights the weapons and opens nothing;
`--canary` puts the light out and opens the sheet as the finger lifts, and stamps the late tap's lift as it was heard,
which must all be found), the run's HUD with a hurt foe's
bar and damage numbers over it, the scores (`scores` alone, `scoresParty` a party of four planted, `scoresTouch` pinned by
its button: `page/uiScores.ts`, the board inside the window, each row and cell in its place, no line squeezed; `--canary`
puts the board a window's height down and lets the scores go), each screen of `src/ui/screens` that had no state
(`artifact`, `curios`, `curioSpot`, `decor`, `drink`, `inProgress`, `merchant`, `trade`: `page/uiScreens.ts`, each shown,
inside the window, its controls drawn where they're pressed; `--canary` puts its box a window's height down), the performance overlay, the choice after a wave (each button's label on one line, `page/uiDecision.ts`:
narrowed on a short screen, the mouse's labels, their keys beside them, wrapped onto two; `--canary` makes it too
narrow for them, which must be found; put away at once as it closes: folded back into the badge on the browser's own
timers, it was still half shown in the next state's picture), the pause menu on its Controls tab (`pause`; its keyboard and How to play's (`help`) each lit key ending before the diagram's faded edge, `page/uiKeyboard.ts`, #741: from review, on a 1920 screen P lay under it; `--canary` fits the keyboard to its rows, as it was; How to play's rules a column at least 240 px wide and whole within its box, `page/uiHelpText.ts`: on an upright tablet, 820x1180, they were a sliver a letter or two wide cut by the box's edge, and `--canary` squeezes them to 40 px) and its Settings tab (`pauseSettings`, with no time of day in a run's; `pauseLobby` the village's, `page/uiTabFilled.ts`: its Performance tab opened with Settings never opened shows the hour, its slider and the network's box as the game has them; `page/uiHour.ts`: its time of day shown within the window, the slider moved to 21:30 holding the hour and saying so, and its first step, Auto, giving the clock back; `--canary` leaves the hour held at Auto, which must be found) and its Performance tab with a profile listed and its Send button (`pausePerformance`), its What's new tab (`pauseNews`, `page/uiStates/pauseNews.ts`: every line of `src/data/whatsNew.ts` written under its day, its list inside the pages' cell, the tab's badge gone and every line kept as seen once it's open, opened as a player back after four changes so the lines seen before are quiet and the four new ones lit, their days saying New; `--canary` leaves the badge shown and marks no line new, each of which must be found), the profiler at work (`profiling`: every panel hidden, its pane at the top inside the window with Cancel in it; its canary leaves the pause menu shown), each fitting the window without scrolling, the box inside
the window, Resume, Abandon, the title and the tabs inside the box (`page/uiPause.ts`: the controls and the settings side by side scrolled on a phone held sideways;
`--canary` makes a row of the tab shown twice the window's height, which must make it scroll at any zoom: 600 css px went unseen at 1024x700 and on a tablet, #468), the performance overlay's sizes
(`perfMini`, `page/uiPerfSize.ts`: the overlay shown whole, then Mini pressed in the pause menu's Performance stats
with the mouse: the frame rate and its graph alone showing, drawn, within the window, in a third of Full's room at
the most, the press kept in `last-stand-perf-hud` and its button lit; then Full and Off pressed likewise, and the
cookie of the builds before Mini, `1`, read as Full; `--canary` loses the cookie before it's read back, which must be
caught unsaved; and #1183: the graph beside the frame rate inside the overlay and its scale label inside the graph, at a window's 1.25 ratio too (`--screen 1366x768@1.25`), its second canary cutting the overlay's room, which must be found spilled), the mini overlay over a co-op run's party frames (`perfParty`, `page/uiPerfParty.ts`: two
partners' frames made with the game's markup, the overlay clear of each and within the window, #492: it lay over a
partner's frame; `--canary` pins the overlays back to the corner, which must be caught), the overlay's readings
against the frames it counts (`perfGraph`, `page/uiPerfGraph.ts`: shown
afresh and read after each of 300 frames on the lab's clock, its frame rate and its graph's scale never over 1.5
times the frames' own rate; the graph rated its first half second from the first frame's end, and a redraw just
after a bucket's edge read one frame over a fraction of a millisecond, 2500 fps on a 144 Hz screen; `--canary` runs
100 frames 1 ms apart, a real rise, which must be read), the overlay under 20 frames a second (`perfLow`,
`page/uiPerfLow.ts`: the lab's frames run at 64, 12.5 and 4 a second, the overlay whole and mini, pictured, and every
line of one style in it drawn at its own width, mini's frame rate in a box as wide as its words; said to a tenth,
"12.0" squeezed the head's row past the overlay's width and was drawn narrowed to ×0.84, and mini's box two digits
wide cut it to "12" (in a real browser at 4 fps, "4.0" crammed into it), from play: "FPS <20 shows in another style"; `--canary` narrows the frame rate's box to half
its words), the Music slider clicked a quarter of the
way along with the mouse (`pauseVolume`, #408: the volume landing there, the slider saying it, the setting saved in
`last-stand-volume` and the music's own gain eased to its square; `--canary` loses the setting before it's read back,
which must be caught unsaved; every volume put back to full after), the page going full screen on its own (`autoFull`, `page/uiFullScreen.ts`: the browser's answer stood in for, as the lab's refuses full screen; a finger's press asking nothing and its lift asking, refused and asking again at the next gesture, a mouse's click taken and the prompt shown within the window, pictured, gone after 10 s, Back to window clicked keeping `last-stand-auto-full-screen` and the next visit not asking; then Esc in full screen, the browser's full screen and its Keyboard Lock stood in for too: Esc locked, leaving on Esc held opening nothing, leaving on the browser's Esc where it can't be locked opening the pause menu, the page leaving on its own opening nothing; `--canary` loses the cookie first, which must be caught asking again, and drops the browser's Esc, which must be caught opening nothing), the tab chosen kept (`pauseTabKept`: Settings
clicked, the menu closed and opened again on Settings, the cookie `last-stand-pause-tab` saying so, then Controls
likewise; `--canary` loses the cookie before it opens again, which must be caught; the cookie taken away after),
the tabs switched in turn (`pauseTabSwitch`, `page/uiTabSwitch.ts`: each page read off the engine's canvas the frame
it's switched to and once settled, the two alike; `--canary` hides the page its first frame, which must be caught),
the hero's keys given other skills while the menu is closed (`pauseRebound`: every key another skill, then none on the
right button and 1, then his own again; each time the Controls page it opens on held to the same page written from
nothing, its markup and its pixels, with the panels each change made again; `--canary` leaves a key saying a skill it
no longer has),
the way out of a run (To Village) held as a player holds it
(`pauseAbandon`, `page/uiAbandonHeld.ts`: clicked, it says to hold and stays, in its label's own font, on its line and
with room either side (`page/uiHoldWords.ts`); then clicked, held 0.9 s, let go for
0.3 and pressed again till it acts, by the mouse at 17, 60, 150 and 300 ms a frame and by a key and a finger at 150
and 300, the page free between the frames (a slow GPU) or held through them (a slow main thread), in the browser's own
time (`page/holdPlay.ts`); every frame's fill, read off the screen, must stand within 5% of the button of where the
hold is, back as it runs back, and the run be left once, as the hold ends (`page/holdJudge.ts`); `--canary` makes its
hold 0 ms, and the click must be caught abandoning, then plants the hint's small words and the fill that never forgot
the first press),
the prompt back to the window over the loading screen, where the page paints it (`fullPromptLoading`,
`page/uiPromptLoading.ts`: its badge as gold as the one the engine draws over the game; `--canary` takes it back to a
glow alone),
the run's summary as a bank shows it (`page/uiSummary.ts`, #403: a bag of every rarity revealed best first, the
rarest tier, Ascendant, leading, each chip in its rarity's colour within the window, the best item's card opened by its
chip within the window; pictured beside it, the choice after a wave with that bag, its counts by rarity;
`--canary` puts the chips in the order the bag was gained, which must be found out of order), each skill's tooltip on the hotbar opened by the mouse moved over its slot (within the window, the
tallest pictured; `--canary` makes each as tall as the window, which must be found past it: issue #256's damage
lines made them taller), the battle log with each skill on a key struck at the foe twice and its blows on the hero
listed, then paused: a row for every line, within the window, over none of the HUD's named elements but the layers as
wide as the screen, no row wider than the panel, its head on one line; and the same in touch mode, put in it by a finger's tap, where its lines must
let a touch through: on a phone the panel first lay over the scores button under the pause button), the run's HUD
in touch mode (`page/uiTouch.ts`: the top corners' controls at the window's edges, the minimap 24 px in at the most,
whatever the safe area's insets, the pause button 24 px from the minimap at the most (#245: in the top left corner it
lay under the performance overlay), and none of the corners' controls over another; on the owner's phone held
sideways, its camera cutout's 34 px inset and a margin stood the pause button 44 px in, and the bars at 85;
`--canary` moves the pause button 40 px away from the minimap, which must be found), the choice after a wave in touch mode with a rare
and a common in the bag (on a short screen, 520 px high or less, down to 30% of the window's height at the most; its
buttons 28 px tall at least; over none of the corners' controls: on the owner's phone it reached 41.6% down, over the
bars, on a 1024x700 touch screen it lay over them too, and an upright tablet's buttons were 26 px tall; `--canary` pads it twice over, which must be found), each pictured
whole as a PNG of its own at the screen's pixels (`out/ui/<state>.png`), with every
named element's box and every label's over the world as shares of the window. In every state, the cursor over each
element the mouse can be over (shown, with an area, taking the pointer) must be the game's own (its art, from
`index.html`) or a text field's caret: the system's (`auto`, `pointer`, a UA stylesheet's `default`) is a problem,
listed by element; `--canary` gives the page's body the system's, which must be found. In every state too, the
digits shown must sit on their line (`page/digits.ts`): each look of the page's text showing digits (its font,
weight, style and numeric settings) has the ten set out alone in it at 64 px (as large as fits across a narrower
window: past its edge the picture was cut short, "no ink of the 1"), white on black over the page, pictured
and each one's ink read, and each font the world's labels are painted in (`overlay/paint.ts` `fontOf`) has each
digit's ink measured by the canvas; their tops or their bottoms more than 8% of their size apart is a problem,
naming the highest and the lowest and where the look shows, with its picture (`out/ui/digits-<n>.png`). Old-style
digits are 11% apart; the display face's 3 and 5 dip 6% by design. `--canary` gives the page's body old-style
digits, with a line of digits in its own text at the window's foot (a phone's stash alone showed digits only in the
display face, which the canary can't change, and went unseen), and takes the labels' lining twin away: both must be
found. (The owner, of the skill tooltips: "digits are
all jumping up and down in the same line".) With `--screens`, whether
the UI is
the same share of both screens: on `3840x2160@1,1280x720@3` (a 4K screen at 100% and at 300%) the lines agree but
the tooltip's place (it keeps off the pointer in css px, as the OS scales the pointer) and the lobby's text, which
drifts by up to 1% of the screen down a panel (Blink rounds each line of text to whole css px), and the pictures
differ by text's antialiasing, 2 to 5% of their pixels (the lobby's states 12 to 16%, with the drift). The page
takes a state at a time: a 4K screen's ten pictures sent back at once were too much for the browser, which closed.
`--hdr` puts HDR on first, as on a display in HDR mode, so the pause menu shows its levels. `--webgl2` draws the UI with the WebGL2 fallback, `--worker` with it on its render worker and `--gpu-worker` with WebGPU on its own: a step ends once the worker has drawn it (`Lab.hearsWorker`), and a page that draws in its place fails.

`heroesWarming` (`page/uiHeroesWarming.ts`): the hero selection screen opened as a first visit's, the other heroes
not yet warm, one 40% of the way (from play, "we can only load currently selected/default hero... and then load the two
others, show some loading bars on those heroes"): the lobby's own hero standing, each cold one off his plinth with a bar
on his tab, the choice on a cold one saying "Readying the Mage 40%" and choosing nothing; then the heroes warmed, every
one standing and no bar left. Its canary leaves a cold hero's tab without its bar.

`castleHud`, `castleHudTouch` (`page/uiCastleHud.ts`): Highwarden's minimap in the room of the keep with the longest
name, by mouse and on touch: the map and its title within the window, the title's words not squeezed, and neither over
the corner's other controls. `--canary` makes the title wider than the window.

`castleMap`, `castleMapFloors`, `castleMapTouch` (`page/uiCastleMap.ts`, from the owner: "lets add tab map for outside,
inside it should display outside too"): Highwarden's large map asked for by M (once by Tab), or by the touch Map button,
in the ward and the hall, or (`castleMapFloors`) on the keep's roof and its other floors: how long it took to come with
none painted and painted ahead, no name over another, over his mark or past its room's walls and all within the sheet,
the names of what's outside off the keep and where the ward's map has them, his mark where he stands, his room named and
his floor said, the castle outside the keep the ward's map to the pixel and the keep opened, a spot to stand on in every
room named. From the hall a room picked is walked to, and the stable takes him out to the ward. `--canary` keeps the map
from being painted, leaves the keep's roof on, lays one name on another, one on his mark and one over the keep, spreads
one over its walls, and asks for a room past them. On a phone's screen all of them are played by touch. `castleMapFloors` stands him up in the galleries with the hall's map open too, a floor
nothing is painted of yet, and reads every frame as it's laid again: a frame with a part of the sheet bare is a hole (`--canary` takes the
sheet away for one, and leaves the floor to the minimap, which the map puts away: it never comes). Run as one state, its six stands passed a state's 240 s on a lent PC at work.
The smallest rooms are told by a number each and a key beside the sheet, and the room picked is the key's where it has one.
`castleMapFilm`, run only when named, films it unfolded and folded away in the ward and the hall, 30 frames a second.

`mapOpening`, `castleMapOpening` (`page/uiMapOpening.ts`, from the owner: "when map finishes opening, it flickers once /
second, it takes 1-2sec to start opening from tab, it should be instant"): how soon the
map is out after the press where nothing of it is painted (a place or floor just come to, a window's size it was never drawn
at), by the frames and by the browser's clock, and every frame of its coming to lie flat read off the canvas: a part of the
sheet darker or lighter than both how it was and how it ends is a flicker, and so is a step in the light of the sheet or of
the world round it. `--canary` keeps the page from the press and takes the flat sheet away for a few frames as it comes in.

`armInk` (`page/armInk.ts`, from the owner: "what happened to forearms ? this is mage"): how much of the runes inked on the
mage's forearms shows as he holds the map and with it closer (hidden, the pixels that change, of those that could with the
skin under it hidden too: 97% at least), and how many of their own triangles skin and ink are drawn from. `--canary` draws
him from fewer.

`mapZoomHeld` (`page/mapZoomHeld.ts`, from the owner: "bug, hands sync in 1st person, when zooming", "hands/arms should not get
smaller as I zoom in", "forearms cannot bend when I zoom in, they have no joins"): the map brought closer by the wheel while he
holds it, through his eyes, about the window's middle and each side of it, and back. Every frame each thumb is where it held
the map (at most 4 px off), the sheet in his hands where the flat one is, his hands as many times larger as the map is and his
arms' joints turned no more than his breath turns them with the map whole. At five sizes about each side his thumbs are read
off the screen, the pixels his hands take before the paper alone (in plain colours, so their shadow is no part of them, the paper
lit with no green, so skin as brown as the map is told from it): each, to two from their edge, is the frame's own, and each round
them the flat map's (from the owner: "still some hand related bugs on zoom", a soft rim that a looser bar let by). `--class` for
each hero. `--canary` leaves the held sheet and his hands the size they lay whole,
leans his hands as it comes, draws the flat one over his thumbs, and leaves it out where his fingers lie behind the paper.
`castleMapHeld` reads the same of Highwarden's map, in its ward and in the keep's hall. `mapZoomHeldFilm`, run only when
named, films it, 30 frames a second.

`panesOver` (`page/panesOver.ts`, from the owner: "FPS pane should overlay the map (and anything)"): the performance overlay
in full with each window opened under it (the map, the pause menu, how to play, the guide, the save slots, Play together, the
inventory): its frame rate's digits as light as with none open, the mouse on it its own, a finger the window's; over the map
brought closer, a drag begun on it moves no map and a click on it copies its report. `--canary` puts it back under them.

`mapZoom`, `mapZoomTouch`, `castleMapZoom` (`page/uiMapZoom.ts`, from the owner: "zoom in out with mouse wheel"): the map
brought closer by the wheel over it or by two fingers, dragged along and put away: how many times closer, the place under the
pointer still under it, the camera's own zoom unmoved, no name over another, and next opened as close again with his
mark in the middle, or as near it as the sheet's edge leaves it (`page/mapPutAway.ts`). What the map holds on the GPU is read
off the devices' own ledger (`page/mapMemory.ts`; from the owner: "why does it use so much memory ?", "it should be 1.27MB not
127MB"): 1.2 MB at most open and brought closer, 1.9 in Highwarden, 0.1 once it's put away, the pictures' atlas no larger.
Then it's brought closer as Low and Very low draw it (`page/mapPaced.ts`): a sixth of it painted a frame at most, and at
rest within 12 frames as its shapes draw it, to the pixel.
Lying still and dragged, what the engine keeps of it is counted in its tiles and held to the pixels its shapes draw
(`page/mapKept.ts`). Then every frame of a
quick hand's first zoom, and of an opening after it, is read against the same view with all of it there: none may be soft first,
and at rest it's sharper than the whole sheet stretched as large (`page/mapSharp.ts`). Try `--screen 2560x1440@1`,
`1920x1080@2` and an upright tablet's `820x1180@2`. Indoors his floor's rooms read
sharper than with the minimap's picture laid there and as light, and the floor is pictured with him there and with him moved
off, the same both times (`page/mapFloor.ts`; both crops are among the pictures), and none of the castle's folk is drawn as it's
taken (`page/mapNobody.ts`; on every floor in `castleMapFloors`). `--canary` reads a place beside the pointer,
zooms the camera, lets a drag's click through, has the place drawn only once the map lies flat, forgets how close the map was, holds its shapes twice over,
keeps none of it as it lies still, reads it a pixel aside, lays one name on another and the minimap's picture in the rooms, and leaves the hero and the folk in his floor's picture. By touch the map is tapped where it lies over the pause
button too, which must stay unpressed (its canary leaves the button over it).

`mapInHouse` (`page/uiMapInHouse.ts`): the village's map opened in the tavern and the Homestead: his mark on the house he's
in, and a place picked there walked to, out by the house's door. `--canary` keeps the map shut and reads his mark against another house.

`villageHud`, `villageHudTouch` (`page/uiVillageHud.ts`, from play: "move training checklist to the right below minimap,
and yes, we need a minimap in wardenhollow too"): the village's minimap with the training's tracker under it, the hero
in the training yard, by mouse and on touch: each within the window, the tracker under the minimap (beside it on a
short screen, where under it hid three skill buttons), and none over the touch controls beside and below them. Check on a phone's `--screen` too. `--canary` makes the tracker
as tall as the window.

`villageMap` (`page/uiVillageMap.ts`, from play: "need to fix the map, there is overlap"): the village's map laid flat,
no name over another, each within the sheet, each pointer's tip at its place on the map however far its name was moved
aside; walked with it open, its opacity at most 0.5, and 0.99 at least standing and once he stops (from play, "make map
semi-transparent if user opens a map and attempts to walk"), the hero checked to have walked. Check on a phone's
`--screen` too. The sheet read off the frame too: parchment at its edges, and the fountain's water where the fountain
stands and none round it, so the village is as large as its names have it (drawn at another scale, every other line here
read as before). Both are read only where no name nor his mark lies: on a phone they hid most of the fountain, and the names'
plates alone read as parchment. `--canary` lays one name on another, walks again with the map held opaque, takes the sheet's pictures
away and draws them enlarged.

`villageMapResized` (`page/uiVillageMapResized.ts`): the flat map left open while the window is drawn in to two thirds
and out again, its names within a few pixels of their places each time. `--canary` tells the page its new scale with no
frame after, and the names must be found off.

`villageMapUnfold` (`page/uiVillageMapUnfold.ts`, from play: "map unfolds flat... so it doesn't give a 3D feeling"):
the map opened from above and read as it unfolds, the real sheet's corners (`leavesShown` in
`src/ui/villageMapLeaves.ts`) put on the screen every 4 frames of 70: it begins a packet no wider than 0.3 of the
sheet and no taller than 0.72 (its upper half leant back and the lower hung edge on behind it), only ever opens across (but for 3% of the sheet's width: a leant sheet's dropped half
is drawn a little narrower as the sheet comes upright), some leaf's far edge is drawn 8% or more shorter than its near
one on the way (paper turned in depth, not a flat picture wiped open), and it ends on the flat sheet's own box, the
real sheet out of sight. It holds the width alone to opening: the leant packet is drawn shorter as it rises to the
eye's height, and the fold itself is held by `test/villageMapFold.test.mjs`. Six moments pictured
(`unfolding-frame-N.png`). `--canary` opens it with motion reduced, which shows no packet and must be found.

`villageMapHeld` (`page/uiVillageMapHeld.ts`, from play: "does this look like normal hands to you? lol", "why are
we making up new hands?"): through his eyes, the map taken out in his own hands and read off his rig and the real
sheet every other frame of the 80 after his arms' swing (`villageMapSwap`'s): no finger's outer joints or tip seen before the leaf it's seen against (1 mm), no
arm stretched past 99.5% of its reach with its hand on the sheet, each thumb's tip on the paper's face (seen
against a leaf, 0 to 30 mm off it) from the moment his hands have it to the end, and the heel of each hand (its
wrist and its thumb's root) never seen against the paper deeper than 35 mm behind it: a hand held inside the
sheet's end has its heel behind the paper, and the paper's edge cuts it ("a two-pronged claw on a pink stump"). Run it for each hero (`--class
warrior`, `mage`, `ranger`): their hands and arms differ. On a screen too narrow for two hands (a phone held
upright: `mapFitsHands`) the map opens before his eyes, and the state holds that no hand came to it, its canary
not judged. Seven moments pictured (`in-his-hands-frame-N.png`): a
measure passed holds the eye failed, so the pictures go to a reviewer too (`docs/agents/village-map.md`).
`--canary` leaves his hands unturned while the concertina is closed between them, their fingers through its
leaves, and then holds the sheet 0.3 of a leaf in from its ends, the heels behind the paper.

`villageMapSwap` (`page/uiMapSwap.ts`, from play: "weapon should not suddenly appear", "right now ranger's bow just
appears in his hand, looks odd"): through his eyes as `villageMapHeld` opens it, what he held read frame by frame as
the map comes (his arms swinging it down out of sight) and as it goes (swinging it back up after): 20 pixels of it
seen at the most on the frame before it's put away and the frame it's drawn again, and seen moving 9 frames at the
least each way (the frame's grain left out). Run it for each hero: the axe leaves his sight after a little of the swing, the bow after nearly all
of it. The swing is pictured every 3 frames each way (`going-down-frame-N.png`, `coming-up-frame-N.png`, named by
the frame the lab's clock says each shows). Its head leads it down (his wrists tip it while his arms lift a
little, before they fall): how far that turns it over is read against the same frame with none of it, at the most
while it still stands up the frame, 21 degrees at the least. The warrior is given a Greataxe after it (his own gear put back), and his lower hand held
to its place on the haft, 1.5 cm at the most, its swing pictured too (`greataxe-...`). His own arms are read over
the sheet every frame of the map's coming and going (`page/uiMapArmsSeen.ts`, from play: "ensure no slop like
this, just for few frames but annoying", both forearms across the sheet's lower third mid-unfold): the share of
the frame they're drawn over it in, 1.5% more than once the hold stands at the most, the unfolding pictured every
3 frames (`his-arms-as-the-map-comes-frame-N.png`). `--canary` puts what he held away with none of the swing, then
with none of the lead, then with a slab of him hung across the sheet's foot for eight frames, then with the lower
hand left to its own arm's turns (not judged for a hero who holds no two-hander).

`villageMapViews` (`page/uiVillageMapViews.ts`, from a player's report and the owner's: "need to be pressing M lots
in top down mode... eventually it will draw a map underneath a map"): the map opened and put away 120 times at
seeded gaps in every view, V pressed as it lies open (the view must stay, and change once it's put away), and every frame the flat sheet's opacity as the kit draws it held
to the share the game asked (0.05 apart at the most) and Close's to how far the map is open; then over the shoulder
the frame along the real sheet's rim drawn the same with its panels as without (`uiVillageMapRims.ts`: the clear
margin round the paper once wrote its depth, and the far wood stood sharp and dark round it). Pictured: put away
from above at three moments, and unfolding over the shoulder with its rim close up. `--canary` follows the flat
sheet by a class alone, then leaves the paper's margin uncut, and presses V as the map is put away.

`villageMapElbows` (`page/uiVillageMapElbows.ts`, from the owner, of a gloved hand with its forearm run in under
the sheet along the screen's foot: "can you see this ? lol"): through his eyes, one coming and one going of the
map, every frame the hold stands: each elbow no further than 6 cm inside its wrist as his eyes see it, no wrist or
forearm past its range, and no elbow's move in a frame more than 5 cm off its move in the frame before. Its lines
map each arm's swivel as the map comes (`page/uiVillageMapSwivel.ts`): for fourteen frames, each of 24 places
round the circle an elbow can be on with the hand where the hold has it, a dot within the arm's ranges and a
digit the tens of degrees past them, which range, the palm's slant, and his elbow's angle beside the one the hold
would rather. Run it for each hero (`--class`), and as the owner plays (`--wear hands,chest`; `ui` takes `--wear`
for every state). Six frames of the coming are pictured (`coming-into-his-hands-frame-N.png`); `--ab` gives
main's beside them. `--canary` puts each elbow's own place in under the sheet (`mapHold.swivel` mirrored).

A `--canary` run of any state judges its canaries alone (`ui.ts` keeps only what went unseen: a plant's own
problems are what it looks for), so it exits 0 over a state's real problems: the fighter's arms at full stretch
passed with `--canary` and failed without. Run a state without it for its verdict, and with it for its canary.

## At a glance, in full

The line `tools/lab/AGENTS.md`'s Commands at a glance gave it, before it grew too long for a line:

- `ui`: pictures the UI in its states (the lobby, a tooltip, the stash's items lit for a hovered item's slot, at set moments of the glow, its loops animating only what the compositor moves and running on the hovered item and the slots alone, How to play, the save slots, the Play together dialog asking for a name tag (as it opens, asked to rename, tapped on touch), the hero selection screen over the hall of heroes (the hero framed in the room its panel leaves, a neighbour clicked into focus, Esc back), a battleground button clicked and a key pressed after it, the lobby's views switched with each label against its anchor through every glide, the dummies' labels hidden behind a prop planted before them, the run's HUD with a hurt foe's bar and damage numbers, the scores, the perf overlay, the choice after a wave with each button's label on one line, the pause menu on its Controls tab and its Settings tab, each fitting the window without scrolling, and its Abandon run held 2 s to act, a click saying to hold (`page/uiPause.ts`), the summary, every skill's tooltip within the window, opened by the mouse over the hotbar and by a tap in the lobby, the battle log, and on touch, clear of the touch HUD and letting touches through; a stash item's sheet by a tap, its long cards scrolling and its buttons in view; a worn item's long press lighting its slot's items until a tap elsewhere; the touch HUD's corners at the
screen's edges, and the choice after a wave within a short screen's top 30%; every touch button found by a finger and doing what it's for when tapped, in the lobby, its practice and a run) with each named element's and label's box as a share of the window, the game's own cursor over every element the mouse can be over, and every digit shown on its line, on the page and over the world
