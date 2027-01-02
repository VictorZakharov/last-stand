# Highwarden Road and the quartermaster

The road shares a gate with Wardenhollow and a bridge with Highwarden. The team, village, ward and stock ledger need to agree on where the cart is and what it carries.

## Travel and dispatch

- `core/sounds/highroad.ts` listens to the feet in the translated road group before the gate
  crossing. The first hoofbeats went missing when the listener required the player to be in
  the same room. Keep the river on the public road and castle clocks. The film uses the same
  events on an offline stereo bus. Convert mono dialogue before mixing or it folds the river
  down to one channel. The short rising bells belong to the reward grant, after the
  farewell. Listen through the return to play and check the destruction run stays silent
  at that point.

- `meadow.ts` keeps the tile grid and masks in village space when the road becomes
  active. Account for the village translation in the camera, frustum and material
  together. Otherwise the grass disappears beside the open gate on the first road
  frame. Check both edges of the road in the departure film as the axle crosses.

- `talkShare.ts` measures outdoor escort detail separately from indoor dialogue. Keep measuring
  after the cut so a device that holds the resolution can keep it in play. Leave manual settings alone.

- `wagonAlarm.ts` starts each ambush with the wagon's current health. Old damage must never
  trigger another plea for help. Run `lab wagon --canary --film --class ranger` to check zero HP,
  the pause in Rowan’s final take and the return without a reward.

- `wagonOpening.ts` fades the live camera before the opening shot. The approach clock
  runs while the player walks, independently of the dialogue clock. Shots of the team
  use offsets from the axle. The reaction shot uses
  the hero's village position directly. Adding the axle twice filmed an empty meadow even
  though the hero and the head solver were correct. Inspect the Nod frame in the departure film.

- `highwaymen.ts` splits the coat over both thighs. Seat spare arrows and case at `quiverSeat`
  and weight slings to the belt. Inspect from behind during reload. Check grips, string and
  quiver clearance with `npm run foes -- brigand outlaw --act attack,walk`.

- `wagonWalk.ts` steers the feet around the cart and lets the eyes lead each bend. Keep the
  waiting actors on their first marks from the moment the road is visible. The last shot
  returns to the player's own camera while the hero is still walking. A view behind the
  gatehouse can clip its roof or trigger the long-distance fade when control returns.

- `rooms.ts` and `roomsAhead.ts` share the Highwarden approach, hold and opening. The solo bar
  uses the engine's retained backdrop. Keep drawing the moving UI, keep simulation running and
  always draw co-op in full. Start the indoor workers early, then give the indoor builder only
  spare time as the hero explores. Check the first real outdoor draw as well as play after the bar.
  A short bar can simply mean the walk took longer. Report the time from the click too.

- `wagon.ts` runs the public Highwarden road and The Last Wagon as private village fights like the Deep. The east gate is for walking. Only the conversation at Odo’s shop counter offers the harder escort. `wagonTrip.ts` owns ambushes and wagon health. Damage and failure remain visible even when the tracker is folded. `highroad.ts` shows adjoining scenery on the approach. `crossRoad` moves the local origin for hero, camera and walk target together. Keep the guard and receiving crew ready before the player reaches the bridge. Feed the escort clock to `escortDelivery` across the bridge and leave it running for the receiving crew after the player and axle pass inside. Hold the team inside the ward for Rowan’s thanks, then grant the escort discount. `lab wagon --walk` and `--canary` check ordinary travel and failure respectively. Neither earns the discount.
- `wagonOpening.ts` stages the meeting at the east gate. Ask Odo about The Last Wagon, accept the escort, then walk from his shop to Rowan. Use a negative opening clock while the player walks around the rear wheel. Start the dialogue after the player reaches the clear side of the axle. The journey clock starts only at `SET_OUT`. Keep the spoken cues and captions together in `data/wagonSpeech.ts`. Check the first bend and the complete handoff with `lab wagon --departure --film --class ranger`, then the bridge, thanks and reward with `--approach --film`.

