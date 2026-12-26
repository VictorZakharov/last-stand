# The pose studio

A hero's motion posed in minutes: the engine, one hero, the ground and what he sits on, on a page of its own. No game
is booted, so the page is up in seconds, and a motion is played again in one to four.

```bash
npm run pose -- tools/pose/motions/fire-one.json                    # a strip of ten moments, from the front and his left
npm run pose -- my.json --watch                                 # played again on each save of the file
npm run pose -- my.json --at 1.2,1.5,1.8 --views back,left      # these moments, from these sides
npm run pose -- my.json --at 1.2,1.5 --views handR-front,handL-left    # a hand close up: does it hold what it holds
npm run pose -- my.json --film --views front,left               # an mp4 at its own pace (ffmpeg on the path)
npm run pose -- my.json --where --at 2.2                         # where his joints and gear are then, to pick a place from
npm run pose -- my.json --join                                  # the film of frames a lent PC with no ffmpeg took
npm run pose -- a.json b.json c.json                            # several ways of one motion, a second each
npm run pose -- my.json --bake                                  # made into the game's own file (src/data/sitMotions)
npm run pose -- my.json --check                                 # that file played beside the studio's motion
npm run pose -- my.json --check --told                          # and how far apart they are over time, for why
npm run pose:test
```

The tavern's keeper is posed by his own code, so he is played at a task of his instead, in his room alone:

```bash
npm run pose -- --keeper sweep --from "put back broom" --seconds 1.1 --views back,left,right   # a strip of ten moments
npm run pose -- --keeper stoke --from "fetch poker" --watch                      # played again on each save of his code
npm run pose -- --keeper sweep --from sweep --after 30 --then stoke --film       # called off his sweep, an mp4
npm run pose -- --farm stockman --seconds 8.35 --views front,left,right --film    # fill, pour, set down and release
npm run pose -- --farm stockman --from water --seconds 8.35 --views front,left,above --at 3.34,4.5,4.9,5.35,5.6,7 # surface, jet and landing
npm run lab -- sound farm.scoop,farm.trough,farm.soil,farm.wood    # separate takes through the effects mixer
npm run pose -- --farm marketGardener --from chores --seconds 4.6 --views left,front --at 0,1.2,2.3,3.4 # tending, or stockman for feeding
npm run pose -- --farm fenn --seconds 80 --views left,front --at 15.8,25,35.9,40.6,42.8,70 # any resident, wrist steps across tasks
npm run pose -- --farm stockman --from supper --seconds 7.8 --near mug --views front,left --at 2.9,6.31,6.78 # peg, order, bench and sip, condensed
npm run pose -- --farm marketGardener --from story --seconds 34 --views front,left --at 1.6,3.3,6.2,7.9,11.7,25.3 # hands and forearms over the long table
npm run pose -- --keeper pail --seconds 5.6 --views front,left,right --film       # study a lift, carry and stop
```

`--from` is the step it begins at (`npm run lab -- keeperday --trace` names them), `--after` frames into it, and
`--then` a task that breaks the first off (`ale` too: an ale asked for; `talk`: he is called to the bar, then sent back
to what he was at). `--unseen 200` leaves the room empty for so many frames then, and walks in on him. Besides his own tasks, `--keeper ale --hero -2.4` has a hero ask for an
ale that far along the bar (his steps: take, pour, slide), `--keeper seat` one sat at the round table (pour, deliver), and `--keeper mug` leaves him a used one (collect, wash, shelve;
`--table 3` on a table, the fourth place round them). Each step he comes to is said with its moment. What stands between him and
the eye is cut away, and he is lit fuller than his room is. Read the same task's numbers in under a minute with
`npm run lab -- keeperday --tasks sweep`.

The library's scholar, Brother Hollis, is played at a round of his the same way (`browse`, `keep`, `restock`, `tidy`,
`globe`), from the beat `--from` names:

```bash
npm run pose -- --scholar browse --from "getting up from his table" --seconds 6 --views left,right --film
npm run pose -- --scholar browse --from "drawing his chair out" --seconds 7 --near legs --at 2.6,2.8,3   # sitting down
```

His sides are his table's, wherever he turns. `--near` takes `legs`, `left` and `right` (his hands). `--uneven 0` (to
`3`) plays what's pictured on frames of uneven lengths, from that one of the four, as a slow PC draws him. His rounds'
numbers come from `npm run lab -- scholarday`.

