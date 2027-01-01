# Co-op's checks

What was learned writing the page's side of `lab coop`'s scenarios (`page/coop*.ts`), one bullet a module, moved out of
[`AGENTS.md`](AGENTS.md) as it passed 60k characters. The rules there hold here: each note in its alphabetical
place, never at the end.

<!-- sorted -->
- `coopAiHeroes.ts`: a Versus room's AI hero against both pages on the foes' side (`ai-heroes`). A page function
  is called with the lab first (`coopAiHeroes(lab, step)`): written as `(step)`, it took the lab for its step, did
  nothing, and the portal "took no mob team". The guest's copy is judged by the nearest point of the way the host's
  hero went over the last 40 frames, as a copy is shown that far behind: judged against where he stood at the same
  moment, a charge read as a copy 6 m off. A mob team's own way out of a fight of AI heroes was missing: the host's
  Leave the run was hidden, the AI hero counted as a partner fighting on (`runsOthersFight`), and the run could
  end only by his fall; it takes him out with it now (`aiHeroesLeave`).
- `coopCastleMap.ts`: a partner on Highwarden's minimap (`castle`): both in the hall his arrow is bright, on the bridge
  dim, and gone out to the ward he's ringed at the keep's door on the map of the one inside. A map is read in the task
  that drew it (`drawNow`): read a task later the engine's canvas is empty, and every spot read nothing. The one inside
  stands by the door for it: from the hall's middle it lies outside the round as the map opens.
- `coopChair.ts`: a partner drawing a chess chair out and back (`chess-chair`): each page logs the chair and the hero
  at it every frame, his wrists and ankles in the chair's own frame, and the two logs are lined up by the way he went
  (`lagOf` in `node/coopChairJudge.mjs`, unit tested), as his copy runs behind him by the link. A chair moved at each
  report alone passes every reading but the most it moves in a frame. A hand is compared only where his own holds the
  moving chair (it goes as the chair does): free, his two hands hang differently on each screen. An old pose shown for
  one frame passed all of these (seen in the film's stills alone): a hand or foot off its path for a single frame
  reads it (`flashOf`). His whole body hopping 3 cm passed that too, no hand or foot leaving its path alone: his
  head's height is held to his own's, frame by frame (`hopOf`). `InChair` reads him and his copy against the chair as
  they draw it, as `lab sit` does, and his copy is judged beside his own reading (`deeperThanHis`): his own motion is
  `lab sit`'s to hold. The film's two screens may set off on different feet, one trailing 45 cm and the other 25: his
  own does either, by where he comes from (`footTrails.ts`). Both logs stay in `out/coop/chess-chair.json`. The pose workers are waited for before each
  frame (`stepPosed`): stepped a turn at a time, his copy was posed once in 8 frames. Its canary takes the share he
  sends away from the host's copy, and pushes the chair out once he's gone.
- `coopCrowd.ts` counts living foes without the friendly-fire stand-in. Keep the crowd dazed, with twelve
  guest hits attempted every third frame. Six starts per hero measure the first 4 cm drawn. The guest times
  world receipt and playback, including snapshot application. The last 60 frames are for Chrome's sampled
  allocations under `onWorld` and `playWorld`, separate from the 324 timed frames. Low counts and missing
  movement must fail. A single 0 ms reading is possible at the clock's resolution.
  With `--threads`, repeat the last crowd three times after any smaller ones. Compare the marked host frames
  only against a build with identical marks. A peak in elapsed time may have little thread time. Keep Chrome's
  V8 events inside the section they interrupted. Adding them again would double-count the pause.
  Count the top-level MajorGC and MinorGC events of at least 0.5 ms CPU inside timed host callbacks.
  A collection's location doesn't tell which code allocated those objects. The same 60-frame tail samples
  the host with `--threads`, including collected objects. The page total includes lab work. Game bytes
  attribute each sample once to the nearest game function, including its builtins, stopping at lab code.
  Sites and callers are two views of the same bytes. Compare several runs, as V8 samples by byte interval.
  This measures JS allocation traffic, excluding Wasm linear memory, GPU storage and worker heaps.
  Chrome samples thread and elapsed clocks separately. A single thread cannot use more CPU than elapsed.
  Retain the wall time and count such pairs as invalid, excluding their CPU sections from every percentile
  and peak. Missing marks and backwards clocks still fail. Multi-thread totals can exceed wall time, but
  each component must be valid. The strict whole-image check requires every frame.
  Host hero time includes player work and the local solve with legs and skirt cloth broken out. The renderer
  total adds the bridge, local writes, draws, bodies and engine once each. Panels and preparation are separate.
  Partner CPU adds the disjoint pose sections back together. `pose local` is a main-thread solve. `pose apply`
  includes polls without a reply. `pose matrices` counts actual applications and times their world transforms.
  `pose send` measures submissions. Compare counts too, so skipped poses cannot masquerade as faster work.
  Give both pages the real work clock and restore it on exit. With the simulated clock, the 2 ms scene
  preparation budget never expired. Before incremental preparation a full walk ran every 601 frames.
- `coopHelpers.ts`: the party's pages aren't in its slots' order (a party of four's third page joined in slot 3):
  `coopHelperSlot` says each page's, and the node side reads the raise log by slot. `coopHelperShowsDown` holds a
  fall to every game, the host's word reaching the others a link's delay after his own.
