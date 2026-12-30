# The inventory's and the stash's checks

From [`UI.md`](UI.md): what was learned writing the states of `lab ui` that open the inventory and the stash, one
bullet a module, in the modules' alphabetical order. `lab storecells` and `lab wearswaps` have theirs in
[`AGENTS.md`](AGENTS.md), whose rules hold here.

<!-- sorted -->
- `uiBagTouch.ts`, `uiStates/bagTouch.ts`: the chest open on touch. The screen's round buttons against the bag's rail and
  panel as drawn, the co-op chat's shown as in a room, in the picture too (the emotes' lay over half of Skills on a
  phone, and every state that pictured the bag passed), the emotes' back once the bag is shut; and the title's buttons
  as a finger finds them: each one's box walked outwards a px at a time through the game's own hit test, a tap 4 px
  under its picture, and what's over and under them keeping its own presses. A finger's height is asked for only where
  a tab and an item leave it: 30 px lie between them on a 667x375 phone. The tap stays inside the 40 px box (6 px under
  an upright tablet's larger buttons is outside it). The chat's
  button also comes with no window open, as a friend's invite is taken: the emotes' stayed over it (its sheet follows
  its own element alone, so `emotes.ts` tells it by a class). Four canaries: each round button put back over the bag,
  the emotes' not told of the chat's, and the title's pressed on their pictures alone (`FINGER_REACH`).
- `uiExchange.ts`, `uiStates/storesExchange.ts`, `storesExchangeTouch.ts`: both stores full, an item of the stash
  exchanged with one of the inventory (#1144) by a mouse's drag (the kit's forwarded drag and drop) and by touch (the
  sheet's Exchange, then a tap on the inventory's item), the picked cell marked and the inventory's title asking for
  the tap inside the panel ("tap an item to exchange" ran past its edge at 1920 by 1080). The tap that puts the page
  in touch mode lands on the ground, which walks him there: the stash closed as he left the chest mid-exchange, so
  the state stops that walk. Its canary turns the exchange off (`STORE_EXCHANGE.on`).
- `uiSort.ts`, `uiStates/storesSort.ts`, `storesSortTouch.ts`, `storesFilter.ts`, `storesSortFilm.ts` (a PR's clip, a
  picture a frame): the inventory's sort button, read off the grids as drawn: by I alone (the stash as it stood, the
  cells seen on their way, kept over a load), at the chest as one list, pressed twice, the other order picked in the
  cog's panel, a move after it. The title's row is read at its longest count and the cog's panel whole: `stores`
  passed with the cog 25 px off the panel's edge, and the first panel here ran off the top of the screen. The orders
  are written in the check, not taken from the game (`byPower`, which main hasn't got, would stop an A/B's other side
  loading). The canary turns the press off (`STORE_SORT.on`).