## Village routes and the road

- `arena.ts` flags the translated scenery as a backdrop for `shownPlace`. The player's active stretch
  owns the light rig, whichever group was registered first. Unloading Highwarden must leave every
  shared tree used by the village or wagon road intact. Check both crossings with `lab wagon --detour`.
- `brokenBay` in `wagonStops.ts` supplies the surviving boards for rain and geometry. A whole roof box
  sheltered the broken side but left rain under the longest boards. The bench belongs opposite the dry bay.
- `wagonTrip.ts` keeps the load on the road when the escort steps back under the arch. Living raiders
  and the wolf stay in the scenery, outside the village combat list. Return the same actors on re-entry.
  An unescorted crossing still ends the public road trip.

- `roadWildlife.ts` keeps the animals on the same ground as the hero and wagon, including after
  an encounter. Check the gate from outside and the reactions on foot with
  `lab wagon --woodland --film --class ranger`.

- `highroad.ts` keeps the forest in the meadow cut as soon as the village opens with Castle enabled.
  `readyHighroad` shares the room build with the escort and `roomsAhead.ts` holds it across a visit
  to Odo. A distance switch made the entire wood vanish in view. Thin small plants through the
  quality settings and leave both bends' views of the cottage open in `wagonWoods.ts`.
- `walkPath.ts` tests the winding verge on demand. Its 294 m square has over 1.38 million quarter-metre
  cells, and the generic wall's circular interior would treat ground outside the banks as walkable.
  `tools/castle/test/roadApproach.test.ts` checks the first click, the outer limit and the view to the porch.

- `wagonSurface.ts` gives the forest mesh, its decorations and the walk grid one height sampler. Keep both ends on the shared footprint from `data/wagon.ts`. When `arena.beside` draws two places, only the active sky shows. Both groups get `joinedRoad` so the meadow filler or the matching piece of the castle pass is hidden. Two surfaces at the same height flickered on the road. Check both directions with `lab wagon --walk --class ranger`, and the open and shut leaves with `tools/castle/test/villageGate.test.ts`.

- `cryptCourt.ts`, `rootArch.ts`, `villageWays.ts`: trim sits in front of the shared gates. Index flat reliefs for `mergeStill`. The Thornwood's larger rocks sit behind the smaller ones, each with its own hull. Let the glowcaps' rims and spots glow, as glowing across the dome flattened them at noon. Check both approaches with `lab village --only portalsHold,portalOverAll,portalReturn,walksAcross`. No two parts of the crypt's gate stand at one depth: its crest and its roof's ridge flickered (`--only cryptFaces`).

- `squareBenches.ts` keeps each bench as one mesh for the outline and the seat-height ray. `Seat.faces` fixes the sitting direction toward the basin along the full plank. Match the curb at both back feet and leave room for the Crypt road's first lamp at its initial spot as well as its final one. If the bench blocks the initial spot, `buildStreetLamps` never tries the shift past the curb. Check each approach with `npm run lab -- sit --round --seats fountain1,fountain2`.
  Check the rail from the last 10 cm of reach. If it hides a reachable spot on the plank,
  pass that spot to both the outline and E. Keep a body clear of each road edge.

- `wagonStops.ts` and `wagonElder.ts` share the croft, porch, grindstone and staff positions in `data/wagonStops.ts`. The map, trees and road relief also follow that site. Keep the woodcutter's separate portrait and dress in `castle/looks.ts`. The stone and left hand follow one crank angle through both grinding passes, inspection and greeting. Keep the cane foot planted. Check the paths, both grips against the props and obstacle coverage with `tools/castle/test/wagonStops.test.ts`.

## Neighbours

- `neighbourFace.ts` compares a listener's brow with the last pose sent to the portrait. Comparing
  consecutive ticks can freeze the brow at high frame rates. Keep every blink and talking mouth.
  `neighbourSpeech.test.ts` measured 193 updates in 600 listening frames, down from 600.
