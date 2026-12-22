# The Patch build on Patch itself

What the first private upload needs (#1664), read before anything of `server/patch` leaves this PC. **Nothing has been
uploaded.** Every upload, a private one too, waits for the owner's yes in chat, and a public release is a decision of
theirs apart. Accounts, sign-ins and keys are the owner's: none goes in the repository, an issue, a PR or chat.

## What the docs say

Read on 2026-12-21, not tried:

- **The package is a folder**, `server/patch/dist` as `npm run build:patch` leaves it: `index.html` at its top, the
  room's server in `server/` (`room.js` and what it imports, 1 MB together). Such a game needs no recipe
  ([recipe](https://docs.patch.gg/recipe-reference)). The docs don't say how a release names its `server/` folder.
- **`pch validate` sends the recipe** to Patch, so it isn't a check to run unasked. `npm run build:patch` ends in ours
  (`check-player.mjs`), which sends nothing. `pch publish` uploads the files, checks them and puts the release live on
  its channel ([CLI](https://docs.patch.gg/cli)).
- **The channel is `private`, `unlisted` or `public`.** A private release is found by the owner's team alone, but it
  isn't locked: whoever has its game address can load it ([review](https://docs.patch.gg/review)). A submitted version
  has a test link, which anyone signed in who has it can play, rooms included. What `unlisted` shows isn't said.
- **A published release can't be deleted** by any documented route, one taken back neither. A project with none
  published can.
- **A public game can be remixed with its code** unless its repository on Patch is closed source.
- **Nothing is loaded from or sent to another host**: the file check refuses it, and so does `check-player.mjs`. The
  contributors' GitHub pictures and the chess table's Chess.com rating are left out of this build for it.
- A cover is asked for before a game goes live.
- **Not said:** service workers, WebGPU, WebAssembly, workers, `localStorage` or frames; the error of a full save; how
  a room's CPU is counted across its two fights.

## The first private run

In this order, each step's result written in #1664:

1. The owner names the game and its private target, signs in on this PC, and says yes to the upload: the files of
   `server/patch/dist`, to that target, on the `private` channel.
2. Two browsers: the invitation, touch, WebGPU and WebGL2, WebAssembly, workers, sound, a save, a reconnection, the
   room's host leaving, and a player gone while the arena is made.
3. Whether the browser's storage lasts there: a hero, a reload, the hero again. The Patch player keeps heroes in it
   alone, so if it doesn't last, banked gear is lost on a reload and nothing else is worth measuring first.
4. Both arenas, a duel watched, Versus at 8, 16, 32 and 64 active seats, two groups at once. Beside each local figure in
   #1658 to #1663: the busiest second's CPU of the 500 ms allowed, the worst tick, memory, delivery and queues.
5. A restart forced during setup, in a fight (over 60 s in, and in a crowd) and at the bank.

Local figures come from Node and a stand-in for the SDK (`npm run lab -- patch`): they say what the code costs, not what
Patch allows.
