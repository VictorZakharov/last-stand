# `lab pwa`

`pwa`: a deploy as a returning player meets it, the offline worker and all, which the lab's dev server never has
(every load must also end without the loading screen's failure, #856's "Failed to fetch dynamically imported module")
(`node/pwa.mjs`; it runs in this process, not the server). Another commit's production build (`--from[=ref]`,
origin/main by default, exported as `--ab` exports it) and this tree's are built with Vite into `out/pwa/`, and served
in turn on 127.0.0.1 under `/last-stand/` as Pages serves the game (`node/staticHost.mjs`: `max-age=600`, revalidated
by ETag, what it serves swapped at once, as a deploy swaps it). A fresh browser loads the old build twice (its worker
installed, then the page and its fonts fetched through it); then this tree's build is served in its place and the page
reloaded as a player reloads it: under the old worker, again once the new one has taken over, and offline. Each load
is known by the worker that served it (asked as the page starts, before a new one takes it over: a load under another
than it's for measured nothing, a problem). Every load must show the game's fonts (a face of Cinzel and of Alegreya
Sans loaded), every load after the swap this tree's build (its entry script: a plain reload must show a new deploy),
and each of this tree's loads the labels' lining twin (`overlay/paint.ts`). The game's script requests for the page's
font stylesheet must succeed on each new build load too. A worker can serve a copy the page can display but scripts
cannot read. Then the installed app: this tree built twice more as a PR's preview builds (another commit stamped in
each, so another bundle and worker's cache, as a PR's are), served in their folders under the site
(`pr-preview/pr-1/aaaaaaa/`, `bbbbbbb/`) and visited in turn, each its worker installed; then the app opened offline
at its start (production's cache must have outlived the previews' workers), at the first preview's folder pruned (a
game must show: its worker's cached build, or this tree's by the 404 page) and at a closed PR's build never served
(the build's `404.html` answering it, as Pages does, must send it to the game at `/last-stand/play`). Under main's
worker the offline start fails. (The previews were served under production's origin by Pages until #352, so players'
browsers may still hold their workers there; Dokci serves each now at a host of its own, `server/game-preview`.)
`--canary` serves a stale page on the first reload after the swap and the font stylesheet's address broken after it,
deletes production's cache before the offline start, answers a missing path with a plain 404: all four must be found.
(The owner's installed app on their phone opened Pages' plain 404: it was left on a PR preview's build, pruned since,
and the previews' workers had deleted the caches that would have shown it.) (The owner, of #263's preview: the page's
font stylesheet had been asked for with CORS, and the previous deploy's worker answered with the copy it kept from a
request without, which can't answer one with; the stylesheet failed, and the lobby showed the system's fonts, wider,
its links wrapping: "increasing font size had unintended side effects".)

Then the next deploy (#578; `--part next` runs it alone): this tree visited, the next build served with its page held
back 6 s, and the page reloaded and left untouched, which must reload onto the next build by itself. The browser has
2 minutes to ask for the new worker, which Chrome does within some 10 s in half the runs and about a minute later in
the others, and the page 60 s from there; the run says both times. With `--canary` the page never reloads itself.

The builds are kept by what they're made from (`node/pwaBuilds.mjs`): a run after another of the same commit builds
nothing, and a tree with changes not committed is built each time.

Then the castle (`node/pwaCastle.mjs`; `--part castle` runs it alone, this tree's build the only one made, some 100 s
with it): Highwarden, a beta most players never open, on a production build. (From the owner: "check that castle is lazy
loaded... so that main gameplay is not affected while we build it", "users can toggle in the menu".) In turn:

- a first visit, its worker's install done: he's asked once whether to try it and says no; its arch, dark, says where to
  switch it on; and the host was asked for none of the castle's files (the list its worker carries, `CASTLE` in `sw.js`);
- the pause menu's switch turned on: the page isn't loaded again, still nothing of the castle was fetched, and the arch's
  first light as he plays asks for no pipeline (the small performance overlay's count);
- no connection: he's told at the arch, no fault is offered to report, and the Library's door opens after it;
- the connection back, the page loaded again: the map has the same places as it had switched on as he played; he gets
  in, his files fetched then; and with none again, he gets in from what was kept;
- switched off in the menu from within it: he's back in the village, on the same page.

Each step's screen is pictured into `out/pwa/castle/`. With `--canary` the choice is made before he comes (he's asked
nothing, and told nothing at an arch that's lit) and one of its files is fetched by the page: each must be found.

Then its large map (`node/pwaCastleMap.mjs`; `--part map` runs it alone, some 50 s): the castle on from the start, he goes
into the keep, opens the map there on a 1920x1080 window and turns the wheel to its closest as soon as it lies flat. Its
middle is read every tenth of a second from the wheel's stop on: the first reading must have 95% of the most detail it comes
to, and so must the first after it's put away and opened again. A worker draws the map, which a build
bundles in a way of its own, so the dev server's checks (`ui --states castleMapZoom`) can't say it comes here. (From the
owner: "low detail when zoomed", "you haven't fixed the blur yet ?", "it should redraw without me seeing blur first".)
Its frames are timed as it unfolds: none over 60 ms, and of five openings more, the longest frame of most of them 30 at the
most (one alone may meet the browser's own garbage collection, 45 ms on the lent 4080). Over that, it's opened once more
under a trace of the browser, and the long tasks in that frame are said (`node/heldFrames.mjs`): that's how 104 pictures
unpacked at once were found, when the map was kept as pixels and the page's own clock said only that a frame came late. `map-first.png`, `map-last.png`
and `map-again-first.png` are its readings. The canary's worker never comes, and its page is held 80 ms as it unfolds.

Last, a preview taken down (`node/pwaGone.mjs`; `--part gone` runs it alone, this tree's build the only one made). This
tree's build is served at three host names given to this PC (`--host-resolver-rules`), since the worker goes by its
host (`scripts/previewGone.ts`): a PR's preview, `pr-1.ls.wellscoped.dev`, a commit build's,
`c-0123456789ab.ls.wellscoped.dev`, and production's, `last-stand.cc`. No other name of `wellscoped.dev` resolves, so
nothing reaches the real relay. A browser that has played the preview meets:

- a failing server (503), no connection, a path the build never had, and a 404 slower than the worker waits (4 s): the
  saved page each time;
- the preview gone (404): the page that says so and links to the game, with no cache, store or worker of the build
  left in the browser, and the player's own `localStorage` still there;
- the preview answering again: that page must open it by itself (each push replaces the preview's container, and its
  host answers 404 for the seconds between);
- the preview gone again (410) once that game has booted, its home page opened: the same, and what's let go is what
  the game really keeps (`last-stand-kept`, `last-stand-village`), from under a page still playing it.

That is the one boot of the part: a saved page is read with its scripts off (each booted its game for the next check
to wait out, 184 s on the lent 4080 where the part now takes 80), and the workers are put in from a page with no game.
The commit build's page must say it was one, and production answered 404 must show the saved game, its cache and
worker kept. The page is pictured into `out/pwa/gone.png`. With `--canary` each host's worker has a line wrong: a 503
taken for gone and a 404 for a failure, nothing let go, production taken for a preview: all must be found. (A merged
PR's preview went on showing the build a browser had saved, with nothing said: most likely what #1724's was judged by
after its merge, a villager's new head on his old coat, where the merged game had both right.)
