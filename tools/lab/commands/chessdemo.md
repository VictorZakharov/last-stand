# Starting a game at Odo’s table

Use `--link` to play the same opening with a signed-in fixture. The lab checks the challenge, the linked status and the score on reopening without writing a local lookup. The saves test suite exercises real passkey sessions against a fixture Chess.com profile.

Run `npm run lab -- chessdemo --screen 1280x720@1` to enter a sample Chess.com username, close the board and open it again. The public API response is a fixture. The check requires a single lookup across both visits, both ratings on the player's strip, both seats taken before play, a pawn held over e4 before release and a reply from the chess worker. `--canary` removes the stored name after the first visit and requires the second visit to notice.

Add `--film` to record the browser, including the username field, at 20 fps. The report lists the frame numbers of the interactions. Use the reported end count for `-frames:v` to omit any tail from a longer previous run.

```sh
ffmpeg -framerate 20 -i tools/lab/out/chessdemo/pr-%04d.jpg -frames:v COUNT -c:v libx264 -pix_fmt yuv420p -movflags +faststart opening.mp4
```
