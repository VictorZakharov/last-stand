# `src/chess`

Chess at the tavern's round table (from Kenneth: "play a board game like chess ... at the tavern at a table, the round one ... play against each other, and even placing in gear ... curios and items, and the winner gets to keep all ... change views ... resign, draw etc").

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- `rules.ts`: the rules of chess as plain data, with no engine, DOM or network: a position (FEN in and out), legal moves (castling, en passant, promotion), check, SAN, and every end (mate, stalemate, the 50-move rule, threefold repetition, dead positions, resigning, a draw agreed). `ChessGame` holds one game: `move(from, to, promo?)` answers the move's SAN or `null` when it isn't legal.
- `stakes.ts`: what each player puts on a game (bag items up to `STAKE_MOST.items`, curios up to `STAKE_MOST.curios`, or nothing) and how the end moves it: `settle` says what leaves and what comes, `applySettlement` puts it on a profile (fresh ids for what comes, so the two games never share one), `stakeProblem` says why a stake can't stand.
- `taken.ts`: what each side has taken, read from the position alone (the start's set less what's left, each piece over the start's count a pawn promoted, not one taken), the most valuable first: the table sets it out beside the board (`world/chessTable.ts`), right after a reload, a rejoin or a new game.
- `ghost.ts`: the Ghost, a player with no body (Kenneth: "allow to play against a ghost ... gear rarity depends on difficulty you pick"): `ghostMove` searches the position (alpha-beta, captures followed to their end) as deep and long as its level lets it (`GHOST_LEVELS`: Wisp, Shade, Wraith, Revenant), each move's worth blurred by the level's `blur`; each level's `prize` is the rarity a win gives. It runs off the page's thread (`ui/screens/chess/ghost.worker.ts`); the Revenant looks up to 2.6 s.
- `rating.ts`: each hero's chess rating (Kenneth: "a sort of score ... anywhere from 0 to a couple 1000, should save in between games and sync"), Elo's: `rated` moves a `ChessRecord` by a game's result against the other side's rating (a partner's look's `cr`, or the Ghost's level's `GHOST_RATING`); playing both sides alone is practice and moves nothing. Kept on the profile (`Profile.chess`), sent in the look so the inspect window shows it.
- `*.test.ts`: `npm run chess:test` (node's own runner, run by the PR checks).
- `villagers.ts`: the three regulars use the worker at fixed levels, with no stakes or prize. A visit starts through talk or the tavern table (`ui/screens/chess/visit.ts`). The actual room actor walks and sits while his rounds are suspended (`world/chessVisit.ts`). The library borrows its hearth chair. Check `lab ui --states chessBertram,chessOdo,chessHollis,chessOdoInn,chessHollisInn` for the seats, the trips and a worker reply.

Elsewhere:

- `net/chessMatch.ts`: a match between two players in the tavern, or one playing both sides: asking, stakes, Ready, the moves and the end. The host of the room rules every move and end, so both games agree.
- `world/chessTable.ts`: the table's board and its pieces (pooled, carried to the position as a move is made, each side's catch beside the board), the seats and the squares' places in the world.
- `ui/screens/chess/`: the panel (E at the table), its views (`chessShot.ts`: seat, top, side, room; keys 1 to 4), the squares' marks (`chessMarks.ts`) and the Ghost's hand (`ghostHand.ts`: asks the worker for its move, comes up slowly over the piece, carries it, fades away; light added, nothing compiles).

## Gotchas

- **A stake is locked** while a game is on: its items are in `stakeLocked` (`loot/trade.ts`), which `tradeLocked` counts too, so equipping, moving, selling or paying with them is refused, as in a trade.
- **The end moves gear only on the hero who staked it** (the same class and save slot, as a trade does). Leaving the tavern or the room, losing the link or starting a run calls a game off, and nothing moves.
- `rules.ts` must stay free of the engine and the DOM, so its tests run under plain node.
