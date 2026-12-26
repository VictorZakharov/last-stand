# `npm run lab -- quest`

Hollis's lost-parchment hunt (issue #929), as a player plays it: gated past wave 10,
a marked quest option, the briefing's title, objective and reward, every page taken
by E where it lies, the side panel counting to 10 of 10, progress kept in storage,
a different word once done, the circlet on the records' shelf and +2% pace.

The hunt's own modules are new to the branch, so the measure takes them by a dynamic
import: on main's side of an `--ab` they are missing and it reports "not in this tree".

- a reply is picked by the number on it (`page/talkReplies.ts`), never by its place in the page: a lone offer
  is the card's button, written after the questions there and numbered before them.
- gated: with no wave anywhere, Hollis offers no Quest option (pictured).
- past wave 10 (bestReached seeded to the crypt's 10): the option
  "A loose page is missing? (Quest)" is offered with its `quest` mark; the briefing
  names Hollis's Lost Parchments, all 10 pages, Hollis's Circlet and +2% movement
  speed; taken up, the `#quest` card counts "0 of 10 parchments".
- the card read where the player sees it (`page/questCard.ts`): the kit's card
  (`ui/questPanel.ts`) laid out inside the window, and the pixels it changes on the
  engine's frame, shown against hidden, past what the world moves there between two frames
  without it: taken up, in the library, out of doors, back from a run and with all ten found.
  Read off the page's words before, it passed while the page's card stood out of sight
  (`.kit-mirror`) and no player ever saw it.
- the quest panel laid out and folded (`page/questCardLayout.ts`, from Kenneth's play: its title ran
  past the screen's edge, and quests will live there): taken up and out of doors, every part inside
  the card, the card inside the window and each line's words inside its own box; its arrow folds it to
  its header by a click and opens it by a tap, each kept in the cookie `last-stand-quest-folded`; its
  size the same at 0 and 1 of 10. `--card` stops there, about 40 s a screen, to run it at every size
  of screen `src/ui/AGENTS.md` lists (`--screen`).
- each page: stood by at its stand and taken by E, seven outdoors and one each in
  the library, the records and the tavern, pictured where it lies and close up (from
  over his shoulder and straight down); the count ticks on, and storage keeps every page.
- each page rests on what it lies on (`page/questRests.ts`, from Victor's review of
  objects in mid-air): each point of its paper, wax and ribbon dropped by a ray onto
  the place's solid meshes under it, its lowest point at most 8 mm over its surface,
  none of it more than 4 mm under, and the surface level within 1 cm across it (not
  across a curb or a road's edge).
- the card inside a house: drawn in the library as the hunt starts (`page/questHandIn.ts`).
- the card never in a run (from play: "Quest should not be visible if not complete in
  battle"): after the first page, a battleground's run started from the village (the
  lab's set-up) and Custom Battle at the War Table each hide it, and
  it's back in the village after (the run's HUD pictured without it).
- all ten found: not done, the hunt waiting on its hand-in, the card counting 10 of 10 and
  sending him back to Hollis, nothing "complete" on the page and no artifact card; a
  big gold "Hollis · Collect reward ▼" marker stands over the library's door out of doors, and a gold ring
  and dot at its door on the minimap, till the hand-in.
- the hand-in at Hollis's table (held there): a smaller gold "Talk to Hollis · hand in the quest ▼" marker
  over Hollis himself (the door's marker is out of sight indoors); the reply "I found all ten pages", marked;
  his arms out and the circlet lying on both his open palms (its lowest point on his
  hands, none of it more than 8 mm in), level, its front within 40° of the way to the
  hero, at least 2 cm clear of his table and book (pictured close up and as the
  talk's camera has it); taken, the
  artifact's card says the circlet, 2%, every hero, the house of records and the quest
  complete, the hunt done only now and its card gone; Enter puts the card away.
- done: the circlet on its cushion in the house of records, its band at most 6 mm into
  the plush, the cushion on its stand (pictured close up and on the screen; a room's wood and
  plaster count as solid though they're blended, to thin round the hero); Hollis
  answers otherwise and names it; the hero's pace is x1.02.
- `--canary` unmarks the quest option, hides the drawn card taken up and out of doors, says a longer title on one
  line, has the arrow do nothing, hides the card indoors, forces
  it on in the run and in the training grounds, lifts the first page 3 cm, writes "Quest complete." on the card before the hand-in, takes the hand-in marker off the library's door
  and turns
  the circlet on Hollis's palms half round and lifts it 4 cm off them, each found.
