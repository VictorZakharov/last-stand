# Starting a game at Odo’s table

Run `npm run lab -- chessdemo --chairs` to click the chairs of all five boards from above (`--venue` one alone). He
stands round each table, near and further off, the view turned four ways, and the pointer goes over every point of a
chair in sight: a click there must be its board's. Where furniture hides the chair, the click must stay the furniture's
(10% of those points at most: it's met by round solids, whose corners a line may pass). Then each chair is clicked by
the mouse where the old picking missed it most, and the board must open. Before the chairs were met, 52 to 99% of their
points were the board's: the rest walked him to the floor behind, or opened the door, or the bookcase in the Homestead.

Two more stands put something before a chair. In the Homestead the set is moved back to back with the card table's
chairs, whose clicks must stay theirs. In the keep he stands on the floor under the board, which is cut away: nothing he
points at may be the board's.

At the keep's table it goes on as a player does: a chair clicked and the Wisp's Play pressed, then each pointed at and
sat on with E. `--reactions` opens the board by a call of the game's, and `castleseats` leaves the chess chairs out, so
neither says that a chair can't be asked for.

Add `--canary` to pass the chairs over again and to meet them through the furniture before them, both of which must be
caught, and to put the keep's chairs' floor 4.5 m under them, where they were from the day the board was built in a
worker: the click and both E's must fail.

Run `npm run lab -- chessdemo --reactions` to sit opposite Bertram, Odo, Brother Hollis and the Wisp in turn,
at the Homestead and in the castle's keep.
The lab opens each board's opponent menu and plays all six gestures through its picker. It checks the recorded
take across rooms, audio samples from the effects mixer, painted lips, return to rest and seven palm strikes.
Add `--canary` to drop the third clap and verify the check catches it.

Use `--venue tavern|merchant|library|home|castleKeep` to check just one board. Add `--film --screen 960x540@1` to record
the selected board (the first board on a full run). The MP4 replays the effects on their animation frames.

Use `--link` to play the same opening with a signed-in fixture. The lab checks the challenge, the linked status and the score on reopening without writing a local lookup. The saves test suite exercises real passkey sessions against a fixture Chess.com profile.

Run `npm run lab -- chessdemo --screen 1280x720@1` to enter a sample Chess.com username, close the board and open it again. The public API response is a fixture. The check requires a single lookup across both visits, both ratings on the player's strip, both seats taken before play, a pawn held over e4 before release and a reply from the chess worker. `--canary` removes the stored name after the first visit and requires the second visit to notice.

Add `--film` to record the browser, including the username field, at 20 fps. The report lists the frame numbers of the interactions. Use the reported end count for `-frames:v` to omit any tail from a longer previous run.

```sh
ffmpeg -framerate 20 -i tools/lab/out/chessdemo/pr-%04d.jpg -frames:v COUNT -c:v libx264 -pix_fmt yuv420p -movflags +faststart opening.mp4
```
