# `tools/lab/page/furniture`

The furniture's `lab ui` states' modules (`../uiStates/furniture*.ts` each a state, chosen by its name: `npm run lab -- ui --states furniture*` runs them all). The feature itself is `src/furniture/` ([its notes](../../../../src/furniture/AGENTS.md)). The rules across the lab's page are [`../AGENTS.md`](../AGENTS.md), and those of `lab ui`'s states [`../UI.md`](../UI.md).

## Notes by module

Keep module notes alphabetical, one bullet per module with its name in backticks.

- `furniturePictures.ts` checks all three canvases with `lab ui --states furniturePictures --screen 1280x840@1`.
  Follow the open, browse, preview and saved pictures from Furnish to the wall. The collection sheet uses the
  same painters. Check the short shelf and the floor change with `--screen 844x390@1`.
  Frame ids also name the materials that cross from the worker. Keep Valley at index zero with its seed per wall.
  Stand upstairs for the bedroom picture so the loft cutaway stays closed. The canary leaves the desk unchanged.
- `uiFurnitureExhibits.ts`: `lab ui --states furnitureExhibits` (960x960@1): every class's weapons in the glass
  case, the suit on the stand and the rack as a guest's snapshot shows them, each exhibit's box inside the glass;
  its canary scales the case's exhibits by half again.
- `uiFurnitureGlare.ts`: every design and curio alone in the Homestead's light (`furnitureGlare`, 640x640@1), read close up three-quarters from above and through the game's own camera from above with the hero stood before it, the eye held, drawn shown and hidden with the bloom and without: its pixels (changed with no bloom), its bloom (the light the bloom adds for it, a share of white a pixel), and its share blown; a piece over the limit names the materials its bloom comes from (each one's meshes hidden in turn, a copy no set names by its colour, metalness and roughness). From play: the pearls and the board "overbloom", "check all"; both are pictured whatever they read. The hero is stood back where he began before each piece: left before the last one, he stood between the close camera and the next small curio, which read as nothing in the frame. A curio under a shelf isn't seen from above, as in play, and reads nothing there. Its canary lights the first design by its own colour.
- `uiFurnitureKit.ts`: what the furniture's states share (`furnitureState`: Odo's list opened and checked, the
  part run, the profile put back). The furniture's parts are states of their own, chosen by name
  (`--states furnitureRecital`), never by the screen's exact size: each state's first line names the screen its
  pictures were made at, and a layout reads the screen's shape alone (landscape, or upright for touch). Its
  canaries hold a part's own state off every frame (`lab.beforeFrame`): a piece stored (`pieceHidden`, through
  `userData.stored`: the rooms show and hide every piece each frame, so `visible` set once is undone), the shop's
  clock held short of a delivery (`clockShort`) or stopped (`clockHeld`).
- `uiFurnitureMechanisms.ts`: `furnitureMechanisms` uses each placed model twice during one turn, checks
  that its visible joints move and return to rest, then interrupts it by rotating and storing the piece.
  The clock also crosses midnight and changes time during a chime. Its close-ups at 10:10 and 14:45
  are frames 200 and 201, separate from the 135 frames of the film. The canary hides the first piece.
  `lab perf --village --home` times each set of five stored, idle, active individually and together, and settled.
  It checks the worker's bitmaps, reuse of each mesh and one complete stereo sound per piece.
  The films use the worker's packs. The short state also covers placements without preloading.
  `furnitureMarinerFilm`, `furnitureStarsFilm`, `furnitureSongFilm` and `furnitureWorkshopFilm` capture 30 fps at 1152x648 with Use at 0.4 s.
  Pair the films with `lab sound windBeacon,windClock,windOrrery,windTideGlobe,windVoyager`.
- `uiFurnitureOrder.ts`: the order played from Odo's list (`furniture`, and `furnitureDirections`, `Arrival`,
  `Tour`, `Showcase`, `OrderFilm` for what each follows past it); `film` turns the preview over 60 frames and
  pictures every receipt, the rest turn it in a frame. Each finish is picked from its surface's tray of samples (since
  #1666 the surface's button only opens the tray: pressed alone, every order failed on the finishes it had not changed).
- `uiFurnitureOwl.ts`: the barn owl alone (`furnitureOwlViews`, 1024x1024@1), pictured as its reference photographs
  take it (front, three-quarter, side, back, its face close) on a long lens at its eyes' height, its aviary placed,
  all of it but the bird hidden and its pose held 0.2 s into its cycle, each view drawn 8 frames after its cut, to set
  beside the references on one sheet (`node tools/lab/node/contactSheet.mjs`; the owner's "it looks lame", #1463).
  The blocky patch on its breast from play was the room lamps' shadow texels, the head's and wings' shadows on it at
  some centimetres a texel: they cast nothing now, the body still casts. Its canary stores the aviary.
- `uiFurniturePieces.ts`: each piece placed alone and pictured (`gallery`: still, perched, checked to stand, seat
  and hold its exhibits, or filmed), used by `furniturePieces`, `Catalogue`, `Guild`, `Loft`,
  `Details` and `Garden`.
- `uiFurnitureRecital.ts`: the spinet played (`furnitureRecital`, `RecitalFilm`, `RecitalHands`); its canary
  takes the spinet's stool for a plain seat (`Player.sits` is his idle sitting alone: turned off, E still sat).
  A note missed says how far drawn out its arm was, which finger and which key: notes missed here and there, another
  few each run, were his idle glance turning his chest from the keys (`recitalPose` squares it). The film is its
  opening and its end (27 s, 3.5 minutes at `--screen 640x640@1`): whole, the piece is 173 s, 2,700 pictures, and
  never came in within a state's 4 minutes.
- `uiFurnitureRooms.ts`: the room's finishes (`furnitureLoft`), the stairs' rails filmed and each style checked
  shown alone (`furnitureRailings`, canary: every rail shown), the aviaries' birds (`furnitureBirds`; filmed by
  `BirdsFilm` and `OwlFilm`: the three filmed in one state passed the most a state's pictures can send back,
  `ERR_STRING_TOO_LONG`) and the stash chest moved (`furnitureCatalogue`).
- `uiFurnitureShop.ts`: the shop's order preview and armour stand (`furnitureShop`) and two fragile curios'
  delivery (`furnitureFragile`).
- `uiFurnitureStill.ts`: the still poured, the cup carried and drunk (`furnitureStill`, filmed by
  `furnitureStillFilm`); its canary stops his walk every frame.
- `uiStates/furnitureRest.ts`: E at the original loft bed, then the pointer action at each ordered bed on the
  other side downstairs after a quarter turn. Checks the pillow, heels, palms, both coat edges (ranger and
  mage), eyes and getting back up. Pictures the lap at the edge, knees raised and shoulders lowering. The canary
  takes the beds for ordinary seats. `furnitureRestFilm` also captures the whole Briar bed sequence from
  standing to standing at 20 fps (`rest-<class>-NNN`), including the eyes closing and the wake-up by E.
