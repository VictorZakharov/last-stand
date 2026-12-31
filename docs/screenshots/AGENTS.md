# `docs/screenshots`

The README's and the home page's screenshots (where else pictures may be committed: the root's Product rules). Each is made by a command, so it can be made again when the game changes:

- **The screenshots** are `npm run lab -- readme --screen 1600x900@1 --class mage --jpeg`, with `--class warrior` for `--shots hall,stag,forest` and `--class ranger` for `--shots crossbow` (`tools/lab/COMMANDS.md`'s `readme`; the shots' poses are `tools/lab/page/readme*.ts`). It writes PNGs and JPEGs to `tools/lab/out/readme`: copy the JPEGs here (150 to 460 KB each at 1600x900, the limit 512).
- The README's grid shows `stag`, `dusk`, `twins`, `bertram`, `chess`, `home`, `versus`, `castle` and `keep`. Further down it shows `hall`, `crossbow` (under the Ranger), `kitchen`, `gallery` and `armoury`. Keep each caption short enough for one line in `<sub>` so the grid fits a phone. The home page (`index.html`) shows `forest`, `party` and `village`.
- `pictures.html` shows all of these plus `deep`, `library` and `shop`. Use the original JPEG with `data-thumbnail="448"`. The build shares WebP previews with the home page. The short title sits on the thumbnail and its alt text captions the full image.
- **The key diagrams** (`keys-<class>.png`) are `npm run icons -- keys`, read from the classes' data (`tools/icons/README.md`).
- **The home page** (`landing.jpg`) is the 1200 × 630 link preview, made by `npm run lab -- landing` after a build and copied here from `tools/lab/out/landing`. The game at /play retains its own picture.
- **The hero cards** use `npm run lab -- herolooks --cards --cold --screen 1024x1024@1`. Copy the three `hero-<class>.webp` pictures from `tools/lab/out/herolooks` here. The studio uses the first look for each hero. It draws them against black and white and uses the Guide's matte to let the sky show through. Check the crop and name on each card with `npm run lab -- landing` after a build.
- **Hover films** are the matching silent `hero-<class>.mp4` files. After a build, run `npm run pose -- tools/pose/motions/card-mage.json tools/pose/motions/card-warrior.json tools/pose/motions/card-ranger.json --film --views card`. Copy the three films from `tools/pose/out` here. The studio uses the built sky and the geometry of `.painting` in `landing.scss`. Check all three fades with `npm run lab -- landing --film` after rebuilding.

What a picture is for:

- **No scene twice on one page** (from the owner, of four pictures of the Crypt from above: "this is lame, same screen 4 times"; "if you show castle exterior, thats it, for next screenshot pls use another scene"). Rooms are the exception, as each looks different.
- **What's behind a beta switch is called so** in its caption: `castle`, `keep` and the three rooms (the blue arch in `dusk` is theirs too, which the text says).
- **Every hero is shown, and a wave:** the first set had the mage alone in every picture and no crowd of foes, for a game about waves.
- **A picture has content**: the heroes, foes and effects fill it (from the owner: "dont make 90% empty room"). Bring the camera in (the over-the-shoulder view, the top view's close zoom) and stand the scene by something to look at.
- **A picture shows one thing**: nothing on the screen that isn't what it's about (from the owner, of a wave's choice left up in the picture of a downed partner: "focus people attention of what you're showing").
- **Nothing a player doesn't see**: no dev tab, no "Click to look around", and never an unbanked item's name.
- The party's partners are stood in on one page, not four linked games: fine for showing how a party looks, and to be said where it matters.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).
