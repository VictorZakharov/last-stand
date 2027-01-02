# Patch player and server trial

The root AGENTS.md and server/AGENTS.md apply. Build both halves locally with `npm run build:patch`.
The ordinary web build, fight worker and deployments do not read this folder. Nothing here is uploaded without the
owner's yes: read [`patch-hosted.md`](../../docs/agents/patch-hosted.md) before any hosted step.

- `ai.mjs` holds the AI heroes the server plays (`aiParty.ts`) to the same rule as every fight: four of them, two
  beside two players, and four in a late crowd, each arena, played on from its saves and compared with the fight
  never stopped, what each hero did included. `ai.room.test.mjs` plays them through the handlers: forged words of
  mob players, a raise, whom loot falls to, the last human hero gone, a host gone, a lost server, refused starts.
- `aiParty.ts` runs the game's own AI heroes (`game/aiHeroes.ts`, `entities/heroBrain.ts`) in a Versus run on the
  server. There is no second AI: fix a brain there. Their pages only show them (`drives` false in net/session.ts), and
  the last human out, hero or mob, takes them along. They take the slots after the human heroes', possess nothing,
  vote Continue and find no loot. The native server refuses a start with `ai`, and there a player's game plays them.
- `arenaLooks.ts`, `yard.ts` stand in for what only a page draws or the village has: the painted maps, the fires, the
  trees' simple shapes, the training yard's fence and the three village staircases. Keep the whole
  `entities/stairFlight` lookup out of the room. It reads the hall, ruins and loft plans at load time.
  Keep a bonfire's solid logs, skip its smoke, embers and
  timer in both servers. The headless arenas skip the sky, floor art,
  contact shadows and the forest's ground cover. Keep the two pauses there for the room's setup clock. Saplings
  use separate seeds. Walls and prop surfaces still matter to collision, including the top grids.
