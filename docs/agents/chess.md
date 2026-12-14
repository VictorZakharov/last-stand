# Chess tables

Paths here are relative to `src/world/`. The rules and matches are covered in
[`src/chess/AGENTS.md`](../../src/chess/AGENTS.md).

## Pieces and finishes

- `chessGlass.ts` builds Hollis's lampwork in millimetres. The clear and coloured parts merge separately.
  Match the turned parts' indexed geometry when adding shapes. Wind the coloured canes at the surface.
  Even a fraction of a millimetre inside, they nearly vanish through the short rook and pawn stems.
- `chessFinish.ts` supplies the window reflections absent under the Homestead stair. The black pieces used
  to lose their contours against the dark squares. `polishPiece` maps the pane by the assembled normals
  after `mergeChildren`. Only the ebony uses those UVs at home, including the horse's crest and mane.
- `chessKnight.ts` turns the carved horse and glass swan slightly within the foot to show their profiles
  from the seat. Keep all parts direct children for the merge and Odo's reflection UVs. Each section's
  optional angle is the tilt of its normal from +Y toward +Z, in radians, for the swan's curved neck.
- `chessPieces.ts` builds Staunton pieces with 25 to 31 mm feet for 46 mm squares. The bishops show the cut
  from both seats. `chessWood` multiplies the bow grain's roughness. The near candle in `houses/tavern.ts`
  already gets a boost in `rooms.ts`. Check the a-file and near rank for glare in Detail with `lab ui --states chess`.
- `chessSkins.ts` paints the glass reflections into the panes. Keep the field satin under the lamps.
  At 0.21 roughness the library lamp bloomed across the e- and f-pawns. Check the opening position
  looking down from White as well as the close-up, where only the rim caught it.

## Board and movement

`chessTable.ts` builds the tavern board from individually cut maple and walnut veneers, alternating the grain.
The moulded walnut frame has maple stringing and a single alpha-tested atlas of coordinates. The board draws
as four meshes casting no shadow. The candle stands by the a-file. The keeper skips this table.

`showPosition` takes pieces from a pool per side and kind. `drawSet` batches the resting set by material
(the 32 separate pieces once cost 44 of the tavern's draws). `pieceApart` separates a selection for outlining.
Keep the moving piece separate until it lands. `onPieceLanded` signals its sound.

Pass `glide` for a move from the displayed position. Use the returned duration for `sfx.chessSlide`.
The active room's updater steps the move, including the lift for a knight, a capture and the castling rook.
Set out a new game or a rejoin at once. Use `'home'` for an animated reset.

`src/chess/taken.ts` derives captures from the position. They stand by the h-file (+x), White's beside ranks
1 to 4 and Black's beside 5 to 8, pawns inside, the most valuable first from each end. `placeLocal` numbers
them from 64. Match by place in `standsOn` and `pieceApart`. Keep mugs clear of `takenSpots`.
