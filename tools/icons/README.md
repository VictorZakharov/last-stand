# Icons

The painted skill icons (`src/ui/skillArt/<impl>.webp`, found by the skill's `impl` name): every class's side by side
as the player sees them, how each fits the round touch buttons, and a painted original made into one. What a new icon
must match is in `src/ui/skillArt/AGENTS.md`.

Node alone, on `@napi-rs/canvas` (a devDependency): no Python since #975.

```bash
npm run icons -- sheet                                   # every class's icons: tools/icons/out/sheet.png
npm run icons -- sheet --try blink=.tmp/art/blink.png    # a picture tried in a skill's place, as `add` makes it
npm run icons -- check                                   # how each icon fits the round buttons
npm run icons -- add blink .tmp/art/blink.png            # the original made into src/ui/skillArt/blink.webp
npm run icons -- add hollowStar art.webp --zoom 1.3     # its middle enlarged to fill the button, faded to its edge
npm run icons -- add toll .tmp/art/toll.png --foe        # a foe move's (Versus): src/ui/skillArt/foes/foe-toll.webp
npm run icons -- check --foes                            # how each foe move's icon fits
npm run icons -- keys                                    # each class's keys drawn: docs/screenshots/keys-<class>.png
```

- **`sheet`** draws a row a class, each skill's icon large, then at a hotbar slot's size (60 px, the size the set is
  judged at) square and cut round as a touch button draws it, its name and its `icon.color` under it. `--try
  impl=picture` (repeatable) shows a picture in that skill's place, padded and sized as `add` would make it and marked
  new, so a candidate is judged beside the others before it's added. `--classes ranger,mage` shows only those.
- **`check`** gives each icon's fit: the share of its light the round button's circle cuts off (`cut`), the radius
  (in half the square's side, 1 the circle) inside which 99.5% of its light lies, and its content's nearest approach
  to the square's edges. It fits with 99.5% of its light inside the circle and its content 4% clear of the edges, and
  `check` exits with 1 when an icon doesn't, or a skill has none (it shows its glyph). The warrior's and the mage's
  first icons were made before that rule, and most of them reach past the circle (Twin Fangs and Raise Shield have 10%
  of their light cut off).
- **`add impl picture`** squares the original, shrinks it onto a larger black square about its middle until it fits
  (exact on a black background, and the art is left as it was; one that fits already is kept as it is), and writes
  it as a 384 px square WebP at quality 88, with the original's fit and the icon's. `--out <file>` writes it there
  instead of into the game (an icon made again, to compare with the one the game has). `--zoom z` (1 to 2, `sheet
  --try` takes it too) keeps the original's middle `1 / z` of its side and fades its light out to black from 0.78 to
  0.97 of the circle (`zoomed` in `export.mjs`), for a subject painted small with soft wisps round it: Hollow Star's
  hole filled 0.83 of the button as painted, 0.89 at 1.3. An original with see-through parts is read laid over
  black (`readRgb`), an opaque one as it is.
- **`keys`** draws each class's default keys as a diagram for the README (`docs/screenshots/keys-<class>.png`): the
  mouse with what each button casts beside it (every school's spell for the mage's left click, what the warrior's
  right click casts with each way of holding weapons), and the keys 1 to 4 and Q in a row, each skill by its icon,
  its name and a few words (`keyData.mjs` `NOTES`), a HOLD tag on a channel or a drawn shot (not on one a tap fires at
  full power). A key of the row that casts another skill with a crossbow (`swap` in the data) has that one on a card
  under it. Words that would run out of their card are refused: shorten them in `NOTES`. The bindings are read from
  the class's data as the game reads its defaults, so run it again when a class's keys or skills change.
  `--classes`, `--out <folder>`.

The sources are small modules: `skills.mjs` reads the classes' skills from their data, `fit.mjs` measures the fit,
`export.mjs` pads and writes an icon, `resample.mjs` shrinks a picture as Pillow's LANCZOS did, `image.mjs` reads,
crops, pastes and writes pictures, `sheet.mjs` draws the sheet, `keyData.mjs` reads each class's keys, `keys.mjs` and
`draw.mjs` draw the key diagrams, and `icons.mjs` is the command line. Their tests:
`node --test "tools/icons/test/*.test.mjs"` (under a second).
