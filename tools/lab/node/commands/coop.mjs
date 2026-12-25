// `npm run lab -- coop`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/**
 * `runCoop` (coop.mjs), imported as the command runs: it loads the game's own modules (src/data),
 * which the command line, reading every command, never needs.
 */
async function runCoop(...args) {
  const { runCoop: run } = await import('../coop.mjs');
  return run(...args);
}

/** `lab coop`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'two games playing together, a host\'s and a guest\'s, over a link of a high ping and jitter: what each '
    + 'shows of the other\'s heroes and foes and whether the hits counted, parties of 3 and 4, colours, looks, trade, '
    + 'chat, pings, the run\'s end and spectating (`--scenarios`; in full in `commands/coop.md`)',
  help: 'two games playing together, the host\'s and the guest\'s, their messages carried as a link of a high ping '
    + 'carries them: how far behind and how roughly each copies the other\'s heroes and foes, whether an arrow that '
    + 'struck a foe on the guest\'s screen counted, whether a blow it dodged on its screen hurt it, where its blink '
    + 'came out on the host\'s screen and whether the foes it dazed were dazed on the host\'s, and whether every foe '
    + 'its charge met on its screen was carried and thrown on both and ended before it, and whether a Power '
    + 'Strike it cast its charge over landed in the charge on both, shown over it and building to its blow',
  options: {
    visits: {
      kind: 'list', usage: 'place,place', choices: ['apiary', 'dyehouse', 'gardener', 'orchard', 'pottery', 'square',
        'tavern'],
      help: 'with --scenarios households, visit just these places. '
        + 'The farmhouse includes the workers’ trips to the square and inn.',
    },
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'crowd72', 'crowd500', 'crowd1000',
        'walk', 'response', 'pressure', 'reactions', 'foes', 'shoot', 'evade', 'dodge', 'down', 'down-host',
        'blink', 'staffs', 'rush', 'strike',
          'throws', 'wave', 'ping',
        'down-touch',
        'chess', 'chess-chair', 'chess-drag',
        'chat', 'chat-keys', 'afk', 'colours', 'floor-pick', 'ghosts', 'duel', 'duel-damage', 'duel-feint',
          'emotes', 'ends', 'houses', 'castle', 'outline', 'seats',
        'duel-spawns',
        'households',
        'tour', 'trade', 'looks', 'wall',
        'inspect',
        'ladder',
        'wall-touch',
        'banks',
        'betas',
        'helpers',
        'lodgers',
        'load', 'load-servers',
        'gear-between',
        'hero-fire',
        'colossus',
        'crossbow',
        'limp',
        'marks',
        'raised',
        'stumble',
        'turnabout',
        'restore',
        'server', 'server-duel', 'server-versus',
        'belt', 'choir',
        'hitches', 'slow',
        'keeper-chess',
        'watch-join',
        'wave-down',
        'swarm', 'outline-battle',
        'rootmother', 'rootcage', 'rootburrow', 'stag', 'moonfall', 'tavern', 'tavern-recovery', 'wordwatch',
          'wordwatch-home', 'hidden-host',
        'versus', 'ai-heroes',
      ],
      help:
        'crowd72, crowd500, crowd1000 (snapshot timing and allocations), ' +
        'response (key to remote draw), pressure (send timing with 72 foes), reactions (ranger and mage), ' +
        'or the usual scenarios: walk, foes, shoot, evade (ranger or mage), ' +
        "betas alone: a beta feature (the castle) goes by the host's choice for the whole party, which nobody " +
        'in it can change (its canary the guest deaf to it); ' +
        'castle alone: take the party into Highwarden and back, checking the folk on arrival and partners in ' +
        'both rooms ' +
        '(--cold for a first visit; canary hides a partner); ' +
        'outline-battle alone (the partner through a swarm, with the outline on and off), ' +
        'down, down-host (the host down, the guest raising it), ' +
        'down-touch (the host raising the guest on a touch screen, a finger held on the drawn revive button; its ' +
        'canary the button let go before every frame), blink (a mage), rush and strike (a warrior), throws, ' +
        'rootmother (her branches and vines at the ' +
        "guest), stag (the Stag of Ash's toss of the guest, its antlers shed as stakes and one worn on the " +
        "host's game, the wood its breath sets alight: both screens alike; its canary the guest deaf to the " +
        "stakes' life), moonfall (Lunaveil's dive at the guest: one place on both screens, the guest struck; its " +
        'canary the guest deaf to her landings), ' +
        'rootcage (her root cage at the guest, the host breaking a root of it), rootburrow (her ' +
        "burrow " +
        'alike on both screens), belt (the ' +
        "Ossuary Twins' belt skulls); " +
        'hitches (as walk, each game holding the messages come to it for 150 ms every 2 s, as a long frame does: ' +
        'the play-out must wait no longer for them; its canary the messages handed over unstamped); ' +
        "slow (as walk, the guest drawing a frame a second: its hero as fast and as smooth on the host's screen); " +
        "versus alone: a Versus room, the guest on the foes' side going along with the host's portal, grey, " +
        'possessing a foe (its colour back, its moves on the bar), a move made once and pressed again within its ' +
        'cooldown, let go (its canary the host forgetting the cooldowns); ' +
        "ai-heroes alone: a Versus room with an Expert AI hero, both players on the foes' side, the AI hero " +
        "driven on " +
        "the host's game and walking and striking there, the guest's copy near him, then the fight handed on: he " +
        'is driven there on, and the foe a player plays stays his (its canary his keys dead, and that foe let go); ' +
        'watch-join alone: a third player joining the run under way told "Game in progress" in the village, ' +
        'Spectate tapped and the run watched, the others counting him out of it (its canary his state never ' +
        'saying he watches); ' +
        'ends alone: the ways a run ends that left a ' +
        'player apart from the party; banks alone (--party 3): every player banking after a wave, in turns and ' +
        "at once, every game back in the lobby by itself; floor-pick alone: the host's item on the village's floor " +
        "picked up by the guest with Alt's cursor over the shoulder and through the eyes; inspect alone: the guest " +
        'beside the host at the stash, E going to what the host aims at (the pointer from above, the look over the ' +
        "shoulder and through the eyes, Alt's cursor), steady with the pointer between, the duels' rack, away " +
        'from them E inspecting him, and a click on him inspecting him by the stash; chat-keys alone: the ' +
        'chat opened by an Enter between two frames whose keys a step clears, and a line left typed 12 s still sent ' +
        "by Enter; gear-between alone: at the choice after a wave a trade asked by E and Inspect's Trade, an item " +
        "each way; the host's throw picked off the floor by the guest; a throw left lying and a trade left open both " +
        "gone at the next wave's countdown (its canary a click beside the name); raised alone: a hero down at " +
        "the choice after a wave holds the next wave until he is raised and " +
        'presses C himself; wave-down alone: a hero down with time on his clock as the wave is won gets up, ' +
        'offered the choice, his bag as the wave began (none of its spoils, guest late and host early), one ' +
        'whose clock ran out stays fallen, and one down at the choice gets up ' +
        "as his last partner banks; restore alone: Continue after a wave heals every hero to his whole Health " +
        "and ends every skill's cooldown, each on his own game; " +
        'chess alone: four seats at the tavern with 2, 3 or 4 humans and Wisps in the rest. A pair also plays ' +
        'duels at the shop and home. ' +
        'chess-chair alone: a partner drawing a chess chair out, sitting and putting it back, as the other game ' +
        'shows him ' +
        "(--film both screens; its canary the host never told how far it's drawn); " +
        'households alone: compare residents, tasks and props after a guest follows a host across doors. ' +
        'houses alone: a partner gone into a village house shown to the host outside ' +
        "(a marker over its door, the minimap, the map); emotes alone: an emote one hero plays in the village " +
        "played by his copy on the partner's game and ended there too; seats alone: a log a partner sits on not " +
        "outlined for the " +
        "host to sit on, a free one and the log once he's up outlined; wall-touch alone (a ranger): the host's " +
        'Hedgeward in the village standing as he walks into it, broken on both games as the guest walks into it; ' +
        "choir alone: the Ossuary Cantor's choir's " +
        "ring and rising graves on both screens alike (the ring's place and radius by its age, each stone's spot), " +
        'in the crypt; duel-damage alone: fixed hits verify duel damage in both directions; ' +
        'duel-feint alone (--class warrior): a held Sword strike called back, as the rival sees it; ' +
        "duel-spawns alone (--party 3): a duel's start read every frame (the arena hidden till the first round, no " +
        'hero by the middle and the sides across the map through each count, the watcher never drawn), and back ' +
        "at the rack no one ready, the host's Begin dead till the fighter readies again; " +
        'helpers alone (--party 3 or 4): two partners raising a downed one twice as fast as one (three, with ' +
        'four, three times), and a hero ' +
        'raising the partner he pointed at as he pressed the revive key, his aim turned away as he holds it; ' +
        "colossus alone (a warrior): the guest's Colossus Form in the run's countdown, grown to its size on " +
        'both games, a step of his striking a husk once on the host, the shell crumbling on both (its canary the ' +
        "host's copy dealing its step itself); " +
        "limp alone (a ranger): a husk the guest's full draw strikes in the leg limping on both games, and in " +
        'the shoulder slowed on both (its canary one nobody shot); ' +
        "stumble alone (a warrior): a husk the guest's Maul sends off its balance, as far and stunned on both " +
        'games (its canary one nobody threw); ' +
        'turnabout alone (a warrior): a husk the guest seizes with one Sword and an empty hand, his hand on it, its ' +
        "back to him and it stunned on both games, the cut into its back a stab's on both; and one thrown aside, as " +
        'a side Power Strike throws it, flown and lying alike (its canary a guest who does nothing); ' +
        "crossbow alone (a ranger): the guest's Powderhead and Full Auto on both screens, a husk struck as often on " +
        "each (its canary the host's strikes forgotten); " +
        "marks alone (a mage): the guest's Glacial Nova in the run's countdown, its frost mark laid on each game " +
        "where that game shows him (its canary the host's marks laid 2 m east); " +
        "hero-fire alone: a hit on a partner in a run, the room's share of it taken on his own game, both ways; " +
        'swarm alone: a dense wave with host-only Bulwark physics, guest copies, hits, kills and loot; ' +
        'hidden-host alone: a wave started on worker ticks while the host is hidden; ' +
        'wordwatch alone: each seat at the tavern table plays, with --party 4 for rival teams; ' +
        'wordwatch-home alone: a partner invites the host to play in their furnished Homestead; ' +
        "keeper-chess alone: the tavern's keeper called to chess in the middle of a wipe by each in turn, his cloth " +
        'at his belt on both games; ' +
        'tavern-recovery alone: joining with a mug held, then its holder disconnecting; ' +
        'server-duel or server-versus alone: the rack duel or a foe possessed on a dedicated fight server. ' +
        "server alone: a run's fight on our server (the room's third party), the host's game its guest; " +
        'tavern alone: the keeper and his mugs as the host rules them, a guest served, ' +
        "both served at once with a mug each, both games' mugs agreeing; " +
        "load alone (--party 2 to 8): each link's messages and bytes a second as the relay fans them out, " +
        "each game's frame time and the relay's CPU, in the village and in the fights (a room past four " +
        "in portal groups of four; its canary sends one group's fight to the whole room); load-servers alone " +
        "(--party 5 to 8): the same with the room's fights on two of the lab's fight servers, each group on " +
        'one of its own',
    },
    relay: { kind: 'switch', help: 'carry movement over local relay workers, --ping and --jitter per player' },
    threads: { kind: 'switch', help: 'compare host elapsed and thread time, running the last crowd three times' },
    hz: { kind: 'number', usage: 'rate', help: 'with --relay, draw the measured paths at 60 or 144 Hz' },
    ping: { kind: 'number', usage: 'ms', help: 'the link\'s least round trip (300 by default)' },
    jitter: { kind: 'number', usage: 'ms', help: 'how much later each way a message may come (60 by default)' },
    pictures: { kind: 'switch', help: 'picture both screens at a scenario\'s moments (into out/coop)' },
    film: {
      kind: 'switch',
      help: 'chess alone: record both sides of a game through checkmate at 15 fps; chess-chair alone: both ' +
        'screens at 30, reactions or relay walk films each partner at 30',
    },
    party: {
      kind: 'number',
      usage: 'n',
      help:
        'the heroes in the room, 2 to 4 (8 with load; 2 by default): the others join after the guest, the third ' +
        'first as ' +
        "the guest's name tag (refused, asked to rename), and stand off the scenarios' action",
    },
    profiled: {
      kind: 'choice',
      choices: ['village', 'fight'],
      usage: 'village|fight',
      help: 'with load: the host\'s page profiled over that phase\'s frames, its busiest functions at their lines '
        + '(where a frame\'s time goes as the room grows; kept whole in out/profile)',
    },
    canary: {
      kind: 'switch',
      help: 'plant the faults the start must catch: the guest\'s game dresses its hero in the host\'s '
        + 'colour once in the room, and the host is told no guest readies the run',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    // This pair never starts a wave. Both pages still build and enter the
    // real rooms, without preparing every combat program twice.
    if (options.scenarios?.length === 1 && options.scenarios[0] === 'households') {
      const places = new Set(options.visits ?? ['apiary', 'dyehouse', 'gardener', 'orchard', 'pottery', 'tavern']);
      places.delete('square');
      if (places.has('gardener')) places.add('tavern');
      options.cold ??= places.size ? 'rooms:' + [...places].join(',') : true;
    } else if (options.visits) throw new Error('--visits needs --scenarios households alone');
  },
  each(side, options) {
    const { scenarios, ping, jitter, party } = options;
    if (options.threads && (!scenarios?.length || scenarios.some(name => !name.startsWith('crowd')))) {
      throw new Error('coop --threads requires crowd scenarios');
    }
    const canary = Boolean(options.canary);
    const relay = Boolean(options.relay), hz = options.hz ?? 60;
    if ((options.hz !== undefined && !relay) || (relay && (!scenarios?.length || (party ?? 2) !== 2 ||
        scenarios.some(s => !['response', 'walk', 'reactions'].includes(s)) || ![60, 144].includes(hz)
        || options.film && hz !== 60 || !(ping > 0)))) {
      throw new Error('coop --relay requires --ping and response, walk or reactions at 60 or 144 Hz (film at 60)');
    }
    const films = scenarios?.length === 1 && ['chess', 'chess-chair', 'reactions'].includes(scenarios[0]);
    if (options.film && (!(films || (relay && scenarios?.includes('walk'))) || canary || (party ?? 2) !== 2)) {
      throw new Error('coop --film needs chess, chess-chair, relay walk or reactions with two players and no canary');
    }
    const pictures = Boolean(options.pictures);
    const film = Boolean(options.film);
    return runCoop(side, {
      // Keep the smaller warmup waves once. Option parsing removes duplicate scenario names.
      scenarios: options.threads ? [...scenarios, scenarios.at(-1), scenarios.at(-1)] : scenarios,
      ping, jitter, party, canary, pictures, film, relay, hz, profiled: options.profiled, threads: options.threads,
      visits: options.visits,
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
