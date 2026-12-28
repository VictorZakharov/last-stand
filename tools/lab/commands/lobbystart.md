# Measuring a return to the village

Run `npm run lab -- lobbystart` to measure the stationary lobby and check the work behind it.
Use `--crypt` for the walk from the fountain. For the same walk on WebGPU omit `--webgl2`.
Add `--strict` to fail on any game callback taking 20 ms or longer. This includes the
post-draw queue and performance HUD. The route includes the second fountain visit and
campfire checks. Browser refresh waits and separate warm-up tasks stay outside the callback.
Use `--threads` with `lobbystart --crypt` or `behind --isolate` for a separate Chrome
trace of the ten longest steps. Compare elapsed time with time scheduled on the main
thread. The trace brackets the whole lab step, including a little harness overhead.
An enclosing task gives an upper bound when the marks have no thread clock. A gap
can include waiting on another thread, the driver or the OS. It still counts in full.

Use `--work` for a separate 20 ms CPU budget on a busy host. It checks every image.
For example, run `npm run lab -- behind --isolate --webgl2 --worker --work` or
`npm run lab -- lobbystart --crypt --webgl2 --worker --work`. Chrome must provide
thread timestamps at both ends of the page step and, with the worker, its frame
batch and bitmap acceptance on the page. Missing or unmatched data fails the run.
The sum charges concurrent work on both threads. It excludes time off CPU, the GPU
queue and independent background jobs. CPU time can still vary with clock speed,
cache pressure, driver work, garbage collection and tracing overhead.

Compare submitted draws and triangles on the same settings. GPU elapsed queries
are matched by frame number and can still reflect load from other jobs. The report
shows how many returned by the final frame. A missing query has no time estimate.
Use `--work --strict` to require both budgets. A CPU pass alone says nothing
about delivery meeting the deadline.

```sh
npm run lab -- lobbystart --crypt --webgl2 --class mage --boot high --screen 1536x864@1.25
```

The game chooses the path to a reported endpoint near the Crypt. The original report only
recorded the endpoint and camera, so this cannot replay the player's exact inputs. The hero
stands at the fountain for six simulated seconds and walks into preparation range. The lab
then waits there until the Crypt build, skill submissions and village queue have finished
and repeats the walk from the same spot. `--canary` stays at the fountain and must fail
the approach check. Both cases check that standing at the campfire and walking away
leave the Thornwood cold, then that moving towards it starts its fight preparation.

Each section reports the full CPU frame callback's p95, p99, count at or above 20 ms
and peak. The peak names its longest part and shows queue and engine time on that same
frame. These can overlap that part. The wait for the browser's next refresh is outside it.

Times are milliseconds per drawn frame on the browser's clock. The simulation steps at
60 Hz. The numbers describe CPU time on this machine and include any waits on the driver.
The first walk also includes first-use costs and unrelated village work. Repeat a measurement
before assigning a difference to a specific cause.

- Player, arena, village and queue times are part of update. The peak names the longest piece
  of work in the frame that spent the most time on the queue. The spare hero breakdown
  reports the duration of an individual step, taking the longest step per frame.
  Use `rustcheck --only spareBuild --class mage --webgl2 --boot high --cold` to time
  every piece of the warrior separately, including its mesh uploads.
- The slowest fight steps list the foe or arena, zero-based generator step and CPU milliseconds.
  This excludes frames waiting for workers. Use `--profile=measured` to identify the expensive calls.
- Render includes placing objects, writing draw records and calling the engine. The engine
  span includes submitting work to the graphics driver. Draws include shadows.
- Warming counts frames with a warm-up in progress. Each skill reports its longest
  uninterrupted construction step, including preparation and final assembly but excluding
  waits between frames and the asynchronous upload. A queue step includes a check
  for a worker's reply. A pending reply should end the slice immediately.
- The first and repeat walks each give a breakdown outside and inside the portal's
  preparation range. A missed approach, unfinished preparation or missing timing fails the run.