- `wagonElder.ts` keeps the work clock running even over 30 m from the camera. Sample both grips
  and the stone together. `wagonStops.test.ts` checks the first close frame and the exact crank angle.

- `neighbourSight.ts` casts between eyes in the ward. Use floor-relative heights for furniture and
  world heights for stone walls and gates. Test the upper landing, an arch and a partition side by side.
- `postTalk.ts` keeps both boots at the station and lets the head lead the shoulders. The visitor can
  approach the shoulder from either side. The next turn of the crank immediately takes the hands back.
- `wardSpeakers.ts` gives each hero a turn in a shared keep or ward. The room leader treats a casual pair
  as a single conversation. Calling either one releases both. Share identity, listener and speaking turn,
  never words or advice. `lab coop --scenarios neighbours --canary` measures both players' copies.

- `castleTalk.ts` uses the nine residents' own cards. Keep advice and return
  visits separate. Both can use the normal questions and Bram's ledger.
  `lab folktalk --resident quartermaster --film` follows one decision over two
  visits. Without a resident the check visits everyone at noon, walking up
  to Alder if he has moved between rose beds. On a short touch screen the
  close button replaces the duplicate Leave row.
- `forestVisit.ts` gives first aid priority over conversation. Remove the carter from the
  speaker list when the visitor moves behind him or a wolf comes close. The woodcutter
  uses the same quiet interval. Let the stone coast to rest while he listens and keep
  both grips solved even while he turns to the visitor. Check with `lab wagon --elder`
  and `lab wagon --forest --class ranger`.
- `followSpeaker.ts` keeps the path when a worker shifts a little, except
  near its end. Alder's last 27 cm into the rotunda left a visitor just
  outside the 2.1 m talk distance. Check `lab folktalk --touch` in rain.
  For keep workers, check the preferred meeting spot as well as the
  alternatives. Choose the route from the visitor's current storey before
  placing them upstairs or the spot behind Nell's table may be obstructed.
- `freightTalk.ts` registers a driver by name only between weighings.
  End the visit before the next receipt. Leave room around the slack
  lead for the outside sleeve as the driver turns towards the visitor.
  Check with `lab neighbours --area rowan` or use cedric, berel or athol.
- `neighbourDilemmas.ts` gives each speaker a choice and two consequences. The visitor's
  profile holds the suggestion. Save it only on a reply, then let that speaker remember
  it on a later visit. `lab neighbours --area wall --offer second --film` records both visits.
  When jumping directly to a wall post, let the minimap worker finish the gate first.
  Keep its measured wait in the report so a slow map is visible.
  Piers, Giles and the woodcutter can ask a second question after reporting
  the outcome. Keep the original choice for the next exchange by the fountain.
- `neighbourGreetings.ts` takes the individual post before the job. A remembered choice
  takes precedence over work chatter. The two minutes for a follow-up start after the
  last line and each speaker has a separate answer.
- `neighbourNews.ts` only offers the story to the two people it concerns. Keep the
  personal reply and the shared outcome independent. Mark the story shared only on
  completion. In the square, `lab neighbours --offer first --film` tests the decision,
  return and exchange. Film it as well as running the short check. Piers walks farther
  while the village title clears and can cross behind the visitor's shoulder.
  `lab neighbours --join` exercises an interruption. `lab coop --scenarios neighbours --canary`
  checks that the same visitor has the turn in both games and that a storm ends it.
- `neighbourSpeech.ts` samples an eased jaw and lip curve on unvoiced street
  lines. Pauses keep the lips together. Keep the listener's clock through reply
  choices or they blink at the same word every time. The spoken Castle lines use
  their fitted recordings. The partner in co-op only gets the speaking turn.
  Bring the last trace of a brow lift or smile to zero at rest so the face
  and beard meshes can stay untouched between blinks.
