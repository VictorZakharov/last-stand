# `coop`

`npm run lab -- coop --scenarios response,walk --ping 80 --jitter 20 --boot low@518400` measures input to
the first remote draw on two browser pages. Both heroes start from rest 20 times each. Starts are 49 frames
apart to vary the send phase. The timer starts when the game samples the key and ends at the end of the
first rendered frame where the visible partner's root has moved at least 4 cm along the intended path.
Each start must have a stationary matching origin and movement on both pages. A missing response fails the test.
Compare the same seed, display cadence and link on both builds. This is the lab's 60 Hz game clock,
including simulated transit and playout. It excludes hardware input polling, real Internet routing, GPU
presentation and panel scanout. Use `seats` for actual relay and worker load and `fightservice` for deployment.

`npm run lab -- coop --scenarios response,walk,reactions --relay --ping 80 --jitter 10 --class mage --boot low@518400`
routes each measured message through both browser socket workers and a local relay. Each player has an
80 ms round trip to the relay, so delivery takes two ordered 40 ms legs, each with its own jitter and stalls.
The regular one-link test above has only one 40 ms leg between pages. Keep the same scenario order for
comparisons. The relay test reports local socket transit and browser task delivery separately in wall time.
The game clock uses the seeded delays alone. The lab waits for pose work between frames, so the game clock
includes the frames until the pose is applied but excludes any backlog from a busy processor.

With `walk`, a second, live test runs the same browser pair directly over the local relay. A fresh clock
drops the previous simulated jitter history. Both pages step independently on the wall clock, first targeting
60 Hz and then 144 Hz. Read the measured frame interval alongside each target. Alternate 40 frames without added work
and with an extra 8 ms of synchronous work per frame. Allow six frames per switch for the buffer to turn over.
Match a player report by its sender timestamp to the first drawn frame that used it as the base of a visible
prediction. A superseded report contributes no latency sample. Read the sample count alongside the times.
Worker to page ends at the receiving page's message handler. Worker to first draw includes that handoff,
playout and game work through CPU submission of the scene. Neither time includes transit to the receiving
worker, waiting for a future pose, GPU completion or panel scanout. Wall measurements depend on machine load.
The pose lines follow each partner request by number through worker receipt, application to the model and
scene submission. Read the worker's own solve time, receipt to draw and request to draw separately. Reused
counts draws without a fresh pose. Blocked counts draws starting with a request still out,
including those where the partner would have skipped the solve anyway. Sample windows may cut through a request.
The seeded walk above remains the repeatable comparison of movement and latency.

Use `--hz 144` to run the same inputs at 144 Hz. At 60 Hz, add `--film` to record the first four seconds of
both walks at 30 fps in `out/coop/film`. With both scenarios, the attack and evasion clips go in
`out/coop/reactions/film`. With `reactions` alone they go in `out/coop/film`.
The relay run checks the applied attack as well as the requested pose. The stride timer measures from a
press to the first applied pose above a tenth of running speed. Presses already above that threshold are
counted separately and excluded from its percentiles. The root crossing still requires all 40 starts.

Relay runs pair a Mage with a Ranger when started with `--class mage`.
Relay walks save the received movement reports, combat positions, clocks, predictions and rendered roots in
`tools/lab/out/coop/walk-144.json` (or `walk-60.json`). To compare the same packet arrivals twice, set
`COOP_WALK` to that file and `COOP_COMPARE` to a trusted comparison checkout with the same motion API.
Run `node --test tools/lab/test/heroMotion.test.mjs` from the build that recorded it. The test checks
its replay matches both predictions within 1 cm after one second of settling. The drawn line measures
the captured model on screen and the distance that world contact pushed it from its prediction, in mm.
The isolated predictor runs without the world. Compare the whole walk and the subset of frames where
the world left the recorded prediction alone. The recording supplies the resolved landing and
remaining velocity on contact for predictors that can use them. The earlier version sees only the contact flag.
Use the browser run to compare actual rendered roots. With `COOP_COMPARE` alone the test prints the
comparison checkout’s results for each of the synthetic links as well.

Pair `response` with `walk` to draw the zigzags and circles and measure their visible roots as well. Compare
the per-direction RMS velocity error (m/s, smaller is smoother) after aligning the two paths by whole frames,
alongside path error, largest move and input delay. `response` also times the partner's combat position and
reports its largest separation from the visible model. `shoot` keeps the host and guest running for two seconds
after the last input, so arrows in flight and their damage reports can finish. Each impact gives both frame numbers.

`response` times the local 4 cm crossing too. Use `node --test tools/lab/test/heroMotion.test.mjs` for
the 60 and 144 Hz movement replay across four seeds per link. It uses the real steering cadence and movement
rules, including analog steering, full reversals and a two-leg route. The comparison in this test is
against the combat track within the same run.

`pressure` times 240 frames with 72 foes, input and local update end to send, excluding network time.

`crowd72,crowd500,crowd1000` time frames, snapshots, input and allocations. [Host CPU](../page/COOP.md) with `--threads`.

`reactions` pairs a Mage with a Ranger. It times three presses per hero through the partner's first pose
request, actual replay and skill fire, then a sidestep and Veilstep (including the time its key is held).
`npm run lab -- coop --class mage --scenarios reactions --ping 80 --jitter 20 --film` records each remote
hero's first attack and evasion at 30 fps in `out/coop/film`. The pose timer observes the action handed to
the model. It excludes the worker's return and physical display.

`coop --scenarios households --canary` compares the visible residents, tasks and props as a guest follows the
host into each house. For a short check use `--visits apiary` for sewing, rolling candles and watering,
`--visits dyehouse,orchard,pottery` for the other workshops and bedtime, `--visits square,tavern` for the
fountain and the bar, or `--visits gardener` for both beds, morning departures, bridge walks and inn visits.
Only the host sets an appointment on the short household clock. Both pages check the candle's displacement
on their own copy of the shared clock. The canary hides a real resident on the guest's page.

`coop --scenarios outline-battle --pictures` puts two heroes in the Crypt with 72 attacking husks.
The guest chooses white. The host looks at the guest over the shoulder, in first person and from above
at close zoom. For each view the lab checks that foes block at least two body points, no prop blocks any,
and the engine gets the guest's outline at full strength. It switches the setting off for the next frame
and checks the outline is gone. Compare `out/coop/battle-*-on-host.png` with the matching `-off-host.png`.
`--canary` prevents the host from counting the guest as hidden and must catch the missing outline.

`coop --scenarios colours` checks live colour changes without running the combat suite: host and guest picker changes,
competing requests for the same colour, Any, and agreement of the colours actually drawn on every game across the
delayed link. `--party 3|4` includes the remaining party members; `--canary` deliberately puts the guest in the
host's colour and must detect the duplicate. It finishes by changing colour from Settings during a run. The normal
combat scenarios keep their existing room checks.

`coop --scenarios swarm` starts a host and guest on the ordinary delayed link and spawns 72 foes through the host's
spawner, including an elite. With `--ab`, the comparison commit runs the same fight with its default JavaScript path.
The worktree enables the experimental AI, flow steering, rigless rendering and Bulwark physics on both pages so the
scenario can check that the host alone uses Bulwark for simulation. Every foe must rise and appear on the guest as a
copy, at least half must move, and the copies must stay within 3 m of the host at the sample. Both pages must populate
an elite aura and a body batch. A guest's rigless shot must distinguish body, head and miss. A nonlethal guest hit and
freeze must reach the host and agree on both pages. Each player then kills one foe and receives exactly one loot item.
The host then kills the rest together. Both pages must reach Bank or Continue, count every kill once, keep the
host's kill drops in his bag and receive the wave reward. The worktree must send one host loot notification for
the mass kill. The fixture forces the drop roll so an item sent to the wrong player always fails. `--canary` drops the guest's
nonlethal damage packet and must detect the missing damage and freeze. `--pictures` captures both pages of the fight.

`coop --scenarios server-duel` and `coop --scenarios server-versus` run alone on a pair with the built server.
The first plays the weapons rack match through the result. The second checks a hero and a mob player entering
together, possessing, steering, attacking, releasing and returning. Both require one run on the worker.
`--canary` leaves the host in charge and checks that the worker received no run.

