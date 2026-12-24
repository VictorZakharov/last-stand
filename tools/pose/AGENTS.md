# `tools/pose`

The pose studio (`README.md`): `pose.mjs` the command (`arguments.mjs` its words, `plays.mjs` a play, `studio.mjs` the
page's server and browser, `kept.mjs` and `askKept.mjs` the studio kept up, `watching.mjs` `--watch`), `stage.html` and
`stage.ts` its page, `actor.ts` a hero taken through a motion, `arm.ts` an arm solved to where its hand goes,
`motion.ts` a motion's file, `tracks.ts` its keys, `keeper.ts` the tavern's keeper at a task (`--keeper`).

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

## Posing a motion

1. Say it in a sentence, as the owner did: "he sits, then puts his weapons down on the ground beside him".
2. Copy the nearest of `motions/`, change its places and moments, and play it (`--watch`). Judge the pictures first,
   the `LOOK` lines second.
3. Film it (`--film`), look at the film whole, and show the owner that one rough clip: one hero, one weapon.
4. Only after his yes: carry its places, moments and arms into the game's code, then the other weapons and heroes, then
   clipping, then the lab's checks, once.

**What the studio took the place of.** The heroes' gear as they sit (#1688) took over 25 hours, and the owner found
four faults in it in minutes: gear on his back by a fire where it was to be laid down, a squat before sitting on a log,
a shield arm twisted behind his back, a bow standing off his back edge-on. Read back from the session's log, 84% of it
was waiting for commands. What went wrong, so it isn't done again:

- **The whole game was booted to look at one body.** A saved pose cost a boot of about a minute. Load what the question
  is about: here the hero, the ground, the seat.
- **Arms were tuned as numbers against measures**, and the solver took any arm that got there, twisted or not. A
  comfortable arm is what's solved for (`arm.ts`'s `COSTS`), and the picture is the judge.
- **Everything was finished before anything was shown**: every weapon, each clip and check, for motions the owner then
  turned down. A motion's shape is agreed on a rough clip first.
- **The design was changed to get round a fault** (gear moved to his back because it clipped on the ground). A fault is
  fixed or shown to the owner; what the owner asked for isn't the agent's to change.

## Notes

- **Keep the studio up while posing (`--keep`), and try values, not saves** (from the owner: "dont reload the game to
  test each pose"): name the pose's numbers with `tunable` (`src/core/tuning.ts`), try them with `--tries`, and write the
  chosen ones into the code once. A page of its own cost 60 s a look; a try in the kept one takes one to three. End it
  with `--stop`: it holds a browser and a built room. Run a headless check beside it only with the PC free: three at
  once with it reloading timed out.
- A second play in one page begins with what the first left him (a mug in his hand, one on the bar): `goesOn` in
  `keeper.ts` drops his tasks and steps on until his hands are his own, before it asks for the next.
- `keeper.ts` stages his room by the lab's headless host (`lab/headless/stage.mjs`), as `lab keeperday` does, so what
  is pictured is what is measured. Modules are loaded by their plain address (`load`): Vite gives an import of a name in
  a variable a query, and the page had a second copy of each, the game's state among them. Look before tuning: his broom
  put back was tuned by its numbers for an hour, from 5 cm in his apron to 13 cm in his chest, and the first strip showed
  why in 36 seconds (its corner was at his right, the broom in his left hand). From a save to the strip takes some 11 s
  with `--watch`.
- Import nothing on the page that starts the game (`main.ts`, the lab's own page). `studio.ts` of the lab is the
  light, the lens and the read back alone.
- His gear says his hands are empty once the motion starts, so his class poses a body with free hands, and the studio
  puts each piece where the motion has it. How the game itself carries it over is the game's code.
- The strip and film are of the model's own pose: no wind, no other animation, no terrain.
- A miss is said, never passed over: a bow's arm 50 cm short was once called fine, as only the places a piece is laid
  at were read.
