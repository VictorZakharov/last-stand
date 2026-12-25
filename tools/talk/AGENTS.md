# `tools/talk`

The talk's stage (`README.md`): `talk.mjs` the command, `stage.html` and `stage.ts` its page, `scenes.ts` the talks it
shows, each a node of `src/data/talk.ts` as a hero meets it.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- The screen is the game's own (its markup, `talkCard.ts`, `talkSheet.ts`), its camera too (`game/talkCam.ts`), and the
  room is staged by the lab's `headless/stage.mjs`. Nothing of its look is written here.
- A page stages one room: a talk's room is named in `talk.mjs`'s `SCENES`, beside the scene in `scenes.ts`.
- A frame of the room not drawn costs next to nothing: each is run to his place, or off from it, till he's
  there before the picture (`runTill`).
- A talk is opened and then written, blank from the boot before it, as the game does it: written first, the stage
  showed banners the game hid for good (a `:empty` rule, read once: the kit matches again only on a class's change).
- `stage.ts` loads `ui/overlay/glyphs` first: its imports come round to themselves, and entered another way they fail.
- The faces the canvas paints in are loaded by name before anything is laid out: no text of the page asks for them, and
  words measured in another face were drawn spaced wide apart.
- The canvas holds a frame only in the task that drew it, so a frame is drawn right before it's read (one came back
  black).
- `stage.html`'s `<!-- screens -->` keeps its two leading spaces: `vite.config.ts` finds the line by them.
