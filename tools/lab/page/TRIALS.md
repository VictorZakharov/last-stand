# `lab trials`' checks, and `lab runes`

Notes on the modules of `lab trials` and `lab trialscost` (the Trials' way in and the Stone Chamber), a bullet a
module, in their alphabetical place: moved out of [`AGENTS.md`](AGENTS.md) as it passed 60k characters.

- `chamberBright.ts`: `lab trialglow`'s spots (round 27, Kenneth: the stone over its altar and the stair up out of the tunnel "too bright"): the frame as the player sees it over his shoulder at each, the eye let adapt 90 frames, read for the share blown by its brightest channel (0.55 of white, linear: by the light of the three channels together the stair's white hole read under 0.85, and the altar's cyan too), under 2% each. Round 26 read 3.06% and 2.90%; the stone's veins and rings, meant to burn, are some 1.6%. The stone's light is set every frame from `GLOW_LIGHT`, so its canary raises that (its light raised alone read the same). From the top view, the lab's default, the mist is cut away with the roof and nothing reads blown: it sets the view over his shoulder first (`viewAs`).
- `chamberWake.ts` (`lab chamberwake`): the chamber asleep read as drawn (shards by name off the altar or not, the
  risers' tops against the water, the faders' opacity, the shaft's, the cleft's scale), the beam's first frame
  found by holding the cutscene's clock at every half frame over the hit (`SONG_HIT`, the music tool's onset, not
  `BEAM.at`, which the canary moves), every shot held at its middle, the still cut, a real walk to the mouth by
  `walkTo` (W held is screen-relative, and walked nowhere near it), E held, then awake and each trick asked for.
  Other pages that go down call `wakeChamber()` so the waking never seizes them. Canaries: `asleep`, `beam`.
- `deepIntro.ts`: `lab trialintro`, the Deep's boss intro read frame by frame from Begin pressed at the stone: its
  length, every guardian asleep (a Sentinel's `brain.dormant`, the Guardian's `dormant` action: its brain has no
  flag, and `lab trialbegin` counted it awake from the intro's first frame till it read the action too), unmoved
  and the fight off through it, each one's eyes lit as drawn (its slit material's glow, `userData.slit`), each
  shot's guardians in frame and seen in it (`shotFrames.ts`), the camera slow and clear; with less motion, and
  skipped. Its first shots looked out from inside the columns' ring at a man's height and a column stood in each.
  Round 24: from the way down's black to the intro's first frame it counts every frame drawn lit (`frameDarkened`
  under 0.99), with motion, with less and on the skip's: none, where the way lit his own view for 59 first.
- `discovery.ts`: `lab discovery`, the discovery scenes once for the player: the first hero's E with the key at the stair (the waking begins, E held skips it), another hero picked on the hero selection screen (`closeHeroSelect`, as `curioSaves.ts` picks), who without the quest sees the ruins awake (lanterns and door read as drawn, Kenneth's choice) and is told the way down is sealed to him, and whose E with his key opens the door and takes him down with no cutscene, a reload played by letting the module's copy go (`readDiscoveredAgain`), the owner's reset, the chamber woken by one hero awake for the next, and the list made from the heroes' quests where none is kept. Its canary has to be read before the key opens the door: the game read the flag after `openRuins`, and a flag kept per hero read the door it had just opened as seen (the canary missed till the read came first).
- `guardianWake.ts`: `lab guardianwake` (round 28), each of the Guardian's three wakes in a trial of its own begun
  by the stone's card (`begun` and the rest exported from `trialFight.ts`), the Sentinels held asleep: 36 s far off
  (past the old 32), 9 m off and 7 m off (`wakeNear` 8), a real projectile from 9 m (a bow's arrow's way: a direct
  `hitEnemy` would have passed the struck-proof Guardian it skips), and every Sentinel down; each said by
  `GUARDIAN_WOKEN` and read rising into its entrance. Its canary plays the old rule (`OLD_WAKE`): 7 m off and the
  shot must wake nothing. `begun` lets the intro's glide back's fade end before judging the frame lit (0.02 of
  black read as the UI not back).
- `intoChamber.ts`: the one way every Trials check goes down the sunken stair to the chamber (`{ awake: false }` for
  the ruins still dormant). It steps a frame between the ruins' opening and his being stood on the landing: the fallen
  stones that choke the stair lift on that frame, and stood there before it he was pushed out through the back wall,
  so every check that has a trial begun failed at the door. The checks each had a copy of it.