- `coopJoin.ts`: the guest's joining bar is read on top where the engine draws it (`coverAtMiddle`): its box
  drawn at the screen's middle, no page element seen there, and the topmost panel there that takes the pointer on a
  layer under the bar's (the bar's own take none, so the engine's hit there is what lies under it). Read off the page
  (`elementFromPoint`), the middle was the engine's canvas once the bar was drawn by the kit (#973), and every coop
  scenario failed its start on "under something", on main too. Its `--canary` lays a panel that takes the pointer
  over the screen on the drag's layer, the bar painted again for it (`coopCoverJoining`): hidden, the other canary's
  bar reads nothing on top.
- `coopLobby.ts`: a partner's tag is composed of shared glyph slots since #1109 (`Label.composed`): drawn unless
  one was refused (`refused`), never by a slot of its own, which it hasn't.
- `coopLobby.ts`: Leave the run is pressed where the kit draws the pause menu's button, once the kit has drawn it
  (`lab.madeWhole`): read at once after `showPause`, its box was none and the hold went to the screen's corner,
  and every co-op scenario stopped there, on main too (#1140). The host's hall's Back is pressed where it's drawn
  (`boxOf`), the hero selection being the kit's. A hold that leaves the player in the run says where it pressed,
  what lay there and what the button heard.
- `coopPing.ts`: a ping's place on the minimap is read by the minimap as the engine draws it (`minimapDrawn`) at its
  zoom and round its middle (`MINIMAP_VIEW`): read as the whole arena on the page's canvas, right pings were 10 to 23 m
  off once the minimap opened zoomed in on the hero, and the finger's press landed on nothing. The whole arena is
  shown for that press alone, its spot being past the round otherwise.
- `coopPlant.ts`, `friends.ts`, `uiCoopRoom.ts`: a canary's fault in Play together is planted in the dialog's
  sheet (`plantInCoop`), stepped three frames and taken out after: the page's styles they planted reached nothing the
  engine draws, and `friends --canary`'s textOverlap, columns and layoutShift and the room's narrowed column went
  unseen. A tree that draws the dialog on the page (an A/B's older side) plants the page's styles still. `friends`
  reads the tabs and the code's line after three frames (`laidOut`): read at once, they "moved" as they were laid out.
- `coopPose.ts` follows one partner per page in the live relay walk. Use the mirror's frame id to match
  sent, received and applied poses. A completed pose may be shown on a draw that sends nothing. Keep draws
  without new poses in the counts and allow for a request already in flight at the start of the walk.
- `coopServer.ts`: with the fight on the server the guest's hero falls (`coopServerFall`, `Player.die`, as a
  blow past his life fells him) and the host's raises him (`coopServerRaise`: kept whole, stood 1.2 m off the downed
  partner and holding E at him every frame), each game reading its own hero and its partner as up, down or dead
  (`ServerSeen.self`, `partner`). The server rules the raise (`src/headless/fightPeer.ts` takes the host's
  `raising`); it raised him on both games (#1140 not reproduced there).
- `coopSocket.ts`: in `coopDelivery`, drain the actual worker queue on each page between draws. The seeded
  rounds go through Node once per turn to apply simulated arrivals. Including those waits in wall latency
  would measure the harness. Match the report actually sampled, count it once and require a scene draw.
- `coopStruck.ts`: an arrow struck a foe on its game's screen when its flight dealt the foe a blow (`watchArrows`
  in `coop.ts` marks the hero's own shot in its `update` and hears `Enemy.takeDamage` under it; a stand-in's own
  `takeDamage` never reaches it), not where it ended: the body nearest an end within 0.8 m of its edge took a mage's
  split bolt, which flies on through the foe it split off and can't strike it, and a bolt into the host's stand-in
  beside the foe chasing him (`shoot --class mage` read 4 of 16 struck as never counted on the host, #302).
- `coopTouchRevive.ts`: the touch revive's finger is put down and lifted between turns (`coopFrames` awaits
  `touchReviveTurn` before its frames: a frame's input is synchronous, a finger's events aren't), on the button
  where the engine draws it (`boxOf`), and the page is put back out of touch mode by two mouse moves once the
  scenario is over (`touchReviveEnd`), or the scenarios after it would play on touch.
- `coopVersus.ts`: Versus's steps on a page (`versusStep`: its side, the portal, a foe taken, a move pressed and
  counted on the simulator, let go), lazily imported by `coop.ts` so an A/B against a main without Versus loads.
