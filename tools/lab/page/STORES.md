# The inventory's and the stash's checks

From [`UI.md`](UI.md): what was learned writing the states of `lab ui` that open the inventory and the stash, one
bullet a module, in the modules' alphabetical order. `lab storecells` and `lab wearswaps` have theirs in
[`AGENTS.md`](AGENTS.md), whose rules hold here.

<!-- sorted -->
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
