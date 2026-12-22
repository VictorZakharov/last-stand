# `seats`

`npm run lab -- seats` (`node/seatsRuns.mjs`; once: `npm ci --prefix server/relay`, `npm run fight:build`): the native
game's room at 8, 16, 32 and 64 players in play. Each player is a real WebSocket on the real relay, scripted to send
what a page sends at a page's rates (`node/seatPlay.mjs`): his state 20 times a second to whoever hears it, his casts
and numbers, a hero's blows and votes, a mob player's foe asked for and steered, a duel's hits and falls. The relay, the
fight service and the players each have processes of their own, so each one's CPU is read apart. No page is drawn.

Each fight goes through a wave (measured for `--seconds`, 15 by default), Continue, a boss's wave and Bank, and every
player must hear each turn once:

- `coop`: two groups of four at once, each on a server of its own, everyone else walking the village;
- `duel`: two against two at the weapons rack, no foes. The game allows a duel in a village of four or fewer, so four
  play it in a room opened for each size;
- `one`, `four`: Versus, one hero or four against everyone else;
- `led`: `four` with no server, the fight run by its leader's own game: what the dedicated server takes off a player.

What it says of each: the reports that came of those sent and how long they were in the relay; the snapshots a second
of the player who heard the fewest, and the longest gap; **corrections**, the moments a late report moved a copy the
game had carried on (by the game's own `Timeline`, `Track` and `Smoother`, 60 frames a second, for a hero and a mob
player of each group); the host's upload and what a player hears; both servers' CPU and memory.

It fails on any report lost, a player who never heard another, under 19 snapshots a second, a turn of the run missed or
heard twice, a fight's word heard in the village, or a harness that ran late itself (a busy PC measures nothing: other
sessions' labs beside it read 1.6 s in the relay, where a free PC reads 1 to 2 ms).

A room whose relay stops answering is `not carried`: it fails, with no figures.

`--seats 64 --modes four` plays one room (some 40 s); `--ping`, `--jitter` each player's way to the relay (80 ms a round
trip and up to 20 more each way). `--canary` loses 2% of what one player is sent: every run must fail. The table at
the end is Markdown, for a PR; the figures go to `out/seats/runs.json`.

`--mob-reports n` has a mob player say where his hero is `n` times a second and not the game's 20. His hero is out of
the run and drawn on no screen, yet his game reports him to the whole room (`sendState` in `src/net/session.ts`), so a
Versus room's traffic goes by the square of its players: 19,840 reports a second at 32 and 80,640 at 64, more than one
relay process sends. It says what a rarer report would buy before the game is changed.

`--incidents` plays what goes wrong instead, in one full room: a foe let go as its player leaves and taken by another,
or left as his controls stop; a player who reads nothing for 4 s; one cut off and back in 3 s, one gone past the
relay's 8 s; the place left filled and the next newcomer refused; the host leaving, an heir named, his next run begun on
the same server with the same players; the fight service killed, the room told, a new service's fight. How a page takes a
lost server's fight on is `fightservice`'s, a host's page leaving `hostleaves`'s: both play real pages.

Measured on 2026-12-21 on the lent RTX 3060 laptop alone, 10 s a fight: nothing lost at 8, 16 and 32 in any mode, 20
snapshots a second. The relay's CPU in the Versus fights: 30 to 56 ms a second at 8, 122 to 253 at 16, 533 to 554 at 32
(its deploy has half a core), and 64 not carried, co-op's villagers neither. With `--mob-reports 1` 64 are: 198 ms with
one hero, 314 with four. A dedicated server takes the host's upload from 51 KB a second to 20 at 32. A laptop held to
two thirds of its clock gave out at 32: say which PC a figure is from.

It can't say how the game draws 64 players, what a phone does with their messages, or what the internet loses: a room of
more than eight stays experimental on more than this.
