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

The tavern's keeper is posed by his own code, so he is played at a task of his instead, in his room alone:

```bash
npm run pose -- --keeper sweep --from "put back broom" --seconds 1.1 --views back,left,right   # a strip of ten moments
npm run pose -- --keeper stoke --from "fetch poker" --watch                      # played again on each save of his code
npm run pose -- --keeper sweep --from sweep --after 30 --then stoke --film       # called off his sweep, an mp4
```

`--from` is the step it begins at (`npm run lab -- keeperday --trace` names them), `--after` frames into it, and
`--then` a task that breaks the first off. Besides his own tasks, `--keeper ale --hero -2.4` has a hero ask for an
ale that far along the bar (his steps: take, pour, slide), and `--keeper mug` leaves him a used one (collect, wash, shelve;
`--table 3` on a table, the fourth place round them). Each step he comes to is said with its moment. What stands between him and
the eye is cut away, and he is lit fuller than his room is. Read the same task's numbers in under a minute with
`npm run lab -- keeperday --tasks sweep`.

A house's room is pictured alone, from the eyes named in `tools/lab/page/roomEyes/<room>.ts`:

```bash
npm run pose -- --room library --views "telescope,front windows"          # as from over his shoulder, 10 to 45 s
npm run pose -- --room library --views telescope --as first                # through a hero's eyes (or `top`)
```

`npm run lab -- roomviews library --ab=<commit>` pictures the same eyes in the whole game, before and after.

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
