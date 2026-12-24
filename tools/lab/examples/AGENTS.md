# `tools/lab/examples`

`handSpeed.ts`, the example probe that `tools/lab/WRITING.md` walks through: every part a measure needs, the state it measures checked to have happened and a canary it must catch (`npm run lab -- probe tools/lab/examples/handSpeed.ts --canary`). It's typechecked with the game: keep it compiling and its canary caught.

`beacon.ts`, the example of a thing an invited agent makes in the owner's live game (`npm run lab -- join make beacon --file tools/lab/examples/beacon.ts`, `tools/lab/commands/join.md`): the shape every made thing takes, typechecked against the game's `MakeKit`. `lab invite` builds it to check a made thing is drawn, and its canary follows the line `kit.group.add(post, stone);`: keep that line.

`cullCost.ts`, a probe that times what the village's culls cost the page a frame, with the eye moving and still, at the
sweep's stands out of doors (`npm run lab -- probe tools/lab/examples/cullCost.ts --ab=<sha>` beside another commit, on
a lent PC alone). A probe's set-up holds a run in a battleground, where the village's culls don't run: it leaves for the
village first (`toLobby`) and throws where nothing was left out, as its first run read 0.000 ms at every stand.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md), the lab's own [`tools/lab/AGENTS.md`](../AGENTS.md).
