# `tools`

The game's harnesses and tools, each with a README of its own on how to run it.

The rules across the game are the [root AGENTS.md](../AGENTS.md); each directory under this one has an AGENTS.md of its own.

| Tool | What it does |
| --- | --- |
| `barart/` | The bottom bar's sculpted pieces rendered in Node, beside a reference picture (`npm run bar-art`) |
| `castle/` | Highwarden, its ward or its keep, pictured and filmed with its folk, no game booted (`npm run castle`) |
| `lab/` | Pictures and measures of the game as the player sees it, on a fixed clock: the harness every change is judged by (`npm run lab`) |
| `facelab/` | A hero's face against a reference picture (`npm run facelab`) |
| `foes/` | A foe's sculpt pictured in seconds beside main's and a reference, and a PR's table of them (`npm run foes`) |
| `icons/` | The skill icons: side by side, their fit in the round buttons, an original made into one (`npm run icons`) |
| `lips/` | When each sound of the villagers' recordings is said, for their mouths (`npm run lips`) |
| `music/` | The music's tracks cut from their pieces, their seams checked (`npm run music`) |
| `new/` | A new foe, boss, house, place, screen or lab command started as a copy of a sibling's files (`npm run new`) |
| `people/` | A person taken from the owner's sdf-harness into the game, file by file (`npm run people`) |
| `photos/` | The photos the maps take: a Poly Haven ground made into a recipe's two, their edges checked (`npm run photos`) |
| `pose/` | A hero's motion posed from a small file and pictured in seconds, him alone on a page, the tavern's keeper or the shop's merchant at a task and the library's scholar at a round, each in his room (`npm run pose`) |
| `stalls/` | The browser's own stalls, in the installed Chrome (`npm run stalls`) |
| `talk/` | A villager's talk pictured or filmed in his room at every screen, or a recording said with its voice, no game booted (`npm run talk`) |
| `voicebox/` | Audition Bertram, Hollis and Odo locally with Chatterbox English (see `voicebox/README.md`) |

- **Every harness is permanent** (the root's Commands): a measure is part of a tool from its first use, never a script in `.tmp`.
- **A harness runs below normal priority** unless what it measures is the machine's own timing: the lab and facelab lower themselves as they start (`lab/node/priority.mjs`, `lowerPriority`), and what they start inherits it; `stalls` stays at the priority it's started at, since it times the browser's own stalls, and says which as it starts.
- A tool writes to its ignored `out/`, scratch to `.tmp/`. For a checkout on C: keep the files on the game drive under the main repo's `.tmp/worktrees/<worktree-name>/` (root Workflow). Before first use, for each **absent** output path, create its dedicated target and use PowerShell `New-Item -ItemType Junction -Path $output -Target $target`. Verify the target with `Get-Item -Force -LiteralPath $output`. This covers the lab's profiles, caches and individual takes. Keep targets separate across checkouts, including any local dependency or build caches. Leave existing directories intact until their contents are accounted for and copied and verified. Never recursively remove a junction's target as part of checkout cleanup.
- No tool runs Python (the root's Style; every one was ported in #975), and none is written in it. Their tests:
  `node --test "tools/<tool>/test/*.test.mjs"` (icons, photos, handref; `*.test.ts` for the music's, its
  TypeScript run by Node itself: `npm run music:test`, in the PR checks), and facelab checks itself with
  `npm run facelab -- --canary`. The WebP the icons and the photos ship is coded by `webp.mjs` (libwebp at Pillow's `method=6`: made again, a committed
  file comes out equal byte for byte), never by a canvas.
- The lab's, the stalls' and the scaffold's Node code have unit tests (`npm run lab:test`, `npm run stalls:test`, `npm run new:test`).

## Cleaning up

**This list may be incomplete:** a tool added or changed since may write elsewhere, or keep something there it needs. Check anything it doesn't name before deleting it, and check what it does name too, as the root's rule on deletions says.

- **Can go, made again on the next run** (sizes as they stood on 2026-10-14, after a few weeks' work):
  - `tools/facelab/out/`: each run's renders and sheets, about 160 MB a run (8.3 GB);
  - `tools/lab/out/` (7.2 GB): pictures, logs and the Vite servers' caches; `ab-cache/`, main's side of each A/B, run again by the next `--ab` (2.4 GB); `tmp/`, the browsers' profiles and Playwright's artifacts, which a run that was killed leaves behind (3.9 GB); `profiles/`, the browser profiles kept from run to run, a check's sessions' and a command's own (`command`) (each its maps and the GPU's cached programs, about 0.2 GB a session: a run after deleting it boots slower once);
  - `tools/stalls/out/`: traces and the installed Chrome's profiles (0.5 GB);
  - `tools/castle/out/`: the castle's pictures and films, some 20 MB;
  - `tools/foes/out/`: the foes' pictures and its server's cache, some 20 MB;
  - `tools/pose/out/`: strips, films and its server's cache, some 20 MB;
  - `tools/talk/out/`: the talks' pictures, films and its server's cache, some 20 MB;
  - `tools/lips/out/`, `tools/music/out/`, `tools/icons/out/`: a few MB;
  - `tools/photos/out/`: the Poly Haven textures it fetched, fetched again by the next `ground` (a few MB each).
- A profile a browser still holds can't be deleted until that browser is closed: Chrome left running by a run that was killed holds its files for days.
- **Keep:** `tools/facelab/models/` (downloaded by `npm run facelab -- --setup`; a `tools/facelab/.venv/` left from
  before #975 can go), and in `.tmp` what the owner handed over or an asset was made from, which can't be made again: `music-pieces/` (the music's source WAVs), `references/` (the pictures the faces were tuned against), `icon-art/` and `ranger-art/` (the icons' originals). The rest of `.tmp` is scratch, but look before deleting it: the owner saves files there to hand them over.

## Gotchas

- `npm run check:standards` checks changed tools for lines over 120 characters, packed statements and missing export comments. List remaining faults with `node scripts/toolsStyle.mjs tools/` and check formatting edits with `node scripts/sameCode.mjs`.

- **A tool's Vite server watches nothing** (`watchingNothing`, `lab/node/watchingNothing.mjs`, a plugin): `watch: null` in
  a tool's own config is dropped as Vite merges it with `vite.config.ts`'s, and the whole tree was watched, 41 of the 55 s
  the talk's page took to open. A page that needs few packages names itself in `optimizeDeps.entries`, or every HTML
  page of the tree is read for them.
- **Tools (`tools/`) are written to be read**, as code we'd show anyone: one statement per line, lines under 120 characters, named functions and types instead of long inline chains, small modules with one job each, and a doc comment on everything exported. No chains of statements joined by semicolons on one line, no one-letter names beyond loop indices and coordinates. A harness is how the game's quality is judged, so it is held to a higher bar than a quick script.