- `roadTalk.ts` lets a visitor bring news to each post after the wolf hunt, the rescue
  or the delivery. An overheard follow-up gets the button first. A speaker remembers the
  report only once the answer finishes. The carter can hear about the wolf, never his
  own rescue. Exercise the button in `lab wagon --forest --class ranger`.
- `spar.ts` stops the pair between rounds, never during a cut. Both can
  listen while resting. Leave the final offered frame available for E
  and let them face each other again before the next strike. Check
  `lab neighbours --area yard` and the contacts in `sparTalk.test.ts`.
- `game/sharedWeather.ts` saves a sample of wet ground and sky with the village, road and castle
  every 16 seconds of place time. Use `PlaceLife.catchingUp` for a partner arriving in a storm.
  Undrawn frames already run the ordinary forecast. `sharedWeather.test.ts` checks late arrivals
  and handover in all three places, including frames skipped by the renderer.
- In `villageStorm.ts` and `villageFootway.ts` choose stair lanes before departure and send the
  choice with the weather cue. Recheck a late visitor at each bend while the lanes still
  coincide. Keep positions current on undrawn frames. `lab weather --village` follows
  both journeys past a visitor on the western approach, all the way back to the square.
  `footLeader.test.ts` compares lead and guest stops and the cues sent during a crossing.
  `villageShelter.test.ts` checks an occupied stair. `hallRounds.test.ts` checks the east
  terrace, roof and each cut at the flower boxes.
  Include the chosen wait and apron clip in the stop comparison. Alys can reach the planter
  on opposite sides of 11 a.m. on two machines. Advance the shears on route time, including
  off-camera catch-up, then pose them without adding a second frame.
- In `villageGreeting.ts` use the village leader's listener and shelter order. The visitor's
  player can be on another machine. Share the speaker and turn with the other players and
  keep individual replies in the visitor's profile. Check the release at bad weather, a
  parting and a change of leader with `villageTalk.test.ts`.

## Road combat

In `highwaymen.ts` the cleaver trail follows the bevel during the downstroke in the wagon room.
The arrowhead glints when aim locks, 0.18 seconds before each shot.
`lab wagon --class ranger --bandits` checks the sweep and both arrow trails.
Throw wood chips only on a confirmed cargo hit.

## Measuring the road

`lab rust --village --realtime` counts draws over five seconds of real frames with GPU fences.
Add `--depths --boot medium` to compare depth passes and opaque shaders in one boot.
The final run repeats the first to expose thermal drift. Discard runs that compile pipelines.
`--backdrop` measures the road, hides its children and restores the same view. The difference
is an upper bound on savings from culling. Use the visible road for gameplay measurements.
`--census` also hides the dais heroes, forge, fountain neighbours and meadow in turn while drawing.

## Map pages

M opens on the local detail of either settlement, or the full map on the road between them. The gate, the waymarks and
the player's arrow all use `roadMap.ts` to turn the road onto the sheet. Its ends meet the village arch and
the castle's bridge. The castle painting uses the ward plan and the village detail still uses the minimap's
painter. The village's names only start walks when the hero is there.

Zoom changes the painting on the existing eight leaves. Include the page in the paint key on each panel
and on the kit picture. Reusing a picture by size alone can keep the previous painting under the new names.
`npm run lab -- wagon --map` follows the two joins metre by metre and opens both details in the game.
Use `--screen 844x390@3` for touch controls.

## Ward preparation

