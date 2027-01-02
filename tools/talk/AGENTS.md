# `tools/talk`

The talk's stage (`README.md`): `talk.mjs` the command, `stage.html` and `stage.ts` its page, `scenes.ts` the talks it
shows, each a node of `src/data/talk.ts` as a hero meets it. `film.mjs` joins a film's frames, with a voice where it has
one; `said.mjs` films a recording said (`--say`), `saying.ts` finds the talk's line it is, for its moods.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- The screen is the game's own (its markup, `talkCard.ts`, `talkSheet.ts`), its camera too (`game/talkCam.ts`), and the
  room is staged by the lab's `headless/stage.mjs`. Nothing of its look is written here.
- A page stages one room: a talk's room is named in `talk.mjs`'s `SCENES`, beside the scene in `scenes.ts`.
- A frame of the room not drawn costs next to nothing: each is run to his place, or off from it, till he's
  there before the picture (`runTill`).
- A page's talks follow one another, so each closes the one before it first (`endLast`): still talked to, he stays where
  he is. An away talk passed alone and failed after another ("he never left his place"), and the one after it had him
  still away, Hollis up at his shelves for `hunt` and `medallion`. Those met away come last (`awayLast` in `talk.mjs`),
  so nobody is waited back, and one who isn't back at his place in time is a fault. Hollis's rounds are held
  (`rounds.hold`) only once he's sat and drawn in: held on his way, he stopped as he sat, his chair 0.45 m out.
- A talk is opened and then written, blank from the boot before it, as the game does it: written first, the stage
  showed banners the game hid for good (a `:empty` rule, read once: the kit matches again only on a class's change).
- `stage.ts` loads `ui/overlay/glyphs` first: its imports come round to themselves, and entered another way they fail.
  Load the lab's `boxOf` before `ui/modalSheet` too. In the opposite order the Trials sheet reads `finger`
  before the modal has defined it and even a single `--say` recording fails to start.
- The faces the canvas paints in are loaded by name before anything is laid out: no text of the page asks for them, and
  words measured in another face were drawn spaced wide apart.
- The canvas holds a frame only in the task that drew it, so a frame is drawn right before it's read (one came back
  black).
- **The frame that's read is the one judged whole** (`drawnWhole`): the engine leaves out a draw whose pipeline is
  still compiling, so a moment is drawn again, the day standing still, till none is left out, for a minute by `Date`
  (the page's `performance.now` is the tool's and stands still with it). The wait was 240 frames once and said nothing
  when they ran out: on a busy PC Bertram's and Hollis's rooms came out black, Odo missing from his shop, with "no
  faults". `--canary` holds every pipeline back (`PIPELINES.hold`) and must be told so: run it after a change to the
  wait.
- The one talked to must be drawn (`isShown`): Highwarden's housekeeper, met up the keep's stairs, was pictured from a hero
  whose feet the page had left on the ground, so the room left her floor out and her with it, and her head, measured where it
  would be, passed with "no faults". A hero is stood by `standBy`, on the floor of whoever he meets.
- A page that crashes says which step it was at (`talk step: `). "While loading its modules" is this PC short of room for
  another browser, not the room: run it again when it's quieter.
- Nothing is played for `--say`: the page's clock is the tool's, so his mouth is asked for by the frame and the voice is
  laid under the film after. The game is told who speaks (`STAGED` in `src/audio/speech.ts`), or he'd look away from the
  hero as he does between lines.
- `--say castle/falconer-1b8jwy3` stages a Highwarden line on the moving body, using the same clock hook as
  the game. Verify the interior on the right body. Village speakers use the separate portrait rig.
- `--say castle/stablehand-1b5owbv` also checks the sightline to Tobin's lips and nose against his posed
  right forearm on each recorded frame. The room lighting and framing checks alone pass with a sleeve across
  his mouth because the room test excludes the person speaking.
- `stage.html`'s `<!-- screens -->` keeps its two leading spaces: `vite.config.ts` finds the line by them.
