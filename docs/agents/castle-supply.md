# Highwarden deliveries

Paths here are relative to `src/world/castle/`. Measurements and camera names are in `tools/castle/`.

## Follow a shipment

Use the host hour and advance it with `--clock` for deliveries. The room's elapsed time alone drives
the household routines. The first cart reaches the ward at 06:00, then every half hour through 17:30. At 10:00
both the split sack and the broken seal are present. At 10:30 all four loads arrive intact. The studio
can start close to a late event by adding elapsed seconds divided by 3600 to `--hour`. Keep the hero
clear with `--hero 0,13` unless checking the blocked lane.

| Event | Seconds into the round | Studio view |
| --- | --- | --- |
| Road from behind the ridge, over the bridge | −54 to −21 | `cartwalk` |
| The watch inspects the load and signals the winch | −21 to −10 | `4.52,2.05,34.52,7.29,1.22,31.32,51` |
| Arrival through the main gate and up the ramp | −10 to 51 | `cartwalk` |
| The merchant passes the waybill to the clerk | 52–62 | `-23.63,2.7,-28.34,-21.8,2.45,-27.68,47` |
| Two bearers take the chest and set it on the scale | 51–84 | `loadrun` |
| The watch lifts and lowers the bar | 70–94 | `gatebar` |
| First cellar receipt | 100–120 | `--cellars binrun` |
| The second porter slides a catch pan under the frayed seam | 139–149 | `catchtray`, `weighpan` |
| The oil is checked and a rejected basket goes back | 237–300 | `loadrun` |
| The clerk returns the receipt | 305–315 | Same view as the waybill |
| The team turns past the tub and heads back over the bridge | 330–425 | `cartwalk` |
| First kitchen lift and transfer to the pantry | 466–485 | `--keep kitchenrun` |

## Where the load is

- `caravanRound` shows the approaching train before the bell while `supplyRound` keeps
  the previous delivery's accounts. A delayed shipment keeps its own timetable.
- `freightOrigins.ts` chooses the face, clothes, donkey and source on the waybill together.
  Use the round index even in the approach before the bell. At 07:30, 09:30 and 11:30
  Ironbridge brings swords, a shield and bracers. The lid fittings follow the chest down
  the lift. The service tunnel takes it to the armoury off camera. The clerk records its
  lot separately. Three deliveries of twenty measures of roots cover four meals of fifteen.
  On the fourth round a chest from the reserve comes to the larder at second 378.
- `inspectionBoard.ts` uses the underside of the writing board for the fingers and its
  upper face for the thumbs. Leave space between the feet for the hand to withdraw.
  Test both the position and the wrist angle. Fingertips touching the board once passed
  with an 83° bend at pickup. Use `-22.45,2.7,-27.76,-21.8,2.45,-27.68,46` at second 56.6.
- `gate.ts` builds the slot and sill separately from the moving gate. `land.ts` uses the same
  vault as the gate passage for the stone bridge. Keep the road level across both abutments.
  The raised gate waits for a visitor on the bridge to return before lowering its spikes.
- `waterRun.ts` puts live water inside the three sets of static boards. `workshop 30hz water`
  follows a full round and reads the last ring of each jet against its own moving surface.
  Count the last partial frame of flow. The empty return still reserves the ramp, including
  when a visitor holds up the carrier at the foot. The beam rests on its forks between rounds.

- `bayQueue.ts` owns the delay at the bar. Only the yard samples occupancy. Read `supplyRound` from
  the water crossing without advancing it. Pass `'indoors'` during kitchen and cellar visits,
  but leave the argument out when building a room in advance. On re-entry a carrier still
  on the road may hold a cart at a stop line. Never apply that brake to the whole absence
  or a meal the player already saw can disappear. A visitor can arrive as the bar descends.
  The watch brakes at that angle, still gripping the crank. Recover lost time between loads.
  An overdue round can cross the next half hour or the closing bell. Finish its last handover
  before starting the next round. A new morning starts a fresh book.
- `dayBook.ts` accounts in kitchen measures. At every point opening stock plus shipments equals
  loss, transit, stored, kitchen and cooked stock together. The oldest lot leaves first. A rejected
  basket never adds to stock. The reserve arrives separately from the west store. The kitchen takes
  its oil from there when the seal fails. Shelf counters follow contact with the rack. Book stock in
  the kitchen only once its shutter closes. The flour crock refills over four deliveries.