- `banks.ts` keeps a bank the browser refused to store on the player's own Patch saves, one value for all of them,
  behind `src/loot/keptBanks.ts`. **What persists:** a hero, his gear and records are in this browser's storage, for a
  guest and a signed-in player alike; only a bank waiting to be stored goes on the account, and only a signed-in
  player has one (a guest's waits in the open page, which says so). Nothing reads or writes the regular game's
  accounts or shop credit. A bank is the page's: it played the hero and saw the wave cleared, the server never holds a
  bag, and a room lost before Bank grants nothing. The name it's credited by, once, is the run's (`game.run` in
  `match.js`, told with `fight-ready` and `fight-resumed`, the same after any restart) and the hero's seat.
  `banks.test.mjs` loses the page at each step of it, refuses every write there is, and has a bank with no name
  doubled as its canary.
- `../fight/bodies.ts` and `../fight/prepared.ts` replace the ordinary enemies' model builders with
  combat bodies. `../fight/measure.ts` measures the game's models offline. In the worker, a projectile
  reads a fixed contact relative to the root. A shot uses the body's circle and height. Keep the
  measured contacts in both servers and the drawn joints on the page.
- `check-player.mjs` checks the final tree, including both renderers, local typefaces, the combined
  size of the server files and every address the page names: Patch refuses a game that asks another host. It found the
  contributors' GitHub pictures and the chess table's Chess.com rating, both left out behind `patchBuild` now. Use `npm run build` too before comparing the two builds in the lab.
- `closures.ts` (with `scopes.ts`) rewrites, before minifying, each function a fight makes that can outlive its call
  (an effect's update, a timer) as an entry of one table, made by number with what it holds, so a save can write it
  down. A variable written after such a function holds it becomes a box `{ v }` both share. It also lists the state of
  the modules that hold any (`STATE`): a new directory with fight state belongs there. Code it can't rewrite fails the
  build, naming the place. A helper only called is left as it is. A named function handed out by its name
  (`return { animate }`) lasts too: left alone, what it held was out of the save's sight, and a Stag taken up again was
  posed from nothing. Any such function in a body is now a `problem` that refuses the save.
  A direct call alone needs no entry in the identity table. Constructors still do, even when
  their only use is `new`. A holder already has an identity from the arena walk.
  Skip a binding with no uses after the last method that read it was removed. Registering it would
  bring back its entire dependency tree. Leave its initializer in place for any effects at startup.
- `combatMeasure.ts` checks effects with and without their views in `roomBuild.test.mjs`. Decoration alone must schedule
  no work and take no rolls on the server. Compare combat callback steps and shatter coordinates from
  the same seed. Keep `COMBAT_VIEW` local to each source module. An imported flag left both beam
  builders in the package after closure capture. The Patch player still draws them.
  The Twins' flight, fuse and poison timers also run here. Compare their hits, stuns, warnings and
  interruptions against the drawn attack. No skull, canvas or throw log belongs in a checkpoint.
  The Rootmother's branches and Sentinel's stone still travel for the same time. Compare impact,
  obstruction and bramble damage with and without the models. A blocked throw leaves no hazard.
- `compare.mjs` plays two builds at the same fights, every boss, a crowd and AI parties in both arenas, and fails where
  one says anything the other doesn't: `node server/patch/compare.mjs <other>/fight.js` (under a minute; `--canary`),
  for a change that should alter nothing. For the other side, build an older `server/patch` in a folder beside this one.
  For a version that changes the random sequence, `--kills` measures the same workload on both builds
  in alternating order. Wave 39 reaches 40 foes, then 24 die in one tick. Count death impulses, CPU over
  that tick and the next 30, elapsed hit and peak time, and checkpoint bytes. Node uses thread CPU
  where available, process CPU otherwise. Spawn ticks can differ. Check native parity and recovery
  within the new build.
- `../fight/crowd.ts` keeps CPU enemy movement and separation. No worker needs to animate a skeleton.
  `isSwarmCoreFrameActive` stays false here. `chooseCoreFlow` requires Wasm and must never run in a Patch room.
- `../fight/prepared.ts` supplies new bodies to both deployed workers. Every model registered by the
  game must have a combat body. The room tests check sizes, attack contacts and a throwing animation
  guard for every kind. A build of 739,917 bytes replaced the 815,130-byte package with live poses.
- `display.ts` skips the atlas, health bar art and camera fades. Keep the game's floatText random offsets,
  dummy meter presence and the material flags the arena wall reads. Check collision before adding a blended
  fade kind to a battleground.
- `frames.ts` is shared by the player and the emitted server. A reliable batch has a local budget of
  15,000 UTF-8 bytes. Split larger packets at character boundaries, leaving space for the JSON escaping
  of each piece. One packet can reach 120,000 bytes. Check count, order, size and a five-second deadline.
  Never persist partial packets, or hand them to the referee or a player. A broken transfer closes that
  seat. Forwarded peer messages must pass the usual permissions after assembly.
- `court.ts` takes the Crypt's and Thornwood's extruded outlines from the game at build time
  (`measureCourt.ts`). The first draw identifies a banner in the fixed wall layout. Preserve all its
  subsequent draws and the independent seed for the broken columns. The gable's depth rounds before
  centring. A tiny shift changes where an arrow meets it. `court.test.mjs` compares the positions and
  banner indices against the original shapes. Keep the room free of new outline and extrusion imports.
  The Thornwood wall supplies the seven inputs for Quickhull. Store the face indices into those
  procedural points in the exact winding and order the page uses. A shared first point fails the build.
  Compare both walls and the walk and prop queries before and after breaking every third prop.
  The leaf cards themselves have no collision. Check the eight draws per card, the core and the
  expanded canopy together. Moving even one draw changes the trees that follow.
- `entry.ts` rebuilds `enemyIndex` after thaw, before any new spawns. Keep this derived table out of checkpoints.
  What the game keeps from step to step for speed must start afresh each step here, or a save can't hold
  it: the foes' grid (`world/foeGrid.ts`), reused over steps since 2026-12-24, is met in the order it was last built in,
  and 11 tests' restored fights parted from the ones they were saved from (`stepFight` ends by `markFoeGridDirty`). The
  live peer prepares the arena's navigation grid and runs the first solve during loading. Forget that route
  immediately so the first chase still computes the real target. A peer with a checkpoint must instead
  grow the grid after applying the saved obstacles. The required PR job runs `npm run build:patch` (types,
  1 MB server limit and player package), then
  `bodies.test.mjs` and `court.test.mjs` on the geometry, `roomBuild.test.mjs` on the transforms and
  `crowd.test.mjs` and `native.test.mjs` on the emitted server.
  Run the full `npm run patch:test` locally
  after a change to the fight, or to a module `presentation.ts` swaps out (before that check, two merges added
  exports its stand-ins lacked, and it no longer built;
  by 2026-12-27 it hadn't again, and once it did it was 2.3 MB of its 1 MB, the sitting motions in it, and a late
  crowd's save past its 200 KB, each fallen body holding a set of scratch turns, `posing` in `ragdoll.ts` now).
- `freeze.ts` writes the live fight down as rows and makes it again. The arena is built from the start command on
  both sides, so its objects are only numbered (`nameArena`), and a save holds what changed in them, what the fight
  made since, and each foe's body by kind. The body must not carry any pose program or script state.
  Two rooms of one start must hold the same things in the same order. Check the emitted saves with
  `lab patch --groups 2 --ai --active --wave 39 --seconds 20 --poses --recover`.
  Count duplicate objects too when slicing both arena walks. A duplicate at a slice boundary used to skip
  the pause. Only inspect a weak key's shape on a hit. Scanning every key again cost time per foe per save.
  Including the temporary stack and locals once took a 52-foe
  Crypt fight over 200 KB. Nothing may load in its own time (`skulls.ts` replaces a sculpt that did, `load` in room.js
  waits for a boss's code first). What it can't write (a promise, an object of a class it can't make) is a `problem`,
  and the save is refused. `saves.mjs` fails on any. Index weak keys when their holders are written to, including
  entries from before binding during arena naming. Keep weak keys weak, recheck deletion, and visit reachable keys
  in traversal order and holders in binding order. Even an unchanged parent can lead to a changed child. Refresh
  links every traversal and check key order and class before reusing its fields. Pack before another freeze because
  the next checkpoint reuses that scratch space. Only the complete string goes into the durable save.
  New records in the same capture can share their ordered key list and signature after matching every
  key and the constructor. The mutable fields and references belong to each object separately.
  Check cached names in own enumerable order, skipping inherited keys. Allocate a fresh key list only
  for a new or changed shape. In a paired 20 s Thornwood run this cut capture allocations from
  20,628 to 14,737 KiB. Deleting an own property can uncover the same value on the prototype.
  A cached row number is valid only when the current queue already holds that exact object at that
  index. Array rows are scratch too. Refresh every reference and truncate lists that shrank.
  The prior row count sizes the work arrays only. Visit just the current queue, including rows added by
  weak entries, and trim the result to its actual count. Never retain a fight's queue between captures.
  `FIGHT_READABLE=1` keeps the names, and `nameOf` says what a number is.
  A body is built again from its kind, so each must build alike. Keep decorative motes off the room's random stream.
  AI heroes stand in the arena's part, their nodes written down as they move
  (`userData.mover`).
- `hands.ts` replaces only `buildHand` in the Patch build. The highwaymen need
  the same wrist, fingers and weapon placement as the game. Keep `jointsOf`
  and the grip solvers. Sculpting their gloves took the server over 1 MB.
  Check both road foes in `bodies.test.mjs` after changing their equipment.
- `heroBodies.ts` is an AI hero's body: his place, and where his staff's tip, bow or blade and free hand stand as each
  cast leaves, measured on the game's models with a middling weapon. `heroes.test.mjs` (`heroMeasure.ts`,
  `pageStandIns.ts`) poses the real models with every base from `basesFor` the hero can carry. Hold tips
  to 25 cm and palms to 8 cm for each weapon. A crossbow changes both at rest. Sampling loot and
  measuring just the last weapon's palm made that mismatch depend on the order of random drops.
- `heroLooks.ts`, `heroLoadout.ts`, `skillLooks.ts`, `skills.ts` and `unplayed.ts` are what a hero asks of a page, his
  keys, his skills' looks, the skills he may cast and what only a bare-handed warrior does. They stand in for the
  game's modules in this build alone (`replaceWith` in `presentation.ts`), typed as the real ones, so a new export
  fails the typecheck. A skill's rule must not live in a look: Stormcall's landing time and Maelstrom's place are kept
  for that. A skill added to a class's default loadout goes in `skills.ts`, or his start is refused.
  A new look not swapped out is simulated and saved with the fight, and weighed in the upload.
- `highwayLooks.ts` leaves the raiders' clothing, head and weapon surfaces to the client. Keep the
  quiver seat, grip joints, arrow placement and animation in the actual rig. Check with `npm run patch:test`.
- `keys.ts` names once what the minified fight says over and over (property names, `Math.max`, whole strings), before
  hashing, then has the mangler give the names out, the most read the shortest (50 KB, 2026-12-27). Keep the keys
  themselves intact for computed reads, network messages and recovery. Readable lab profiles skip this pass. Keys of
  object literals are left: 7 KB, for objects slower to make. A method can name its own receiver once,
  inside the body alone. Leave constructors, default arguments and nested receivers alone.
  The order matters. Share keys first, then fold the whole factory with Terser, then let Oxc
  shorten the names. Keep getter reads. Using Terser as Vite's minifier instead grew the room.
- `legs.ts` and `skulls.ts` stand in for the feet's planting and the Twins' belt skulls. The fight reads neither.
- `link.ts` adapts a private SDK room to the game's Link. `openPatchLink(window.patch, { max }, hooks)`
  creates one, `{ code }` joins. Use the returned code, wait for the server hello and handle a live change
  of host separately from a departure. A lost link must close the session, a lost fight only brings its group
  back to the village. No native relay or local fight fallback. The session discards callbacks from superseded opens and pauses combat during setup and recovery.
  A server batch is a flat array from the SDK's null sender. Deliver in order. Nested arrays, interleaved
  fragments or over 64 entries break the link. A page can never impersonate the fight with a batch.
  One flush per 40 ms combines the newest position, group report and mob controls into one stream packet.
  A long target list uses the reliable queue. One ordered batch holds up to 64 packets or 15,000 bytes.
  The queue closes at more than 256,000 bytes, including framing. Send each welcome roster once plus
  the explicit id assignments. Deriving those from the roster would reserve players who already returned.
  The 63-reservation test dropped from 167,185 to 5,440 bytes. Keep the native welcome format in session.ts.
  A restored save can predate events already seen by a page. Keep its highest clear, next, drop and
  wave reward counts across recovery. Only a new fight-ready resets them. Retry a choice only for the
  same clear. These counters last for one open link. They do not prove a permanent bank deposit.
- `match.js` is one fight of the room's: its seats, setup, recovery, messages and leavers. It holds nothing of the
  other fight and no SDK handle. `groups.test.mjs` plays two groups in one room, each beside the same fight alone in a
  room, in either order, through a restart, a third group, leavers and a ruined save.
  Group only consecutive outgoing packets for exactly the same seats, within the same flush. Never combine across
  a private reply. In a split room Patch needs a send per seat. In a whole room broadcast only when all are named.
  Keep oversize batches on the individual packet path in `route.js` so the fragment limit still applies per packet.
- `pack.ts` packs a save's rows in one string, each long number and name once. Room memory has 512 KB for two
  fights and is written every second. Single-number lists usually refer to a row or an arena object. Encode the
  next row with one tag, keeping the reader and writer in sync across gaps and repeated links. A link can also
  be an ordinary list. Always rebuild it as a fresh list and keep the old list tags readable (`pack.test.mjs`).
  Large records store common fields two per byte and rewrite changed tags in place. Small records keep their
  shorter list headers. Decode in slices even inside long lists. Keep dictionary order independent of cache history.
- `packTables.ts` runs after closure capture. It packs literal arrays and objects made once per room together
  with raw DEFLATE. Keep `tables.ts` first in `entry.ts`. Each room decodes fresh copies. Keep objects made inside
  functions, holes, negative zero, special prototypes, spreads and computed fields in JavaScript.
- `played.mjs` plays a scripted fight (four heroes with every kind of blow, falls, votes, two mob players) and plays
  on from any of its saves beside it, comparing all that is said and the whole state. `saves.mjs` has the cases by
  arena: a crowd, a hero leaving, every boss the arena has (a new one is met by itself), and a room of 90 s taken up
  again from a save a second old. A test file is a process: keep each under half a minute, split by arena.
- `player.config.ts` starts from the web config but serves play.html as index.html in this folder's
  ignored dist. The player build goes first because it clears that folder. The SDK provides rooms at
  runtime. Never switch a web build to Patch with a query parameter. Keep cloud, stats, uploads and the
  PWA off in this target. Include the licenses with the local fonts.
- `player.ts` replaces net/transport for the optional player. Only private rooms, with two server
  fights at a time. Run `npm run lab -- patch --player` to exercise the built pages through a local SDK stand-in,
  including a change of host, a lost fight, two groups in the two arenas at once and a lost room, a bank across lost
  servers, a full browser and a reload, and AI heroes against both pages and beside one. The pictures
  under tools/lab/out/patch-player compare the two builds. The hosted sandbox needs its own test.
- `presentation.ts` omits player-facing text and shaders during the Patch build and evaluates the shared
  protocol at build time. It reads the tree presets from crypt.ts and forest.ts. If another module starts
  choosing presets, include it too. Keep terrain geometry and combat rolls. The size test counts
  all the emitted JS together against a decimal MB ([server limits](https://docs.patch.gg/llms.txt)).
  The quality and bow preset modules only calculate tables. Remove their side-effect exemptions
  if either starts registering anything. Check a new colour in the room with the numeric paths.
  CSS parsing is page-only and calling it in the room throws.
  The arena server alone sets `arenaOnly` to skip road AI and rig registration. Keep the complete
  enemy data roster for wire IDs. `bodies.test.mjs` compares the shipped roster and also runs the
  full set of measured combat bodies through the contact checks. For the highway archer, `roadBow.ts` keeps the same recurve brace, nock and single shaft for the
  shared hand solve. Keep the flexing limb surfaces in the browser. Recheck the swap if he ever
  shoots several arrows together or uses a release vibration.
  In `legs.ts` keep the real inactive solver's zero running share. An undefined share means the
  rig estimates the run from movement instead, shifting the highwaymen's hips by 6 mm.
- `quiet.ts` marks unused calls to the room's stand-ins and specific visual effects for tree shaking. Check both
  the arguments and the implementation before adding one. Guard an entire particle emitter with
  `!import.meta.env?.FIGHT_SERVER` so even its arguments disappear. Keep calls that roll for gameplay, carry callbacks or
  return a handle the fight reads. `roomBuild.test.mjs` checks the transforms in CI. Compare the final package
  tick by tick with the previous one using `compare.mjs` too.
- `recovery.js` keeps a fight, wave or duel, by one checkpoint a second and the validated inputs since.
  Capture the numbered rows on step 27 (a step without a scheduled world snapshot) and publish on 28.
  A second fight takes the next free ticks. The pending rows and encoder stay local. Journal inputs against
  both boundaries until publication, and take the running mark, events and departures at capture. A restart on
  the boundary recreates the pending capture before hearing the journal's remaining inputs. `groups.test.mjs`
  loses a server on either side.
  A restart builds the arena again, decodes, builds up to four combat bodies per tick, wires the graph in slices,
  then replays the tail at up to four steps and 96 inputs a tick, discarding historical sends. The mark from
  capture, advanced by the replay, must come out the same, or the fight is cancelled. There is no bound on how
  long a fight may last. A tail too long to keep drops the save only until the next checkpoint, which needs
  nothing before it. Beside another fight a replay goes at
  half its pace. An AI party halves it again. A group waiting to build costs no steps. A refused checkpoint (a boss loading,
  a problem, no room for it) leaves the last one standing for ten seconds of tail. A missing record, a mismatch or
  two interrupted attempts cancel once. Changes to the simulation or handlers invalidate existing saves. The
  [SDK](https://docs.patch.gg/game-sdk) can lose the most recent second of changes.
- **A page is up to a second ahead of a server taken up again**, and must come back to it (`serverTakenUp` in
  `net/fightTakeover.ts`, `fightTakenUp` in `net/sync.ts`): the foes felled since stand there, so every foe is asked
  about afresh; a wave cleared since is on again, its choice put away (the link lets no clear or item through twice, so
  the turn is read off the snapshots till the next one is told); those lying down there (`down` in `fight-resumed`)
  lie down, and their pages don't say it back (said back, it could come after the wave's end had raised him: he lay
  down again for his whole 25 s, and died); a fall of the page's own hero that the server doesn't know of, or his
  leaving, is said again, and he is asked for his Continue anew (`link.ts`); the spoils he left behind at that wave's
  end are his again (`turnBackTo`); the clock is made anew. What the page had heard and not yet played is played first: a tab in the background lost its spoils there. `lab patch --player --part bank` loses
  the server right after a kill and right after a clear.
- `roles.ts` folds reads of the flags guaranteed by a room. Only AI heroes have `Player` instances.
  Each foe owns its combat body. Keep both runtime guards. An aim preview can go, but a pose may update the swing itself. Iron Bellow's shield trail
  rolls once per shield and six times per successful emission, including the last tick.
  A room reads axes from the brain. The page combines keyboard directions and the touch stick
  in `heroKeys.ts`. Check opposing keys, analog fallback and held skill keys in `roomBuild.test.mjs`.
- `room.js` implements the server handlers. Keep SDK room and player handles inside their handler. Only plain
  data belongs in room.memory: `fights`, a save by its fight server's id, there while that fight runs.
  Direct steering uses the live group's seat index. Always check for rolled-back or absent room memory
  before a cached peer takes an input. Membership and departure checks still apply.
  A room has two fight servers (`FIGHTS` in frames.ts), one a portal group's, which the page sees as the native
  room of two groups does. **What the room can't hold it refuses:** a start for a server that still has other
  players is answered `restart-required` with `busy` to that group alone, the running fight untouched, and the page
  says so before it asks (`FULL_ROOM` in net/session.ts). The host's word that a player starts again takes them out of
  the fight they were in. One arena or replay is made at a time and one checkpoint phase a tick, whoever asked first,
  and each fight's save may take half of the room's memory. A fault in one fight cancels it alone.
  A validated start reserves its server while loading. A builder piece gets three ticks of budget, the wall up
  to three pieces a tick. Beside live combat allow two wall pieces and 3000 naming visits per tick.
  Clocks can stand still within a handler. Keep each step bounded by work. Only the
  last placement, ready and exit per member survive setup, and a member who leaves meanwhile, its leader too, is
  dropped from it. Combat starts a tick after `fight-ready`. Clients pause combat on `fight-recovering` until
  `fight-ready` (interrupted setup) or `fight-resumed` (ongoing match).
  During recovery keep in-flight falls in duels and choices on a cleared wave. Count rewards by clear
  because their timers can still fire after Continue. Number ordinary drops by the wave's start. They go
  with the checkpoint, and a silent replay counts on from it. The event is `clear`, the phase is `cleared`.
- `route.js` routes both SDK channels. Patch's message handler receives even private sends. Use the SDK's
  player id, honor recipient lists and keep the fight servers (`$fight`, `$fight2`) separate from players. Server messages
  reach the page with a null sender, and `by` names the second fight. What a page tells everyone reaches its own fight. A forwarded peer message carries its server-assigned sender inside.
  The link tests use the emitted server and in-memory SDK calls. The 64-seat test sends partner and
  referee updates for ten simulated seconds plus controls for one possessed foe. It checks routing and
  player send counts. Measure actual delivery, backpressure and CPU separately on Patch.
- `../fight/stumps.ts` uses girths and heights measured from the game's eight real sculpts by the Vite config.
  Their own fixed seeds make the sizes independent of the run. Rays and top grids can still ask for the
  original positions. The first such read costs a sculpt, so profile it if a new foe starts making those reads.
- `surfaces.ts` keeps side, transparency, blending and alpha test for the wall queries. Give each
  effect its own uniforms for the callbacks that still advance them across a save. The cast origins
  and physical contacts still use the real scene transforms.
- `swingMeasure.ts` drives a Warrior through a real tap on the server. Check foes in reach,
  behind him, beyond his reach and behind cover. Running this on a page with a posed sword
  concealed the missing server hits. Compare the full fights separately when changing damage.
- `unnamed.ts` drops the class methods whose name stands nowhere else in the file (145 of the engine's, 11 KB): a
  bundler keeps every method of a class it keeps. A method called by a name put together from pieces would be lost, so
  write such a name whole somewhere.
- `weigh.ts`: `PATCH_WEIGH=1 npm run patch:server` writes `dist/weights.txt`, each module's bytes, heaviest first, and
  who imports it. **Read it when the server grows:** one import of something drawn brings its whole chain (a chess
  chair's hands were 24 KB of finger bones). The 2026-12-30 build went from 995,115 to 928,577 bytes.
  Baking the rigs and court solids, specializing actors and skills and shortening method receivers
  took it to 875,853 bytes. Dropping server ragdolls and particle work later cut 850,448 to 813,834 bytes.
  Correcting the Ranger's crossbow grip brought the package to 813,892 bytes.
- `vite.config.ts` reuses the worker swaps, inlines the boss chunks and scopes the fight's globals to one
  factory call. Only this build sets `PATCH_ROOM`. Each `Player` stepped here has a brain and uses
  `heroBodies.ts` for cast origins. Guests are `HeroCopy`. Only a receiving page needs an AI hero's playback buffers.
  Keep real gameplay in the shared modules. No runtime code generation or Node imports in the output.

`npm run patch:server` builds into this folder's ignored dist/server, and fails past 1,000,000 bytes (the files are
left there to weigh). `npm run patch:test` type-checks the
adapter, tests it with the generated handlers locally and rebuilds the native worker for comparison in both arenas. `npm run lab -- patch`
reports the handlers' time in a cold room of a hero and 63 mob players, and what keeping the fight costs. Use `--active` for
players who move, strike and steer foes, add `--unseen` for the game’s hidden hero cadence, `--groups 2` for a group in each arena at once, `--ai` for four AI heroes a group, `--profile` to find costly steps,
`--recover` for a fresh process restored from JSON, `--wave 39 --seconds 20` for a crowd. Take figures from a PC with
nothing else on it: two crowds read 543 ms in the busiest second here beside other work, 216 ms on a lent laptop alone. Do not publish this experiment. Durable
rewards and live sandbox limits need verification first.
