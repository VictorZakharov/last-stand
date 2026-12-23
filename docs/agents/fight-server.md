# The fight on our server, and rooms of eight

Moved out of `src/net/AGENTS.md` as it passed 60k characters. Read it before changing `src/net/fightServer.ts`,
`fightTakeover.ts`, a group's departure in `session.ts`, or `groupLeader.ts`.

## `fightServer.ts`

A run's fight on our server (the dedicated server, its side of a room `src/headless/fightPeer.ts`;
the protocol's part `fight-server-1`). The server is a peer of the room's that is no player: its `hello` says `fs`
1 and no look, tag or slot, and every game takes no player of it (`isServerHello` in `onHello`). The room's host
keeps the room (slots, colours, the tavern, trades and the weapons rack's setup) and starts
the run: wanting the server (`fightServer.wanted`: the create page's Dedicated server box, `RoomPlan.server`,
asked of the relay as the room opens, `askFight` in `transport.ts`, and answered by the fight service's yes or its
reason, `fightServer.answer`, which the room's view says, `fightLine`; a refusal is a chat note too, and the host's
own game runs the fights as ever) and with one in the room, it tells the server the run and the party (`ctl` `fight`: biome, wave, seed, training, and each
player's peer id, slot and class) and each guest which peer the fight is (the start's `fs`). Every check of who
simulates the fight reads `fightRole()` in `role.ts`, never the room's role: in such a run every game, the host's
too, is the fight's guest, and its hits (`dmg`), its choices, its readying and its asks about foes go to the server
(`sendFight`, `fightPeer`), whose reports it plays on a timeline of the server's own (`fightServer.clock`). The
host's start says `inrun` to the server too, as each guest's does. The server leaving mid-run (a deploy replacing
the service, a crash) hands the fight to the host's game (`fightTakeover.ts`, the protocol's part
`fight-takeover-1`): each game hears it from the relay by itself; the host's makes every copy a foe of its own as
it stands (its id kept, as each guest's copy shares it; its own new foes' ids past them, `idsAfter`) and takes the
wave on with what was still to come of it (`takeOverWave` in `game/run.ts`: the run row's remaining less the foes
standing, the boss among them unless its spawn came), and every guest plays the host's reports, its copies eased
onto them (`handOff`). The host asks for a server again, for the runs after. It ended the run for the room
before, as the host's leaving does, the guests told "The host left the game" and the host's game left with the
server's foes frozen. `npm run lab -- coop --scenarios server` (`--canary`: the host
never wanting the server, its own game running the fight). Only the relay says which peer is a server (`hi.fs`,
`join.fs`: `Link.isServer`), so a player's socket whose hello says `fs` is no server and no player; a relay before
v3 is never asked. `npm run lab -- fightservice` plays it end to end, the service's yes and its refusal.

## What a fight told last, as it is handed on

A guest shows the fight up to a fifth of a second behind what it has been told, so as its simulator goes (the server, or
the room's host), some of it still waits here. It is played at once before the fight is handed on (`playOut` in
`net/sync.ts`, called by `fightHandedOn`): each fall, item, turn of the run and the last count, all but the attacks,
which would strike together. It was dropped: the foes felled in that moment stood up again, an item found in it was lost,
and a wave won in it was never over. It is played as the guest this game was when told (`asGuest` in `role.ts`): the
fight is its own by then, and a fall played as the host's would be counted, and paid, twice. Every game was told the
same by the relay before it heard of the leaving, so each comes to the same fight by itself. `npm run lab -- handover`
(`--canary`: dropped again).

