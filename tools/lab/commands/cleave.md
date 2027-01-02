# `lab cleave`: the Warrior's melee on film

Records his basic attack as a player gives it (mouse and key inputs, drawn over the film), and measures what it shows.

- `--shots gear:weapon:scene[:eyes],...` films several in one boot, each to a film named for it. Gear: `oneHanded`,
  `shield`, `dual` (Sword, Axe, Mace), `twoHanded` (Greatsword, Greataxe, Maul). `:eyes` is through his own eyes.
- `--measure` runs the same checks without film or sound. Use it while adjusting a cut.
- Every third-person `combo` and the Greataxe and Maul `yard` check for single-frame limb or weapon jumps and joints outside
  their ranges. Use both to cover the transition into a repeat and the return to guard.
- A third-person `combo` with one weapon in a hand checks each attacking edge when the dummy takes damage.
  The overhead with two weapons checks both. A gap over 3 cm fails. The seven clearances after the bar are
  the three ticks before damage, the hit and the three ticks after it. Negative numbers mean overlap.
- A paired `combo` reads the wound again 300 ms after the overhead, after both flashes have gone.
  Each Sword or Axe should leave one track and a Mace none. Run through the eyes as well with `:eyes`.
- Scenes: `yard` (a chain tapped on a dummy), `combo` (stop tapping at the overhead and watch the full recovery),
  `fight` (three husks), `near` (from above, close), `ready` (each held
  strike let go), `sides` (a tap stepping right, left and standing: each opens from its own side), `push`, `lift` (a held strike on a foe free to be moved: how far it goes), `backstab`, `seize` (Turnabout, then a held strike in the back), `feint`, `steer`, `gather`, `drag`, `block`, `village`.
- `--plain` leaves out sound, particles and shake; `--trace` writes each frame's readings.

What fails:

- `stepsUnder.ts`: a tapped chain's blow with no step under it, neither foot moved 12 cm over the ground in the third of
  a second before it. (A foot is planted, then the blow lands: read over a quarter, steps set down in time were missed.)
- `cutInView.ts`: through his eyes, a blow whose weapon is never near the middle of the view, a sleeve across it, or a
  wrist in view bent more than 45 degrees off its forearm.

Reading a film:

- A film with sound and effects (the default) is 60 fps, so its frame is the trace's tick; `--plain` is 30 fps, so frame n
  is tick 2n. `--full` films the whole screen, not the crop round him. `--wear none` leaves him bare-handed.
- One shot alone is named `take-<id>.mp4`; two or more are named for their gear, weapon and scene.
- `--trace` adds a `trail` line a frame: how many columns are drawn, their brightness, and the weapons swung. The same
  readings from two settings mean the setting isn't reached, not that it does nothing.