- `freightRoute.ts` follows the axle. Turn the wheels by the distance each side travels.
  `freightDriver.ts` pays out the loose end of the lead as the head lowers. On the ramp check the
  hoof's horn and the drover's sole against the floor. Measuring the donkey's root missed a downward
  toe curl at landing and a sliding outside hoof at the hairpin.
- `freightLead.ts` checks both sides of the grip against the moving legs, coat and muzzle.
  Watch the free end on the long strides and the span under the jaw on the way home.
  A fixed length and a knot at the ring can still put the rope through a knee or cheek.
  Sample every vertex near the ring. Coarser sampling missed the closest part of the jaw.
- `freightShaft.ts` in the studio checks the actual shaft ends, tug skin and moving flank.
  At 355–360 seconds, the inside shoulder passes the flared tip just as the outside hip
  swings towards the opposite pivot. The provision team needs its own 350 mm fit at the
  girth. The village keeps 312 mm. Key both caches by the fit and check the drover's leg
  again after moving a shaft outboard. The wheels also travel farther on the slope than
  the flat route length suggests.
- `delivery.ts` uses the flatbed's moving frame up to pickup. Raise the stops only once the skids
  clear them. The last kitchen tread and the keep plinth project into the bearer’s turn. The gate
  and hoist each move only when their passage is clear. In `porterGrip.ts` measure finger closure,
  the shaft axis and wrist angle as well as the centre of the fist. A correct centre can hide a
  twisted wrist.
- `freightCrossing.ts` gives the carrier already on the road time to finish crossing with both
  pails. A passer-by can hold him up for longer than an entire scheduled crossing. The team brakes
  before the straight crossing or the turn and starts again from rest. Waiting at the well or
  trough alone does not cover a stop halfway along the lane.
- `yokeTraffic.ts` follows the pail pivots, including the sweep on the spot. A clear path
  for the worker is not enough. Check the pails on the rack too. In `workshop carrier`,
  test the line from the back of each pail around its roller against the sloping staves.
  The old straight line cut 41 mm into the wood even with both ends tied.
- `receiving.ts` keeps the catch pan on the scale. The arm holds a cranked handle until the last
  grain settles. Keep the spill between the two gate holds and delay the side shutter until the
  bearer clears it. The full weight stays on the scale while the clerk records the shortage.
  A slack seam identifies the short sack on the shelf and at the kitchen lift.
- `cellarDelivery.ts` and `cellarDeliveryLift.ts` stage the two ends of a transfer. Check the bottom
  brace against the guides, backboard and pallet throughout travel. A closed door hid a 22 mm
  overlap and the upper braces entered their guides by 30 mm.
  Check the ends of the two shelf cords against the tray and the moving spindle through
  retraction. Each used to disappear for the last 313 mm. Check each cask tyre against
  the wood directly beneath the axle. A centre seam between bevels left a 6 mm gap.
  `delivery 60hz cellar` checks both sides of all four parcels on four different supports.
- `receivingHoist.ts` in the studio reads the actual shutter, winch, rope and load surfaces.
  Check the cask's projecting hoops as well as the platform. The old shutter cut 23 mm
  into the cask, even with both bearers clear of the gate.

## The end of a shift

`closedFor` measures time after the later of 18:00 and the last delayed handover. At that point
the kitchen team takes the turret stair. The cellar team follows 54 seconds later. At 06:00 they
reverse that order. `indoorShift.ts` keeps both feet on the winding steps past the arch.

In the ward, `yardShift.ts` requests a passage through the same doors as the watch. Begin a film
just before the bell so the crew is still at work when the room opens. At 05:56 the clerk comes
out first. The inside porter needs to pass the other one's post before it fills. Always preserve
this order when waiting behind the sentries. Hold the first cart until everyone is back.

## Checks

Run `npm run castle:test` for clock boundaries, inventory, delays and routes. In the shared studio
run `npm run castle -- freight`, `porters`, `delivery`, `delivery cellar` and `yardshift`. Add `60hz` for the
second sampling rate. `porters attachments` alone tests contact on tags, wax, slings and rolling
hoops before merging the meshes. It deliberately detaches a tag from each vessel. Review the
full motion in the cameras above after changes to timings, grips, shutters or geometry.
