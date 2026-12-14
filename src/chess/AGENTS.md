# Village chess

Follow the [root instructions](../../AGENTS.md). Keep the rules free of the engine, DOM and network so `npm run chess:test` exercises them in Node.

## Notes by module

- `ghost.ts` searches in `ui/screens/chess/ghost.worker.ts`. The internal levels wisp, shade, wraith and revenant map to Easy, Medium, Hard and Expert. The Homestead names all four **Wisp** and sets `practice`. Never settle gear or ratings for practice.
- `hollis.ts` chooses a local remark for Hollis or Odo once a move lands. Keep a separate commentator per match and use the previous board to identify a captured queen. Endings can happen without a move.
- `prize.ts` selects the highest-power best roll across eligible slots at the hero’s progress. If equipped gear, bag or stash holds a stronger item of the same rarity, match it with a fresh ID. Show only the tier until a villager win.
- `rating.ts` keeps Elo in `Profile.chess` and publishes it through the player's look (`cr`). Read estimates from `GHOST_RATING`. Villager and player matches are rated.
- `rules.ts` owns FEN, legal moves, SAN, promotion and endings. `ChessGame.move(from, to, promo?)` returns SAN or null on an illegal move.
- `stakes.ts` validates optional bag items and curios with `stakeProblem`. Lock the items through `stakeLocked` in `loot/trade.ts`. Apply a settlement only to the class and save slot that staked it, with fresh IDs for incoming gear.
- `taken.ts` derives captures from the position including promotions. Keep the table’s destination order in sync so a capture goes straight into its final slot before the attacker lands.
- `villagers.ts` owns venues, fixed opponents and prize tiers. Bertram plays in the tavern, Odo in the shop and Hollis in the library. Use `CHESS_WALK_PACE` only on the approach. Duties resume after standing and walking back.

## Integration

- `net/chessMatch.ts` checks that partners share a building. A Homestead game belongs to its owner and guests. Keep it out of public spectator updates. A disconnect or disagreement on the end cancels settlement.
- `ui/screens/chess/` opens from a board or conversation. Respect the occupied chair when picking a side. Seat, Top, Side, Room and Detail use keys 1–5. Keep first-person hands visible while reaching.
- `world/chessTable.ts` measures each kind once per set before pooling. Use those heights for hit tests so the tall glass swan stays selectable. In `chessMarks.ts` the drag preview and drop must agree. Keep the piece in place until the hand moves it. The reset continues after closing the panel. See [board and animation notes](../../docs/agents/chess.md).

## Verification

- Run `npm run chess:test` for rules and settlement. Follow the [lab workflow](../../tools/lab/AGENTS.md) for browser checks.
- Use `npm run lab -- ui --states chessBertram,chessOdo,chessHollis` for conversation starts, and `chessBertramBoard,chessOdoBoard,chessHollisBoard` for chair, camera, moves and return. Use `chessHome,chessWisp` for the picker and practice. `chessReach` drags from first person and checks the landing ring before release.
- Use `npm run lab -- coop --scenarios chess` for two local games and `npm run lab -- dressing --ab` to compare tavern geometry with main. Geometry counts alone cannot establish frame time.
