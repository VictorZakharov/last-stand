// Co-op's protocol: which messages and roster a game speaks, so incompatible games don't play together. It is made
// of parts, one line each, kept sorted: a PR whose messages change adds its own line (or bumps its own `-N`), so two
// PRs that both change messages touch different lines instead of fighting over one number (the number it was, bumped
// by every co-op PR, conflicted in 7 of the PRs that rebased in Oct-Nov 2026 and in 5 PRs open at once).

/** what this game's messages are, a part a line, sorted (`scripts/sorted.mjs` checks): `<feature>-<n>: what` */
// sorted
const PARTS = [
  'afk-1: a player away from the game, StateMsg afk (net/afk.ts)',
  'ai-heroes-1: a Versus room\'s AI heroes, the welcome\'s vai and val, a departure\'s ai and aiLevel, their state and actions on ctl aip and aie from the game that simulates them (game/aiHeroes.ts)',
  'base-41: every message as of PROTOCOL 41, the last number bumped by hand (net/AGENTS.md tells their history)',
  'befriend-1: a partner in the room asked to be friends, ctl fr? (the asker\'s friend code), fry (a yes, with the other\'s code) and frn (a no, and why) (net/befriend.ts)',
  'bellwarden-2: the Bell-Warden as the Cantor guard alone, its toll and its swing, enemy fx toll and bellSwing (entities/bosses/bellwarden.ts)',
  'belt-skulls-1: the Ossuary Twins belt skulls thrown, the enemy fx `beltSkull` (entities/twinSkulls.ts)',
  'beta-features-1: the welcome says which beta features the room plays with, its host\'s, betas (core/betaFeatures.ts)',
  'bosses-1: the weak-spot window of a boss, enemy fx bossWeak (entities/bossKit.ts)',
  'brews-1: which of three beers a guest asks the keeper for, tv? ale brew, and which is in each mug, the ledger\'s brew (world/tavernKeeper.ts)',
  'cantor-2: an encounter, its guards and its boss ward, the Cantor chant, its warnings (graveRing), grave hands and dirge, its choir\'s ring (choirRing), its risen graves (graveStone, graveLife), enemy fx (entities/bosses/cantor.ts)',
  'castle-1: Highwarden and its keep, houses of ROOM_IDS whose files come first, so StateMsg rm counts them (data/houses/)',
  'castle-floors-1: the floors over and under the keep\'s own as houses of ROOM_IDS, come to by its turrets\' stairs (data/castleStairs.ts)',
  'castle-storeys-2: which floor a partner stands on in any place with two, StateMsg ku (net/session.ts)',
  'chair-field-1: the chair field, a house of ROOM_IDS whose file comes first, so StateMsg rm counts it (data/houses/chairs.ts)',
  'chess-2: a game of chess at the tavern, ctl cg?, cgy (and its table), cgs, cgr, cggo, cgm, cgd, cgq, cgc, cgdone, cgend, cgx, and the game at the table told to the room to watch, cgw (net/chessMatch.ts)',
  'chess-drag-1: live board-relative hand targets on ctl chDrag, scoped to the active match and ply',
  'chess-four-2: fourChess invitations, seats, Wisp difficulty and validated plies in the tavern or a shared Homestead',
  'chess-house-2: invitations and seat choices include the Homestead, only public tables broadcast games',
  'chess-rating-1: a player\'s look says his chess rating, Look cr (chess/rating.ts)',
  'chess-visitor-1: cgw names a visiting opponent at the tavern table',
  'chess-walk-1: a villager walking to a game and back told to the party, ctl cgv (net/chessVisitors.ts)',
  'cleave-6: close or open turn on cast, cut on impact, incoming angle and interruption on hurt (entities/player.ts)',
  'colossus-form-3: Colossus Form, colossusGrip and colossusQuake, StateMsg cs and ch for time and extra Health, optional carry kind after root in HitReport (1 grip, 2 quake)',
  'colour-wheel-1: a hero colour may be picked on the wheel, said as its #rrggbb (data/heroColours.ts customColourId)',
  'crossbow-skills-2: a ranger\'s Powderhead and Full Auto (rattlebox), cast and channelled by name, its spray grown on each game, and the crossbow\'s bar (combat/skills/powderhead.ts, rattlebox.ts)',
  'emotes-5: hero gestures, ctl emote e and cheer, nod, shake, think or wave take (game/emotes.ts)',
  'expeditions-1: eight village members, independent portal parties with compact fight slots and scoped packets',
  'felled-2: a foe knocked flat, HitReport tail 9 after root, its way in x and z; carry kind 3, thrown up, 4, thrown along with a cut across; snapshot flags 32 and 64, on its back or its face (entities/enemy.ts fell)',
  'fight-gear-1: the fight\'s party says each player\'s worn gear and best wave, its hits held to them on the server (FightStart party, combat/hitMost.ts)',
  'fight-groups-1: a portal group\'s fight on one of the room\'s servers (Departure fs, a room\'s second server asked with fight? n), its packets sent once to the group\'s list, its leader its fittest machine where no server takes it (ctl pw, net/groupLeader.ts)',
  'fight-pvp-1: dstart fs and duel life shares, fight duel setup or Versus group key and mob roster',
  'fight-server-1: a run\'s fight on our server, a peer that is no player: its hello fs, the host\'s ctl fight (the run and the party), the start\'s fs (net/fightServer.ts)',
  'fight-takeover-1: the fight server gone mid-run, the host\'s game takes the fight on and every guest follows its reports, its foes keeping the server\'s ids (net/fightTakeover.ts)',
  'floor-1: a drop on the lobby floor carries its seconds left, GroundDrop left (game/groundItems.ts)',
  'forge-2: the village forge\'s round shared, ctl forge (the leader\'s: how far it is, what befell it, how it stood as its lap began) and forge? (asked for it all, a game with Odo, a line he said) (game/forgeRound.ts)',
  'frenzy-1: the Frenzy stacks of a warrior, StateMsg fz (combat/frenzy.ts)',
  'friendly-fire-1: a hero\'s hits on a partner in a run, ctl ffh, and the room\'s share of them in the welcome, ff (game/friendlyFire.ts); foes\' fire on each other, the welcome\'s fff and the fight\'s ff (combat/foeFire.ts)',
  'friends-1: the welcome says the room as its host opened it, kind, name, max and fr (net/friends.ts)',
  'held-strike-2: a cut stopped in its wind-up, the action brace (p: become a Power Strike, motion.peak on the strike; lower: dropped, not let go), and its strike let go, a cast\'s motion.strike and power (combat/heldStrikes.ts); a daze alone turns the foe by its report\'s way x, one of less than nothing breaks off what it was doing with no stun, and a knock with no damage sends it off its balance that way (entities/stumble.ts)',
  'hollow-star-1: a foe caught by a mage\'s Hollow Star, enemy fx swallow, its fall into the hole played on every game (entities/swallow.ts)',
  'home-2: invitations, guest lists and display snapshots on ctl, Homestead owner and War Table stance on pl',
  'home-exhibits-1: equipped appearances on the Homestead displays',
  'home-furniture-5: homeKey includes carpets, interchangeable beds and loft tables',
  'home-mechanisms-1: wind a placed commission for everyone in the Homestead',
  'home-wordwatch-1: seven invited guests and house-specific Wordwatch messages',
  'host-handover-1: the room handed on as its host leaves, the relay naming its heir with the leave: the heir hosts the room and its run\'s fight, the others follow it, a host no longer slot 0 (net/hostHandover.ts)',
  'houses-1: a house said by its index in ROOM_IDS, now in the order of its file in data/houses/',
  'invite-version-1: a friend\'s presence says its page\'s build, so a page that says none is of an older version (net/version.ts)',
  'keeper-hands-1: both of Bertram\'s hands and what they hold told to those in the tavern, tv k (world/keeperTold.ts)',
  'ladder-1: a hero on a watchtower\'s ladder says whose, how far up it and how fast he goes, StateMsg ld (game/watchtowers.ts)',
  'library-1: Brother Hollis waits till there is room at a shelf a hero stands at, ctl life\'s cue room, told by the one who leads the library (world/scholarRounds.ts)',
  'life-1: the village\'s folk and animals the same for all who stand by them, ctl life, told by the one who leads the place (net/placeLife.ts)',
  'lift-1: a hero held up or thrown says how high he is, StateMsg hl (the Stag of Ash\'s toss, the Bell-Warden\'s ghosts)',
  'lobby-1: a room has no lobby of its own (the village is every game\'s): none in hello, refuse or a room\'s card',
  'lunaveil-6: the dusk moth stares with the eyes on her wings, closes a ring of dust, spins a cocoon and dives (lunaEyes, lunaStare, lunaRing, lunaWrap, lunaStir, lunaTear, lunaBurst, lunaClimb)',
  'mill-1: the windmill\'s inside, a house of ROOM_IDS before the records, so StateMsg rm counts it (data/houses/mill.ts)',
  'odo-credit-1: inrun includes a cloud nonce, server loot keeps its unique id and odoBank confirms banked gear',
  'odo-day-2: Odo\'s full curio rotation by host day, ctl odoDay? (a guest\'s ask) and odoDay (game/decorShop.ts)',
  'party-room-1: welcome carries the host\'s house (rm) so joiners spawn in the same building',
  'rarity-1: the rarity of an item can be Ultimate, a tier above Ascendant (data/items.ts)',
  'reading-1: a hero reading in the library says his table and beat, StateMsg rd (net/reading.ts, game/study.ts)',
  'revive-target-1: a hero raises the downed partner he pointed at, StateMsg rs (his slot) in place of rv (game/revive.ts)',
  'revive-wave-end-2: a hero up by himself as the wave is won, the raise event marked end, the spoils of that wave left behind; the loot event\'s w says why an item came, 1 a wave\'s reward, 2 a boss\'s drop, 3 a bonus beside the reward (game/owedSpoils.ts LOOT_MARKS)',
  'rooms-64-1: a room opened for up to 64 (COOP.villagePlayers), its slots and colours up to 63, the relay\'s hi.table its most',
  'rootmother-3: the Rootmother vines, burrow, heart, pods and great pods, thorns, cracks, eruptions, spores, thrown branches and their bramble, root cage and its great root, enemy fx (entities/bosses/rootmother.ts)',
  'ruins-wake-1: the ruins woken by a hero\'s Sunken Key, ctl ruinsWoke (game/ruinsWake.ts)',
  'sit-6: seat, signed progress onto a bed and the motion he sits by with his gear, or that it isn\'t drawn, and how far he has drawn out a chess chair, StateMsg sw, sh, sf, sb, sa, sr, sm, sq, sg, sc (entities/sitting.ts, entities/partnerChair.ts)',
  'snarebloom-1: a foe rooted, a guest\'s hit report\'s root and the snapshot\'s flag 16 (net/sync.ts); a partner caught in a hero\'s vines, ctl ffr (game/friendlyFire.ts)',
  'stag-1:the Stag of Ash lane, run, fire, gore, crash, antler gore, stamp, kick, breath, burning wood, toss and embers, enemy fx (entities/bosses/stag.ts)',
  'stopping-1: a foe a shot made limp or slowed, HitReport tail 10 and the side after root, its seconds in the carry\'s way; snapshot flags 128, 256 (limping, left or right) and 512 (combat/stopping.ts)',
  'sword-carry-1: StateMsg sd shows a lone Sword drawing or returning to the belt (net/session.ts)',
  'tavern-1: the tavern\'s keeper and mugs, ctl tv (the host\'s ledger and keeper) and tv? (a guest\'s asks) (world/tavernKeeper.ts)',
  'tavern-loft-1: partners use the upstairs beds and seats and the new table positions (data/tavern.ts)',
  'tavern-table-1: seated mug orders, serving hand and cup actions in tv and tv? (world/tavernKeeper.ts)',
  'tavern-talk-2: a guest\'s talk with the keeper while it\'s up, tv? a stay, which has him stay for it, and his welcome, a talk, which calls him to the bar (world/tavernKeeper.ts)',
  'trade-furniture-1: tro can carry stored furniture designs alongside gear (net/trade.ts)',
  'training-grounds-2: the ghost\'s options ride the lobby, the start and the welcome (session training, wave and opts) and the host\'s wave (re)starts with the wave, ctl treset (game/run.ts)',
  'trials-1: the stone chamber under the ruins, a house of ROOM_IDS, so StateMsg rm counts it (data/houses/trials.ts)',
  'trials-deep-1: the Guardian\'s Deep where the Trial is fought, a house of ROOM_IDS after the chamber (data/houses/trialsDeep.ts)',
  'twins-chain-1: the Ossuary Twins hauling their chain tight, enemy fx chainHaul (entities/twins.ts)',
  'versus-1: a Versus room (the welcome\'s vs), each player\'s side (StateMsg vm), a departure\'s mob team (Departure mobs) and possession, ctl vs?, vsy, vsn, vsx, vsc (its move m) and vsm (a move\'s cooldown) (net/versus.ts)',
  'versus-muster-1: what a Versus wave still has to send and who of the mob team waits for which kind, ctl vsw (a wish), vsq (the whole of it) and vsr (a roll won) (net/versusMuster.ts)',
  'village-life-1: the village\'s animals, birds and what else goes about by itself, ctl vl, from the game of the lowest slot out in it, with its clock (net/villageLink.ts)',
  'war-table-1: a custom battle\'s wave knobs ride the training options (TrainingOpts.knobs: foes, might, champions, boss, kinds) with the lobby, the start and the welcome (data/warTable.ts, game/warTable.ts)',
  'war-table-challenges-2: TrainingOpts.challenge on a gauntlet, guest hits report damage before armour or Glass Cannon (data/challenges.ts, game/warTable.ts)',
  'war-table-solo-1: depart? and depart carry soloTable training options for a single hero (net/session.ts)',
  'war-table-trials-2: the war table\'s timed modes ride the training options (TrainingOpts.trial: survival or the gauntlet), the run\'s clock rides its snapshot (r[9]) and its end is the world event trial, its time, result, final wave and kills (data/trials.ts, game/run.ts)',
  'ward-1: the Hedgeward rising, struck and breaking, the enemy fx `ward` (combat/skills/hedgeward.ts)',
  'ward-touch-1: a hero\'s wall broken in the village by a partner\'s touch, ctl wardTouch (net/wardTouch.ts)',
  'watch-joined-1: the welcome says the run under way to a joiner, rw, and a player watching it says so, StateMsg wt (net/watchJoin.ts)',
  'welcome-groups-1: the welcome tells each group away once, groups, and each player away by his group\'s place among them, away (net/expeditions.ts)',
  'wordwatch-4: Readers can keep guessing until they end their turn, hit Fog or find a rival seal (ui/screens/wordwatch/table.ts)',
];

/** FNV-1a of the parts, as a number the relay keeps on a room's card (it reads `v` as a count under a million) */
function protocolOf(parts: readonly string[]): number {
  let h = 0x811c9dc5;
  for (const ch of parts.join('\n')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % 1_000_000;
}

/** the protocol two games must share to play together */
export const PROTOCOL = protocolOf(PARTS);
