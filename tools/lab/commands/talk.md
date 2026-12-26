# `talk`

Use `npm run lab -- talk --resign bertram --screen 1280x720@1` (also `odo` and `hollis`) to record the game canvas and effects bus together in `out/talk/resign/`. Confirm Resign, let the reply finish, then Leave. Bertram’s take also opens the Friends tab on the local link and changes modes. `--canary` silences the resignation before it can reach the speaker.

The browser renders three clicks through each house’s voice mix. The louder ear must switch when
the camera turns, the level must drop between 1.5 and 7.5 m, and the short reflections must stop
at the door. `--canary` bypasses the mix in the shop and tavern and leaves the library echo playing
outdoors. The live holds advance with the audio clock so a slow device gets the same playback time, and
let the browser go after every frame: on a loaded PC the frames ran behind the sound with no break and a line's end was
never heard. Bertram's first visit opens on his filmed welcome, skipped by a hold first (`keeperwelcome` checks it).

The shop visit checks Odo's unsolicited greeting, a remark while he works, the counter reply and free hand, browsing gear and curios, and his farewell. At the shop, library and tavern doors, approach without E, start a hold without repeating the line, then step away and come back until every goodbye has played once. Hold from farther back twice, matching the actual WebAudio buffers to both short lines. Both must finish inside the 0.9 s hold. `--canary` skips each opening sound and requests another goodbye outdoors at each door. Leaving also cancels Hollis's pending chess reply and Bertram's spoken order. A line begun is waited for until it is heard, in the browser's own time (`untilSpoken`: its recording fetched and decoded took a busy PC longer than the frames given, and Odo read as silent). The visit decodes every take, samples the face through the line and pictures all eight portrait poses. The chess checks use `ui --states chessOdo,chessOdoBoard`.

Use `npm run lab -- talk --voices odo --screen 960x540@1` (also `bertram` and `hollis`) to record
three real-time clips per villager in `out/talk/voices/`. The first two cue the same walk-up recording
while he works, with the hero across the room and up close. Listen in stereo at the same volume.
The first-person camera frames him on opposite sides of the screen for the two readings.
The third invites him through the game's chess visit and films the final approach. Check that he
speaks while moving near his chair, turns toward the hero and keeps his feet on his route.

Use `npm run lab -- talk --greetings odo --screen 960x540@1` (also `bertram` and `hollis`) for three
successive invitations. The lab waits for the villager to return to work between visits, checks that
the game selects a different recording each time and saves the walks by line in `out/talk/greetings/`.

Use `npm run lab -- talk --doors --screen 960x540@1` for real-time captures with the game's voices and effects in
`out/talk/doors/`. Walk to each exit once, then hold twice from farther back. Release the first hold
after the short line and finish the second one. Both voices must settle before the door opens.

One command of the lab in full, kept here rather than in [`COMMANDS.md`](../COMMANDS.md) (which lists every
command, and the options every command takes) for that file's size.

The talks with Brother Hollis and Odo as a player has them, and each of the folk's portraits (`page/folkFaces.ts`: Brother Hollis's, and Odo's once his shop is built): each built and staged as his card's picture is, his head facing the camera within 6 degrees and each eye on it within 8 ("Have him look straight"; `--canary` turns each head 30 degrees off the camera after staging, which must be found). The talks themselves (`page/talk.ts`; `src/ui/talk.ts`, what he says in `src/data/talk.ts`). In by the library's door (E held), a hero who's never talked to him nor fought: his portrait made behind the lobby first (the frames on with a little of the browser's own time each: its compile and encoding run on it), then E at his table opens his talk, what he says up the frame the card opens (from play: no click or wait), one nod, his face within 25 degrees of the talk's camera, which must have flown to its place with the hero still (W walks him nowhere) and be given back once it ends, nothing to pick; Enter ends it and, 4 s on, his face is back at his book. The profile read back from storage keeps one visit. Past wave 10, E opens straight on his hunt's briefing and its reply, tapped. Odo's replies are picked by the arrows and Enter, the mouse and a number's key, each opening what it says. Every state's card and replies within the window, each reply the element at its middle; Esc ends it without the pause menu. Odo's trade is opened with his portrait's first try failing: a spinner in its oval, then his face. Talked to twice more, the × in the top right corner, the box of his words planted under it, is clicked by the mouse and then tapped by a finger, the browser's own events: each must close the talk (`page/talkClose.ts`; from play on #1063's preview, a click on it closed nothing: the kit gave the press to his lines). The game's renderer compiles no program over the whole talk. The frame's cost with the card up against without it (a game frame and a browser frame each, the browser's clock). It pictures the first meeting, a close look at him looking up and reading again after, the briefing, and the screen before and after each press of the ×. `--canary` takes the words from the card as it opens, pushes the card below the window and puts back the kit's old hit order for the × (`HIT_ORDER` in `src/ui/kit/sheetHits.ts`), each of which must be found.
