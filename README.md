# Last Stand

[![Deploy GitHub Pages](https://github.com/VictorZakharov/last-stand/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/VictorZakharov/last-stand/actions/workflows/deploy-pages.yml)

A 3D wave-survival action RPG that runs in your browser, alone or with up to three friends. Hold the arena against endless waves, and after **every** wave make the call: **bank your spoils** and walk away, or **push on** for better loot — knowing that if you fall, everything you haven't banked is lost.

**[▶ Play in your browser](https://last-stand.cc/play)**

![A Warrior using Steel Tempest against a pack of Mossbacks in the Thornwood](docs/screenshots/forest.jpg)

| The Crypt, from above | Wave cleared: bank or continue? |
| --- | --- |
| ![A mage calling Starfall down on the Crypt's dead](docs/screenshots/crypt.jpg) | ![The choice after a wave: the spoils counted by rarity, unseen until banked](docs/screenshots/choice.jpg) |

| A party of four | A partner down: hold **E** to raise them |
| --- | --- |
| ![Four players, each in a colour of their own, fighting in the Crypt](docs/screenshots/party.jpg) | ![A downed partner being revived in the middle of a fight](docs/screenshots/down.jpg) |

Nearly everything is made by code as the game runs: the models, their animation, the effects, the sound effects and most textures. What isn't: the painted skill icons (`src/ui/skillArt/`), gear icons and equipment portraits (`src/ui/gearArt.ts`), the optional party portraits (`src/ui/portraits/`), the music (`src/audio/music/`), Bertram’s, Hollis’s and Odo’s recorded lines (`src/audio/`) and a few small CC0 photos (ground, bark) the maps take their colours from (`src/core/photos/`). There are no downloaded 3D models.

## How to play

- Pick a hero: the **Mage**, the **Warrior** or the **Ranger**. Each keeps their own gear, stash and records.
- Pick a battleground, the **Crypt** or the **Thornwood**, each through a portal of its own. Each has its own enemies.
- Start a run at any wave up to the best one you cleared **and banked** in that battleground; a run you died in doesn't count.
- Survive each wave inside the arena. Every fifth wave, a boss arrives, each battleground's in turn: the **Hollow Colossus**, the **Ossuary Cantor** and the **Ossuary Twins** in the Crypt, the **Elder Thornheart**, the **Rootmother** and the **Stag of Ash** in the Thornwood.
- After every wave, choose:
  - **Bank** — leave the arena and keep the best gear that fits in your inventory and stash, or
  - **Continue** — face a harder wave with better loot (you recover all your health and energy, and every skill is ready again).

  Each button says what it stakes in a small line under its name, and Continue names the boss when one is a wave or two away. Until you have banked three times the choice stays open; after that it folds down to its buttons on its own.
- Loot goes straight into your bag, **unseen**: you only know how many items of each rarity you carry (1 Legendary, 2 Epic...). Banking reveals what they are, the best first.
- Below half health the screen drains of colour and blood seeps in from its edges, more the closer you are to none.
- If you die, **all unbanked spoils are lost**, never seen.
- Equip gear in the village or between waves. Items roll random affixes across seven rarities, Common to **Ultimate**, and gear from Rare up glows in its rarity's colour on your hero.

| The hall of heroes | Equipment, inventory and stash |
| --- | --- |
| ![The hero selection screen: the mage in focus, the warrior beside him](docs/screenshots/hall.jpg) | ![A Mage at the hall’s porch chest with equipped gear, inventory and stash open](docs/screenshots/stash.jpg) |

You can open your stash in the Homestead or on the porch of the Hall of Heroes. Use **+** and **−** or hold **Ctrl** and scroll to resize the inventory and stash slots.

### The lobby

![The village of Wardenhollow: the fountain, and the hall of heroes beyond it](docs/screenshots/village.jpg)

Between runs you are in the lobby: Wardenhollow, a village you walk around.

- Walk up to something and press **E** (or click it, or tap it) to use it: the portals to the **Crypt** and the **Thornwood**, the chest for your stash, the hall of heroes to change hero, the campfire to play together, the chronicle for save slots, the notice board for how to play and the tutorial (a walk round the village that teaches one thing at a time: your bag, throwing gear on the ground and picking it up, the stash, attacking, your skills, blocking and a broken guard, dazing a foe, your draught, your keys, the hall of heroes and the save slots, a first run banked, playing together), the **War Table** in the Homestead for timed runs and practice battles.
- From above, a **left click** on the ground outside the training yard walks your hero there; hold it and drag to steer.
- **I** opens the inventory (equipment, attributes, skills) anywhere and **M** the village's map. On touch, **Use**, **Bag** and **Map** stand beside the minimap, and a camera button changes the view.
- Skills work in the training yard, on its dummies: free while the inventory is open, with a run's costs and cooldowns once it's put away. A first visit starts with a short training round the village, which you can skip.
- **Custom Battle** at the War Table lets you practice any wave. Choose your battleground, enemies and battle rules. You can disable foe damage or cooldowns, enable infinite energy and switch between ghostly and solid-looking foes. Practice earns no loot, score or progress.
- The village keeps your clock's hours: day and night, with lamps lit after dusk.
- **Duels:** in the village, a party can fight each other. The room's host sets a duel up at the weapons rack before the training yard (battleground, 1 v 1 or 2 v 2, first to 1, 3 or 5 rounds, own gear or none, who is on which side or watches), each fighter readies up there, and the host begins. No foes, no rewards, nothing lost or saved.

### Homestead layouts and furniture trades

In Odo’s **Curios** and **Furniture** tabs, grey cards mark pieces you own. Today’s purchases stay on the list with their delivery status. If a curio returns on another day, you can buy another copy at the price shown.

In **Furnish**, select either desk stool to see which way you’ll sit. Rotate it until the arrow points into open space. Keep that space clear when placing other furniture too.

Press **H** at home and choose **Furnish → Layouts**. Pick one of three slots, name it and choose **Save slot**. Each copy includes both floors, finishes, colours, tabletop decorations and the positions and rotations of your curios. **Load** asks before replacing the current room. Missing pieces leave your home as it was.

Put collected furniture into storage before trading it. You can offer it alongside gear to another player, or use its listed value toward Odo’s gear, curios or furniture. Odo keeps any surplus. Auto-fill spends gear only. A player who already owns a design or has ordered it cannot receive another copy.

### Chess

Knights face straight toward the opponent on all four boards, including the glass swans in the library.
During chess or Wordwatch, press **Esc** or tap **Pause**. Solo play freezes. In a party, the game continues while the menu is open. Press **Esc** again or choose **Resume** to return to the same seat. Use **Leave** to exit.

The shop, library and Homestead have upholstered chess chairs with inset trim.

Sit at a chess table to open its menu. You stay seated when a round ends. Choose **Leave** on the results screen to pick another game or invite a friend. Closing Friends brings you back to chess in the same chair. Close the chess menu from the picker to stand up. When you challenge a villager, a notice stays up until he sits down. At Bertram’s tavern or a Homestead with room for four chairs, choose **Free-for-all** or **Teams of two**. Both sizes share engraved brass borders, with maple and walnut at Bertram’s and ivory and ebony at home. Move the set away from walls and furniture in Furnish to see the extra chairs. Invite party members in the same room. With one friend, two Wisps join you. With two friends, one Wisp joins. The host sets **Wisp difficulty** below the seats before pressing **Start**. Easy, Medium, Hard or Expert applies to every Wisp, including an ally. Wisps lift and place pieces by hand in both formats. Your camera stays where you set it during their turns.

Hover over a piece or hold a finger on it to see its army and name. In Free-for-all, a falling chime marks an elimination and the seat turns grey with an **Out** badge. Choose **Keep watching** if you go out early. The final popup names the winner or declares a draw. **Done** keeps you at the board. Four-player games are unrated and carry no stakes or prizes.

Bertram, Brother Hollis and Odo speak in their own rooms and react to captures, checks and the end of a game. They answer draw offers, acknowledge a resignation and say goodbye when you leave the table. A draw awards no gear. Ask Bertram about his first shift or the Ember & Oak. His follow-up questions pick up where you left off on that save. His 47 lines include drink orders and chess banter. Adjust their voices with **Effects** and **Master**. Recordings load on demand. You can still read the dialogue and play if audio is unavailable.

Talk to a villager or use their board to start a rated game. The villager takes the opposite seat and considers each move before reaching for a piece. Their hands rest clear of the board between moves. They return to work after the match. A win earns the highest-power gear your hero can roll at that rarity and progress. If you already have something stronger in that tier equipped, in your bag or in your stash, the prize matches it. You see only the rarity before the match. The opponent list and Victory popup keep their text at the correct width as they fade in. Your prize appears in the center of the screen. The item goes straight into your bag.

| Board | Opponent | Difficulty | Estimated rating | Win reward |
| --- | --- | --- | ---: | --- |
| Tavern · wood | Bertram | Easy | 500 | Epic |
| Shop · sapphire | Odo | Medium | 900 | Legendary |
| Library · glass | Brother Hollis | Hard | 1,300 | Ascendant |

For practice, use the ebony and ivory board under the **Homestead** stairs. The Wisp plays at any of those three levels or Expert (about 1,800). Practice leaves your rating unchanged and awards no gear.

Choose **Add Chess.com rating** at any chess table and enter your public username. The game shows your current Rapid rating next to your Last Stand rating. If you have no Rapid rating, it looks for Blitz, Bullet and Daily in that order. **Edit** lets you change or remove the username.

**Save** keeps the username and rating in this device’s save slot. The game checks again when you open the opponent picker after 12 hours. If offline, you can still play with the saved rating.

For a verified link across devices, sign in to Last Stand on last-stand.cc and choose **Link account**. Copy the code into your public Chess.com **Location**, save the profile and choose **Verify** within 48 hours. The [Chess.com public API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it) can take up to 12 hours to show the edit. You can leave the table and return later. Restore your previous Location once verified. Last Stand keeps the verified username and player ID with your account. **Edit → Unlink** returns to your device setting. Only you see the comparison. It changes neither rating nor prizes. Last Stand is unaffiliated with Chess.com.

You can also play a party member at any board. Meet in the same building and choose their name. If you're alone, **Invite a friend** opens Friends. At home, use it again to add your friend to the guest list so they can choose your Homestead at the door.

Both players can put up gear or curios, or play for rating alone. Check both stakes and press **Ready**. The winner takes both stakes. On a draw each player keeps their own.

Chess opens in Seat view with the board centered. On smaller screens the camera shifts just enough to keep the menu clear of the squares. Use **1–6** for Seat, Top, Side, Room, Opponent and Free. Your camera stays put when Bertram, Odo, Hollis or the Wisp moves. Right-drag or middle-drag in Top to rotate and tilt the board. Scroll to zoom in Seat or Side. Free starts at your current viewpoint. Use **WASD** to move, **Space/Ctrl** to rise or descend and right-drag to look around. Press **1** to return to your seat.

Put down any piece first. Tap **X** or click the smile to open seated emotes. You can also hold **X** and release it over a gesture, even with the panel minimized.

- **1–3 · Wave, Cheer, Clap** keep your view by default. Turn on **Reaction cam** to glide beside the board, watch the gesture and return. Choosing a camera yourself cancels the return.
- **4–6 · Think, Nod, Shake head** keep your current view. In Free or Room view, or with reduced motion enabled, all six gestures keep your view.

You can reach either far corner on all four boards. Use the mouse wheel to zoom in or out while holding a piece. Hold a piece to pick it up and drag it over the board. Release on the gold ring to play the move. Release anywhere else and your hand puts the piece back without spending your turn. You can also click or tap the piece and then its destination. You can offer a draw, resign or ask for a rematch.

To **castle**, select your king and tap a gold-ringed rook, drag the king onto that rook, or move the king two squares toward it. The king lands first, then the rook crosses over to the square beside it. Both moves count as one turn. The move list shows **O-O** for kingside and **O-O-O** for queenside.

### Play together

![Four players round the village's campfire at night](docs/screenshots/campfire.jpg)

Up to four players can hold the arena together over the internet, each under a name tag of their own (asked for once, and unique in a room) and in a colour of their own. At the village's campfire, **Play together** → **Open a room** gives a short code and an invite link to send friends; opening the link (or entering the code) joins the room. The games talk through a small relay server of ours (`server/relay`), over a WebSocket that gets through any network a web page does.

- Each player brings their own hero, gear and loadout, and keeps their own spoils: loot goes to whoever lands the kill (a boss pays everyone), and each bag stays hidden until its owner banks.
- The host picks the battleground and starting wave and starts the run. A party faces more foes, each with more life.
- After every wave everyone chooses: **Bank** leaves the run with your spoils right away; the next wave starts once everyone staying chose **Continue**. Players who left watch the rest of the run: **left click** follows the next player, **right click** the one before, **Q** / **E** (or a middle drag) turn the camera, and **F** flies a free camera with `W A S D`; on touch the bar at the top has a button for each, and two fingers twisted turn the camera. Once nobody is left in the run, everyone goes back to the lobby together.
- At 0 health you go **down** rather than die. A teammate can raise you by standing next to you and holding **E** (the **Revive** button on touch) for a little over 2 seconds. If you're not raised within 25 seconds, or you're still down when the wave ends, you fall and lose your spoils. With nobody left standing, the run is lost for everyone still in it.
- **Left Shift** pings a foe or a spot for the party, and **Enter** opens the chat.
- The party list in the top left shows your card first, then your partners': name, class, health and status, a gold star on the host. In **Play together**, **Your portrait (optional)** picks a painted portrait for your card.
- The game can't pause for one player: the pause menu only stops your hero. If the host leaves mid-run, the others keep what they found, as if banked.

### Saves

There are **three save slots** (the chronicle, in the village), each a separate save with its own heroes, skill loadouts and stash filters. The save slots screen shows what each one holds, and from there you play a slot or delete one (typing DELETE to confirm). An empty slot is a fresh start, for instance to play from the beginning with a friend.

**Cloud saves** (optional): sign in on the save slots screen with a passkey, with Google, or with a sign-in code from a device already signed in, choose which save goes to the cloud, and it keeps the same heroes on every device you sign in on. It keeps playing offline and syncs when back online; a hero played on two devices while out of sync asks which copy to keep. A passkey alone is the only way into its account, so the game offers to link Google as a second. No account is needed to play. What is kept, and how to delete it: [privacy](public/privacy.html).

### Report a bug

**Report a bug**, at the foot of the pause menu (`Esc`), opens a short form: pick what it's about (gameplay, looks, speed, sound, controls, playing together, menus, saves, a crash, an idea), say what happened, and a picture of the game as it was goes along unless you untick it. The game adds where you were, its version and your device's make, never your name tag, a room's code or your saves, and shows you the whole report first. Nothing leaves your device until you press **Send**, which sends it, the picture with it, to the game's own server (the one the performance reports go to), and gives you the report's code; a send that fails keeps the report to try again. **Copy report** puts the text on your clipboard instead, for when you're offline.

### Install and play offline

Last Stand is an installable web app. Use the **Install** link at the foot of the pause menu in the lobby (Chrome, Edge, Android), or *Add to Home Screen* on iOS. Once it has loaded, it also plays without a connection. A new version downloads in the background, and the lobby offers a reload when it's ready.

## Controls

Plays with a keyboard and mouse, or by touch on phones and tablets (hold a phone sideways). Each hero's skills and their keys are under [Classes](#classes).

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Aim |
| Left click, right click, `1`–`4`, `Q` | Skills |
| Mouse wheel | Zoom |
| Middle mouse (hold and drag) | Rotate the camera |
| `V` | Change view: top-down, over the shoulder, first person. The close views use mouse look and aim at the crosshair |
| `Alt` (hold) | In the close views: a cursor for the HUD, the view held still |
| `B` / `C` | Bank / Continue after a wave |
| `E` | Use what you stand by in the village; hold to revive a downed partner (co-op) |
| `I` / `M` | The village: inventory / map |
| `Left Shift` (hold, let go) | Ping the party (co-op) |
| `Enter` | Chat with the party (co-op) |
| `Esc` | Pause: controls, settings, performance, guide |

On touch:

- **Move:** a stick anywhere on the left half of the screen.
- **Skills:** the buttons on the right. Tap to cast at the nearest foe, or drag to aim and let go to cast there; hold the attack button or a channelled skill to keep it going.
- **Other:** pinch to zoom, twist two fingers to turn the camera, and the ❚❚ button pauses.
- **Lobby:** tap items to equip them or drop them on the floor, and tap a key, then a skill, to rebind it.

Skills can be **rebound**: in the lobby the chevron beside the key bar (or a click on a key) opens the spellbook above it. Click a key, then a skill, or drag a skill onto any key; drag keys onto each other to swap. Each class, and each way of holding weapons, remembers its own keys.

## Classes

Every class keeps its **own profile**: equipment, stash, records and the starting waves unlocked in each battleground. Loot found by one class is made for it and stays with it. The diagrams show each class's default keys.

### The Mage

Robes and a crystal staff; arcane and elemental spells from range. A staff is attuned to a school (arcane, fire, lightning or healing), shown by its crystal's colour, and the school sets the spell on left click. With no staff, Void Lance is cast from either hand, or from both with two of its keys held, harder and at a higher cost in Energy.

![The mage's keys: left click by the staff's school, right click Void Lance, 1 Starfall, 2 Glacial Nova, 3 Maelstrom, 4 Veilstep, Q Healing Draught](docs/screenshots/keys-mage.png)

### The Warrior

Plate armour; tougher, and fights up close: with a one-handed weapon and a shield, a weapon in each hand, or a two-handed weapon, and right click follows what is held. Shields **block**: each hit has the shield's Block Chance to be blocked, and holding right click raises the shield to block every hit from the front; a hit too big for it breaks the guard and staggers you. Holding left click for a little over a second turns the swing into a **Power Strike** while that skill is on the bar. With a two-hander, Thunder Crescent can be bound to a key too.

![The warrior's keys: left click Rending Cleave, right click Raise Shield, Thunder Crescent or Twin Fangs by what is held, 1 Steel Tempest, 2 Bull Rush, 4 Iron Bellow, Q Healing Draught, and Power Strike by holding left click](docs/screenshots/keys-warrior.png)

### The Ranger

A bow hunter in a trailcoat with a quiver; lighter armour, speed and physical damage from range. Shots are drawn by holding and loosed by letting go: the further drawn, the harder they hit.

![The ranger's keys: left click Nockshot, right click Briarflight, 1 Lancewood Shot, 2 Hailfletch, 3 Snarebloom Arrow, 4 Strawman, Q Healing Draught](docs/screenshots/keys-ranger.png)

## Tech

- Our own engine, Bulwark, in Rust and WebAssembly on WebGPU (its scene, maths and materials too), with a post-processing chain (bloom, tone mapping, grading); it needs a browser with WebGPU
- TypeScript (strict) + [Vite](https://vite.dev/)
- Procedural models, humanoid rigs and animation, CPU particles, pooled dynamic lights, and procedural textures (a few take their colours from CC0 photos)
- The Thornwood's trees are grown by [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT), its geometry with our own procedural bark and leaves
- The fires' flames are a fluid simulated once and played back, after the physics of [Fire Pro](https://github.com/dgreenheck/threejs-fire-pro) (MIT)
- WebAudio-synthesized sound effects, and music for each battleground: one track in its lobby and between waves, one through each wave's fight
- Co-op through our own WebSocket relay server (`server/relay`, Node and [ws](https://github.com/websockets/ws)); optional cloud saves with passkeys (`server/saves`)
- An installable, offline-capable web app

## Development

```bash
npm install
npm run dev        # http://localhost:5173/ for the home page, /play for the game
npm run typecheck
npm run build      # type-check + production build into dist/
```

The README's pictures are retaken with `npm run lab -- readme` and the key diagrams with `npm run icons -- keys` (`docs/screenshots/AGENTS.md`).

### Project layout

| Path | Contents |
| --- | --- |
| `src/data/` | Tuning data: classes & skills, enemies, biomes, items, waves, balance |
| `src/combat/skills/` | Skill behaviors, referenced by name from class data |
| `src/entities/` | Player, enemies, enemy AI, procedural models (`models/`) |
| `src/game/` | Wave flow, scoring, loot rolls, bank / continue (`run.ts`); the village and the hall of heroes |
| `src/world/` | The battlegrounds (`crypt.ts`, `forest.ts`), the village, shared props, collision |
| `src/fx/` | Particles, effects, pooled lights |
| `src/chess/` | Chess rules, computer opponents, ratings, gear prizes and player stakes |
| `src/loot/` | Items, persistent profiles (one per class and save slot: stash / equipment / records), save slots, skill loadout |
| `src/net/` | Co-op: rooms and links between the games, the players' state, the host's reports of the fight |
| `src/ui/` | HUD, menus, tooltips, loadout editor, skill icons |
| `server/` | The co-op relay, cloud saves, performance traces, PR previews |
| `tools/` | The harnesses the game is judged by (`tools/lab`) and the asset tools |

**Adding a class:** create a data file in `src/data/classes/`, register it in `src/data/classes/index.ts`, add a model in `src/entities/models/`, and implement any new skills in `src/combat/skills/`.

## Feedback

This is an early build — feedback, bug reports and ideas are very welcome in [Issues](https://github.com/VictorZakharov/last-stand/issues). To contribute code, see [CONTRIBUTE.md](CONTRIBUTE.md).

## License

[MIT](LICENSE).
