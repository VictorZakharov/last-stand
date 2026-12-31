// `npm run lab -- ui`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { labError } from '../errors.mjs';
import { REPO } from '../paths.mjs';
import { canaryVerdict, withAsks } from '../production.mjs';
import { picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** where the UI's states are, a module each (page/uiStates/<state>.ts, its name the state's) */
export const UI_STATES_DIR = join(REPO, 'tools', 'lab', 'page', 'uiStates');
/** a state module's place in the run, its `order: n` line (page/uiKit.ts `Steps`) */
const ORDER_LINE = /^\s*order:\s*(\d+),?\s*$/gm;
/** a state module's own screen, its `screen: 'WxH@ratio'` line (page/uiKit.ts `Steps`) */
const SCREEN_LINE = /^\s*screen:\s*'(\d+)x(\d+)@([\d.]+)',?\s*$/m;
/**
 * how long one state's work on the page may take, ms (`LAB_UI_STATE_TIMEOUT_MS` sets another): a state took about
 * 50 s alone with its page's boot, a lent laptop runs some 2.5 times slower, and the longest states (`floorDespawn`'s
 * two minutes of the game at 20 frames a second, `decisionWaves`) take longer. With only every command's 20 minutes,
 * a state that never returned on a phone's screen held the server 8 to 14 minutes till stopped, naming none (#386).
 */
const STATE_TIMEOUT_MS = 4 * 60_000;
/** how many times as long a state run only by name may take: they are films, hundreds of frames pictured one by one */
const NAMED_TIMES = 3;

/** The limit on state `state`'s work on the page (side.mjs `commandLimitOf`), naming it where it stops. */
function stateLimit(state) {
  const usual = WHEN_NAMED.has(state) ? STATE_TIMEOUT_MS * NAMED_TIMES : STATE_TIMEOUT_MS;
  const ms = Number(process.env.LAB_UI_STATE_TIMEOUT_MS) || usual;
  return { ms, at: `the state ${state}`, setBy: 'LAB_UI_STATE_TIMEOUT_MS sets a state\'s limit' };
}

/** The place in the run of the state module `file` holds as `text`: its one `order: n` line's number. */
function orderOf(file, text) {
  const orders = [...text.matchAll(ORDER_LINE)];
  if (orders.length !== 1) {
    throw labError(`ui: ${file} has ${orders.length} \`order: n\` lines, not one (page/uiKit.ts \`Steps\`)`);
  }
  return Number(orders[0][1]);
}

/**
 * The UI's states in `folder` (a TypeScript module each, read as text: the command line imports no TypeScript), by
 * their names, in their `order`; two states at one place are refused, so the run's order is never left to chance.
 */
export function uiStatesIn(folder) {
  const files = readdirSync(folder).filter((file) => file.endsWith('.ts'));
  const states = files.map((file) => {
    const order = orderOf(file, readFileSync(join(folder, file), 'utf8'));
    return { name: basename(file, '.ts'), order };
  });
  states.sort((a, b) => a.order - b.order);
  for (let i = 1; i < states.length; i++) {
    if (states[i].order !== states[i - 1].order) continue;
    throw labError(`ui: ${states[i - 1].name} and ${states[i].name} are both at order ${states[i].order}`);
  }
  return states.map((state) => state.name);
}

/**
 * The screens the UI's states in `folder` are pictured on, by their names, where a state names its own
 * (`screen: '960x544@1'`): those were said in the states' header comments alone, and run at the boot's
 * 1920x1080 the furniture's films made a message too large for the browser to send (ERR_STRING_TOO_LONG).
 */
export function uiStateScreensIn(folder) {
  const screens = new Map();
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts'))) {
    const line = readFileSync(join(folder, file), 'utf8').match(SCREEN_LINE);
    if (!line) continue;
    const [width, height, ratio] = line.slice(1).map(Number);
    screens.set(basename(file, '.ts'), { width, height, ratio });
  }
  return screens;
}

/** The states in `folder` run only when they're named (`whenNamed: true`): a film for a PR's clip checks nothing the
 *  state it films doesn't, and one held a whole run's page past its limit, the 250 states after it never run. */
