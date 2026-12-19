# `lab domcalls`

The DOM calls a frame of play makes (#1568). The kit draws the UI from the page's hidden copy of it
(`.kit-mirror`), and its followers (`onFrame` in `src/ui/kit/`) and the game's own frame read that copy: each
query, class read or layout read is a crossing into Blink, and a frame of a fight once made 43 queries and 543
reads.

```bash
npm run lab -- domcalls                # a fight, a party's fight, the village standing and walking
npm run lab -- domcalls --rows 200     # every caller, every element mutated
npm run lab -- domcalls --canary       # a follower planted that asks for three elements a frame
```

Each phase settles 30 frames, times 120 on the browser's clock (the main thread's mean and p90, uncounted), then
counts 120 with the page's DOM prototypes wrapped (`page/domTally.ts`): queries (`getElementById`,
`querySelector`, `closest`...), reads (a class asked, `matches`, an attribute, a box, `isConnected`, and a class
list, words, children or data read as a property: a read moved from `classList.contains` to `className` is still
a read) and writes, each named by its caller off the stack; its own observer counts the page's mutations, named
by what changed of which element. `page/sheetsFollowed.ts` counts the nodes each kit tree followed and in how
many frames.

- **fight**: a run's first wave, the hero striking (the charge's cursor comes and goes).
- **party fight**: the same with three partners added (`perfPartners.ts`) as the host: the party's frames, the
  co-op HUD.
- **village standing**, **village walking**: the lobby, the hero still and walking a loop.

Budgets a frame: no query, 15 reads, 5 writes, 2 mutations (a write that changes nothing mutates nothing, but
still crosses into the page: a follower writes a class only as it changes, `followClass` in `src/ui/domCache.ts`). A tree followed whole in a phase is named with its node count: the pause menu's 661 nodes followed on a
fight's frames was a focus event on the body (`outsideEveryTree` in `kit/sheetDirty.ts`), then the root's
`charging` class (`data-kit-charging` now, which no sheet reads).

Its canary plants a follower asking for three elements a frame (`PLANTED`, named as the plant's own caller): the
queries must fail.

## Measured

On the lent 4080 laptop (`loaner run --host PREDATOR-LAPTOP`), main at 453b6ebec against #1568's branch, a frame:

| Phase | Queries | Reads | Mutations | Main thread (mean, p90) |
| --- | --- | --- | --- | --- |
| fight, main | 43.4 | 542.9 | 0.5 | 3.45, 3.90 ms |
| fight, #1568 | 0 | 50.0 | 0.5 | 2.89, 3.50 ms |
| party fight, before its fixes | 48.6 | 330.7 | 0.8 | 5.38, 6.20 ms |
| party fight, #1568 | 0 | 65.9 | 0.8 | 4.80, 5.90 ms |
| village standing, main | 31.1 | 911.3 | 0 | 2.46, 2.70 ms |
| village standing, #1568 | 0 | 31.0 | 0 | 2.35, 2.60 ms |

(The party fight was first measured on the branch, its fights' fixes in and the party's not yet:
main had no party phase to run. The lent laptop was held to 86% of its CPU's rated speed in the later runs, so its
times read a little high.)

Its second step kept each follower's read of its own element (a class, its words, a data attribute, its children)
till a write there (`readKept` in `src/ui/domCache.ts`: a MutationObserver's records, taken once as the kit's frame
begins), on the same laptop, main at b8c305ae9, both sides run fresh:

| Phase | Reads, main | Reads, after | Main thread, main | Main thread, after |
| --- | --- | --- | --- | --- |
| fight | 51.0 | 4.0 | 2.83, 3.80 ms | 2.75, 3.40 ms |
| party fight | 66.9 | 6.9 | 4.80, 5.90 ms | 4.58, 5.80 ms |
| village standing | 32.0 | 0.7 | 2.19, 2.40 ms | 2.12, 2.30 ms |
| village walking | 32.0 | 0.7 | 2.53, 3.00 ms | 2.45, 2.90 ms |

What's left is the kit's own, reading what a write changed (a sheet's keyed list, its rules, whether a panel is
shown), a read or two a frame.

Its third wrote a follower's class only as it changes (`followClass` in `src/ui/domCache.ts`): toggles that
changed nothing, each still a call into the page. Main at 34852d3d7, both sides fresh:

| Phase | Writes, main | Writes, after | Main thread, main | Main thread, after |
| --- | --- | --- | --- | --- |
| fight | 17.2 | 0.2 | 2.82, 3.60 ms | 2.87, 3.60 ms |
| party fight | 36.3 | 0.3 | 4.71, 6.00 ms | 4.68, 6.10 ms |
| village standing | 14.0 | 0 | 2.02, 2.30 ms | 2.08, 2.30 ms |
| village walking | 14.0 | 0 | 2.79, 3.30 ms | 2.61, 3.00 ms |

Some 70 ns a toggle, they were a few microseconds a frame: the times move within their noise. The DOM's calls
are no longer where a frame's time goes.
