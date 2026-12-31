# The guide's measures

What `lab guide` and `lab guidewalk` measure with, a bullet a module, alphabetical: moved out of
[`AGENTS.md`](AGENTS.md) as it neared 60k characters. The guide itself: [`src/ui/guide/AGENTS.md`](../../../src/ui/guide/AGENTS.md).

- `guideClicks.ts`: `lab guidewalk --clicks`, each click timed from its own event to the end of the frame its page is
  drawn in, the mouse over the control first (`HOVER_MS`) and then straight on it, the button held 80 ms as a hand
  holds it. Over two clicks of a round later than 20 ms, a swap over 0.1 ms, a frame over 60 ms, or an atlas not given
  back is a problem; its canary (`unready`) lets every page kept go at each click. Each slow frame is said with its
  parts and the label that took longest to paint. Judge it on the lent 4080, exclusive (18 and 18 of 18 in time); this PC,
  shared, read 17 and 14 once. The hero played is listed first, so `--class mage` compares with the runs before.
- `guideClicks.ts` with `--why` (`node/freezes.mjs`): the whole browser traced, and what each thread did in every
  freeze. A frame's own parts say where the page waited, never for whom. What held the GPU's process over the trace is
  said beside it: the lent 3060's presents take 450 ms a dozen times a run, on `main` too, and only a page that waits on
  the GPU then stands still.
- `guideFaces.ts`: `npm run lab -- guidewalk --faces --class mage --cold` opens Heroes by G and leaves it
  untouched. Read the times of the body, head, mesh upload, draw and painted tab from G. The work in pieces
  excludes time between frames and in workers. `--canary=faceless` fails a tab's portrait and must find
  the empty ring. Check the standing hero in the same opening frame, then both layers' opacities until the
  weapon pose replaces him. The canary also checks reduced motion. `--film` records that switch at 30 fps
  on the lab clock. A weapon click changes which portraits get priority, so measure those separately.
- `guideHeroTimes.ts`: `lab guidewalk --heroes`, every hero and way clicked with none of his pictures made, again, and on a
  later visit. Wait for the selected tab, its portrait and the visible page (`pageReady` in `guideShown.ts`).
  Bound the wait for the browser to save the portraits before the last round and name any missing picture.
  Its canary is `rebuilt`, `--slow n` the page's CPU slowed.
- `guideOpen.ts`: present each of the sixty lobby frames before G, then give each timed frame its own task with
  the clock flowing. A single task that queued the whole lobby and the opening blocked a draw for 253 ms. Let the
  player’s paused scene stay drawn during timing, then force draws for screenshots. Wait for the selected section
  before reading its list, then verify the selected entry. One frame after a click, the foes were still selected
  and the walk reported 48 visits, counting them again under Bosses and Heroes. There were 39 entries. For
  `--show`, use `revealOf` and check the heading is visible. Scrolling the DOM left the kit at the page’s top.
- `guideOpen.ts`: a page's own picture is timed from its opening less the card's time on the pictures' draws (`onCard`: from each draw sent to its fence, `portraitTimes`' `sent` and `onCard`), as the browser's compile is left out: a program's first draw is where ANGLE compiles it, and the Twins' draws, sent before their pages opened, were done on the card 200 to 350 ms after, or waited for the picture before theirs (one is drawn at a time); a late picture's pieces say when each began. The browser is let go after each click (`realWait(0)`): `lab.step` never yields, so the click, the spinners' styles and the frame after it were one long task, the mage's page 150 to 195 ms, on main too, where alone it made none.
- `guideOpen.ts`: of the pipelines asked for while the guide is open, those first asked for in play alone are judged (the loading screens done with and no warm-up behind the lobby on, as the game counts them late), and each is named with the game's functions that asked (`watchAskers`, the stack read 80 frames deep: the engine's own fill the default ten). Counted whole, `lab guide` failed in most runs on six lit pipelines at 1 sample, cull none, which the engine's walk ahead asked for (`Ahead.prepareMesh`): the rooms' layers, asked behind the lobby ahead of their need. Ruled out first: the guide's own draws, and the first late walk's `ROOMS` ask (waiting for it before G still read six).
- `guideOpening.ts`: `lab guidewalk --open`, the guide opened by G for the first time (`--cold`: a first visit's page) and
  110 frames after it read whole: every pixel of the canvas and every box drawn of the guide and the pause menu. The
  frame it comes in is said, and each after it that changes over 0.02% of the screen outside the pictures' own places,
  or moves a box half a pixel, which is a problem, as is the guide shown later than 300 ms after G, 800 on a phone's or a tablet's screen (the lent 4080: 90 to 234, some 600;
  the reads between two frames are not counted). Its canary (`shifting`) shows the guide as it's made. Each frame read
  is drawn whole (`drawEveryFrame`): one left as it was drawn reads black, which was 79% of the screen changed. The
  frames before the guide's are said too: the pause puts the village's name away in them.
- `guideRapid.ts`: the foes clicked one a frame without waiting, as a player clicks through them, then the last page's
  frames and its picture timed (`rapidClicks`, `rapidProblems`: any frame over 6.94 ms, or the picture past 500 ms).
  `guideWalk.ts` runs it with the pictures made and forgotten (`forgetPortraits`).
- `guideShown.ts`: what a check of the guide asks the page through. The pages kept made are in the document, marked `off`,
  so `#guide [data-gw]` finds another page's button first; `guideUp` waits for the page asked for to be up, and
  `pageUp` says whether it is: read the frame after its click, a page not made yet is the last one still, or none.
- `guideWalk.ts`: each page is looked at 30 frames before the next click (`BETWEEN_CLICKS`), as a player's quickest
  clicks leave it: clicked in the frame the last page was up, 5 of 43 pages came later than 6 frames (`main`: 12) for
  nothing had been made ahead. Clicks with no time between are `guideRapid.ts`'s and `--clicks`'.
- `guideWalk.ts`: check the clicked control is active and the visible header, list and page are painted. The kit’s
  global queue includes the other tabs the guide prepares. Even a click on the selected mage took seven frames
  by that measure. Keep checking for blank and oversize text on the drawn panels after each click.
- `guideWalk.ts`: a command that takes `SETUP_OPTIONS` without a set-up of its own passes `tune` itself, as `feet` does: unpassed, `--tune guideMorph.on=0` measured the same code both ways. On this shared PC the count of pages over budget moved 19 to 25 for the same code: compare on the lent laptop, exclusive. The still page's frames are read with the eye held (`stillHeld`): a step of its adapting read as 0.7% of the frame changed. What differs is pictured (`framesApart.ts`).
