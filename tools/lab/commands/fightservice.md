# `lab fightservice`

The dedicated server end to end (the dedicated server's step 2, #1012; `node/fightService.mjs`,
`page/fightService.ts`). The command starts, in its own process, a co-op relay with a fight token
(`startRelay({ fightToken })`, `server/relay/fights.mjs`) and the fight service on the server's build
(`startService` from `server/fight/service.mjs`, the build made first as `lab fight` makes it), its rooms kept 2 s
with no player where the deploy keeps them 30. The command's page hosts and a partner's page joins, Play together
driven by their own clicks (`page/rooms.ts`'s steps).

- **admitted**: a private room for two opened from the create page with Dedicated server ticked (the box's own
  click). The service's yes must reach the host and its server's peer come into the room; the room's view says
  "Fights run on our server". A bare socket of a player's, saying it's the server in its hello (`fs: 1`), must be
  passed over: the host's game keeps the real server, as only the relay marks a server's peer. The guest joins by
  the room's code: a room for two holding its server lets him in (the server is no player). Start pressed: on both
  games the run's fight is the server's (`fight.server`, each game the fight's guest) and every foe standing is a
  copy (`Enemy.net`). Both leave, and the service's worker for the room must end by itself.
- **lost**: a room (for three, so the canary's `counted` relay lets the guest in) fought on the server, then the
  service replaced as a deploy replaces it: a new one started beside it, the old one closed. 6 s on, neither run has
  ended (on main the guest's ended banked, told "The host left the game", and the host's stood on with the server's
  foes frozen): the host's game is the fight's host, every foe its own (none a copy), the guest's the fight's guest,
  its copies the host's foes (`net/fightTakeover.ts`). Each game leaves its run with the room, as the next step
  starts one of its own (left alone, a run goes on solo, and the next step's Start was pressed on nothing).
- **finished**: a room fought on the server, then the service stopped as a deploy stops it now: a new one started
  beside it and the old one told to finish (`finish`, as its first SIGTERM does). 6 s on, both games' run is still
  the old server's (each game the fight's guest, `fight.server`) and the old service still holds the room; then both
  heroes leave the run (the pause menu's Leave the run, the room kept), the run is over, and the old service must leave
  its room and end, and the host's game get the new server (its answer yes, another server's id).
- **relayed**: a room fought on the server, then the relay itself replaced as a deploy replaces it: a new one started
  beside it, every new connection sent to the new one (the games' address is a small proxy of the command's), the old
  one told to finish (`finish`, as its first SIGTERM does). 6 s on, neither game's link was ever lost (`serverDrops`),
  both games' run is still the server's, the old relay still runs, and a third player's socket by the room's code
  meets the two games and their server through the new relay. Once the room is left, the old relay must end.
- **refused**: the service started again with 1 MB of memory by its headroom, so it refuses every room: the host
  told why (`busy: N MB free`), its view saying "Your game runs the fights", a run's fight its own (the host's game
  the fight's host, no foe a copy).

Each step also reads the co-op room events the games counted for the dashboard (`src/stats/roomEvents.ts`): the
host's must be the step's own, in order (admitted `asked, taken, run-server`; lost `asked, taken, run-server,
took-over, retaken`; finished `asked, taken, run-server, left, retaken`; refused `asked, busy, run-self`), and the
guest's none.

`--canary` starts the relay with its `counted` fault (the server counted among the room's players, so the room for
two is full to the guest), the service with `admitAll` (every room taken whatever its headroom) and `finishNow` (a
stopping service's rooms left at once, as main's SIGTERM closed it), the old relay closed at once instead of finishing,
as its SIGTERM did before, and both games with `endRun` (the run ended as the
server goes, as before the takeover, `takeoverFaults`) and the host's `took-over` event dropped (`roomEventFaults`):
the guest turned away, the busy service's yes, the run handed over mid-fight, the runs ended and the missing event
must all be caught. About a minute after the boot, the server's build a few seconds
of it. The service's headroom itself is unit-tested (`npm run fight:test`), the relay's fight peers by
`npm run relay:test` (`server/relay/test/fights.test.mjs`).