- `wardFloors.ts`, `wardPrep.worker.ts`: run the marble recipe near the arch, the two floors only when the ward
  is requested. Start the grids with the chunk and keep them by worker hash. Transfer their buffers. Keep the page recipes for a refused worker and the studio's synchronous build.
  Bake both slope grids before transfer, including on a cache hit. Deriving them on entry cost 15 ms in one frame.
  Adjacent squares share unrounded height samples. `castle:test` checks every cell against independent squares.
  Build leaves directly in each cell's buffers. Reuse a single tuft, restoring its indices before each crown
  turns the faces outwards. Skip building flowers and both rose shapes on trees and ivy that have none.
  Keep yields inside the earth sheets, turf rows, trees, ivy, flower beds and horses. The room budget only applies between generator
  steps. In CKQT-P4E1 one opening task took 1.4 s. The ward's grass alone used to run in a single step.
  `roomBuildShare` reports milestones. During a direct hold, `roomWhileHeld` steps only to the first
  yield after the zero mark, when workers are running. Attaching batches during E cost a 102 ms village update
  in AXK7-H6ZR. Keep that yield before materials. A map walk can keep building. `lab castle --cold --canary`
  checks the E strip against the hold and catches the old 24-step fill.
  The worker paints the ward's surfaces with the page's recipes. Wait for the pixels before upload, not before
  building with their materials. Faces here use their own 512 by 256 maps and at most the medium head mesh.

## The bridge and stores

- `company.ts` keeps Bram facing the workbench on the short step to and from his quill.
  `benchStep.test.ts` checks the planted boot and timing. Film `bramorders` at 57 s,
  hour 12.15, through the blade pickup. Keep checking `storesHands.test.ts` on both
  columns of the order sheet after a change of stance.

- `armourDetail.ts`, `armourExchange.ts`: the watch rack has five reserve slots and two for handover.
  Read `equipmentAt` for stock. Keep the ready sword in the count and the repair sword out. Seat the
  crossguard on the hooks before releasing the hilt and clear the thumb before the sideways reach.
  Use the walking rig in `armourExchange.test.ts`. An idle stand-in missed the wrist bend on the
  inner grip and the 91 mm step back to an old foot target after a pivot. Turn with the walker's
  stance width and call `gait.place()` once at the handover back to walking.

- `lading.ts`, `unload.ts`: the millers rest at their benches until kitchen issue. The supply clock can skip
  18 seconds after the cart leaves to recover a hold at the basket gate. Starting the querns in that break
  snapped a porter's hands onto a moving crank. Check both handles in `lateDelivery.test.ts`.

- `quartermaster.ts`, `storesBook.ts`: forecast losses only after weighing. Bram signs once per
  round after the last weighing. Work stops 4–6 park the blade, inspect Ironbridge lots when due
  and write. Leave the blade on its supports until he reaches stop 0 again. The cellar bell and
  the ledger share `DISPATCH` on the delayed supply clock.
  A new escort can reuse a signed morning slot. Check the weighing time even on the same row.
  Run `storesHands.test.ts` for all 24 orders. At the top of the right column the nib used to
  miss by 36 mm. Let the right shoulder come forward before touching down and leave the inkwell
  on the near side, in reach on both pickup and return.

- `swordWork.ts` seats the hilt before posing the right hand. The blade runs along +Y from the grip and
  its upper face is +Z. Keep the point clear of the knee on the walk. By the brazier stand off to one side
  of the light, which is at face height. Keep the tip at least 20 cm below the hilt when oiling.
  Unfold the cloth before lifting it, then return it to the belt between passes.
  Aim the index from its knuckle to `riderPeg` in the keep frame. Keeping the palm normal vertical left
  every finger pointing along the horizontal, below all nine places.

- `wagonStage.ts` keeps the team on one axle path from dispatch through the east arch. Both sets of scenery share the sill. The road ends at the same axle position and heading as `freightAt(-31)`. Keep the team out of both the room merge and the shadow bake. The forest and its navigation grid use the same verge from `data/wagon.ts`. Only Highwarden owns the bridge, river and grille. Keep the grille's fixed outline out of ground collision and use the moving bars to block the passage while shut. `lab wagon --film --approach --class ranger` checks the approach and handover to the ward's regular freight route.
  At dispatch convert the road-local target to world space before aiming the neck. Check the actual
  head against Odo, the player and the moving halter with `lab wagon --departure --class ranger`.
