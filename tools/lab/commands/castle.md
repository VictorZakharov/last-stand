# `npm run lab -- castle`

Run `npm run lab -- castle --cold --screen 844x390@3 --boot low@518400` to check touch entry on a
landscape phone viewport. Check the E prompt and touch hold at the arch, walk straight from arrival
to the keep and hold immediately. The full route checks furniture, stairs and the speakers on the way back.
Use `--entry` to stop after checking the speakers inside the keep. Add `--key` to hold E at the keep.
The first gap includes browser delivery of touch or KeyE, also timed separately.
Keep E down in the frame input until the matching browser keyup.
The wall, hall, stair and furnishing counts show how many placements used worker geometry.
Zero means the page built that section locally.
Use `--furniture` to check the bed and chair approaches on both floors without walking through the ward.
The full route also measures hip extension on the courtyard run and the stop at the keep door.
Check the full route for beds and chairs after changing these.
The hold gaps end at the start of its last tick. Check the tick times and press through first frame too.
First walk reports mean CPU, update, render, arena and player time over the first five seconds
of the approach, or to the door if sooner. Check this separately from the full walk and hold.
Walk # lists the six longest frame intervals in milliseconds. Each includes the preceding
game tick, keep preparation in message callbacks and the remaining elapsed time. Player,
arena and render are parts of the tick. During the walk, arena also includes session and screen
updates (screens) and the view (camera). Check these before blaming geometry. The courtyard
reports animated scenery, people (company), other life, planting and detail separately.
These times are included in the tick. Keep time splits into building, handing meshes to the engine
and seating characters. The remainder can include idle time and scheduling. Check the worker timeline
against the first batch consumed. A late batch can leave the hall on the page even if upstairs succeeds.
Check the hall and stairs separately from upstairs furnishings. A cold worker can miss
one phase and still supply the rest. The keep check also follows the board's piece pools
and both chairs into the live room. It checks that the worker's merged set survives the first
screen update. Use `--canary` for the on-page chess fallback.

Keep drawing on, use the player's mesh simplification worker and run build budgets on the browser clock
from the arch onwards. A frozen budget can finish the keep before the walk even starts. Compare the time
between frames (gap) to the work in the game tick (step) and the slowest individual pieces. Gaps include
browser scheduling and other work between ticks. The screen option sets the viewport, not device speed.

Use `--canary` to withhold the smith from the first arrival reading. To check partners on separate
clients, run `npm run lab -- coop --scenarios castle --cold --boot low@518400`.
