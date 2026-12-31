# stairs

`npm run lab -- stairs --class ranger --pictures` follows the knees and ankles in both directions on the Sunken Stair,
the hall steps and the Homestead loft. Use `--canary` to put a foot up at the hip and check the guard catches it.
Run with `--script` for the script solver.

`--pictures` follows the hero on the Hall of Heroes stairs from the side and above, with the stonework
in view. Match by tread when comparing climbs taken at different speeds. The ascent checks each
boot's measured heel, ball and toe against the stone, including any time with both boots in
the air. The canary lifts both feet for one sample as well as testing a folded knee.

For an unobstructed view run `npm run pose -- --stairs ranger --from walk --seconds 6.2 --views left,feet --film`.
Use `--from run --seconds 4.8` for full input from five metres back, including the return to a flat run.
Use `--from up` for full input from one metre back, the same start as the village check.
Use `--from unassisted` to see the same hero take the flight at flat-ground speed with just the general
step correction, or `--from down` for the descent. This isolates the flight and omits the parapet.
On a memory-constrained machine `POSE_SMALL=1` uses 480-pixel views. The studio's walk starts
one metre before the flight and includes the stop on the landing.
