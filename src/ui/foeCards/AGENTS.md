# `src/ui/foeCards`

The foes' painted cards, `foe-card-<foe>.webp` (256 by 208): what a Versus mob player picks a foe by
(`ui/screens/warband/`, loaded by `ui/foeCards.ts`), and the face on a marker to a foe out of sight. The rules across
the game are the [root AGENTS.md](../../../AGENTS.md).

- Painted by Codex from the foe's brief and our own pictures of it: `npm run foes:cards -- <foe>`, then `--sheet`,
  then `--add` (`tools/foes/README.md`). Never edit one by hand. A foe whose model changes is painted again.
- A new foe needs one: without it its card is dark, with its marks and figures alone.
- **No name stands on a card** (from the owner: "drop the title from card, people should know it"), so each foe must be
  told from every other at 104 by 82 px: head and shoulders large, one foe, a dark backdrop.
- Its lowest quarter lies in shadow, for the count and health drawn over it; its top corners are for the marks.
- Each is fetched as a card first asks for it, and left out of the service worker's install (`foe-` in
  `scripts/pwa.ts`), so a game that never plays Versus never downloads one. 24 KB at most each
  (`scripts/standards/assets.mjs`).