Trying one pose after another, keep the studio up: its page and his room stay built, and a try takes one to three seconds.
Values the code names with `tunable` are set live, so nothing is loaded again; a save of the code loads the page again by
itself, 10 to 30 s.

```bash
npm run pose -- --keep                                          # up till it's stopped; each command below goes to it
npm run pose -- --keeper stoke --from "stoke fire" --near right --views right,back   # close on that hand
npm run pose -- --keeper mug --table 0 --from collect --tries "keeperPicks.crouch=0|0.1|0.2"   # a strip for each
npm run pose -- --keeper mug --table 0 --from collect --set "keeperPicks.crouch=0.2;keeperPicks.least=0.4"
npm run pose -- --stop
```

`--tries` takes whole sets too (`a.b=1;c.d=2|a.b=3`). `--near left` (or `right`) also says that wrist's bends and its
forearm's turn as they go, where they're past a man's range, and how far his fists are off his broom's handle.
`--near` takes `elbowL`, `elbowR`, `chest`, `collar`, `apron` and `feet` too. `--name` names the pictures.

The pictures go to `out/` (`<name>.jpg`, `<name>.mp4`). The sides: front, left, right, back, above.

## A motion's file

Metres and seconds. Sat, his hips are at the middle; he faces +z, his left is +x. `motions/` has some to start from.

| Field | What it says |
| --- | --- |
| `like` | another motion's name: this one is that one with only what is said here changed, a place by its own fields (`null` takes one out) |
| `hero`, `weapon`, `shield`, `offWeapon`, `twoHanded` | who, and what he holds; `offWeapon` is a pair's other one, the piece `offhand` |
| `both` | the stretches his left hand is on a two-hander's haft too: `[[0.9, 2.4]]` |
| `seat` | `ground`, or a `log`, `bench` or round `stool` with its `top` (m) and `depth` (the tavern's stool: 0.5 and 0.34); none: he stands |
| `places` | where gear goes, by name: its `grip`, the way it `points` and the way its front `faces`. `on: ground` or `seat` works out how high it lies; `chest: true` measures it from his chest (his back), `belt: true` from his hips (his belt), `hook: "L"` or `"R"` from the ring at that hip, the point it hangs by at `grip` from the ring's middle; `round: true` lets a shield turn about its face; `leans: true` stands it against the log or bench, touching; `swings: 0.9` lets it swing in a loosened grip on the way, over so many seconds (an axe hung head down), `swung: 0.4` over that long before he lets go; `kept: true` keeps his hand closed on it there and as it goes on from there (a sword stood on its point, then tipped back), his arm following it, and `kept: "here"` only while it's there; `low: true` keeps his elbow down as his hand is up there; `through: true` is gone through on the way to the next place, without a stop (a heavy thing let down or swung up is one move); `flipped: true` has his fist the other way up on it, thumb to its butt; `regrips: true` has his fist open, turn and close on it again on the way there (his other hand on it meanwhile); `holds: 0.3` has his kept hand slid so far along it from its grip (m, the way it points); `holdsLeft: 0.3` slides his left up a two-hander's haft too; `foot: other` stands it with its foot where the place `other` has it, to be tipped there; `rim: other` is no piece's place but his empty hand's: `grip` from the top of his shield as `other` has it, his fingers away from where it `points` (`open: true`: passing by, not holding); `thigh: 0.6` is his empty hand on his thigh, so far along it to the knee |
| `sit` | how far sat he is: `[[0.3, 0], [1.6, 1]]` |
| `back` | his back over that, degrees: bent forward, turned left, leaned right |
| `stance` | how he stands to a load: hips down and back (m), bent forward at them (degrees), feet further apart (m) and turned out (degrees) |
| `armL`, `armR` | where each arm is: `stood` (as he held it all), `rest` (his body's own pose) or a place |
| `pieces` | when each piece (`weapon`, `offhand`) leaves the `hand` for a place, and comes back: `[2, "planted"]`, or `[2, "planted", 0.6]` with how long that way takes |

An arm is never typed as angles. The studio solves it: of the arms that take the piece there, the one furthest from the
joints' stops, in front of the body, and clear of it. Each is said on a line, with its angles for the game's code and
`LOOK` where it falls short, is twisted behind his back or passes into his body. So is how deep each piece went into the ground, the
seat, his body or his arms, and whether it jerks in his hand or is waved about on its way.
