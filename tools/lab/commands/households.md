# households

Use `--sheepdog nessa,bram --canary` to watch the potters on their way home. Start the sheepdog at its normal home, follow its actual walk and sit, and check the visible wrists through each stroke. The canary puts the hero in the gap and checks the hand comes away. Add `--film` for a separate clip per resident.

For the full visit run `lab households --canary --voices` and `lab villagelife --only farm,farmRoutes`. In `cottageBed.ts` the aisle endpoint must meet the walk to the hearth. Keep the walk in sync with `RISE_AT` and `SETTLE_AT` in `neighbourDay.ts`.

Use `--scenes queue --canary --film` to watch Mara fill her pail, Fenn wait and then take her place. The lab checks all eight visitors over a full cycle for double bookings, gaps between bodies and callers skipping their turn. It also checks the rendered stream starts at the single tap. A late guest joins during the wait in `coop --scenarios households`.

Use `--plants --canary` for the worktable flowers. The lab measures the closed hand against the grip, checks the water lands inside the pot and watches both cut stems fall in order. The canary hides the stream. Add `--film` for a 15-second clip per resident under `out/workshop-flowers/film/`, with 8 seconds of watering followed by 7 seconds of pruning. Use `--scenes dyehouse,orchard` to include both children and the tallest adult.

Use `--rounds --canary` to see every cottage resident doing all 27 daytime activities plus sleep. It seeks each person's own scheduled turn in the real room, verifies the visible model and its action and saves a frame per action under `out/resident-rounds/`. The gardeners use the farm clock and are checked by `villagelife --only farm,farmRoutes`.

Use `lab villagelife --only faces,farmTalk,well,pets --class ranger` for the interaction checks. The indoor views show Ena, Nessa and Mara in their own rooms. The river check interrupts Hob and Linnet mid-fill and checks the direction and screen position of each face after they stand. The well check measures the pump foot against the lip.

For video, run `lab villagelife --only pets --class ranger --film`. The dog visit begins in first person and the cat visit in third person. The five clips show petting, treats and fetch. The run without `--film` also measures the dog's change of direction, ball contact and player movement after the return. Use `lab coop --scenarios households --visits square,pottery` to compare the two players during a treat, fetch, work at the wheel and sleep.

Use `lab village --only grassAtCrossings,grassStillFromAbove` to watch the grass near the four towers and three stretches of river. Keep the camera fixed while the grid moves. With `--canary`, the check must catch a deliberately thinned patch.

Use `--portraits` for the cast photos under `out/village-cast/`. They show live models staged in one spot on the square, apart from Hollis at his desk.

Add `--voices` to fetch every resident line through the game's asset table and check that the browser
can decode it and the mouth opens on the audio. This reads the whole cast even on a single-room visit.

`npm run lab -- households --canary` checks four rounds through the square, the tavern and all four family homes. Each resident must complete all shared chores and the work of their own cottage. Each house must stay occupied. The pictures under `out/households/` sample visible models including both sleepers at 2 am. The lab checks the door leaf, cup contact and pail clearance. The canary hides a resident.

`--film --scenes dyehouse --closeup --take 161,166,277,285,447,463` records the preparation, Mara’s short print run and Pip’s four impressions in one boot. Give one or more start and end pairs adding up to 40 seconds at most. The workbench study in the pose studio measures the hands against the linen and handle.

Use `--film --scenes orchard --closeup --take 277,293,447,455` for Orrin at the cider press and Lark’s first two strokes. `node tools/pose/pose.mjs --farm workbench --seconds 0.1 --views front --at 0` checks the wrists **and** the skin at the workbench. Add `--from press`, `--from print` or `--from linen` to focus on one motion. A fist can have the correct centre while a thumb passes through the handle, especially during the release. The study samples every frame of those transitions at 60 Hz.

Use `--bedside --scenes gardener --film --take 0,6,30,36 --canary` to see Linnet wake before crossing the bridge and Hob turn in after supper. Omit the film and take options to check both workers in both directions. The clock is set to their actual hours and the canary deliberately moves one head off its pillow.

Use `--bedside --scenes pottery` for both residents sitting up, turning and standing, getting into bed and asleep at night. For a film add `--film --take 0,6,10,16,20,26,30,36`. The four intervals follow the first resident in the morning and evening, then the second in the same order. Each starts half a second before the transition, so the walk and sleeping poses are visible too.

Run `node tools/pose/pose.mjs --farm beds --seconds 0.1 --views front --at 0` to check the moving joints on all eight cottage rigs. It includes the cut between walking and sitting down, and a dawn just before the end of the first round. Use `--farm mara --from wake --seconds 5 --views front,left --film` for an isolated side view, or `--from settle` for bedtime.

`npm run lab -- coop --scenarios households --canary --ping 140 --jitter 24` joins a second player after the lead starts a task. It compares visible people, held objects, chores, clocks and positions on both pages, including an overnight visit.

Use `--film --scenes tavern,dyehouse` for the bar, greetings and doors. Use `--scenes square` for deliveries and the fountain, or `--scenes apiary,orchard,pottery` for the remaining indoor chores. Each film runs at 20 fps in `out/resident-motion/film/`. The report identifies the largest wrist displacement between adjacent frames in the resident’s frame, ignoring camera cuts. Review the frames on both sides of that time. No A/B against commits from before the residents.
