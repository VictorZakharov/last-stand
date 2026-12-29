# `castleswitch`

One command of the lab in full (which [`COMMANDS.md`](../COMMANDS.md) lists in a line).

`npm run lab -- castleswitch` plays the castle, a beta (`src/core/betaFeatures.ts`), switched on and off with the game
going on (from the owner: "why do we need to reload the game to show the castle portal ?"). `--parts` takes some alone:

- `arch` (8 s): its arch on the green, dark while it's off (from the owner: "portal should be off if disabled, when you
  interact with it, it needs to display a message that need to opt in to beta feature, and explain where in settings to
  find it"). Used by E, the window must say where; pressed there, it lights, its label offers the way in and the choice
  is kept. Pictured dark, with the window, and lit. A choice made in another tab must turn it too.
- `within` (37 s): switched off in each of the castle's four places, he must stand before the arch, dark, and walk on.
  Put back a step from its door, none of it may stay the engine's: it was held till he walked off.
- `board` (29 s): switched off in the middle of a game at the keep's board, with him on his way to
  his chair and then sat in it. Its panel, its camera, the game and his sit must be gone with him: before the board
  heard he had left its building (`leftBehind`, `ui/screens/chess/chess.ts`), all but the sit stayed up over the village.
- `told` (35 s): a player with no choice, with it on and with it off, each never told of it: told once a moment after he
  comes out, the last never, and never twice. A dev build has it on for who made no choice, so there he's told he's
  trying it; the question a new player is asked is `lab pwa --part castle`'s, on a production build. Then what's said
  as the choice changes under it, from another tab: the window goes. Turned down at the arch, he counts as told.
- `over` (13 s): switched 40 times, 12 frames apart: as many parts in the scene, elements in the page and bytes on the
  GPU after as before, no pipeline first asked for in play, no frame past 120 ms.

`--film` films the first part alone. `--canary` keeps each switch from the game and leaves a second arch in the scene:
what the parts asked for must say so.