export function whenNamedIn(folder) {
  const files = readdirSync(folder).filter((name) => name.endsWith('.ts'));
  const named = files.filter((file) => /^ {2}whenNamed: true,/m.test(readFileSync(join(folder, file), 'utf8')));
  return new Set(named.map((file) => basename(file, '.ts')));
}

/**
 * The report of state `state` run on `side` with `command`, its pictures sent one at a time and put in `hold` (a
 * film's, sent at once at 1920x1080, were a message past Node's longest string: it ended the whole lab with
 * ERR_STRING_TOO_LONG, every state's report lost, #1632), or where it threw, a report saying so with what it threw
 * as its problem: one state's throw ended the whole run, and a run of the 30 furniture and arrange states lost
 * every other state's report to the barn owl's.
 */
async function stateReport(side, state, command, hold) {
  const run = () => side.picturedCommand('ui', command, stateLimit(state), hold);
  try {
    if (state === 'furnitureCredit') {
      const { withCredit } = await import('../credit.mjs');
      return await withCredit(side, run);
    }
    return await run();
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error);
    return { text: `${state}: threw: ${said}`, problems: [`${state}: ${said}`], moments: [] };
  }
}

/** The states left once one's page was closed under it (hung past its limit): said as not run, a problem, the reports
 *  of the ones before kept. A state's screen set on a page gone threw the whole run's away. */
function leftUnrun(states) {
  const said = `not run, the page closed by the state before: ${states.join(', ')}`;
  return { text: said, problems: [said], moments: [] };
}

/** the UI's states `ui` pictures, in the order it runs them: the lobby's, then the run's (page/uiStates) */
export const UI_STATES = uiStatesIn(UI_STATES_DIR);
/** the states' own screens, by their names (`uiStateScreensIn`) */
const UI_STATE_SCREENS = uiStateScreensIn(UI_STATES_DIR);
/** the states left out of a run that names none (`whenNamedIn`) */
const WHEN_NAMED = whenNamedIn(UI_STATES_DIR);
/** the screen a page is booted on (side.mjs `contextOptionsAt`), put back after a state on a screen of its own */
const BOOT_SCREEN = { width: 1920, height: 1080, ratio: 1 };

