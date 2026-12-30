# Last Stand

[![Deploy GitHub Pages](https://github.com/VictorZakharov/last-stand/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/VictorZakharov/last-stand/actions/workflows/deploy-pages.yml)

You've just cleared wave 9 and there are two legendaries in your bag. You don't know what they are yet. Wave 10 brings a boss.

Go home now and they're yours. Stay and win, and the loot gets better. Stay and die, and the bag is gone.

Last Stand is a 3D action RPG built around that decision. You make it after every wave, alone, with up to three friends, or against friends who play the monsters. It's free, runs in a browser tab on a computer, tablet or phone, and doesn't ask for an account.

**[▶ Play in your browser](https://last-stand.cc/play)**

Most of what you'll see is [made by code](#how-its-made) while the game runs, and drawn by an engine we wrote ourselves.

<table>
  <tr valign="top">
    <td width="33%" align="center"><img src="docs/screenshots/stag.jpg" alt="A Warrior seen from behind, thorny creatures closing in on him, and past them a huge stag of charred wood breathing fire over everyone"><br><sub>The Stag of Ash</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/dusk.jpg" alt="A village at dusk, with a campfire, lit windows, a fountain and two glowing portals"><br><sub>The main menu</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/twins.jpg" alt="Two giant skeletons in a graveyard at night with a chain between them, and a Mage caught in the middle"><br><sub>Where not to stand</sub></td>
  </tr>
  <tr valign="top">
    <td align="center"><img src="docs/screenshots/bertram.jpg" alt="Bertram behind his bar, saying: The oak was a tree right here in the taproom. Mum wanted it cut down. Dad wanted a tavern. You're leaning on the compromise."><br><sub>Bertram's tavern</sub></td>
    <td align="center"><img src="docs/screenshots/chess.jpg" alt="A Mage playing chess against an old librarian by a fire, with the list of moves beside them"><br><sub>Chess, for gear</sub></td>
    <td align="center"><img src="docs/screenshots/home.jpg" alt="A timbered room with a map table, a brass orrery, a piano, a fountain and an owl in a cage"><br><sub>Your house</sub></td>
  </tr>
  <tr valign="top">
    <td align="center"><img src="docs/screenshots/versus.jpg" alt="The player as a giant walking tree, seen from behind, about to slam the ground in front of four heroes. A banner reads: Versus, you play the foes."><br><sub>Versus, up to 64 players</sub></td>
    <td align="center"><img src="docs/screenshots/castle.jpg" alt="A stone castle beside a lake, seen from above its walls, with guards on the towers and people in the yard"><br><sub>The castle (beta)</sub></td>
    <td align="center"><img src="docs/screenshots/keep.jpg" alt="A great hall with long tables, blue banners and a throne at the top of a stair. A dog is asleep on the floor."><br><sub>Its great hall (beta)</sub></td>
  </tr>
</table>

## Bank or continue

Loot goes straight into your bag, and all you're told is how rare it is. You find out what you've been carrying when you bank, best item first.

There are seven rarities. The best, Ultimate, starts at wave 12, where one wave reward in 600 is that good. By wave 20 it's one in 300, which is how people end up on wave 20.

Heroes don't level up. You get stronger mostly by finding better gear, and the gear you set out with is never at stake. Next time you can start from any wave up to the best you've banked.

## What you're up against

The Crypt is a walled graveyard at night. The Thornwood is a forest by day. In both, every fifth wave is a boss with a trick to it:

- **The Stag of Ash** charges down a marked lane. Step aside with a rock behind you and it knocks itself silly. Until it recovers, everything you do to it counts double.
- **The Ossuary Twins** share a health bar and a chain. Stand between them and they pull it tight. At half health one falls, and the other speeds up and takes over his attacks.
- **The Ossuary Cantor** brings two bells as guards. While either is left, you barely scratch it. Once both are silent it opens its ribs every time it casts, and its heart is in there.

Enemies hurt each other as well as you. A big one's slam lands on the small ones around it too, so being surrounded can be a plan.

## Three heroes

Each has their own gear and progress.

![The hall of heroes, where you choose who to play: the Warrior in front with an axe and shield, the Mage and the Ranger on either side](docs/screenshots/hall.jpg)

**The Mage** hits hardest and dies first. The staff decides the main spell: arcane, fire, lightning or healing.

**The Warrior** is the hardest to kill and the easiest to play. What you hold decides how you fight. A shield is for hiding behind. A two-hander sends lightning along the ground. Put everything down and you box, with a set of skills just for that.

**The Ranger** waits before the shot or after it. The longer you draw a bow, the harder it hits, and the closer everything else gets. A crossbow hits its hardest on a click, then takes its time reloading. It also fires full auto, and has a bolt that sticks in one skeleton and goes off among its friends. With either, one shot roots a crowd in vines, and a scarecrow gives them something else to hit.

![A Ranger with a crossbow in a graveyard at night. In front of him a violet blast goes off among skeletons and a winged imp.](docs/screenshots/crossbow.jpg)

<details>
<summary><b>Every skill and its key</b></summary>
<br>

![The Mage's keys. Left click depends on the staff: Splintering Bolt, Lifethread, Stormcall or Cinderburst. Right click is Void Lance. 1 Starfall, 2 Glacial Nova, 3 Maelstrom, 4 Veilstep, Q Healing Draught.](docs/screenshots/keys-mage.png)

![The Warrior's keys. Left click is Rending Cleave, or Savage Fists with empty hands. Right click is Raise Shield, Thunder Crescent, Twin Fangs, Turnabout or Rampage, depending on the weapon. With a weapon or shield in hand, 1 Steel Tempest, 2 Bull Rush, 4 Iron Bellow. Q Healing Draught. Holding left click is Power Strike.](docs/screenshots/keys-warrior.png)

![The Ranger's keys. Left click is Nockshot. Right click is Briarflight with a bow, Full Auto with a crossbow. 1 Lancewood Shot, 2 Hailfletch with a bow or Powderhead with a crossbow, 3 Snarebloom Arrow, 4 Strawman, Q Healing Draught.](docs/screenshots/keys-ranger.png)

</details>

## The main menu is a village

It's called Wardenhollow. You change heroes in the hall of heroes, keep your gear in the chest on its porch and meet your friends at the campfire. The portals are at the edge of the village, for when you run out of excuses.

There are plenty of excuses:

- **Chess.** Bertram at the tavern is easy, Odo at the shop less so, and Brother Hollis at the library is the hard one. Beat any of them and you win a piece of gear. Hollis plays for the good stuff. Play a friend and you can each put gear on the table.
- **Your house.** Odo takes gear you have no use for and pays in furniture. The piano plays Für Elise. The owl will sit on your shoulder.
- **The tavern.** Bertram's drinks are free. Whichever you finish on helps a little for the first five waves of your next run.
- **The War Table**, in your house. Race the clock through ten waves, try one of ten challenges, or build a battle of your own.
- **The Trials.** Reach wave 15 and Hollis sends you into the ruins behind the hall. Win there and your hero learns a new skill.

### Highwarden (beta)

There's a castle too, still being built. You can already walk its walls, its yard and the keep, from the cellars up to the roof, with people at work all over it. Turn on **Castle** under Beta features in Settings, reload, and look for the blue arch in the village.

| The kitchen | The musicians' gallery | The armoury |
| --- | --- | --- |
| ![A cook at a table of loaves, with a pot over the fire and hams hanging from a beam](docs/screenshots/kitchen.jpg) | ![A Mage at an organ under a round stained-glass window, with a harp, a drum and a lute](docs/screenshots/gallery.jpg) | ![A man at a workbench among suits of armour, shields and a rack of spears](docs/screenshots/armoury.jpg) |

## With friends

Open a room at the campfire and send the link. A room holds up to 64 players, though the game calls anything over eight experimental. Up to four heroes go into a fight together, and the more of them there are, the more enemies turn up.

You don't have to be on the same side. In a **Versus** room, up to four players are the heroes and everyone else plays the monsters, bosses included. Fill the room and it's 4 against 60, so expect some competition for the boss. If nobody wants to be a hero, the game can play them.

For something quicker, there are **duels** at the weapons rack by the training yard.

When a friend goes down, you have 25 seconds to reach them and hold **E**. Winning the wave saves them too. Otherwise they lose their bag. Friendly fire is on, at half strength, unless whoever opened the room turned it off.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Aim |
| Left click, right click, `1`–`4`, `Q` | Skills |
| Mouse wheel | Zoom |
| Middle mouse (hold) | Turn the camera |
| `V` | Switch between top-down, over the shoulder and first person |
| `Alt` (hold) | Free the cursor in the last two views |
| `B` / `C` | Bank / continue after a wave |
| `E` | Use something. Hold it for doors and reviving a partner |
| `I` / `M` | Inventory / map of where you are (`Tab` too, playing alone) |
| `Left Shift` (hold, then let go) | Ping a spot or an enemy for your party |
| `Enter` | Chat |
| `G` | Guide: the enemies, the heroes and how everything works |
| `P` | Photo mode, in the village or between waves |
| `Esc` | Pause and settings |

On a phone or tablet, turn it sideways. Drag on the left half of the screen to move, and use the buttons on the right for your skills. Tap an attack to aim it at the nearest enemy, or drag to aim it yourself. Pinch to zoom, and twist two fingers to turn the camera.

## Saves and offline play

Progress is saved in your browser, in three separate slots. Sign in with a passkey or Google on the save slots screen and the first one follows you to your other devices. The [privacy page](https://last-stand.cc/privacy.html) says what is stored and how to delete it.

Once it has loaded, the game also works offline, minus the music, voices and a few other things you haven't come across yet. If your browser can install it as an app, there's an Install link in the pause menu.

## How it's made

The heroes, the monsters, the castle, the spells and most of the sounds are made by code while the game runs.

Take the fires. On your first visit, a background worker simulates a burning gas on a grid of 60 × 108 × 60 cells, the way [Fire Pro](https://github.com/dgreenheck/threejs-fire-pro) (MIT) does it, and keeps two seconds of it in less than a megabyte. The campfire and the braziers all play that same fire, turned different ways so you don't notice.

It's drawn by Bulwark, our own engine, written in Rust. Bulwark's source is private, so this repo only has the finished build. It runs on WebGPU, or on WebGL2 where a browser doesn't have WebGPU. The rest of the game is TypeScript, built with [Vite](https://vite.dev/). Co-op goes through our own relay server, in Node with [ws](https://github.com/websockets/ws).

We check changes with a tool called the lab. It plays the game in a real browser on a clock of its own, so a run is identical every time, and it measures things like feet that slide and frames that take too long. It also took the screenshots on this page (`npm run lab -- readme`), many of them in the game's own photo mode. That's on **P**, if you'd like to do better.

### Not made by code

- **Pictures:** the skill and gear icons, portraits, enemy cards, the loading screen's art and a map in the library. The enemy cards and many of the skill icons are AI-made.
- **Audio:** the music, the villagers' voices and some sound effects. The voices are AI-made, and so are most of those effects and some of the music.
- **Ground and bark:** the ground takes its colors from CC0 photos by [Poly Haven](https://polyhaven.com/), and the bark from an AI-made picture.
- **Villagers:** some have heads adapted from Google's GNM head model ([Apache 2.0](public/licenses/gnm.txt)) and bodies from [MakeHuman](http://www.makehumancommunity.org/) (CC0).
- **Fonts:** [Cinzel](https://github.com/NDISCOVER/Cinzel) and [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) (SIL Open Font License).

Some of the code has help too. [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT) grows the trees, with our own bark and leaves. [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT) simplifies models, and some of the engine's math follows [three.js](https://github.com/mrdoob/three.js) (MIT) and [earcut](https://github.com/mapbox/earcut) (ISC). [PROVENANCE.md](docs/PROVENANCE.md) has the details.

## Development

You need Node.js 22.12 or newer. The engine comes ready-built in the repo, so you don't need Rust.

```bash
npm install
npm run dev        # http://localhost:5173/play
npm run typecheck
npm run build      # typecheck and production build into dist/
```

The code is in `src/`: numbers and text in `data/`, skills in `combat/`, heroes and enemies in `entities/`, places in `world/`, co-op in `net/`, menus in `ui/`. The servers are in `server/` and the lab is in `tools/lab/`. [AGENTS.md](AGENTS.md) has the full map.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/VictorZakharov/last-stand/issues), or use **Report a bug** in the pause menu. To work on the code, start with [CONTRIBUTE.md](CONTRIBUTE.md).

## License

[MIT](LICENSE)
