# The pose studio

A hero's motion posed in minutes: the engine, one hero, the ground and what he sits on, on a page of its own. No game
is booted, so the page is up in seconds, and a motion is played again in one to four.

```bash
npm run pose -- tools/pose/motions/fire.json                    # a strip of ten moments, from the front and his left
npm run pose -- my.json --watch                                 # played again on each save of the file
npm run pose -- my.json --at 1.2,1.5,1.8 --views back,left      # these moments, from these sides
npm run pose -- my.json --film --views front,left               # an mp4 at its own pace (ffmpeg on the path)
npm run pose -- a.json b.json c.json                            # several ways of one motion, a second each
npm run pose:test
```

The pictures go to `out/` (`<name>.jpg`, `<name>.mp4`). The sides: front, left, right, back, above.

## A motion's file

Metres and seconds. Sat, his hips are at the middle; he faces +z, his left is +x. `motions/` has some to start from.

| Field | What it says |
| --- | --- |
| `hero`, `weapon`, `shield`, `twoHanded` | who, and what he holds |
| `seat` | `ground`, or a `log` or `bench` with its `top` (m); none: he stands |
| `places` | where gear goes, by name: its `grip`, the way it `points` and the way its front `faces`. `on: ground` or `seat` works out how high it lies; `chest: true` measures it from his chest (his back); `round: true` lets a shield turn about its face |
| `sit` | how far sat he is: `[[0.3, 0], [1.6, 1]]` |
| `back` | his back over that, degrees: bent forward, turned left, leaned right |
| `armL`, `armR` | where each arm is: `stood` (as he held it all), `rest` (his body's own pose) or a place |
| `pieces` | when each piece (`weapon`, `offhand`) leaves the `hand` for a place, and comes back |

An arm is never typed as angles. The studio solves it: of the arms that take the piece there, the one furthest from the
joints' stops, in front of the body, and clear of it. Each is said on a line, with its angles for the game's code and
`LOOK` where it falls short, is twisted behind his back or passes into his body.