/** `lab ui`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'pictures the UI in its states (the lobby, the stash, tooltips, the dialogs, the hero selection screen, '
    + 'the run\'s HUD, the pause menu\'s tabs, the summary, the touch HUD...) at each screen size, each fitting the '
    + 'window (`--states`, `--screens`; in full in `commands/ui.md`)',
  help: 'the game\'s UI as the player sees it, each state pictured whole with its named elements\' and the world\'s '
    + 'labels\' boxes as shares of the window, the game\'s cursor over all of it and every digit shown on its line: '
    + 'with --screens, whether the UI is the same share of the screen on both (tools/lab/out/ui)',
  options: {
    'gpu-worker': { kind: 'switch', help: 'draw WebGPU on the dedicated Bulwark worker' },
    resize: {
      kind: 'screenList', usage: 'WxH[@ratio],...',
      help: 'reopen each selected state at each size on one page, keeping the same game (use --screens for two ' +
        'fresh boots)',
    },
    states: {
      kind: 'list',
      usage: 'a,b',
      choices: UI_STATES,
      help:
        "the states (every one by default; `furniture*` every state starting so): lobby, tooltip, glow (the " +
        "stash's items lit for a hovered item's " +
        'slot, pictured at set moments of its loops, each of which must animate only what the compositor moves), ' +
        'loading (the loading screen put back over the lobby: its GitHub link within the window, over no other ' +
        'control; help and pause check theirs too), ' +
        'help, saves, heroes (the hero selection screen opened by Change hero: the hero in focus in the room ' +
        'its panel leaves, its parts within the window and none over another, the hero beside clicked into focus, ' +
        "Esc back to the lobby), readying (the fight's loading bar over the lobby: within the window, its label " +
        "on a line), readyingHeroes (Change hero clicked with the heroes' programs cold: the bar says it readies " +
        "the heroes), clicked (the crypt's portal card left by its Leave clicked and a key pressed after it: " +
        "where the focus went), views (the lobby's camera switched through its views from the training yard: " +
        'the labels over the dummies against their anchors), ' +
        "behindProps (a column planted between the camera and each dummy's label: " +
        'every label hidden behind it, every one shown with it gone; the canary plants it aside), sitHint (the ' +
        'mouse rested on the nearest seat: the hint E Sit shown within the window, gone once it leaves; the canary ' +
        'hides it), run (the HUD ' +
        "with a hurt foe's bar and damage numbers), " +
        "scores, perf, perfMini (the performance overlay's Mini pressed in the pause menu: the frame rate " +
        'and its graph alone, then Full and Off), perfLow (the overlay at 64, 12.5 and 4 frames a second, whole ' +
        'and mini, pictured, every line of its words drawn at its own width; the canary narrows the frame ' +
        "rate's box), perfGraph (the overlay's frame rate and graph scale read " +
        "after every frame of its first 5 s, never far over the frames' own rate; the canary runs a burst of " +
        "frames 1 ms apart), decision, decisionWaves (the choice after waves 1 to 999, a boss's " +
        'among them: its buttons inside its frame, as wide and as tall as each other at every wave; the canary ' +
        'narrows it past readable words), pause, summary, ' +
        "skillTips (each skill's tooltip on the hotbar opened by the " +
        "mouse, within the window; the tallest pictured; skillTipsTouch: the lobby's by a finger's tap), log " +
        '(the battle log with hits dealt and taken: every ' +
        'line shown, within the screen, over nothing of the HUD), logLobby (the same over the lobby, clear of its ' +
        'panels), pauseLobby (the pause menu in the village: its time of day shown, holding the hour it is ' +
        'moved to and giving the clock back at Auto; none in the pause menu of a run), ' +
        'logTouch (the same in touch mode: clear of the touch HUD, touches let through), hudTouch (the touch ' +
        "HUD's top corners at the screen's edges, none of its corners' controls over another; --insets for a " +
        "phone's cutout), decisionTouch (the choice after a wave in touch mode: on a short screen within its top " +
        "30%, its buttons a finger's height), sheetTouch (a stash shield's sheet opened by a tap, its card " +
        "beside the worn one's: its buttons within the window and the sheet), litTouch (a worn item pressed long: " +
        'the stash items that fit its slot lit until a tap elsewhere), buttonsTouch and buttonsRunTouch ' +
        '(every touch button shown in the lobby, its practice and a run: nothing over its middle, and a ' +
        "finger's tap there does what it's for; the canary lays a clear sheet over the pause button), " +
        "bugReport and bugReportTouch (the bug report's form opened from the pause menu, by the mouse in the " +
        'lobby and a finger over a run: within the window, each control found, a report made of it and sent ' +
        "to a reports service of the lab's own, failed once and sent again, then read back; the canary makes " +
        "its box twice the window's height and drops the report's picture on its way)",
    },
    houses: {
      kind: 'list',
      usage: 'a,b',
      choices: ['library', 'merchant', 'records', 'tavern'],
      help: 'roomsHeld: the houses walked into (every one by default: ten minutes on a lent laptop, one alone two)',
    },
    hdr: { kind: 'switch', help: 'HDR on, as on a display in HDR mode (the pause menu shows its levels)' },
    redraw: {
      kind: 'switch',
      help: 'count panel work without pictures. The canary forces a full sheet pass',
    },
    webgl2: { kind: 'switch', help: 'the UI drawn by the WebGL2 renderer' },
    worker: { kind: 'switch', help: 'the same on its render worker' },
    cost: {
      kind: 'switch',
      help: 'say what the UI kit\'s screens cost the main thread each frame in each state, by the browser\'s '
        + 'own clock (its trees followed, standing still: page/uiKitCost.ts); the canary plants a tick of 3 ms',
    },
    canary: {
      kind: 'switch',
      help: 'plant the system\'s cursor on the page\'s body in each state, old-style digits on it and the labels\' '
        + 'lining twin taken away (the skill tooltips made as tall as the window): each check must find its own',
    },
    tune: SETUP_OPTIONS.tune,
    wear: SETUP_OPTIONS.wear,
    ...COMMON_OPTIONS,
    // (the warrior by default, whom attrsLive and bagBar need: by the hero last used, a whole run stopped at
    // attrsLive or passed as whoever ran before it)
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
  },
  async each(side, options, session) {
    // (a state at a time, in the order they run: a 4K screen's ten pictures sent back at once closed the browser)
    const chosen = options.states ?? UI_STATES.filter((state) => !WHEN_NAMED.has(state));
    const states = UI_STATES.filter((state) => chosen.includes(state));
    if (options.resize && (options.screen || options.screens || !options.states)) {
      throw labError('ui --resize needs --states and takes the place of --screen or --screens');
    }
    // Keep lobby states ahead of combat. Once a run has started we cannot go back to the lobby for another size.
    const visits = states.flatMap(state => (options.resize ?? [null]).map(size => ({ state, size })));
    if (options.redraw && options.cost) throw labError('ui --redraw and --cost measure different frames');
    const canary = !options.redraw && Boolean(options.canary);
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    const wear = options.wear?.filter((piece) => piece !== 'none');
    // (the bug report's form sends to a reports service of the lab's own, read back here: never production's)
    const { checkReportSent, startTracesService } = await import('../tracesService.mjs');
    const service = states.includes('bugReport') ? await startTracesService(new URL(side.url).origin) : null;
    const reports = [];
    // (each state's asks of production its own problems; the canary lets the saves service's health go to
    // production's host again, which the guard must refuse and catch: production.mjs)
    const booting = withAsks({ text: 'boot', problems: [], moments: [] }, 'boot', side.production.take(), false);
    side.production.answersHealth = !canary;
    try {
      for (const [index, { state, size }] of visits.entries()) {
        if (!side.page) {
          reports.push(leftUnrun(visits.slice(index).map(visit => visit.state)));
          break;
        }
        const hdr = Boolean(options.hdr);
        const { houses } = options;
        const command = { state, hdr, cost: Boolean(options.cost), canary, reports: service?.url, tune, wear, houses };
        if (options.redraw) {
          command.redraw = options.canary ? 'canary' : 'sample';
          if (!(index % 10)) console.error(`ui --redraw: ${index + 1}/${visits.length} ${state}`);
        }
        // (a state's own screen where none is given: `--screen` and `--screens` picture every state on theirs)
        const own = options.screen || options.screens || size ? undefined : UI_STATE_SCREENS.get(state);
        if (own) await side.showOn(own);
        if (size) {
          await side.showOn(size, true);
          const actual = await side.page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]);
          if (actual[0] !== size.width || actual[1] !== size.height || Math.abs(actual[2] - size.ratio) > 0.001) {
            throw labError(`ui: expected ${size.width}x${size.height}@${size.ratio}, got ${actual.join(', ')}`);
          }
          console.error(`ui: ${state} on ${size.width}x${size.height}@${size.ratio}`);
        }
        const report = await stateReport(side, state, command, session?.pictures);
        if (own && side.page) await side.showOn(BOOT_SCREEN);
        const read = state === 'bugReport' && !options.redraw ? await checkReportSent(report, service, canary) : report;
        const result = withAsks(read, state, side.production.take(), canary);
        if (size) {
          const tag = `${size.width}x${size.height}@${size.ratio}`;
          const prefix = value => `${tag} ${value}`;
          result.text = prefix(result.text);
          result.problems = result.problems.map(prefix);
          result.moments = result.moments.map(moment => ({ ...moment, label: prefix(moment.label) }));
        }
        reports.push(result);
      }
    } finally {
      side.production.answersHealth = true;
      await service?.close();
    }
    const lines = [booting.text, ...reports.map((report) => report.text)];
    const problems = [...booting.problems, ...reports.flatMap((report) => report.problems)];
    if (canary) {
      const count = options.resize?.length ?? 1;
      for (let i = 0; i < count; i++) {
        const verdict = canaryVerdict(states, reports.filter((_, index) => index % count === i));
        lines.push(verdict.line);
        if (verdict.problem) problems.push(verdict.problem);
      }
    }
    return { text: lines.join('\n'), problems, moments: reports.flatMap((report) => report.moments) };
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('ui'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
