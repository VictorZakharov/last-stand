// `npm run lab -- decor`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab decor`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "Odo's curios (a hero with gear of every rung walks into his shop: every spot showing a piece, none twice, " +
    'each tagged with its price. E inspects it up close. Talk to Odo leads to his counter and the buy card ' +
    '(`--shop` for just the shop). Buy takes the least gear that pays, the curio his and saved, the spot ' +
    'bare and unusable; gear of the rarity a piece is priced in paying its count exactly; back just before its ' +
    'restock still bare, back after it ' +
    "stocked with a piece the slot doesn't own; in the house of records the piece bought in storage till he " +
    'sets it out, then shown on its spot, ' +
    "then every piece owned, the most shown on the room's own furniture (the mantel, the bookcases' tops, the desk, " +
    'the small round table under the bests, the open shelf whose books make way for a piece, the stacks of ' +
    'ledgers), each resting on its ' +
    "spot's top with furniture under all of it, every part on another down to its holder, none in another, none " +
    'near a trophy; the placement menu by E at the curios lectern: a stored curio onto a held spot, saved and shown, ' +
    "one past the most refused, Put away, the menu's size held, no word of it cut at eight screens, the room's " +
    "markers each on its furniture, none on another and each in reach there, a finger's size on touch; a card " +
    "dragged onto a marker placed, let go on bare wall changing nothing; a curio's card pointed at pictured " +
    "beside it inside the window, a marker its spot's name and curio; Auto-place leaving an unticked curio out " +
    "and setting none side by side over the bookcases, the table and the mantel; a curio on display pointed at " +
    "named alone; the Marble Bust as a player sees it on its spot, cooler than a plain stone white in the same " +
    "light and nowhere blown white; no pipeline made; both rooms counted and pictured, " +
    "every buying place reached on foot from each room's door, the way pictured from above; " +
    'the furniture walking up and from above, the menu, each piece shown close up; ' +
    "every piece's faces, none wound inside out and no two parts in different materials lying on each other; " +
    '`--pieces` each alone, `--lineup` every card over its look from the room, `--faces` the faces alone); ' +
    "`--canary` takes back the menu's ask for a curio first, writes a spot's name too long for its row, tints " +
    "the marble tan, puts the piece bought back on its spot, stocks it " +
    "early, lifts a piece off its spot, puts one too many out, leaves the menu's move unsaved, a price tag off, " +
    'books under a piece, a buying place walled off, a plate laid on a box and a box wound inside out; ' +
    "the display spots in the player's house: at a filled one the curio's name and Inspect, E opening its card, " +
    'a stored curio chosen saying Replace and what goes where before anything moves, one from another spot ' +
    'Swap, Put away ' +
    'leaving the spot saying Place a curio, the box kept in place through it all, and fitting eight screens by ' +
    'touch and mouse (`--spot` that alone; `--canary` names a filled spot as empty and sizes the main button to ' +
    'its word); ' +
    'with `--turn` alone, a curio turned on its spot to any angle: every curio on a spot of each kind every 15 ' +
    "degrees against its spot's share, a drag past what fits stopped at its edge, the prompt over the piece, a " +
    'drag by the mouse and by a finger turning it live, the camera still and nothing saved till it is let go, a ' +
    'turn let go near a right angle resting on it, R and Shift R, nothing turned with another curio chosen, Place ' +
    'pressed by the mouse putting another there its own way, a save of quarter turns read as angles, the prompt ' +
    'inside the window at eight screens (`--canary` stands a piece past its fit, turns nothing by a drag, drops ' +
    "a turn from the save, keeps one through a swap, takes the shown spot's piece alone), a curio beside an empty " +
    "spot's card hovered, dragged round and clicked from it; with `--ease` alone, the card stepped to the next spot " +
    'and closed by the keyboard and a finger with motion let run, the camera and a point ahead of it read every ' +
    'frame ' +
    'for a jump or a lurch, the card fading out and the hero coming back in, and film strips of the step and ' +
    'the close ' +
    '(`--canary` makes every step and close a cut); with `--frames` alone, the card timed frame by frame standing, ' +
    'opening, on it, stepping and closing, twice over: no stall and no drop in frame rate (`--canary` stalls the ' +
    'opening and slows the card).',
  help:
    "Odo's curios bought with gear, his restock after its time and not before, the curios on the house of records' " +
    'own furniture and the placement menu, each piece resting on its spot; pictured in both rooms',
  options: {
    canary: {
      kind: 'switch',
      help: 'plant a fault in each check (a piece put back, stocked early, lifted; a ninth shown; a move unsaved)',
    },
    pieces: {
      kind: 'switch',
      help:
        'only the pieces: each model alone on the mantel, close up from before it, three-quarters, its side and ' +
        'over it, ' +
        "and from a player's distance; then on its own spot in the house and on a shop stand, close up and from the " +
        'floor (no checks)',
    },
    lineup: {
      kind: 'switch',
      help: "only every piece side by side: its card's picture over its look from the room a few paces off, and its "
        + 'triangles and draws (no checks)',
    },
    only: {
      kind: 'list',
      usage: 'id,id',
      help: 'with --pieces, --lineup, --faces or --orbit: check these curio ids from data/decor.ts',
    },
    orbit: {
      kind: 'switch',
      help: 'only every piece turned round in the house as the view turns, on a spot of each kind of furniture, its '
        + 'flicker read (`--only` some; `--canary` lays a plate level on its top)',
    },
    shop: {
      kind: 'switch',
      help: 'only the shop, from inspecting a stand through buying at the counter and restocking',
    },
    spot: {
      kind: 'switch',
      help:
        "only the display spots in the player's house: their (E) Inspect and the dialog to place, swap or put away a " +
        'curio, at eight screens',
    },
    turn: {
      kind: 'switch',
      help: 'only a curio turned on its spot to any angle: every 15 degrees of every curio on a spot of each kind '
        + 'against its share, and its drag by the mouse and a finger (and R), saved, reset by a swap, at eight screens',
    },
    ease: {
      kind: 'switch',
      help:
        "only the spot's card stepped to the next spot and closed, by the keyboard and a finger: the camera's way " +
        'read every frame for a jump or a lurch, the card fading out and the hero coming back in; film strips of each',
    },
    frames: {
      kind: 'switch',
      help: "only the spot's card's frames timed by the browser's clock through its opening, a step and its close, "
        + 'twice, against the hero standing there: a stall, a drop or a pipeline made mid-game a problem',
    },
    faces: {
      kind: 'switch',
      help: 'only the faces: every piece read for parts inside out and parts lying on each other (no checks else)',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    // (its tunes set on the page before its work: `--orbit --tune rust.bloom=0` reads the flicker without the bloom)
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    return side.command('decor', { canary: Boolean(options.canary), pieces: Boolean(options.pieces),
      faces: Boolean(options.faces), lineup: Boolean(options.lineup), orbit: Boolean(options.orbit),
      spot: Boolean(options.spot), turn: Boolean(options.turn), ease: Boolean(options.ease),
      frames: Boolean(options.frames), shop: Boolean(options.shop), only: options.only,
      tune });
  },
  // (its moments written: the shop, the card, the house of records each way, the menu, each piece close up)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('decor'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
