# households

Add `--voices` to fetch every resident line through the game's asset table and check that the browser
can decode it and the mouth opens on the audio. This reads the whole cast even on a single-room visit.

`npm run lab -- households --canary` visits the square, the tavern and all four family homes, sampling a round in each scene. It requires twenty activities per resident and occupied houses throughout. The pictures under `out/households/` follow real, visible models. The canary hides a resident.

Restrict to one place with `--scenes dyehouse`, add `--film` for a 20 fps sequence in `out/householdsdyehouse/`. No A/B against commits from before the residents.