- `masonryLaid.ts`: `lab masonry` reads the sunken stair's door wall in the village first (round 25: its lines, faults and pictures from up the stair and at three quarters, the free camera let under the ground; its canary built again with a stone left out), then goes down by trialTunnel's `intoChamber` (its own predated the Sunken Key, and the crack held). It reads the stairs' treads too, each step a wall seen from above, and pictures both stairs from their feet and the place most open past its mortar close up (where the rays fell through a stone's worn edge, round 19). An open place says how deep it was met.
- `rubbleAside.ts`: `lab ruinswake`'s rubble, followed frame by frame by its drawn matrices across its span (`RUBBLE_SPAN`) on the scene's clock: none hidden on the way, its turn under `STONE_TURN.most`, its steps' jolt (at most 25%), none through the stair's side or back walls under their top on its way, and by its end none in the stair or its door (`STAIR_AREA`) and each resting on what's under it (`REST`, by the game's `gapUnder`). Run on round 25's commit it fails: 13 pieces rest in the air, 1.56 m into the stair. The ruins alive read "rubble cleared" by the same test (`rubbleInWay`), and are pictured at noon too, from the court, the door and above. Its canary `vanish` hides them as the old waking did.
- `ruinsPieces.ts`: `lab trialrocks` reads every solid piece of the village's ruins as the build left it (`RUINS_LAID`, dev builds: each piece's geometry placed in the world before the village merges it), the lanterns' iron left out as hung: a foot within 4.5 cm of what's under it (a coursed block is laid 2 cm short and its underside chipped), the ground level at 0 and the stair's bed in its hole. A piece is under another only if it reaches lower than the other's middle: counted whatever, the canary's lifted block rested on the underside of the block laid on it, and a face-up test alone lost the stones cut along the door's arch. Its canary lifts the colonnade stub's lowest block 8 cm. Round 26 found the west pillar's springing stones, the door's leaves over no floor and the dormant rubble 24 cm up.
- `ruinsWake.ts` (`lab ruinswake`): the ruins dormant (no rune, light or lantern lit, door shut), E refused with
  Hollis's line, the key's prompt, every shot held at its middle (its index and his pose checked, then pictured, after
  `SHOT_SETTLE` frames so the last shot's particles are gone), the still cut, a real E-hold and skip, then the ruins
  alive. It reads the key and the stones by their world matrices (`drawnAt`): read by place, they passed while drawn
  where they were built. `--shots 3,5` reads those shots alone, in a minute. He is held with the key up first, as the
  key flies from where his hand held it: jumped to, shot 3 looked down the stair, where in play it looks across the
  ruins. Canaries: the ruins drawn awake while dormant, and the lock let go.
- `ruinsWakeFilm.ts` (`lab ruinswake --film`): the waking begun as a player begins it (E held, motion on) and
  filmed at 15 frames a second from the key lifted off his palm to its turn in the lock, its camera on its springs
  as in play (the check holds each shot, the camera put in place). The waking is fed the lab's clock (`feedWake`):
  on its song's, the AudioContext's, it ran on the browser's time and 9 s filmed as 7.2. A picture is taken as the
  song reaches its time, since `lab.screen` steps a frame of its own. In each frame of a shot that follows the key
  it must stand within 0.9 of the way to the frame's edge: shot 3, narrowed from 46 to 34 degrees so the key is
  0.6% of its frame (0.3% on main, under `LEAST_SEEN`), trailed it to 0.91 at 38 degrees, the look two springs
  behind; it leads the key by the springs' lag now (`KEY_FOLLOW`), 0.42 at most. `--canary lead` takes the lead
  away (1.02).
- `runesOnStone.ts`: `lab runes` reads every mesh marked `runesOnStone` (the sunken stair's runes, the tunnel
  portal's threads, the Deep's shrines' rings; the Deep is built for it) against the place's opaque stone, cut into
  chunks: points every centimetre along each triangle's edges, half a millimetre in from them, and its middle, cast
  along its face's normal from 5 cm either side, each within 6 mm off and 3 mm into what it meets. A point read on
  the edge itself passed between the thread's triangle and its neighbour and read the stone behind. Triangles within
  4 cm of each other are one rune, and a fault names the mesh met (a chunk carries its mesh's name, `rayChunks.ts`):
  named, the shrines' "rings under stone" were their coping laid across them. Its canary lays a copy of a stair rune
  0.2 m along its face (across a joint) and one 3 cm off it.
- `sceneMotion.ts`: what `ruinswake` and `chamberwake` read of a cutscene's motion (round 22): its smoothness, the
  cutscene run on its own clock fed a song clock stepped in 10 ms chunks as the browser's AudioContext steps
  (`chunkedSong`), a moving thing's frame-to-frame steps' worst second difference against its mean step (at most 25%);
  and his head's forward against the way to what the shot looks at (at most 40 degrees, read off his drawn head:
  `getWorldDirection` makes the matrices it reads, so a pose never drawn reads right, as round 21's arm did).
- `sceneSkip.ts`: a cutscene skipped as a player skips it (round 27): a press of Space alone, which must skip
  nothing (`pressSkipsNothing`), then E held frame by frame (`holdToSkip`, the frame's own input laid under it),
  the prompt read as drawn (`skipPrompt`: shown, its fill), held to the hold's length. `ruinswake`, `chamberwake`,
  `trialintro`, `trialshots` and `discovery` skip through it; `ruinswake --canary skip` lets a press skip at once.
- `sealBreak.ts`: `lab ruinswake` breaks the seal on the waking's clock (shot 5) and finds its sparks as what the
  glowing particles add to the frame round the lock, in metres at its distance. The engine moves the particles by the
  frames it draws, so the steps between are drawn: stepped undrawn, the whole time went by in one move. The seal
  breaks once a waking, so it's read before the shot is held at its middle, past the sparks. `--canary sparks` drops
  them to the village's ground, as they fell: both readings must find it.
- `sealedDoor.ts`: `lab sealeddoor` holds E at the stair a wave short and at the wave, the say read off its label (`sealedDoorSay`: its words, box, alpha and how long it has shown, which its fade is timed by: stepped by fixed frames after the hold, the read landed past its end). The short state is read with motion reduced, as the lab's pages ask, so its say is cut at 5 s; the reached one with motion let run (`lab.reduceMotion(false)`), so it fades. The library's marker is judged by what it says, not by being on screen: from the stair its door is behind the camera. In the library the camera is turned to Hollis for his marker's picture.
- `sealLit.ts`: `lab ruinswake` steps the waking's clock through the seal's lighting, close on the lock (shot 4), and
  reads each frame: its lightness may move 0.02 in a thirtieth of a second at most (0.01 now, 0.14 with the old
  light), the door keep 60% of its relief (72% now, 44% then) and the rune be 20% lighter than the stone it lies
  on (36% now, 7.6% then). It's read before any later shot: the light is let go once the seal has broken, and read
  after shot 5 the door passed with no light on it. How much of the frame the rune changes said nothing: 18% in either
  light. `--canary seal` puts the old light back, and each of the three must find it.
- `shardSpin.ts`: `lab chamberwake` reads each shard's turn as the angle between its quaternions in two frames (every axis at once), through every trick from its first frame to its last and through the waking's dance on its own song clock, and says the fastest with its shard and frame: the frame named the dance's 39 rad a second as the shards' rise off their heap, a fault the tricks' fix had nothing to do with. Its canary `spin` spins the tricks by the game's clock as round 23 did: 14 rad a second at the first trick, 62 by the sixth.
- `stoneTurns.ts`: the Waking Stone's turns, read frame by frame for `lab trialshots --turns` (the way there and back) and `lab chamberwake` (every trick and the dance): each shard's way round the shards' middle (`SHARD_MIDDLE`, the game's own, both last frame's place and this one's read round where it stands now, or a middle that moves reads as a turn: the measure's own middle read 2.4 where the game held 2.09), its own spin, and the black hole's whirl, each the fastest with its frame and how much its speed changed in a frame, held to `STONE_TURN.most` and 0.35 rad a second a frame. No orbit is read within 1 m of the middle (a shard flying past it swings round half a turn in centimetres), nor a frame after one it didn't read (`turnsLost`: `lab.screen` steps a frame of its own, and the full `trialshots` read two frames' turn as one at each picture, 4.29 rad a second), nor the black hole's rim, which faces the eye and turns as the camera does (58 rad a second at a cut). `chamberwake` leaves a shard's own spin to `shardSpin.ts` (the dance rights each off its heap at up to 3.2 rad a second).
- `trialBegin.ts`: a long task that falls between two frames is judged by the last frame drawn before it, which the screen shows while it runs (`lastBefore`): counted seen whenever it fell in no frame, the Deep's walk grid, made in a promise's turn between two dark frames as he's put down, read as a 226 ms task seen in one run in three. A task before the way's first frame is still seen. The foes' fewer triangles are made in the game's worker meanwhile (`asPlayed`): made on the page, as the lab has them, they were 87 of the 135 ms the guardians' frame took, which no player waits for.
- `trialBlows.ts`: `lab trialfight`'s guardians' blows of round 18 (Kenneth: the Sentinels "a ranged throw and a
  sweeping slash", the Guardian "an impressive close attack with wind-up and impact"): a Sentinel's slash and thrown
  stone and the Guardian's smite, each brought on by its own AI, pictured as a strip of four moments from above and
  close up (`trial-slash-N`, `trial-stone-N`, `trial-smite-N`, each with `-pose-N`), then held to its warning: the
  hero left where it's aimed must be met, stepped 0.6 m past its warning's edge 12 frames after it shows he must not
  be. What met him is the game's own count (`GUARDIAN_HITS.met` in src/entities/deepstone.ts), read through the module's
  namespace so an A/B's older commit says it has none. Read by his life, a second Sentinel woken during the walks'
  reads walked up and slashed him where he'd stepped out (the other awake ones are put back to sleep meanwhile, the
  sleeping ones' wakes and the Guardian's coming put off, `wakeNear` 0: its old 32 s ran out in the stone's frames). The slash's
  arc was first swung along the Sentinel's facing as it struck, which had turned after the hero: it's swung along the
  way it was warned. Its canary strikes 1.5 times wider than warned (`GUARDIAN_HITS.wider`): each step out is met.
- `trialCamera.ts`: `lab trialcam`, every Trials cutscene's camera through `cutsceneCamera.ts`: the ruins'
  waking from E held at the stair, the chamber's from his walk out of the tunnel, the way down with the Deep's intro
  (stepped with the browser let go: the way waits on the Deep's build), and the way back. Direct edits reset both camera springs. The lab
  reads `sceneCut` to separate them from jumps inside shots. Its canary hides the edit markers and must be caught. Round 27's camera read 4952, 9241, 4311 and 113 degrees a second at the
  most, with 12, 81, 85 and 0 jumps; round 28's 31, 16, 30 and 25, none.
- `trialFog.ts`, `trialFogGlide.ts`, `trialSightline.ts`, `trialUnseen.ts`: `lab trialtunnel`'s fog of the
  chamber from above (`src/world/trials/chamberSight.ts`). `lab trialtunnel` reads every tenth pixel of the frame from above at the steps' head, four ways round, by a ray
  naming what it meets (`trialUnseen.ts`): nothing he can't see glows, the dark past everything too, by a
  pixel's brightest channel from 0.0005 (`--canary glow`: the fog greying it). The engine's light in the air was
  never fogged: the floor crystals' lights glowed blue over the black at the steps' head (0.003, 13 pixels) and in
  the dark round the tunnel as the view rose from it, fading with the chamber's share seen (from play: "some lights
  flicker in the fog of war when changing views"); it is now (`docs/agents/air.md`). Every switch of views at the
  six stands is read too, frame by frame (`trialFogGlide.ts`); `--fog` runs the fog's checks alone. A
  spot's light is read round where it falls on screen only where nothing drawn hides it (`trialSightline.ts`):
  at the bend, coming down over his shoulder, the east wall's foot fell on the tunnel's rock by the lantern and read
  the rock, 0.023 of white; a seen-through thing in front hides it too where it stands where he sees: down the
  steps the waterfall's foot fell behind the Waking Stone's shaft of light, 0.022. The switches run only where they're judged: the fog's and the glow's canaries read the
  settled view alone, and ran past 15 minutes with them (2 now).
  A lit pixel beside something he sees (a ray 2 px round it shows it) is that thing's silhouette, said apart and not
  judged: with MSAA 4 its samples share the pixel, while the ray through its middle meets what's past it. Judged, the
  steps' head read the water 58 m down lit 0.012 (3 pixels), and the switches of views 0.003 to 0.027 on towers and
  the drop, all on 70bc0066f too; the light in the air, bloom, the additive planes and the upscale's cubic each
  taken out (`--tune air.on=0`, `rust.bloom=0`, `rust.upscale=0`) left them as they were.
- `trialWallsShown.ts`: `lab trialtunnel`'s tunnel walls from above at the steps' head, four ways round: the walls'
  pixels within 6 m of him lit with the fog told no lines must be lit with its own, 2% black at most. Read against
  black alone, the stair up's wall in its own shade (the fog had it seen) read 30% black; a read at every 8 px sent
  through the whole cavern took over a minute (rays end 10 m past him now, every 12 px). A point whose line from him
  runs through the bend's inner post is round the corner and left out (`roundTheBend`): the fog's line through that
  post, which keeps the west leg from seeing out of the mouth, darkens the west leg's south wall, 23% of the read.
  `--canary walls`: the old lines at 1.6 m, 30% black.
- `placedMeshes.ts`: the rays of `trialUnseen.ts` and `trialWallsShown.ts` are tested against each chunk's sphere
  placed once a frame (`PlacedMeshes`), and cast only at the chunks they pass: the API places a mesh's sphere again for
  every ray, 40% of `--fog`'s time, and it ran past the lab's 20 minutes three times on a loaded PC. `--fog --canary
  walls --profile` went from 275 s to 80, every reading the same.
- `rayTiles.ts`: the rays one camera sends through the screen in a frame (`trialUnseen.ts`, `trialCovered.ts`,
  `trialOutside.ts`) test only the chunks whose sphere's outline covers their tile of the screen (`ScreenTiles`, 48
  tiles across), by `PlacedMeshes`' own tests, nearest first: the same hits. Each ray tested every chunk's sphere,
  and `lab trialtunnel` spent 240 s of its 375 there.
- `trialGlow.ts`: `lab trialglow` reads what the chamber's seam and fall add to the frame from the rim (the frame drawn with them shown against hidden, each drawn twice as the engine shows `visible` a frame late, the eye's adaptation held): the pixels they change by 0.01 or more, their mean light added, the share blown and the brightest. Neither is blown even at its loudest (the grade compresses it), so the light added is what tells neon: each feature has a limit of its own (`FEATURES`), as the fall at its old brightness added less than the seam toned down.
- `trialRocks.ts`: `lab trialrocks` reads every loose piece the islands lay (`ROCKS_LAID`, dev builds) against the floor as drawn, its own lookup of the island's and the flagstones' triangles (not the game's `floorUnder.ts`, which it checks): a piece's foot is its points within 5 cm of its lowest, in the air where over a quarter of them stand 4 cm or more over the floor, over the drop where over a quarter have no floor under them, sunk whole where its top stands under 4 cm over the floor under its middle. 2.8 s for both rooms.
- `trialShots.ts`: `lab trialshots` reads the way to the Trial and back with motion (the lab's page asks for less),
  frame by frame: his chest read off him as `trialRise.ts` lifts, carries and shrinks him and the stone's middle
  from its data, so an A/B's commit before reads them alike (its canary reached through the module's namespace,
  absent there). Drawn into the stone and for half his throw out of it he's inside its black hole, so the moments he
  must show at are the rise's and the throw's last half (at 10% of the throw he read 0.00%, rightly). The skip's
  hold of E is stepped frame by frame (`holdToSkip`), as a player's comes.
- `trialShroud.ts`: `lab trialtunnel`'s walks in at the mouth, over his shoulder and through the eyes, up the
  middle and from beside either jamb, W held 110 frames: on no frame may the room's dark round the tunnel hide its
  parts shown as the walk began (the cut's own slices left out) or dim the chamber's lights. Stepping in, the eye
  stood a moment beside the arch, outside the passage, before the camera wall brought it in, and the dark fell for
  those frames (from play: "drag shroud briefly covers some field of view, then disappears"). Its canary
  (`--canary shroud`, the walks alone) lets it fall in every view (`TUNNEL_DARK.anyView`).
- `trialStatues.ts`: `lab trialstatues` reads the Wardens' parts as the builder records them (`WARDEN_PARTS`, dev builds) and builds one again through the game's own builder for its canary (`wardenStatue`'s `skip`): the room is built once a page (at the lab's boot: `readyEveryRoom`), so a canary planted in the room's build would need the room built again. Pictured from the rim, the statues were specks too dark to judge; they're pictured from before them over the drop, whole and close, and from below at an angle to catch a hand or cuff left hanging clear of its arm. The triangle and CPU geometry byte totals include the eyes, which move with the body but draw separately. The body count alone compares with older lab reports.
- `trialTunnel.ts`: `lab trialtunnel` finds the eyes outside the tunnel's passage by its rock as a body meets it
  (`TUNNEL_BOUNDS`' boxes, 0.2 m in from the walls as drawn, and the mouth's flare), its floor and its roof's top,
  never by the game's own test; at each the frame as played, him hidden, is held to the frame with the tunnel alone
  shown (its lights kept, the eye's adaptation held): read as lit pixels alone, the HUD, which the engine draws on its
  canvas, read 3% lit at every eye, and read against the bounds alone, eyes inside the drawn walls by the mouth looked
  out of it into the chamber and failed. The bounds' last box is the rubble a body stops at by the stair up, not rock.
  Him shown is what his showing changes (by 0.003 or more, a sampled pixel) at half or more of what it changes drawn
  with nothing else of the room (`heroAlone`): held to 0.04% of the frame, the ranger in his dark green, from above
  zoomed out in the west leg lit by the lantern alone, read 0.02 to 0.03% and failed, plainly shown in his picture;
  counted from 0.01, the mage's robe read hidden there. The first eye to break each rule is pictured
  (`trialtunnel-broken-<rule>`), and `--eyes` runs the eyes, the walks in and the boom alone (2 minutes). Each rule (the dark, him shown, the
  chamber seen from the stands that open onto it, the caps from above, the chamber's lights out) has its canary
  (`--canary room|chamber|caps|lights`); the chamber eases in, so each stand waits 60 frames before its turns.
  Two eyes round the bend from above read 1.45% of the chamber on a loaded PC where they read 2.82%, and `lab
  check` passed or failed them by the PC's load: a boot slow under load opens the performance prompt ("The game took
  long to load") at the top of the screen, over the chamber from there (shown at once on an idle PC, `askNow`, the
  eyes read 1.45% exactly). `trialtunnel` and `trialzoom` read with it put away (`withoutPrompt`,
  `trialPrompt.ts`). Their frames are read whole too (`wholeFrame` in `light.ts`: the engine's reads of its
  frames let land, then drawn again while a pipeline the frame asks for still compiles aside). `--fog --fog-head` reads the steps' head alone and `--glides` the others' glides
  alone, so `lab check` runs the tunnel in three parts side by side (`TRIALS_PARTS` in `node/check.mjs`).
- `trialWalkClip.ts`: `lab trialfight`'s walk reads how far a guardian's legs stand through what hangs over them
  (round 18, Kenneth: no leg clipping through the tabard or plates): each tabard by its plate's outline and faces
  in its joint's space, each tasset by the least radius of its shell in bins of angle and height, against the
  thighs' and knees' vertices, every frame it isn't acting; past 1 cm is a fault, and its deepest frame is pictured
  from either side (`trial-deepstone-walk-legs`). The tabards swung by the thigh's Euler before the leg IK read 55 to
  106 cm: what hangs is posed after the IK, from the thighs' quaternions. Swung by the thighs alone a bent knee and
  its calf still came 20 to 49 cm through: the tabards now swing the least that clears the legs' plates
  (`clearSwing` in models/deepstone.ts) and ride out off the belt where a raised thigh's top meets them (`rideOut`),
  the front one narrowed to hang between the thighs. A commit whose joints are unnamed reads nothing and says so.
  Its canary (`--canary`) walks the Guardian with what hangs held still (`GUARDIAN_WALK.skirts` 0): 118 cm.
- `trialWalk.ts`: `lab trialfight`'s walk measure: a guardian set on a lane over the island's open south floor
  (`WALK_LANE` in trialFight.ts) walks at the hero, stood at its far end and seen from above, and its ankles are read
  as its model poses them for 180 frames after 60 to settle. A planted foot (its ankle within 1.5 cm of its lowest)
  may slide 1.5 cm a frame, an ankle may move 3.5 times the body's and 1 cm more. Left out of the read: a frame the
  body was pushed (a prop, a foe), one its leg IK was off (`Enemy.seenNear`: out of the camera's view the IK lets go
  and plants the feet afresh as it comes back, a 60 cm jump), one in an action (a slam as it reaches him); the walk
  must be seen half the read. What went wrong first: walked at a hero across the stone, the Guardian found no path 2 m
  wide through the ruins and pressed into the altar's boulders (the battleground's room is phase B's), the canary's
  walk wedged where the first left it, over the shoulder the camera behind him lost the foe half the read, at 4 cm an
  ankle rolling round its heel read as a 2 cm slide (`lab feet` reads a sole for that), and read 30 frames after
  it's set on the lane the IK's fresh plant read as both ankles jumping 26 and 40 cm. Its canary brings the
  Sentinels' old walk back (`GUARDIAN_WALK`: its cycle snapped to sixths, no leg IK): snapped alone, the IK kept the
  feet planted and the canary passed clean. It reads how far forward a thigh swings too (`thighForward`, from the
  hip's joint to the knee's along its facing, at most `KNEE_MOST`): Kenneth's round 16 found the knees "going up to
  high", and the read showed the guardians walking in a crouch, their hips their legs' length over the floor with the
  sabatons lifting the ankles 0.16 off it, the knees bent 55 degrees on a planted foot and the thighs swung 65 to 73
  degrees (`STAND_UP` in models/deepstone.ts: 46 to 56 now, their middle 39 to 41 from 52 to 54). Quicker, shorter steps
  (`EnemyDef.gait`) and a smaller bob and knee in the cycle moved it a degree or two: the leg IK takes them over.
- `trialFight.ts`: `lab trialfight` presses the stone's Begin as a player does and steps the browser too till
  the fight's foes are readied (their warm-up runs on its time). Its pictures are `lab.screen`, the camera placed
  behind him (`faceCamera`, `settleCamera`): `lab.picture`'s crops round the hero showed only him. But a
  Sentinel's wake and the Guardian's whole body are `lab.picture` framed on the foe itself (`at`), the hero stood
  behind it and the close-up's front his facing's: over his shoulder a column or he himself hid the wake, and
  framed from before the Guardian the camera stood in the Waking Stone's lightning (it's pictured from its side). The
  beam is pictured from above: over his shoulder it's seen down its length, a white blot over him. The Guardian is
  held at one spot by a frame callback and its attacks brought on by its bag's turn (`brain.turn`); the stamp
  needs its second phase (`fx('bossPhase')` first), and its lights its bag's third (`turn` 1), pictured from 13 m.
  The canary clears every circle on the beam's line: with the columns alone taken out, the fallen drum behind one
  still stopped it 0.2 m short of him. The rise's strip checks he's lifted to the stone's middle and no further, and
  pictures him drawn into its black hole (`drawnIn`: halfway and near its end, his size under 0.6 of his own). The
  Guardian is pictured close from behind and before too (`trial-deepstone-back`), where its plates' insides showed.
  `trial-colonnade` shows the standing and fallen shafts by the Sunken Stair. `trial-column` and
  `trial-column-break` show the first column of the Deep at eye level and from above, with its fallen drum.
  The two `-portrait` views frame the armour at the same relative distance with the UI hidden to clear the helm.
  `shardTiming` tests the outer lane before and after its beat and a target where lanes overlap. A cast may only
  hit once. Its canary puts the hero in the middle lane, which must already have hit at the earlier reading.
- `trialPressure.ts`: `lab trialfight --pressure --class warrior` reads one live beam against a raised shield,
  a turned back and a lowered shield. Use `screenNow` so taking the picture does not release the held button.
  Run as each class for the stationary fight. The hero wears a seeded set of level 15 Rare gear and casts
  attacks without movement or healing potions for up to 40 seconds. The Sentinels stay asleep. Check both
  sides attacked and stayed close. The hero must fall unless `--canary` keeps the guard timer up.
- `trialZoom.ts`: `lab trialzoom` turns the wheel in at the window's middle from where the camera starts (a run in the crypt and the Thornwood, the village, the tunnel, the chamber by the stone, the Deep; from above and over the shoulder: a pinch goes through the same `zoomBy`), reading the camera's target before and after: the wheel in never takes it out, three notches bring it in by 15% where it starts past the view's closest (a room's boom starts at its closest, 1.6 m), and from above it reaches `CAMERA.minZoom`. Out by `leaveRoom`, his own zoom and boom must be given back. On main the chamber's 0.75, the tunnel's 0.6 and the Deep's 0.95 stopped the wheel ("cannot zoom in the camera in top down"), and over the shoulder the chamber's wheel in pushed the camera out. Its canary puts the chamber's zoom as main had it (from its start out to 1.3) on the room's data, as the room
  holds it again whenever he leaves the tunnel.
- `trialZoomSame.ts`: `lab trialzoom --same` (some 120 s with its canaries) stands him at each of the tunnel's
  stands, the camera from above turned four ways, and reads the room at the zoom's farthest and its closest: what
  it cut (`cutNow`) and which of its parts are drawn must be the same, the tunnel's caps left out (shown to a
  camera over them alone). Every ghost and fade copy drawn (but a cover of the rule's: a slice's twin, blended
  whole, read with the covers) must carry `inLayers` and be flagged `ONE_LAYER` by the
  engine. Its canaries: the room cut from the camera's own eye (`ROOM_CUT.fromCamera` in src/game/rooms.ts) and
  `TUNE.oneLayer` 0. First run: 24 views, none differ, 12 ghosts each one layer deep; before, zoomed in under the
  cut height the arch stood whole and the chamber undarkened, and the arch's ghost stacked its stones.
- `trialSpots.ts`: `lab trialzoom --spots` (about 80 s; `--share k/n` runs every n-th spot from the k-th, as `lab check` deals them to three sessions) stands him at the spots play found wrong from above (before
  the mouth, facing the portal, before the arch close, the steps' foot from the chamber, the steps' head and down
  the steps zoomed in as close as the tunnel goes, in the mouth from the steps), turns the
  camera round each and pictures every turn 8 frames in, as the cut eases, and settled. Its first run showed the walls
  black over half their height zoomed in at the steps' head, the arch whole over him from over the chamber looking
  back, and the rule's third of the cavern's rock over the passage before the mouth, turned 90 (all since fixed);
  the arch close and the steps' foot showed the arch whole over the passage and the walls' caps stepped black either
  side of the stairs (both fixed). The slow load's prompt is put away before each picture (`putAway`): it stood over
  the arch.
  Settled, each turn reads the share of the frame the rock lies over (`rockOverView`, hidden against shown), held to a
  most a spot (`rockMost`): before the mouth turned 90, 18.2% with the rock by the camera kept as a ghost, 3.4% now
  it's opened whole (`nearGone`); facing on, the far rock's ghost reads 12 to 13% either way. Each turn reads too
  the most light the air's lamps add to a 24 px block of the frame (`trialAir.ts`, the frame with `AIR.lamps`
  against without, held to 0.03): the engine read a point light with no softness as 1 / d^2 close to it, and the way
  up's fill light, 6 m over the floor, was a white ball over the steps' foot from above (0.007 to 0.129 at every
  stand, 0.088 there; 0.003 at most since Bulwark softened it as a lamp). In the mouth turned to the steps, with
  him under the arch, the arch was taken away whole, and the hole cut in the front's rock for it showed black wedges
  either side of the steps (8,642 black pixels in their box, 54 with the arch kept): the rock read over 24.1% of the
  view, 13.6% with the arch kept (`rockMost` 0.18 there). Not the background: cleared to green, the frame's empty
  share there was 1.2% either way; the wedges were fogged surfaces past the hole, black in the fog of war. Neither the
  background's share nor the frame's black can hold it: from over the chamber the tunnel's dark by design is 0.4 to
  59% of a view. Its canaries, each caught by its own reading: the ghost near the camera kept (`TUNE.coverGone` set
  to `coverBack`) and the place's lights 60 times stronger (`airCanary`) in one pass over every spot, then the arch
  taken away under him (`ARCH_UNDER.keptByRule` false) in a pass of its own in the mouth.
  On the steps turned round, the tunnel's walls stand their whole height. `rockOverView` counts a slice's fading
  twin as its rock (`rock n fade`): hidden with the slices alone, a slice easing read as nothing.
  The spots marked `turning` (on the steps, and below the steps' foot, where the owner stood in a joined game) are
  turned a quarter at a time over 12 frames with the fades let go (`holdCutFades(false)`, then held again): held at
  once, as the rest of the command reads the cut, no twin was ever drawn, and the read passed the flash play saw
  ("briefly geometry blocks after cam rotate, then renders fine"). A frame recorder in his own game (`lab join`)
  found it: slice 15 drawn by its twin 65 frames, 450 ms, each way, as the view turned past it. A twin is a blended
  copy the houses' rule doesn't open, so it stood whole over the screen. A twin drawn plain as it turns is a
  problem (a twin made a cover of the rule, `TWIN_COVER`, is opened round him as its slice is); its canary eases
  through plain twins as before (`TWIN_COVER` off): drawn 8 to 11 frames of 12 there, none now.
  The spots marked `slow` (either side of the arch, from play: "if you rotate camera here, you will see flicker")
  turn the camera once round him two degrees a frame first (`trialFlicker.ts`), each slice's cut read every frame:
  cut and given back more than once each is a flicker, and a switch whose twin isn't drawn within 3 frames after
  is a pop (a fade steps before the room's cut, so the twin shows from the frame after). Every slice switches twice
  a turn there, 4 or 5 of them; cut at once (the camera turn's fix before, its canary `SLICE_CUT_AT_ONCE` on, a pass
  of its own: planted with the plain twins, no twin was drawn and those went unseen) every switch popped. Each spot
  reads the shaft of light over the stone too (`trialShaft.ts`): the eye within 1 m past its foot's half width with it drawn
  over 5% of its strength is a problem; before the stone facing the portal the eye stands 3.0 m from its axis
  (drawn at 0.73 before, none now), its canary the shaft drawn whole there. `--only <text>` runs the spots whose
  name holds it, and says a canary whose spots it left out unread.
  The spot with a `blink` (the arch's foot, from play: "flickers ... right before it becomes solid") is swept half
  a degree a frame through a few degrees and back (`trialBlink.ts`: a pixel lit or dark for one frame alone is a
  blink, counted in the rock's foot frame by frame), then again with each part of the rock taken out (its relief,
  its shine, the layers' drawing, the ghost feet, the twins, the slices), each saying what it adds. Swept back, a
  slice comes back drawn as its twin, and its twin in layers (`inLayers`) speckled the foot pixel by pixel the
  nearer it came to whole: 36 to 176 blinks a frame over the sweep back's last 8 frames, 4 to 13 with the twins
  blended whole, as with the twins or the layers taken out (the thicker cracks and the ghost feet changed nothing).
  Over those frames it's held to 30 (`stipple`), its canary the twins in layers again (`twinsInLayers`). The
  owner's clip of it, frames 96 to 98 at 60 fps, shows the same hatched stipple at the foot, then a dark strip.
  Below the steps' foot turned 270, the front's wall over the portal is 26 to 28% of the view, beyond him
  (`rockMost` 0.3 there).
- `trialZoomRock.ts`: `lab trialzoom --rock` (about 60 s) stands him at each of the tunnel's stands from above at
  0.8, turned 0 and 90, with the rock cut by the room's own slices (`ROCK_COVER` off) and by the houses' rule, each
  pictured and saying how many of his pixels it shows (drawn against hidden at one moment, from 0.003 of light as
  `HERO_CHANGE` counts: from 0.02, under the rock's ghost he read 19 of 383 pixels where the picture showed him
  plainly). The rule must show 90% of what the old cut did wherever that showed 100 or more; what stands between the
  camera and his chest is named with a failure, and the rule's and the fog's share. First runs: with the rock's own
  ghost at a half, rock 2 hid him down the steps and at the mouth, turned 90 (8 of 546 pixels at a half, 242 at the
  houses' third); now every view within 4% of the old cut. It reads too, at 0.8 and as far out as the room's zoom
  goes, how much of the frame the cavern's slices and their ghosts draw (`rockOverView`: the frame with them
  against without them): the rule may lay no more than a point more than the old cut. With every slice left to the
  rule, turned 90 down the steps and at the mouth it laid 25.8% and 27.2% of the frame where the old cut laid none,
  the slices between the camera and him a third whole across the chamber's floor (from play: "this geometry in my
  face from high up, is not expected"); with those the eye stands outside of cut whole, 0.0%. Its canary turns the
  houses' rule off (`TUNE.houseRule` 0), the rock left whole where the room no longer cuts it, which must be caught.
- `trialCovered.ts`, `trialFades.ts` (with the houses' rule on the rock): the cover's rays pass a cover (a material
  marked `cover`) where the floor behind it is seen (`seenShareAt`, 0.5), as the engine opens it there, and count
  the floor only met from above (its face up): read as any rock, the rule's rock covered 38% of the frame before the
  Waking Stone where the picture showed the floor under its ghost, and passed through over the chasm, the rays met
  the island from below past its cliffs and water (1 to 1.7% of a frame). The fades switch to above by V, the glide
  whole (`glideAbove`): `lab.useView` cuts the glide to a frame, and the rule, which comes in with it (the roofs'
  ghost, `coverRuleNow`, by the view's share), read as come at once; the arch has no ghost of its own under the rule,
  so the rule's shares stand for it.
  The canaries of the room's own cut from above (the zoom out to 1.3, the walls cut by their foot) run with the
  rule off for the rock (`withRoomsOwnCut` in `trialZoom.ts`): under it the slices are never cut from above, and both
  were missed, nothing planted reaching the measure.
- `trialCovered.ts`: `lab trialzoom`'s cover (`--cover` alone, some 130 s), the chamber and the Deep from above at
  their outermost zoom, at the outside's stands and three before the tunnel's mouth, each turned four ways: the
  share of the frame where the rays' first hit is anything off the island's floor with that floor behind it, named
  by what covers it, with the eye and the slices cut (from play, "you only fixed part": the front's rock over 48% of
  the frame before the stone; the tunnel's portal and steps beside the mouth). Read a frame after the eye settles,
  the room's cut was the view before's (`settledView`, `CUT_FOLLOWS`: it's cut before the camera is placed in a
  frame), and the rock stood over half the frame where the game had cut it away. The cut by the rock up to the
  eye's height took it to 3%, the slices crossing the line to him cut from high up and the tunnel left out from outside to under
  1%. The chamber's floor ends at the portal's face (`FLOOR_ENDS`): past it the arch stands over it as built. Its canary cuts the slices as they were (`SLICE_CUT_OLD`), read apart from the chamber's own.
- `trialOutside.ts`: `lab trialzoom`'s outside, the chamber and the Deep from above at their outermost zoom, from
  the middle, the stone and 8 stands round the island (one in the tunnel left out), each view turned four ways, a
  64 by 36 grid of rays through the frame. A ray is outside where it meets nothing, a slice's rock on a face that
  looks out of the cavern, or anything further out than the cavern reaches at its bearing (its slices' rock and
  its tunnel; the chasm's water is its floor). The rock is two-sided for the rays and a back face passed through,
  as the frame draws it. Ways that read wrong against the pictures: one bearing (every first view from the top
  view's default turn read clean at 1.3); any rock reached past a wall's back (the far wall's inner face over the
  chasm, a fifth of a clean frame); an up face past a wall's back as a wall's top (the far walls' ledges, 5%);
  the eye before the zoom eased there (some metres short). Each reading names what its rays outside met most.
  At 1.3, 6% (the void past the walls turned west); at 0.85 under 0.5% everywhere.
- `trials.ts`: the shut stair held at must be heard (`shutCrack`: round 15's "satisfying sound", its fallen stone shoved, `rubbleSounds.shut` counted as the hold tries it; the lock is the game's own `trialsLock`, put back so after the canary lets it go). What it sounds like and how loud is `lab sound rubble.shut` (-37.5 dB over its loudest half second); going down plays the teleport now (`lab waysound`).
- `trials.ts`, `trialsCavern.ts`, `trialsStone.ts`, `trialsTunnel.ts`: the tunnel and the chamber's pieces (`trialsTunnel.ts`): pictured over his shoulder as he arrives and goes down, and from the free camera; the stair up climbed with W held from the way up's stand (`stairUpClimbed`: how far, his feet on its slope, Climb out's reach every frame; it found the guard round the island's edge stopping him short of the mist's box), the stairs walked with W held, his body's height (`obj.position.y`, never `pos.y`, the floor's plane) held to `groundHeight` within 0.25 m (the game damps it, so it trails a ramp by 0.21); every point of the room as drawn within 120 m (a merged mesh hides a stray part's group, so it reads the room's meshes as merged); the walls from 192 eyes, a slice cut more than π/16 off the eye's way a problem, its canary the slice across cut. Round 6 pictures the crack looked up from the tunnel (its daylight over the
  rockfall), a boulder up close, the rim's stones, and the towers from back on the island, 10 m up (round 7: from a
  step past the rim the nearest tower filled the frame like a wall), and from the rim at a man's eyes (round 8). The chamber is walked at its rim 7 ways from its middle, W held till he stops (`walkTillStopped`: held on against the guard, his legs were thrown), and must stop 0.3 m short of the rim or more; its canary lets the wall go and he must be found past it. It says what the engine draws through his eyes and at the rim (`countedFrame`), and pictures the drop and the roof from the free camera. The stone's light is read off the engine's frame in a box round its middle, frame by frame over 6 s (more than one whole pulse of 0.22 a second): at its dimmest brighter than the frame round it, rising over its dimmest across the pulse, and its rises through its middle (with a margin, so noise counts none) under 1.5 a second. The stone's group hidden is its canary. The crack before the quest is held 1.5 times its hold and must leave him in the village (the canary lets the lock go). Hollis is asked at wave 14 and 15, his talk's lines shown by a click before its replies are read. With the quest taken up the quest card is laid out as `quest`'s check has it and no two of its lines may overlap (`trialsTracker.ts`, its canary `quest`'s title on one line): the step, said on one line, ran past the card's edge on #1130's preview, cut mid-word, and no check had shown the card with this quest.
- `trialsCost.ts`: `lab trialscost` times the Stone Chamber's frame on the engine's GPU clock where the player stands
  (through his eyes at the way in, over his shoulder at the rim, as `lab trials` counts them), played as a device
  (`--device phone`: its screen at more pixels, its quality). The GPU is shared, and one tree's median read 122 ms
  in a run and 29 in the next: each stand is drawn whole first (`drawnWhole`), and the best quarter of 48 frames
  is said beside the median. Its canary is the frame drawn twice, read at 1.5 times once or more. The chamber is
  reached through Hollis's quest and the crack (`intoChamber`), which `perf --device` never walks. Then the
  Guardian's Deep (`deepTimed`: the stone's Begin pressed, `begun`) over his shoulder and from above, with what its
  build kept on the GPU (`TexturesMade`, the textures made less those let go: 13 maps, about 2.3 MB). Each stand
  names the frame's five dearest parts (`gpuParts`): the way in read 34 ms in one run and 8.5 in the next, its draws
  and triangles the same, and only the breakdown says whether a slow read is the scene's or the GPU's other users'.
  `--device laptop` can't draw the chamber: 25 times its pixels is 16560 by 8407, past WebGPU's 16384.
- `trialsCrystals.ts`: `lab trials` tests every crystal shaft against its own rock and the rock it grows out of as drawn (`CRYSTALS_GROWN`, dev builds: a room's merge joins every rock mesh into one), never against the shape the game roots it by: every corner of its foot 2 cm inside, and nothing of it in rock again past where it comes out (a pass through a dent of its own lumpy rock is counted apart, no fault). Inside is by the parity of the faces a ray crosses, three rays voting: winding is never read, as the towers' faces are wound facing in. Straight up, the rays ran along the towers' upright facets and their count flipped deep in the air; they climb at 45 degrees three ways round. A wall cluster is read against every slice and the roof (a ray from by a slice's edge crosses its neighbour). Before round 17's fix (read as a whole room's rock): 849 of 1,252 tower and cliff shafts with a foot in the air, 86 of the floor's 132, 101 of the walls' 360; now none. Its canary lifts a tower shaft out till its foot is 0.3 m out of the rock. Close-ups from under a cluster were tried and dropped: a free eye near a wall has its slice cut away (black), and under a tower its dark rock filled the frame; `trials-towers` and `trials-towers-eye` show the clusters as played.
- `trialsSpires.ts`, `trialsInside.ts`: `lab trials` tests every stalagmite against the island's rock as built
  (`TRIALS_ROCK`, the merged rock's geometry and its pieces' runs of points, dev builds: a room's merge folds its
  mesh away, so it's read off the record, not the mesh): no point of a spire inside a rock or another spire, nor of a
  rock inside a spire, a point inside a closed piece by the parity of a skewed ray's crossings (`pointInside`, unit
  tested: an axis ray lands on the corners two triangles share). With the placement's clearance off it read round 7's
  fault, two spires 411 and 83 points into boulders. Its canary moves a copy of a rock onto the first spire's foot.
- `trialsUnarmed.ts`: a room is shown in the village's place, and the chamber's cavern spreads over the training
  yard's ground: there the yard's test armed him and the yard's dummies' names showed on the cave wall (Kenneth's
  round 9). He's stood over the yard's middle in the chamber: unarmed, no name shown; its canary in the yard itself.
- `trialsWays.ts`: `lab trials` walks the hero from the grass beside each of the hall's wings to the sunken stair's
  stand of himself (`walkTo`, the walk's planner, as a click on it sends him), and fails a way he doesn't come by or
  that crosses the hall's middle line before its back (Kenneth's round 14: "make sure accesible from both sides").
  Its canary lays a row of stones across the west way, put into the place's own obstacles and taken out again (the
  planner's grid is made afresh when what stands changes, `standingOf` in src/world/walkPath.ts).
- `deepstoneBeamWidth.ts`: `lab trialfight` holds the Guardian's beam to the width it hurts (round 18, Kenneth of
  366.png: narrower, dimmer, its warning as wide as its hit): its warning's lane once locked and its glow as it
  burns each within 5% of `DEEPSTONE.beam.width` (0.8 m, from 1.3), its haze within 1.2 of it breathing (it reached
  1.57) and its core inside the glow, read off the meshes the engine is handed. The warning was a thin line 0.12 m
  wide round a hit 1.3 m wide, and its haze 2 m. Its canary draws the beam as it was (`holdOldBeam`). A commit
  before round 18 names no width mesh: its glow is read as its narrowest stretched glow there.
- `walkHands.ts`: `lab walkhands` reads each hand's wrist, knuckles and last joints against every shown mesh of his body and clothes but his arms, placed as drawn, every frame of the chamber waking's walk. Inside only a closed mesh (an edge bounding one face alone makes it open, corners welded by place) and only where rays from the point cross it an odd count of times: by the nearest face's facing alone, a thin hem read his fingers 8 cm in and then 15 cm out a quarter second apart, and a hip pouch's edge read them 30 cm in, hanging beside it. The waking is held 20 frames at the read's start before it's read: its first frame is drawn before its pose is laid on.
