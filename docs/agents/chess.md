# Chess tables

Paths here are relative to `src/world/`. The rules and matches are covered in
[`src/chess/AGENTS.md`](../../src/chess/AGENTS.md).

## Chairs

`chessFurniture.ts` builds the shop, library and Homestead chairs. The wood,
welt and cushion meet at 405 and 415 mm above the floor. Keep their exposed
faces separate. A brass box buried flush inside the seat flashed along the
edges as the camera moved. The cushion top at 460 mm and the sliding rail
heights set the seated pose and the hand contact.

## Pieces and finishes

See a change in seconds with `npm run lab -- chessset`: every set, lit by its room's lights and drawn by the game's
engine and bloom, with no game booted (`--ab` beside main's, `--open` to look round it in a browser). What the
walls, the players and their hands do is only in `lab ui --states chess`.

- `chessGlass.ts` builds Hollis's lampwork in millimetres. The clear and coloured parts merge separately.
  Match the turned parts' indexed geometry when adding shapes. Wind the coloured canes at the surface.
  Even a fraction of a millimetre inside, they nearly vanish through the short rook and pawn stems.
- `chessFinish.ts` supplies the window reflections absent under the Homestead stair. The black pieces used
  to lose their contours against the dark squares. `polishPiece` maps the pane by the assembled normals
  after `mergeChildren`. Only the ebony uses those UVs at home, including the horse's crest and mane.
- `chessKnight.ts` and `chessGlass.ts` point the muzzle and bill along local +Z. Only `standAt` turns
  the piece by colour. A turn baked into the head passed a check of the base rotation. Run
  `lab ui --states chessKnights` to check the actual geometry on all four boards.
  Keep all parts direct children for the merge and Odo's reflection UVs. Each section's
  optional angle is the tilt of its normal from +Y toward +Z, in radians, for the swan's curved neck.
- `chessPieces.ts` builds Staunton pieces with 25 to 31 mm feet for 46 mm squares, each kind a profile in
  millimetres (`BODY`, a `Turning` of `chessTurning.ts`). Every cut has normals of its own, so a fillet stays a
  crisp line. The engine has no ambient occlusion: each point's openness is worked out from the profile and laid
  into the vertices' colours (`waxed`), so a piece's material needs `vertexColors` and every part of it the
  colours (`painted`), or it merges apart. The glass set has none.
- `chessKnight.ts` carves the horse as one distance field, meshed at `CELL`. A cut needs some three cells: the
  mane's locks steeper than `MANE` has them ran into a lattice of pits down the throat, and cut level round
  the neck they read as a twist of rope from behind, as White sees both knights all game.
- `chessMitre.ts` splits the turned mitre where the saw went. The bishops show the cut from both seats.
- The king's cross, the queen's ball and the bishop's tip are of the other side's wood, in the tavern and at
  home. From straight above, a boxwood king, queen and bishop were pale discs.
- `chessWood` tints `turnery` (`core/pbr.ts`) and multiplies its roughness. In the bow's hard latewood lines the
  pawns were striped from the seat.
- **Nothing on a board gives off light, and nothing by the candle is near white.** The near candle in
  `houses/tavern.ts` already gets a boost in `rooms.ts`, and gilt letters of `#fff2c2`, pale pearls and brass
  with a glow of its own (`emissive`) went over the bloom's threshold: a tenth of the seat's view was halo.
  `npm run lab -- chessset` measures it with the candle itself left out, and fails past 0.8%.
- **The mage's hand goes out at a board** (`Player.atBoard`, from Victor: "Dim it during chess"): its green light,
  a metre from the near pieces, tinted them and the brass from the board's opening until the game began. It fades
  as the board opens or he sits at it, and comes back as he leaves (`chessQuiet`). The lab's `chessset` has no hero.
- `chessShadows.ts` lays the set's shadows in one draw: a ring round each foot and a long soft one a lamp, away
  from the two lamps that light the board most (`lampsBy`). A room's builder sets the board out before its
  candle is stood by it, so the lamps are read again as the room is first shown (`shadeByLamps`).
- `chessSkins.ts` paints the glass reflections into the panes. Keep the field satin under the lamps.
  At 0.21 roughness the library lamp bloomed across the e- and f-pawns. Check the opening position
  looking down from White and from the opposite chair.

## Board and movement

`chessVisit.ts` blends Hollis's seat release into `chessReach.brace` while his chair is in position.
His ordinary sit ends with both hands on a book, which puts them across the back rank at the chess table.
Keep the same blend in reverse on rising and leave his reading desk alone. Bertram and Odo lift their
hands on the near side of the rim. Check the finger pads after wrist limits and torso rotation, including
the free hand during a reach. In the lab the three `chess*Board` states show the settled hands and the
dialogue starts show a piece in motion. Both test clearance from the outer frame.

`chessTable.ts` builds the tavern board from individually cut maple and walnut veneers, alternating the grain.
Both sizes use `boardWoods` for the tavern stain and candle response. The Homestead takes both palettes
from `HOME_BOARD`. The two sizes share the mitred rim, brass binding and engraved atlas. A square has
equal end and half-width, so skip the cross's returns and inside fans. Batch by material with casting
disabled. The candle stands by the a-file. The keeper skips this table.

`showPosition` takes pieces from a pool per side and kind. `drawSet` batches the resting set by material
(the 32 separate pieces once cost 44 of the tavern's draws). `pieceApart` separates a selection for outlining.
Keep the moving piece separate until it lands. `onPieceLanded` signals its sound.

`chessFar.ts` draws a set seen from across its room from fewer triangles (109 to 178 thousand a set, 19 to 24 thousand
then). The pieces are carved for the player sat over them, and from the door they were as many over some thousand
pixels. Each kind of piece is simplified once in the heroes' worker (`smallIndex` in `entities/models/shadowDetail.ts`,
off the surface by a millimetre at most), and the merged set takes an index of those over the same vertices. It swaps
where a millimetre covers 0.35 of a pixel (`CHESS_FAR.pixels`), and never at the board, with a piece apart or in the
hand. `lab chessset` compares the two just past that line, and `lab ui --states chessWhole` holds all four sets to
every triangle from the seat.

Pass `glide` for a move from the displayed position. Use the returned duration for `sfx.chessSlide`.
`main.ts` calls `stepGlides` before the player update and the villager's screen update. Stepping in the
room updater left the visible piece one frame ahead of the grip. Let villagers think before reaching.
Once the fingers close, lift on the next step. Ease the ends of a hand carry to zero speed so a knight
clears the row without jumping at pickup or dropping onto the board. Keep captures and castling sequential.
Set out a new game or a rejoin at once. Use `'home'` for an animated reset.

A click on a chair is its board's (`ofItsChair` in `game/village.ts`). An object is otherwise picked by an upright
column round its middle, and the chairs stand out of the board's: a click on a chair's back walked him to the floor
behind it at every board, and in the Homestead opened the bookcase, whose column is mostly the air before it. The chair
is met as it's drawn (`seatMet`), unless something comes first on the line: an object's own body, a piece of
furniture's circles, or another seat as it's drawn (the card table's chairs are walked past, so they're no solids, and a
click on one went to the chess chair behind it). A chimney breast hides nothing: it's thinned with its wall. A display
spot with no curio ends at its furniture's top (`tallNow`), so a chair seen over a bookcase is clicked. A board on a
floor cut away over him (the keep's) isn't clicked at all. A board's chairs are `chairsAt`, with the two more only
where four can play. Check with `lab chessdemo --chairs`.

Furniture is met by round solids, as tall as the tallest thing on it. With the set pushed up to the War Table, a chair
seen over the map is the table's at up to 12% of its points (22% before the chairs were met).

A short click selects. Movement over five pixels or a 140 ms press starts a hold. Keep the selected
node out of the stationary batch and its original square in the rules until release. Feed the board
coordinates from the same ray as the landing ring to `guidePiece`. On cancellation, bring the node
back to its original position before releasing the grip. For a legal drop, `showPosition` keeps the
same node and grip. During a capture, park the attacker above the near corner while the spare hand
clears the victim. Let that hand withdraw before lowering the attacker.

`src/chess/taken.ts` derives captures from the position. They stand by the h-file (+x), White's beside ranks
1 to 4 and Black's beside 5 to 8, pawns inside, the most valuable first from each end. `placeLocal` numbers
them from 64. Match by place in `standsOn` and `pieceApart`. Keep mugs clear of `takenSpots`.
