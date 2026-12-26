# households

Add `--voices` to fetch every resident line through the game's asset table and check that the browser
can decode it and the mouth opens on the audio. This reads the whole cast even on a single-room visit.

`npm run lab -- households --canary` checks four rounds through the square, the tavern and all four family homes. Each resident must complete 25 daytime activities and each house must stay occupied. The pictures under `out/households/` sample visible models including both sleepers at 2 am. The lab checks the door leaf, cup contact and pail clearance. The canary hides a resident.

`npm run lab -- coop --scenarios households --canary --ping 140 --jitter 24` joins a second player after the lead starts a task. It compares visible people, held objects, chores, clocks and positions on both pages, including an overnight visit.

Restrict to one place with `--scenes dyehouse`, add `--film` for a 20 fps sequence in `out/householdsdyehouse/`. No A/B against commits from before the residents.