`coop --scenarios server` runs alone, on a pair (`node/coopServer.mjs`, `page/coopServer.ts`): a run's fight on our
server, the room's host keeping the room. The server's build of the fight (`server/fight`, built as it starts) is the
room's third party, in a worker of its own (`node/coopServer.worker.mjs`, `src/headless/fightPeer.ts`), on the pages'
link as the lab carries it and stepped with them on the lab's clock at 30 Hz (`ServerPeer`: a party of the `Pair`
with no page). The host wants its fight on the server; every game must meet it, the run start there (its countdown
held till both games say they're in), the host's game be the fight's guest, both games show the server's foes (within
3, as their reports come a ping late), all of them copies, while both heroes tap shots at the foe nearest them for
8 s, their hits reach the server, the guest's hero falls and the host's raises him, the server ruling the raise
(down on both games, then up on both: #1140, "Revive in a party not working"), its wave cleared there come to the
choice on both, and both banking end the run on the server and bring both games back to the lobby. `--canary`: the
host never wants the server, so its own game runs the fight (no wave on the server), which must be caught.

`coop --scenarios chess` starts at the tavern. Two people team up against two Hard Wisps. Use `--party 3`
for three people and one Expert Wisp in Free-for-all, or `--party 4` for all-human teams. The host uses
the difficulty slider after friends join. A mage and a warrior each hold a short weapon (a wand, a sword: `--class warrior`), which must hang in its hook on
his belt on every screen once they sit. Every client checks the Wisp labels and the position after
each move. The game plays the Wisp turns. Leaving the round returns everyone to the seated picker.

Add `--pictures` to record the host’s opening round. The lab draws the lobby, holds for invitations
and difficulty selection, switches to Room while players sit down, then shows the moves from Top.
Use the reported frame count and rate for `out/coop/chess-<party>/%04d.jpg` starting at frame 0.
A shorter take can leave frames from an earlier recording past the last reported frame.

`coop --scenarios chess-drag --ping 100 --jitter 15 --pictures` records the other seat at 20 fps
in `out/coop/drag-four` and, with two clients, `out/coop/drag-duel`. A touch drag on the cross and
a mouse drag in the shop lift, cancel, then cross both neighbouring files before a legal drop.
Check the receiving hand and pawn before release, the unchanged ply and the final move.
`--canary` withholds the intervening drag and plays the same move on release.

A pair also plays duels in Odo's shop and the Homestead. The host asks the guest through the table's opponent list.
The guest accepts the popup and both ready up. Check that they sit on opposite sides, that e4 lands on both
boards and that both see the resignation. With `--canary` the guest stays in the library and must get no invitation.

Use `npm run lab -- coop --scenarios chess --film --screen 1152x648@1 --ping 160 --jitter 10` to record a complete two-client shop game.
The host and guest use different classes. Scripted drags play a seven-ply mate. The report names White, the
frame of each action and the end count. Match the host and guest JPEGs in `out/coop/chess` by number at 15 fps.
Both clients must agree on the moves and winner. This tests Last Stand multiplayer with scripted input. No human
participants, external chess service or engine are involved. Substitute `--pictures` for `--film` for a faster check
with stills at the action boundaries and the usual co-op class choices. From Seat the pawn on c7 can intercept
a drop on c6, so the clients switch to Top before the knights move.

`coop --scenarios houses` runs alone, in the village with no run (`node/coopHouses.mjs`, `page/coopHouses.ts`): the
host stands before the tavern's door and the guest goes into the tavern. The host's game must draw the marker over
its door with the guest's name (`ui/houseMarks.ts`), a dot for him at the door on its minimap, and his name under the
tavern's on the village's map; none of them before he goes in or once he's out. Then a partner's casts in the yard
while the other is in the house (from play: a mage in the yard holding his right click, "it would actually appear
inside the village house where the Player 2 is"): one stands in the tavern, the other then holds his right click
aimed across the square (over the ground the rooms stand on) for 5 s and casts every skill in turn for 6 s; then the
other holds it first and the one walks in under it; the one inside read every half second, all none, both ways round
(`--class mage`, `ranger`, `warrior`). As main had it the beam held through his going in stood in the tavern for good
(its channel, 2 lights, its particles: its end never reaches a game it's away from), pictured
(`houses-beam-from-house-*.png`); a cast begun after he went in never showed (his actions are passed over while he's
away). Then nothing of the training yard may show in a house: both heroes cast every
skill of theirs in the yard in turn, each held 40 frames (channels and draws held), then one walks into the tavern
while the other casts on, and the one inside is read every half second for 6 s: the projectiles, the effects (not
those standing with the game, `Effect.standing`), the particles and pooled lights within 12 m of the yard, the numbers
floating, the heroes holding a channel or a cast and the spent arrows, all none (as main kept them: up to 5 effects,
40 particles, 2 casts held, 24 arrows); host inside, then the guest. Then the host enters the tavern and
creates a party inside it: every guest joining from outside in the village must spawn inside the tavern (zoom locked,
spaced apart with `--party 3|4`, all partners visible to each other), and leaving back to the village must restore
zoom with zero late shader compiles (#740); last, a guest inside the tavern joining a host outside in the village must
leave the tavern and appear with the host outside. `--pictures` takes the marker, the map and the party in the tavern
(`out/coop/houses-*.png`, the host in the tavern with the guest casting in the yard among them); `--canary` takes the
host's marker off the screen once drawn, keeps the yard's going as a room shows (`holdVillageKept`), takes a partner
in another of the village's places as here (`holdPlacesIgnored`, as if `away` didn't cover a house), and moves the
guest out of the tavern after joining, all of which must be found.

`coop --scenarios choir` runs alone, in a run in the crypt (`node/coopChoir.mjs`, `page/coopChoir.ts`): the Ossuary
Cantor's choir's ring and rising graves on two games. The host raises the Cantor, dazed, then casts its ring and warns
six stones at spots it rolls as its fight does (`graveSpot`); every game shows them from the host's fx. Each frame each
game keeps the rings it shows (`ringsShown` in `entities/cantor.ts`: middle, radius, age) and its stones. Judged: the
ring in one place on both screens, its radius the same at every age (within 5 cm, the wire rounding to centimetres),
shown as long on each; the same stones at the same spots. Over a 300 ms link the ring read 0.000 m apart in place and
radius over 983 frames, shown 16.38 s and 16.37 s, the six stones 5 mm apart at most. `--canary` has the guest's game
raise each stone a metre off the spot it's told, which must read as the stones apart (1.001 m).

`coop --scenarios colossus --class warrior` runs alone, on a pair (`node/coopColossus.mjs`, `page/coopColossus.ts`): the guest's
Colossus Form on both screens (`docs/agents/colossus-form.md`). In the run's countdown the guest casts it; each game must show
him grown to its size (the host's copy replays the cast; his own game by its share alone through his eyes), a step of his
on a husk beside him must strike it once on the host (his own game judges and reports it, the host's copy steps too and
deals nothing: `dealsDamage(by)`), and each game must show the shell crumbling and the form over. It read 2.00x on both
games, struck once, crumbled on both. `--canary`: the host's copy deals its step itself, which must read as two strikes.

`coop --scenarios crossbow --class ranger` runs alone, on a pair (`node/coopCrossbow.mjs`, `page/coopCrossbow.ts`): the
crossbow's own skills on both screens. The guest takes up a crossbow, casts Powderhead and holds Full Auto at a husk 6 m
off: each game must show the powder charge and the bolt box, and the host's husk must be struck as often as on the
guest's game. `--canary` forgets the host's strikes.

`coop --scenarios marks` runs alone, on a pair (`node/coopMarks.mjs`, `page/coopMarks.ts`): a skill's mark on the
ground on both screens (#1176, `docs/agents/marks.md`). The guest casts Glacial Nova (its key held two frames,
`coopHold`), and each game must lay a frost mark within 0.5 m of where it shows the guest standing: the partner's
copy replays the cast, so both lay it with no message of its own. It read 0.00 m on both games. `--canary` lays the
host's marks 2 m east (`MARK_TUNE.shift`), which must read as 2.00 m off.

`coop --scenarios hitches` (`page/coopHitches.ts`, judged by `node/coopHitches.mjs`; run last of the combat
scenarios by default): a game's long frames, as a busy game has them. A page's socket hands it a message only between
frames, so on the page each long frame read as a late link: the relay's pings read 56 to 97 ms at wave 44 on a route
of 22 (the main thread's wait), and each partner's play-out waited 80 to 210 ms more than the link needed (the
scoreboard's "shown N ms behind"). The relay's socket is a worker's now (`src/net/relaySocket.ts`), which stamps when
each message arrived, and the play-out judges the link's lateness by that. The scenario plays `walk`, and from 6 s on
each game holds the messages come to it for 150 ms every 2 s (the guest's half way between the host's); the lab's
link hands each over with its arrival as its event's `timeStamp`, as the worker's does. Judged: each game's play-out
(its median wait behind the freshest report) with the hitches against before them, at most 30 ms longer. `--canary`
hands the messages over unstamped, as main's link did, which must read as a longer wait.

`coop --scenarios slow` (judged by `node/coopSlow.mjs`; run after `hitches`): a partner on a device drawing a frame a
second (#1018, from the owner: "one at 5 FPS, he's moving like jerking for the other player... 1 FPS should only refer
to rendering performance, it does not mean they should be sending their keys at 1 FPS"). It plays `walk` with the
guest's browser giving its game a frame only every 60 of the recording's (`Lab.framed`): between them the page's time
goes on, the guest's keys held as ever, and its game's own tick steps it (`stepBetweenFrames` in `src/main.ts`,
`src/core/steadySteps.ts`; its page timer held so the ticks are the lab's, `holdTicks`). Judged: the guest's game's clock
against the page's (at least 95% of its time stepped: `Sample.time`) and the host's play-out of him held at his newest
report (at most 2% of frames). On main a frame was a step of at most 1/20 s, so his game went a twentieth as fast and
sent a report a second, held 76% of the host's frames, 20 cm off his path; with the ticks, 0%, 5 cm. (His path's speed
read 2.2 m/s at 1 fps and at a plain 30, 4.0 at 60, where solo the same zigzag reads alike at 30 and 60: something of
the co-op run's, not his steps, so it isn't what's judged.) What the slow guest's own screen shows of the host is said, not judged: its frames
show a second's moves at once. `--canary` leaves the ticks out (its frames alone step it, each catching up its
second), which must read as held.

`coop --scenarios ladder` runs alone, in the village with no run (`node/coopLadder.mjs`, `page/coopLadder.ts`): the
guest climbs a watchtower and comes down, and the host's copy of him must be on the ladder with him, near his own
height, never jumping, on the platform after and off the ladder on the ground. Then the ladder is held: the guest stops and turns back half way, the host takes hold
under him and the two climb at each other (never nearer than 1.9 m, feet to feet), and the guest leaves the room
from the ladder and joins it again, meeting the host on it. Its canary leaves the ladder unheard.

`coop --scenarios seats` runs alone, in the village with no run (`node/coopSeats.mjs`, `page/coopSeats.ts`): a seat a
partner sits on can't be used (`seatTaken` in `world/seats.ts`; from the owner, "need to check if another player is
already sitting, if yes, then cannot use an object", "it should work in coop ofc (in village)"). The guest sits on one
of the campfire's logs; the host, stood within his reach of it (`SIT_REACH`, `world/seats.ts`), points at it as a cursor
over its middle would: it must not be outlined for him while the guest's game reports him sat, another log, free, must
be, and once the guest is up his log must be again. A log that should be outlined and isn't is said with how far off it
he stood and what was under the cursor (the host stood 3 m off after his reach was cut from 12 m to 2.25, no log was
outlined, taken or free: #1708). `--canary` clears the host's copy of the guest's sit just before it points, which must
read as the log free.

`coop --scenarios lodgers` runs alone, in the tavern with no run (`node/coopLodgers.mjs`, `page/coopLodgers.ts`): the
guest lies on a bed of the Ember & Oak's upper floor, then sits on a stool there. The host upstairs must show him down,
laid back on the bed alone, and at that floor's height, and from the hall below must not show him. `--canary` stands
the host in the hall for the first reading.

`coop --scenarios helpers --party 3` (or `--party 4`) runs alone (`node/coopHelpers.mjs`, `page/coopHelpers.ts`;
#1033 and its review: "should only raise where you're pointing at... it should be possible to move view away from
helped partner, while raise key is held"), at the choice after a wave, the host's game logging each downed partner's raise frame by frame.
The guest falls; the third holds the revive key at him, then the host too: one helper must raise at the speed of
`COOP.reviveTime` and two twice as fast, each within 10%; in a party of four the fourth presses with the host, and
three must raise three times as fast (a raise's speed is its helpers' count, `game/run.ts`). A fall is waited for
on every game, not the host's alone: told by the host, the fourth's game showed the guest down some 30 frames after
the host's, and its key was held at a hero standing there. Its pages are told from their slots (`coopHelperSlot`):
a party of four's third page joined in slot 3 and its fourth in slot 2. Then the guest and the third fall a few
steps apart, both in the host's reach; the host turns his view to the guest, holds the key, and, holding it, turns his view to the
third: he must raise the guest all along and the guest alone rise, the third never raised (not as the view turns,
nor once the guest is up with the key still held), and let go and pressed again at the third, the third. Before the review one helper raised every
partner in his reach at once. `--canary` takes the lock out (the host raises whoever he aims at, frame by frame), which
must be caught.

`coop --scenarios hero-fire` runs alone on a pair (`node/coopHeroFire.mjs`, `page/coopHeroFire.ts`): friendly fire
between heroes in a run (`game/friendlyFire.ts`). Held in the run's countdown, each game deals its partner's stand-in
100 arcane and the partner's own game must take the room's share (50%) of it through his resistance, and a hit of four
times his life must take no more than 0.6 of it; neither run may count the stand-in as a foe. `--canary` has the host's
game take the whole of the guest's hit, which must read as the share missed. On main it fails, having none. Then
(`page/coopHeroFireAttacks.ts`) each game shoots its partner's head and chest (a ranger's shot at the head must be a
headshot, at the chest none: from play, "ranger's headshots dont work for friendly fire"), its cursor over him must not
frame him as a foe (from play, "another player appears as enemy with its enemy health bar"), and each weapon style's
left button is cast at him from 1.5 m (4 for a channel, its hits read whole): what it dealt on the caster's screen and
what the partner's game took, blocked by a raised shield counting as met, must both be more than none (from the
user: "lightning taps have no friendly fire, pls check all default attacks for this"; Stormcall dealt nothing at the
stand-in's body on main). Each reading waits until a turn brings no change (`readOnceSettled`). The canary takes the
stand-in's head away, makes him a foe and takes no share, each of which must be caught.

`coop --scenarios raised` runs alone on a pair (`node/coopRaised.mjs`, `page/coopRaised.ts`): a hero down between
waves holds the next wave until he's raised and chooses (from play: "when player is res'ed between waves... next wave
automatically starts, it should not"). The guest falls at the choice and the host presses C: the choice must stay on
every game for 180 frames; raised, the guest is offered Continue, and his C brings the next wave's countdown on every
game. On main the host's C alone began it. `--canary` counts the downed hero's vote as given.

`coop --scenarios chat-keys` runs alone, in the village with a room open (`node/coopChatKeys.mjs`,
`page/coopChatKeys.ts`; from play: "sometimes cannot send messages on enter in chat"): Enter goes down between two
frames with a step clearing the keys between them, as a slow game's does, and the box must open; a line typed and left
12 s (past `CHAT.idle`) must still be there, and Enter must say it. On main the Enter was lost to the step and the box
shut for quiet with the line in it. `--canary` presses another key, then types nothing.

`coop --scenarios floor-pick` runs alone, in the village with a room open (`node/coopFloorPick.mjs`,
`page/coopFloorPick.ts`; from play: "in village cannot pick up items dropped by other players in 1st person or 3rd
person view (using Alt)"): the host throws an item of the guest's class before him; the guest, cycled by V over the
shoulder and then through the eyes (the view set on the camera alone is put back top-down by `main.ts` a frame
later), takes the pointer lock at a spot of the canvas clear of the name, holds Alt, moves the cursor onto the name
and clicks: the item must leave both floors and come into his stash. Main read the click where the lock was taken.
`--canary` clicks beside the name.

`coop --class ranger --scenarios wall-touch` runs alone, in the village with no run (`node/coopWallTouch.mjs`,
`page/coopWallTouch.ts`): a ranger's Hedgeward broken by a partner's touch (`touchedByPartner` in
`combat/skills/hedgeward.ts`, `net/wardTouch.ts`; from the owner, "its currently possible to troll other players in
coop by denying them entry with ranger's vines skill that cannot be destroyed"). The host raises a wall in the
training yard between himself and the guest and walks into it himself: it must stand on both games. He steps away,
and the guest walks at it from the other side: it must break on his game and on the host's, and he must come through.
On main the guest is held back 0.69 m from its line for 300 frames, the wall standing on both; here he is through in
60 frames, none standing on either. `--canary` has the guest's game break its copy without telling the others, which
must read as the wall still standing on the host's.

`coop --scenarios tavern` runs alone, in the village with no run (`node/coopTavern.mjs`, `page/coopTavern.ts`): the
tavern's keeper and his mugs as two games share them (`src/world/tavern.ts`, `src/game/mugs.ts`, `tv`/`tv?` in
`src/net/session.ts`). The host's game runs the keeper and rules the mugs; a guest's asks of it and takes its word.
Both heroes stand at the bar; the guest asks for ale, and the host's keeper must serve it, the guest drink it and the
host see him drinking. Then both ask at once: each must drink a mug of his own, never the same one, and every mug
must come back to the back counter on both games. At every look both games' mugs must add up to their count, and once
settled (a second on) agree mug for mug. `--pictures` takes the guest drinking (`out/coop/tavern-*.png`); `--canary`
stops the host telling its guest of the mugs (`mute`), so the guest's mug never reaches him, which must be found.

`coop --scenarios tavern-recovery` starts with a host and a guest in the tavern. The guest takes a full mug and holds
it while a third, fresh page joins. The new guest must receive the entire ledger without a mug moving first. The
holder then disconnects from the party, and the other two games must agree that the same full mug returned to its
original bar spot. The remaining guest takes it up again. `--canary` mutes the host after the first guest takes the
mug, so the missing welcome snapshot must be detected.

`coop --scenarios looks` (alone, as `colours`) checks a hero's look across the room (`data/heroLooks.ts`, `Look.hl` in
`src/net/session.ts`): the host opens its hero selection screen and picks another look and a hair colour on its Look
page (`coopPickLook`: the hall's hero built again in it, the screen closed), and every partner must build its copy of
him in that look (`look/hair` as his own game has it) and have that look's grown head on it with its hair drawn in the same colour (`hairDrawn`),
and have the host's best wave as his save has it (17, set as he picks: `Look.best`, the rooms' party cards', rides the
same message, and the two were merged by hand when the looks met the rooms); then a hair colour alone. A partner that hasn't grown the look's head yet shows him in the one he had until it has, in real time: waited for up to 90 s (`LOOK_MADE_MS`). `--pictures` takes the
guest's screen with its camera brought close onto the host's copy (`out/coop/looks-guest.png`, `coopFacePartner`);
`--canary` drops the host's look messages on the way out (`wire.dropLooks`), which must be caught.

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes) for its size.

`coop`: two games playing together, the host's in the side's page and a guest's in a partner page beside it
(`Side.openPartner`), stepped together a turn of frames at a time on the lab's clock. Each page's BroadcastChannel
(the game's `?net=local` link) is replaced by one the lab carries (`page/coop.ts`), and the messages go from one
page to the other as a link of `--ping` (the least round trip, 300 ms by default) and `--jitter` (how much later each
way, 60 by default) delivers them: in the order sent, as a WebSocket's TCP does, a late one holding up those behind
it, and every couple of seconds a stall of several jitters (`node/coop.mjs`). The heroes play scenarios (`walk`: the
host running round in circles, the guest zigzagging; `foes`: foes chasing them; `shoot`: the guest shooting at a foe
that chases the host; `evade`, played by a hero with a shot (a ranger or a mage): the guest shooting at a Rift
Witch and a Sporecaller in turn, which may blink or duck out of its shots as its own game judges them; `dodge`: the
guest running from every other blow as it sees it coming; `down`: a foe bringing
the guest down and the host raising it; `down-host`: the same the other way, the host brought down and the guest
raising it, its revive key reaching the host's game as its state (#1140); `down-touch` (`page/coopTouchRevive.ts`,
`node/coopTouchRevive.mjs`): `down` on a touch screen, the host walking to the guest by the stick and holding a
finger on the revive button the engine draws (`#btn-revive`, `followRevive`), never E: the button must show as he
comes in reach, his finger on it and the game counting it held, the guest raised on both screens. Its canary lets
the button go before every frame (`holdRevive(false)`), and the guest must stay down; `blink`, played only by a
hero with a blink, `--class mage`: the guest blinking between two spots as foes close on it; `rush`, played only by a hero with
Bull Rush, `--class warrior`: the guest charging through three dazed foes once; `strike`, the same but for a strike held till it's a Power
Strike first, the charge cast over it and the strike let go in it; `throws`: a Cinder Brute 15.5 m off and a Barkhide Hulk 11 m off
throwing at the guest, which stands, walking only while a vine holds it, the host far off: the Brute's first chunk
lands in the settling, and from there it throws again before it walks into slamming range); `moonfall`
(`page/coopLuna.ts`, `node/coopLuna.mjs`): Lunaveil diving over and over at the guest, who stands still: each dive in
one place on both screens and under the guest's own copy of her (her shadow is her place), out of reach as long on
both, the guest struck on its own game, and between the dives a ring of dust round the guest, which strikes it
only once the ring on its own screen has shut; its canary leaves the guest deaf to her landings; `stag`
(`page/coopStag.ts`, `node/coopStag.mjs`): the Stag of Ash with the guest before its head and a log behind the guest,
which walks back up to it when thrown or knocked off: the host's game breathes over the log as it begins, takes its
life under half (its shed, as soon as it's free) and strikes a stake three times a quarter-second apart, a second after
the stakes stand; both screens must show the stakes in
one place with one life each, the same wood alight and the thrown guest up in the air (its own game throws it, the
host's copy lifted by its reports, StateMsg `hl`), no hit landing on it in the air; its canary leaves the guest deaf to
the stakes' life (stood with the guest behind it, it kicked 15 times and never tossed; three hits in a frame told the
first alone, `hurtProp`'s 140 ms between words), each one's input frame
by frame from what its own screen shows. The guest
practises in its lobby while it waits (stowed, as Space and a phone's Practice stow it, in the village's training yard,
where alone a hero is armed), as a player does, and readies the run the host starts slowly: its fight's programs kept
cold for 6 s past the host's start, longer than the countdown, the host's countdown must hold ("Waiting for players")
and no wave come until the guest is in, then go on (from play, "readying the fight for slower device takes forever, and
first wave already launched"; `--canary` tells the host no guest readies, and its wave must be found coming). Meanwhile
the guest's joining bar (#561, `node/coopJoin.mjs`, `page/coopJoin.ts`) must show on top of its screen saying "Joining
the fight", filled as far as its warm-up, which the lab sets to half midway; the host's party frame of the guest must
say `Readying 50%` from the guest's reports and its held countdown "Waiting for Guest…"; once the guest is in, its bar
must have been drawn in the frame before its run began and be gone, the host's frame and line saying no more of it.
The second run's start, its fight warm, is held to the same (the bar drawn before the run, gone after). `--canary`
also hides the guest's bar every frame, which must be found; and a
game whose hero casts freely in the run the host starts is a problem (on main the guest's did, no costs or
cooldowns through the whole run: `practice` measures the casts).
What each game showed is judged against the other's in the same frame (`node/coopJudge.mjs`): each copy's delay (the
one that lines its path up best with its own game's), how far off that path and how roughly it moves (its speed
against its own, its largest move a frame), how each game's timeline plays its partner out (how far behind the
freshest report, how often a stall held it, how far its clock strayed), the arrows that struck on the guest's screen
(each foe a shot of its own hero's dealt a blow in its flight, once a shot and foe, never a partner's stand-in:
`page/coopStruck.ts`; read from where a shot ended, a mage's split bolt or a bolt into the host's stand-in that
ended by a foe it never struck counted too, and `shoot --class mage` read 4 of 16 lost, #302) and whether the host
counted them, each foe that ducked or blinked out of the guest's shots on its screen (a copy gone in a blink is left
out of the foes' paths: it slides to where it went unseen) against the host's foe ducking or
jumping there within a second, and how far from where the host's came out the copy came back, an evade on the host's
screen alone a problem too (in `evade`: 3 ducks and a blink for the ranger, the copy back 8 cm off; 4 and 3 for the
mage, 15 cm), the blows at the guest against whether it stood in their reach on its own screen,
when the guest went down and was raised on each screen, what the slammers threw (each screen's chunks of lava as
they came down, read from the scene by their meshes' names, `Sample.thrown`: as many on each and within 0.3 m, each
hurting the guest within 3 frames of landing at its feet; as many vines on each; the guest held on its screen,
moving under 0.1 m though it walks, and its copy shown in coils on the host's for at least half its held frames; the
host never held: at 300 ms one chunk 13 cm apart, held 90 frames, all 90 in coils), and each blink: when and how
long it hid the guest's copy on the host's screen, how far from where it came out on its own screen the copy came out and how far it moved after,
and the foes it dazed on the guest's screen against those dazed on the host's, and each foe the guest's charge met
on its screen: whether the host's carried and threw it too, where it was let go, came down and ended on each
against where the guest stopped there (one ending behind it or level with it is a problem), and its largest move a
frame on the guest's screen and when (eased at once onto the host's late reports as its own carry ended, a copy
slid back 1.2 m a frame; carried into a copy not yet met, one was shoved 73 cm off it), and the guest's Power Strike
under its charge on each screen (each game's hooks on each hero's pose and `fire`: `Sample.acts`): the frame it
landed and whether the charge ran then, the frames the charge was shown in its place, and whether it was still
building as it landed (a copy, replayed, was taken as landed as the charge cast over it landed, and its build-up
stopped short). Scenarios run on from each other, so a scenario alone can differ.
`--party 3` or `4` fills the room first (`node/coop.mjs` `fillTheRoom`): the party's others in partner pages of their
own, every page's messages carried to every other over a way of its own (two pages draw their delays as a pair always
has). The third joins first as the guest's name tag, which the host must refuse and ask it to rename
(`session.renameAsked`), then as its own, and the fourth after it; every game must then have every other as a
partner, each in a slot of its own, known by its tag (`judgeRoom`, unit-tested). The others stand off the scenarios'
action (`EXTRA_SPOTS` in `page/coop.ts`) and play nothing; the host and the guest are judged as ever. Every page's
random numbers are seeded alike, again each frame, so each of the others draws its share apart just before it joins
(`drawApart`): two joining on the same frame drew the same link id, and the room took them for one. A wait that gives
up says where each page stood (its status, slot and partners).
Every room's heroes' colours are judged as it fills (`judgeColours`, unit-tested; a line `colours: Host red (picked
red), Guest gold (picked none)...`): each page picks as `PARTY_PICKS` says (the host red, the guest none, the third
the host's red, taken, the fourth none, kept where the game keeps a pick before it opens or joins), and every
player must wear a colour no other does, its pick where no one before it had it, every game knowing each partner's
colour as that partner's own game has it and drawing its cloth as that game draws it (`Dye.shown`, the main cloth's
colour as drawn). An older tree has none and says so. `--canary` (a pair's alone) dresses the guest's hero in the
host's colour behind the room's back once it's in (`coopWearColour`): two in one colour must be caught.
`--pictures` pictures both screens at a scenario's moments into `out/coop` (`down`'s: the guest downed across the
arena, its marker at the edge of the host's screen, then over it, then raised; `shoot`'s last: the host holding Tab,
the scores). The lab's link reports each game's round trip to "the server" once a second as the relay's pings would
(half the ping, up to the jitter more), so the scores show a ping and its graph.

After the scenarios the run ends as players end it (`page/coopEnd.ts`, `node/coopEnd.mjs` `firstRunsEnd`): the
host's wave is cleared to its choice, the guest banks (B), then holds his attack 90 frames and key 3 (an aimed skill)
30 more: out of the run he must cast, draw and aim nothing, and no bow's sight may be drawn (read from the scene by
its uniforms: main's banked ranger drew on, his sight drawn in 103 frames); the party's others leave the run (Leave
the run held) and the host last, and with nothing clicked every game must be back in the lobby by itself (from play:
"once the run ends and no one is playing any wave it should automatically spawn you back with the others"), every
summary shown before the run ended gone with it (main left them all on their summaries, "You Have Fallen" up). The
host's own summary, its end's, stays over the lobby and is closed there. Every game turns its camera there by a
middle drag (its panels shown, then practising), and practises in the lobby, whose skill bar must show on every game
(after a co-op run the HUD kept the run's watching look, its bars and skills hidden, through the lobby: main fails).
Then the host throws an item on the floor (shown there: its shard and its name) and opens the hall of heroes (Change
hero) for 180 frames as every partner casts its first skill in its lobby: no partner may show there, nor play a
cast (main played the guest's in 110 frames: four in a room stood among the hall's heroes, a warrior's ward glowing
over a plinth), and none of the floor (main showed the item's shard and name among the heroes); back in the lobby,
a middle drag begun on the item's name must turn the camera (main's floor took the press: 0 rad). Over the whole
command each game counts the heroes its camera shows in a room and those without their name tag drawn over them,
its own among them (`watchTags`): any is a problem. A tag composed of shared glyph slots (`Label.composed`, since
#1109) has no slot of its own and counts as drawn unless one of its slots was refused: read by its own slot alone,
every hero counted as untagged on every run.

Then a second run, watched (`watchedRun`): started from the lobby, the guest leaves it at once and closes its
summary to watch the others. Its watching bar must show and no "You are down" (main told it it was bleeding out:
the host's word of its fall came after it left), and it must follow the first partner by slot, held to the hero at
its screen's middle; LMB (a real click on the game) the next by slot, RMB the one before, the bar's next and previous
buttons tapped by a finger likewise; F a free camera that W flies (at least 3 m in 60 frames), F again following,
the bar's free camera button tapped twice likewise; E held 30 frames, a middle drag of 200 px and two fingers
twisted 0.9 rad clockwise must each turn the view (0.5 rad, the drag 0.6), still following, the twist turning the
world on the screen the fingers' way (a point east of the hero followed, round the screen's middle: the first twist
turned it against them). The bar is then fitted on a desktop's, phones' held sideways (751x298 at 3.75 the shortest)
and tablets' screens each way (`coopBarFit`, `BAR_SCREENS`): within the window, each button 28 px tall at least on
touch, over no other part of the HUD (on an upright tablet its two stacked rows lay over the partners' frames) and
no further than 40% down the window, over the hero it follows (on the short phone it reached 48%), under the touch buttons at the top right (it lay over them at 751x298, 1024x768 and 768x1024), and the performance report's prompt, asked on each screen, under it (it stood over the bar's buttons and took the free camera's taps). Then the others
leave and the host last, every game back in the lobby by itself. `--party 4` plays the watching over three partners
(LMB and RMB round them in their slots' order: its taps on the bar's next button caught the bar laid out again for
touch as the first tap went down, its click landing on another button). `--pictures` pictures the guest's screen as
it watches (`out/coop/watching-guest.png`), the bar on each screen it's fitted on (`watching-bar-<n>.png`) and the
guest's lobby before and after its middle drag, its panels shown (`lobby-turn-guest-before.png`, `-after.png`: the
proof asked for when the lobby's turn was reported again, 2026-11-15, the report #389's own).
`--canary` (a pair's) also begins a cast on the banked guest (its sight drawn with it, a ranger's), shows its summary
again over its lobby and gives the watching bar a name wider than the window, one placed with no heed of the touch buttons, and the report's prompt placed with no heed of the bar: each must be caught. (It padded the
page's bar a window tall before, which the engine, drawing the bar from the page's texts alone, never drew.) Each
lobby's middle drag says what lies over its canvas there (a middle press there turns nothing): a party of 4's lobby has what a pair's has.

`--scenarios banks` (alone, best with `--party 3`; `node/coopBanks.mjs`, `page/coopBanks.ts`): the choice after a
wave as a whole party makes it, every player banking (from play, three at wave 38: "everyone pressed bank, it
instead went into spectate mode"). Each round is a run of its own cleared to the choice: all press B in one frame;
the host first, then each guest half a second apart; the guests first, the host last; all at once after a wave
continued (a count left from the wave before); and all at once with the last guest's first Bank lost on its way to
the host (main's host counted him in the run for good, every game left waiting); and two that continue a wave first
with the last guest's Continue lost on the way: the first alone (main's next wave never came), and every one, whose
button must spin as it's sent and come back to be pressed once given up (main showed no spinner), pressed again then
(`--pictures`: the guest's screen spinning and given back, `out/coop/continue-*-guest.png`). Every game must go back
to the lobby by itself; one that doesn't is said with what each game shows (its own player, the partners it shows
banked). Then the races (`node/coopBankRaces.mjs`; from the owner, of a guest banking while his Continue spins: "will
the host know if player does that ? the race condition I mean... we need lab for all those"): the last guest presses
C and B a turn later, his key still spinning, with every Continue of his lost (and one sent after his Bank, as one
held up on the way would reach the host, which must not count him in: `coopLateContinue`); with his Continue
reaching the host first; and with his Continue the last vote the wave waited for, so the host's countdown has begun
as his Bank comes (each line says the phase the host took it in; taken before the countdown, the race wasn't
played). Every game must show him banked, the rest go on to the next wave without him and bank, every game back in
the lobby by itself. All three pass on main too: its host already took a Bank in the countdown. `--canary` loses
every guest's every Bank on the way to the host, which must be caught (the races aren't run under it). About 3 min
with `--ab`.

`--scenarios restore` (alone, any party; `node/coopRestore.mjs`, `page/coopRestore.ts`): Continue after a wave
makes every hero whole on his own game (from the owner: "when player presses continue, supposed to heal them to
100%... and reset all cooldowns of all skills"). The wave is cleared to the choice, each game wounds its own hero
to 30% of his Health and puts every skill he knows on a minute's cooldown, every player presses C, and once the
next wave's countdown has begun each game must show its own hero at his whole Health with no skill cooling. Main
healed a quarter of his Health on the host's game alone (a guest's own hero got nothing: his Health is his own
game's) and left every cooldown running. `--canary` wounds the last guest's hero again once the countdown has
begun, which must be caught.

`--scenarios wave-down` (alone, a pair's; `node/coopWaveDown.mjs`, `page/coopWaveDown.ts`): a hero down as his
party wins the wave (from play: "when wave completed, it should auto revive you if no one revived... if timer is
left"; from Victor's review: "Should not be awarded gear for this last wave where they fell"). Four rounds: the guest
finds a few things in the next wave and falls, and the host clears the wave at once: on both games he must stand and
be offered Continue, his bag as it was when the wave began (its finds left behind, none of its reward), the host's
grown by the reward; the host does the same, lying 10 s before the wave is won; the guest falls again and his clock
is run out on the host as the wave is won, and he must be fallen on both; in a run of its own he falls at the choice
and the host banks, and he must stand, his bag whole, and be offered the choice. Each run ends by banking: Leave the
run, held in the pause menu, left the player in the run on 3 Dec 2026 (`raised` and `restore` stop there too).
`--canary` plays two faults in the first round, each in a run of its own, which it must catch: the old rule on the
host (every hero down as the wave ends falls for good), and the risen guest given an item as he stands.
`--pictures` takes the guest's screen down as the wave ends and after it (`out/coop/wave-down-*`). About 60 s.

`--scenarios ends` (alone, a pair's; `node/coopEnds.mjs`, `page/coopEnds.ts`): the ways a run ends that
left a player apart from the party. The host leaves the run, closes his summary to watch the guest play on, and opens
the pause menu to leave again: his game runs the guest's fight, so it must still be in the run 4 s later (main offered
Leave the run again and went to the lobby: the guest stood in a stopped fight, no wave to come and no end to send him
back, the host's lobby 26.7 m away and not showing him); then the guest leaves, and every game must be back in the
lobby by itself. Then a second run in which the whole party falls (the guest struck down, then the host, each by a
deadly blow judged on its own game): every game back by itself again. Each time the heroes must stand together on
every screen, each game showing its partner, within 6 m and not in one another (0.6 m at least: in the village each
game put its hero on the portal's one spot, 0.0 m apart). Then a third run that a third player joins in the middle of
(his page opened then and added to the party's, `Pair.add`: his time on the link counts from his joining): he must be
let in and wait in the lobby, the run going on for the two in it, and once they have left it every game must be in
the lobby by itself, each showing both of the others (where he stands isn't judged: he waits where he joined, the two
come out by the portal). `--pictures`: every screen as the host has left again, once back together, as the third has
joined and once the party has met him (`out/coop/ends-<moment>-<host|guest|joiner>.png`). `--canary` drops the host's
game out of the run behind its back as the guest plays on, which must be caught. About 100 s.

`--scenarios watch-join` (alone, a pair's; `node/coopWatchJoin.mjs`, `page/coopWatchJoin.ts`; #956, from play: show
"Game in progress" when a player joins a party already in a game, spawn him in the village and let him spectate): a
third player joins the pair in the middle of its run. His popup is judged on his own page moved through 1920x1080,
1024x700, 1180x820@2, 820x1180@2 and 844x390@3 (`__labScreen`; the last three in touch mode, by a tap on its backdrop):
its title, the party's wave and battleground, Spectate offered, its box inside the window, each button found at its
own middle and on touch a finger's height. Stay in the village is tapped on the phone (from Kenneth: he must still be
able to spectate after it), and the Spectate button under the room's badge (`#watch-run`, `page/coopSpectateButton.ts`)
is judged there and at 1920x1080 with the mouse (two moves of it, as touch mode ends on a move with movement in it):
inside the window, found at its own middle, over none of the village's top (the badge, the crest, the minimap, the
touch buttons), a finger's height on touch, its key said with a mouse. It's pressed by its key, O: his game must begin
the run with his hero out of it (`out` 'watching'), the button gone, following a partner with the watching bar up, and
the host's and the guest's must count him out of it too (his hero unseen, two in the run). Then he leaves to the
village, where the button must be there again as the run goes on; and the two leave the run: every game back in the
village, the popup not shown again, the button gone with the run. Pictures are taken by the DevTools protocol's own
capture (`coopScreenPicture`: Playwright's screenshot puts its 1920x1080 viewport back first):
`out/coop/watch-join-popup-<screen>.png`, `watch-join-button-<screen>.png` and
`watch-join-spectating-<host|guest|joiner>.png`. The performance report's prompt is off on his page (the screen
changes read as a slow stretch, and it lay over the watching bar). `--canary` keeps his state from saying he watches
(`keepWatchUnsaid` in `net/watchJoin.ts`), so the others count him in the run, and hides the button on the phone after
Stay: each must be caught. About 110 s.

`wave` (`spawnsLost: 360`): the host lets wave 4 come for real, its foes rising at the gates and fighting, and the
lab's link drops every spawn the host reports to the guest for its first 6 s, as a guest whose run started late
heard of none. Each screen's risen foes are held to being drawn (none undrawn past 250 ms, with the reason the game
gives: out of the scene, hidden, dissolved, out of its crowd), and every foe on the host's screen must come to the
guest's: on main 6 of them never did, their attacks playing from nowhere ("mobs missing in the first 10 sec... but
they're firing"). The guest asks the host about them (`src/net/AGENTS.md`).

`ping` (`page/coopPing.ts`, judged by `node/coopPings.mjs`, unit-tested): the guest pings a dazed foe and a spot with
Left Shift held and let go, the foe again held first over the floor (its preview must move from the floor onto the
foe while held), then a spot by a finger held on the minimap (a tap first puts its
page in touch mode, as a phone's first touch does; the finger goes down on whatever the page has there, so a minimap
that lets the finger through pings nothing), and the host pings a spot (`PINGS`). Each key ping must show as a preview
on its sender's screen (its kind, where it's made, its pin and ring) through the last 10 frames it's held, and nothing
of it on the partner's screen before it's let go. Each must be made on its sender's
game as meant (its kind, within 0.3 m of the spot, 0.7 m on the minimap), every ping one size, a foe's pin within 3 px
of the foe's middle across the screen on both screens, and shown on
both screens: its pin over it and its ring on the floor in the world, and on the minimap within 0.7 m of where it
points (read back from the minimap's pixels by the module's own sums), on the partner's screen within a second, the
two screens within 0.3 m of each other (a foe's ping on the same foe). `--pictures` pictures both screens at the
foe's ping, the moved one's, the minimap's and the guest's first person view. Then the guest goes into first person (V
twice), the host's ping off to its side: through 30 settled frames at least it must be held at the screen's edge,
its pin's head within 16% of the screen's smaller side of an edge and never over the minimap (`firstPersonEdge`,
unit-tested), and the guest goes back to the top-down view.

`afk` (`page/coopAfk.ts`, judged by `node/coopAfk.mjs`, #847): the guest's page hidden from frame 60 to 240, as a player switching tabs hides it (`document.hidden` and its event), both pages noting input each frame otherwise: on the host's screen the guest's name tag, as drawn, a line taller (Idle over the name) within a second of it hiding and back within a second of it shown, never before; the guest's own tag says it too (away from frame 74, back from 251). `--canary` keeps the guest's state from ever saying it's away (`holdAwayWord`).

`hidden-host` (#875) runs alone on a pair. It sets `document.hidden` on the host, parks animation frames, and
holds the page's fallback timer. A real dedicated worker must tick the ordinary game update through the end
of the countdown and spawn a foe. The host falls, bleeds out on worker ticks with a shortened timer and must
see a living foe travel 15 cm. After the host is shown again the guest must receive the wave and see that
same foe travel 15 cm while the host remains out (#845). The reports sent on worker ticks alone must include
the host's death and that foe after it. Their snapshots must be stamped at least one send interval apart,
even when two or more were sent in one worker callback. A repeated stamp loses the next pose on the guest.
`--canary` holds the worker as well and must leave the countdown unchanged. Visibility and page-timer
throttling are simulated, so this check completes without spending minutes in a real background tab.

`chat` (`page/coopChat.ts`, judged by `node/coopChat.mjs`, unit-tested): the guest opens the chat with Enter and says a
line holding markup; the host answers, and later says one of 320 characters; the guest says seven in a breath, then opens the
box and presses Esc in it. Every line must show on the sayer's screen and its partner's within a second, under the
sayer's name tag, as typed (the markup as text) or cut to 200 characters; of the seven, the burst's five on both,
the guest told twice it's too fast; Alt pressed in the open box must reach the game (held there, for its cursor over mouse look); Esc must shut the box and
leave the pause menu shut; the guest's chat must still
show 7.5 s after its last line, be faded 11 s after it, and be back with the host's next line. `--pictures` pictures
both screens as the long line has come and as the host's answer has.

`trade` (`node/coopTrade.mjs`, `page/coopTrade.ts`), alone and between two games in the lobby: each stash stocked with items named for it (`Lab Host 1`...) and others of every rarity, the host's 59; the host asks from Play together's list, the guest takes it up from the ask at its top, each puts an item in, the host accepts, and the guest's offer changed must take the host's accept back on both screens; both accept, and each stash must be exactly what it kept and the other gave, every stocked item in one stash alone, nothing locked, each game's word a trade done, and on both games, the moment it's done and with nothing clicked, the inventory as drawn (the stash's count and each tile's icon in the inventory's order, the worn slots' labels) and the hero's gear must be the profile's (#739: the stash showed its old items until clicked; the stock is drawn as it's stocked, as a banked stash is). The window is fitted on the host's page on 1024x700, 1920x1080, 844x390@3, 751x298@3.75, 1180x820@2 and 820x1180@2, by mouse and again by touch (the box in the window, both offers, the stash, the line and the buttons within it, on touch each button a finger's height). Then a second trade the other way, by taps: the host's stash full, the guest's item with nothing back must be refused with its reason, then the host's own item in and its accept given, and the guest's link lost as a closed tab's is: nothing moves on either game, the host's window closes and its items are free. `--canary` loses the guest's changes to its offer on the host's link, which the accept's reset must find, and puts an item in the guest's stash without drawing it, which the inventory's check must find. `--pictures`: `out/coop/trade-*.png` (the list, the ask, both windows accepted, the word of the trade done, each fit). About 100 s.

`duel` (`node/coopDuel.mjs`, `page/coopDuel.ts`; #406), alone and between two games: first the places (`node/coopDuelPlaces.mjs`, #627's review), each step from parts the host sets: the guest clicks a free side and must stand there on both games, taps a free side likewise (its page in touch mode), clicks the host's place and the host must be asked (its prompt naming the side, the guest's line saying it asked), gives it up by a click and watches on both, and the host taps the guest's place, the guest is asked and keeps it by a tap, both where they were and the host told it was kept; then the rack's card and the prompt are fitted on the guest's page on 1024x700, 1920x1080, 844x390@3, 751x298@3.75, 1180x820@2 and 820x1180@2, an ask of its place by a partner of a 16-letter name put in its state: the card within the window with every place and the prompt within it, and with the card shut the prompt within the window (laid over the card from the top, the prompt covered it on both phones). `--canary` loses every pick and answer the guest sends on the host's link, and pushes the fit's prompt a window down: every step and every screen must find it. Then the host sets a duel up in
the weapons rack's menu by its own buttons (the Thornwood, first to 3, No gear) and the guest's menu must show the
same, its button Ready and the host's Begin dead until it's pressed; begun, each game must have its one rival among its
foes and no other foe, and no hero may cast through the count; then four rounds, in each the hero who is to lose it
down to a little life on its own game and the other striking at it with its first skill where its own screen shows
it: the struck hero down on both screens, the score the same on both and on the HUD, the guest's the match 3 : 1,
"Victory" on its screen and "Defeat" on the host's, and both back in the village, each hero's most life as it was
before the duel (less in it, with no gear). `--canary`: the struck hero's life put back every frame on its own game,
so no round is won, which must be found. `--pictures`: both screens at the menu, the count, a fight, the result and
back in the village (`out/coop/duel-*.png`).

With `--party 3` or `4` it plays a party's duel instead (`node/coopDuelParty.mjs`), first to 1: each player takes his
own place in the menu by a click (three: host against guest, the third watching; four: host and guest against the
other two), the guests who fight ready and the host begins. Judged on every game: the same places, each fighter's
rivals among its foes (1, or 2 in a 2 v 2; none for the watcher, whose hero must be out of the arena with the
watching bar up) and no other foe; in a 2 v 2 the round must go on with one of the struck side down and end with
both; the match's score and winner the same on every game, "Victory", "Defeat" or "The duel is over" each player's
own, no hero of the side that struck down, and every game back in the village with no hero left out
(`out/coop/duel3-*.png`, `duel4-*.png`: the host's and the guest's screens).

`duel-feint` runs alone, `--class warrior` (`node/coopDuelFeint.mjs`, `page/coopDuelFeint.ts`): in a duel the host,
with a Sword and then with a Greataxe, holds a strike, lets it go and holds again before it lands. The rival's game must show the sword raised twice and
lose no life to the feint, then lose some to the strike let go last. `--canary` asks for a blow from the feint, which must be reported missing.

`duel-spawns` runs alone, `--party 3` (`node/coopDuelSpawns.mjs`, `page/coopDuelSpawns.ts`): two fight and the
third watches. Every frame each game draws from the host's Begin to the first round's fight is read (its round, its
turn, whether the waiting screen hides the arena, each hero drawn and where): before the first round is called the
arena must be hidden, and through every round's count no hero drawn within 8 m of the party's spawn by the middle,
the watcher drawn nowhere, the two sides at least 20 m apart (from play: "everyone spawns in the middle for a couple
seconds, include spectators"). A match of three rounds is fought, and its end read (`node/coopDuelResult.mjs`,
`page/coopDuelResult.ts`; from play: "When duel over, should be count down for when its going back to village"): on
every game the result's card drawn, its line saying the seconds the game counts ("Back to the village in 7…"), from 10,
the three games' clocks within 0.5 s of each other; the guest's card fitted on the desktops', phones' and tablets'
screens (the countdown and Back now inside it and clear of the score and each other, Back now 44 px tall on touch);
the guest taps Back now and is back in the village at once, the other two still counting, and they go back as their
count reaches zero, not before. Back at the rack no game may count anyone ready,
the guest's button must say Ready, the host's Begin must be dead and start nothing; then the guest readies and the
second duel's start is read as the first's (from play: "you need to ready and un ready, should automatically
unready"). `--canary` begins the duel the old way (every hero on the spawn by the middle, no waiting screen, no
partner's copy held between rounds), keeps a guest's Ready through it and stands every countdown's line still at its
first second: all three must be found. `--pictures`: each game's screen as the last enters the duel, at the first
count, as the result first stands, the guest's result on a phone (`result-touch-guest`), and the rack's card after
it (`out/coop/duel-spawns-*.png`, the watcher's too).

`duel-damage` runs alone on a pair. It starts a gearless duel and each side sends fixed arcane hits through
the ordinary duel link. The receiving hero must take half of the small hit (#878) and at most 60% of max health
from the large one, with resistance applied to both. The applied-damage counter excludes passive regeneration.
`--canary` temporarily restores the old 25% rate on the host's small hit, which the check must catch.

`wall` (`--class ranger`): the guest raises its Hedgeward between it and a Sporecaller shooting at it, the host
standing off. The wall must stand on both screens in one place (its middle within a few centimetres), a breakable
prop on each (the host's health told the guest by the `ward` fx), and standing on both at the end.

`ghosts` (`diesLost`): the host kills three dazed foes by the guest, and the lab's link drops every death report on
its way to the guest, as a game in #579 lost them (its copies stood, still, with their bars, through the choice after
the wave and on into the next). Each copy must go from the guest's screen within 1.6 s of the host's foe
(`judgeGhosts`, unit-tested): a guest drops a copy the host's snapshots haven't named for a second, and any copy
still standing as the host's wave ends (`src/net/AGENTS.md`). On main they never went.

Last, each game says what every hero's update cost it a frame (`page/coopCost.ts`, `Player.update` timed by the
browser's clock, lines that differ from run to run): its own hero's and a partner's copy's, in a run, in the lobby
and in the hall of heroes (the hall's own heroes left out). On this machine a hero took 1.2 to 1.4 ms a frame in a
run and 1.3 to 1.8 in the lobby, more than half of the mage's his skirt's drape (`poses --profile=drape`); hidden
under the hall, the host's own hero took 1.60 ms and the guest's copy 1.49 until a hidden hero was no longer posed
(0.01 each). A co-op trace's player stage read 5.7 ms a frame (KXRQ-WWX3). The lobby's higher time isn't the
lobby's: its frames here are the first after the run, as the lobby settles in (the next run's props built ahead,
the garbage collected), and every part of a hero's update runs about 45% slower then; settled, a hero costs the same
there as in a run (`poses --lobby`: his update 1.05 ms a frame against 1.13, measured 300 frames after the lobby
came; 1.51 measured as it came).

- `load` (alone; `--party 2` to `8`, `page/coopLoad.ts`, `node/coopLoad.mjs`, `node/relayLoad.mjs`; #1521): what a
  room costs as it grows. Every hero walks a square, offset by page, for 10 s in the village, then fights at the
  Crypt's wave 10 with 40 husks more, god mode on (a party of up to 4 as one run; past 4, a room opened for that many
  and split into portal groups of up to 4, each led by its first). For each phase it says each page's sends and gets
  (msgs/s, KB/s, its busiest second), its frames timed by the browser's own clock with the pages stepped one at a
  time (each turn's first frame left out: it holds the wait for the others), the relay's totals and the six busiest
  kinds of message. Then the phase's messages are replayed at their times through the real relay
  (`server/relay`, in a process of its own), which says its CPU as a share of a core and its memory, and fails one
  a socket got under 98% of. The fight is measured again at 144 Hz. A socket's busiest second past the relay's
  limit (`RATE`, 400 messages or 1 MiB) is a problem, as is a group's report reaching a page of another group.
  Its canary (`--canary`, a room of 5 or more) has the last group's leader send its group's reports to everyone,
  and must be caught as astray. Measured on the lent 4080 (CPU held to 86%), at 300/60: a party of 4's host sent
  50 KB/s in a fight; in a room of 8, each group's leader sent 151-156 KB/s (its reports unicast to each of 3),
  the relay sent 214 KB/s in the village (each game getting 157 msgs/s) at 5-10% of a core and some 60 MB.

- `load-servers` (`--party 5` to 8): `load` with the room wanting its fights on our server, two of the lab's
  fight servers on the link (`node/coopLoadServers.mjs`): every game must meet both, each portal group fight on
  a server of its own with every game of it the fight's guest and the server holding its heroes alone (one gone
  alone, a room of 5's fifth, fights in his own game), and no server's reports reach another group. Before #1526 a
  group never used the server. On a lent PC run it, and any scenario
  of four pages or more, with `--exclusive`: beside another session's job, eight pages hadn't walked the village in
  16 minutes, and four took over 8 for what is 3 alone. Each step is said as it ends, so a slow run shows from a hung one.
  Eight pages go to the lent 3060 (64 GB): the 4080 (32 GB) had the room to itself and stalled as the last five joined
  (its memory, at some 4 GB a page, is the likely cause, not measured).
- `rootburrow` (`page/coopRootBurrow.ts`; `src/entities/rootBurrow.ts`): both heroes far off the Rootmother and
  standing still (the host at the arena's far side), her cage and heart held off and her wait given over, so she
  burrows to the one she goes for. Her sink must show on the guest's screen within 30 frames of the host's (16 over
  the lab's link), the spot she rises on in one place on both (0 cm), her depth under the floor on the guest's within
  0.5 m of the host's (lagged by the link) all but 5% of the frames (0 of 645), and struck-proof on both every frame
  she's wholly under. Its canary has the guest's game deaf to her `burrow` fx: never seen there, caught.
- `rootcage` (`page/coopRootCage.ts`; `src/entities/rootCage.ts`): the Rootmother cages the guest standing still,
  the host pacing off so she cages the guest and never it; once the guest's cage stands, the host comes up 3 m
  outside the root nearest it and strikes it till it breaks, its aim on the root's foot all the while (aimed at
  nothing as it walked, the host's aim fell back on her); the guest walks out through the first gap its own screen
  shows. The cage must shut in one place on both screens with its roots where they stand, each root's life on the
  guest's screen the host's now or 30 frames before, the root the host broke broken on both, the guest caged on its
  own screen, out as her blow lands on it and unhurt by it, her blow landing on both screens (`describeRootCage` in
  `node/coopJudge.mjs`). Its canary has the guest's roots deaf to the host's word of their life (`cageRoot`), and
  must read them apart and the guest held. It found that the roots' meshes kept their matrices from the page's last
  draw on a page that draws nothing, every arrow passing through them (`placePooled` makes them now).
- `staffs` (`--class mage`, #402): the guest holds a fire staff and casts at three dazed foes, every orb setting
  what it strikes alight (its chance made sure), then a healing staff, its beam held on the host, hurt to 300 of
  800 Health as the guest takes it up. The foes alight on the guest's screen must show alight on the host's
  and lose life there; the host must gain 60 Health or more under the beam on its own screen; and its frame on
  the guest's must show it healed (`describeStaffs` in `node/coopJudge.mjs`).

## At a glance, in full

The line `tools/lab/AGENTS.md`'s Commands at a glance gave it, before it grew too long for a line:

- `coop`: two games playing together, the host's and a guest's beside it, their messages carried as a link of a high ping and jitter carries them (`--ping`, `--jitter`: how far behind and how roughly each shows the other's heroes and foes, how its timeline plays them out, whether an arrow that struck a foe on the guest's screen counted, each foe's duck or blink out of the guest's shots on both screens, whether a blow it dodged hurt it, the lava thrown at it landing alike and hurting it, a vine holding it and its copy shown held on the host's, a guest brought down and raised, a guest's blink as the host's screen shows it: when it hid the copy, where the copy came out, the foes it dazed on both screens, `--class mage`; a guest's charge carrying foes on both screens, and a Power Strike landed in it, `--class warrior`; `--party 3` or `4`: the others join after the guest, the third first as the guest's name tag, which must be refused and asked to rename, and every game must have every other in a slot of its own by its tag; every room's heroes in colours no two share, a free pick kept, each game showing each partner's as its own game draws it, `--canary` the guest in the host's; `wave`: wave 4 let come, the guest hearing of no spawn for 6 s, every host foe on its screen; `trade`, alone: banked gear traded between the two in the lobby through the window's own controls, both stashes right on both games after it, an offer changed after an accept taking both back, a full stash refused with its reason, the guest's link lost mid-trade moving nothing, the window fitted on six screens by mouse and touch, `--canary` the guest's changes lost on the host's link; `afk`: the guest's page hidden, Idle over its name tag on the host's screen meanwhile; `chat`: lines said on each screen as typed (markup as text, a long one cut), a burst held back, Esc shutting the box without pausing; `ping`: a foe, a spot, a preview moved from the floor onto a foe and a minimap long press pinged, each on both screens' world and minimap, one size, a foe's centred on it; then the run's end: the guest banks and holds his keys, casting and aiming nothing, the rest leave, and every game is back in the lobby by itself, the summaries shown before the end gone; a middle drag turning each lobby's camera, from a floor item's name too; its skill bar there, the host's hall of heroes opened as the others cast, showing neither them nor the floor, and every hero shown with its name tag every frame; then a second run watched by the guest: the first partner followed, LMB, RMB and the bar's buttons, F's free camera, Q/E, a middle drag and two fingers twisted (the world turning their way), the bar fitted on phones', tablets' and a desktop's screens; `commands/coop.md`)
