# `npm run lab -- wagon`

Use `--class ranger`. Ask Odo at his shop counter, accept the escort,
meet Rowan at Wardenhollow's east gate and check the axle against
the village cobbles. Walk with the convoy and fire Nockshot at the raiders.
Each band must approach from the forest ahead. Walk through Highwarden's
actual raised grille after the guard inspects the delivery. The discount
must first appear in the ward.

- `--map` tests the normal paper fold, the regional map, zooming into both settlements and closing again.
- `--portals --screen 1440x1280` gives a north-up aerial of Wardenhollow, with a second
  copy marking the portal coordinates and the separate road to Highwarden.
- `--departure` checks the village gate, the meadow cutout and the first eight seconds of control on the road.
- `--detour` crosses back into town on foot and returns to the waiting team. Check the active lights and
  cargo on each frame. Without `--film`, load the far ward, retreat from live raiders and check the ward
  releases only its own geometry. Recover the same damaged axle and the original band on return.
  Add `--film` to record that crossing.
- `--forest --class ranger` checks a hunt and first aid on separate visits. It shoots using the
  normal left button, tests a cancelled touch interaction, a successful keyboard rescue and
  the carter's thanks. Check stale enemies, prompts and collision on both exits. `--film` records the two
  encounters. `--canary` deliberately leaves the trial enabled on the first exit and must fail.
- `--elder --film` enters on foot and films both sharpening passes, a porch conversation and
  the return to work. Check the ground-fixed cane and moving crank against his hands every frame.
- `--woodland --film --screen 1152x648@1` looks back through the east gate at the Warden Hallow sign.
  Three fixed cameras then show a rabbit bounding away, a raven taking flight and a doe looking up.
  The hero approaches each on foot. Without `--film`, check the same reactions and save stills.
- `--combat --class mage` enters on foot. Check a real mouse click, a UI-blocked click,
  projectile travel beyond the old arena radius and the full 17 m Void Lance.
  Add `--canary` to reproduce the old 28 m projectile cutoff.
- `--walk` starts at the public gate, without the escort. Expect no convoy,
  smaller encounters, a walk over the same bridge and no discount. Without a film,
  take site views at the cottage, in the woods, at the ruined wayhouse and on both banks,
  open the map from the road and the ward to check the default view of each,
  then walk back over the bridge and check the directions to Wardenhollow.
- `--bow --class ranger` checks all three ambushes. Sample the draw and the
  intervening frames separately. Knee clearance moves the bow arm after
  the solve, so a clean draw can still hide an overextended shoulder on
  the step back to the road. Add `--film` for the side view of the fight.
- `--canary` skips the departure. Fall behind, wait for the merchant to
  stop and catch up. Leave the wagon undefended at the first ambush.
  Check that destruction ends the escort and returns the hero without the reward.
  With `--film`, capture that fight, the wagon reaching zero, Rowan’s reaction and the return.
  The road effects use the game’s sound events and a separate stereo mix alongside the voice clips.
- `--film --screen 640x400 --boot low@518400` records the game canvas
  at 30 fps with ffmpeg on PATH. The travel check measures the hero's steps
  in the opening shot, across the bridge and during Rowan's thanks.
- `--departure --film` shows Odo's offer at his counter, the conversation at the gate, the cart leaving
  and eight seconds of play through the first bend. The game reports the first recorded frame
  of each take started by the audio engine. A subtitle alone cannot trigger the recording.
  The encoder mixes that dialogue over the film at those frames. Odo must still be walking
  toward his shop when the camera returns to the player.
- `--approach --film` runs the same journey but records the last bend,
  the bridge, passage and delivery confirmation.