- **What was still on its way is owed** (`game/owedSpoils.ts`): a won wave's reward is counted out over some seconds, a
  boss's drops over half of one, and what the simulator hadn't sent as it went was never found. Every game that follows
  a fight counts what has come against what the win and the boss pay (an item says which it is: `w` 1 the reward, 2 a
  boss's drop, 3 a Versus bonus beside the reward, which is never owed), and rolls the rest for its own hero as the fight is handed on (`payOwed`). A fallen hero is owed
  nothing. An encounter's guard pays one, a twin felled with its brother none.
- **A foe felled here after the last count** still stood in it, so the new simulator counts it itself (`uncounted`,
  `countKill`): the wave waited for one foe more than there was.
- **Our own Continue goes to ourselves** (`saidToOurselves`): said to a simulator that had gone, the party waited for it
  for good.
- **A timed mode ends by the game that has the fight** (`trialHandedOn`): its end was the old one's to say.
- **With no one to take the fight on the run ends whole** (`fightEnded`): what was told is played and what is owed is
  paid first, at once, so the bank has it.
- **A group's server gone hands its AI heroes on too** (`aiHeroesHandedOn`), as its leader's leaving does, and the
  leader keeps driving the foe he plays (`resumePossessions`).

## A server taken up again from its save

A Patch room's alone (`server/patch/recovery.js`): `fightTakenUp` in `net/sync.ts` brings a guest back to a server up
to a second behind it (why each step: server/patch/AGENTS.md). It is the one way a guest's copy of a foe is let go for
another of the same number, and the one time a guest's turn of the run follows the snapshots backwards (`turnBackTo`).

## Rooms of eight

A room of eight (#1521's review, the protocol's part `fight-groups-1`, `lab coop --scenarios load|load-servers
--party 8`): a group's packets go in one send to its list of ids (relay v5; before it, one to each), as one to
each made its leader's upload three times a party host's. A room wanting our server asks the fight service for
a second (`askFight(1)`), and the room's host hands each departure a free one (`Departure.fs`, `freeServer`)
with its `FightStart`, every member then the fight's guest (`groupFightOn`); its server leaving mid-run hands
the fight to the group's leader (`groupServerGone`). With no server a group is led by its fittest machine
(`groupLeader.ts`). In the village a hero's `pl` goes at the full rate to the partners in his place, within `NEAR_M`,
who have fewer than `NEAREST` (7) heroes nearer them, one in `FAR_EVERY` to the others, none to those fighting
(`villageReports.ts`, `npm run net:test`): in a room of eight, to everyone near. The keeper's `tv` place goes to
the partners in the tavern alone. Spawns place a village's slots past four in the row (`placeSpawns`).

## Rooms of up to 64

What a full room sends goes by the square of its players, and it was what kept 64 from being carried (#1659):

- **A hero no screen draws is reported once a second** (`unseenReports.ts`, `sendState` in `session.ts`): a mob player's
  own hero is out of the run, as is one who banked, yet his page told the whole room where he was 20 times a second,
  80,640 deliveries a second at 64. Anything else about him (away, possessing, back in the village) goes at once.
  1 a second stays inside the 3 s a silent player is taken as away after (`net/afk.ts`). His `Timeline` stands still
  between two of them and closes up as he speaks again (`SILENT`: stamps far apart are a silence, a late link's come
  50 ms apart): eased back at 5%, a fight handed to him was shown up to 0.6 s late for some 12 s.
- **A crowd in the village hears every report of the 7 heroes nearest each**, and one in four of the rest: 56 of them
  sent 62,080 a second, now some 21,000. Heard so seldom, a partner was carried on past every turn he took, 32 cm at
  the middle and 110 at most, so his `Timeline` is told of each place report in the village (`placed`) and plays him as
  far behind as they come apart: 5 cm at the middle. Off to a run or
  out of a house it is close again at once (`closeUp`).
- **The welcome names each group once** (`awayTold`, `awayHeard` in `expeditions.ts`): each player away came with his
  whole group's roster, 167 KB with 63 away, and the relay closes the socket of whoever sends over 64 KB at once: the
  room's host's, as somebody joined. Now 5 KB.
- The relay's own share is `server/relay/AGENTS.md`'s `gather.mjs`.

`npm run lab -- seats` plays all of it by the same modules, so a change to a rate is measured as the game sends it.
