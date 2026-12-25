// `lab scholarday`: Brother Hollis's rounds in Node, nothing drawn, each followed frame by frame by the measure
// `lab scholar` follows them with (page/scholarRounds.ts `follow`). A round takes seconds where the browser's run takes
// five minutes, so how he sits, rises and walks is tuned here and confirmed there. It can't read what needs a frame
// drawn, a talk or a hero in his way.
import { gameHost } from './host.mjs';
import { startEngine } from './engine.mjs';
import { BeatJumps, FeetWatch, LegTrail } from './legTrail.mjs';
import { FRAME_S, stageRoom } from './stage.mjs';

/** where the hero stands, off the door and clear of his ways (room m) */
const AWAY = [1.6, 2.5];
/** the most frames he's given to be sat at his table before a round */
const SITS_IN = 600;
/** the most frames a round takes (`--legs`) */
const ROUND_FRAMES = 6000;
/** the rounds, in the order `lab scholar` asks them; `uneven` is a browse on frames of uneven lengths. (`grips`, asked
 *  for by name: a book taken at every spot of the cases, its lowest and its highest, `lab scholar --grips`'s sweep) */
export const ROUNDS = ['browse', 'keep', 'restock', 'tidy', 'globe', 'uneven'];
/** the canary's faults, planted in turn, each set over the one before it: room made in his coat for a stride while he
 *  sits (`scholar.ts`) and nothing easing the cloth back from it (`coatOverLegs.ts`); then his legs shown at once where
 *  his gait has them, its snaps with them; his feet dragged along by his pose, no step taken; his soles' height
 *  forgotten as he sits (`calmLegs.ts`); his coat not kept off his legs, and its cord let stand off it */
const CANARY = [{ 'scholarStridesCoat.until': [1000], 'coatOverLegs.falls': [1000] }, {
  'scholarCalm.feet': [1000], 'scholarCalm.body': [1000], 'scholarCalm.soft': [0], 'scholarCalm.shoe': [0],
  'calmSteps.at': [0], 'calmSteps.settles': [0], 'calmSteps.time': [0.001],
  'coatOverLegs.shin': [-1], 'coatOverLegs.thigh': [-1], 'coatOverLegs.trim': [1],
}];
/** what each of them must be found by */
const FOUND_BY = {
  'a leg snapping': /(thigh|knee|ankle)[LR]/,
  'a foot dragged': /along the floor/,
  'a sole in the floor': /in the floor/,
  'a boot out of his coat': /out through his coat/,
  'a cord off his coat': /hem and the cord/,
  'a hem kicked out': /at its hem/,
};

/** The library staged with him sat in it, and what steps it. */
async function hisLibrary(tunes) {
  const host = await gameHost({ width: 1920, height: 1080 });
  await host.load('/src/ui/overlay/glyphs.ts');
  await startEngine(host.load);
  // (before he's built: some of what's tuned is read once, as his legs' solver is)
  await host.load('/src/world/scholarRounds.ts');
  for (const [path, numbers] of Object.entries(tunes)) globalThis.__tune(path, numbers);
  const { room, G, api } = await stageRoom(host.load, 'library');
  for (const wait of room.seatFolk()) if (wait) await wait;
  G.player.place(room.group.localToWorld(new api.Vec3(AWAY[0], 0, AWAY[1])), Math.PI);
  const step = () => {
    G.time += FRAME_S;
    room.update(FRAME_S, G.time);
  };
  return { host, step, scholar: room.folk(), rounds: room.rounds() };
}

/** What says how long the frame just stepped was to him (s): `follow` hands his rounds uneven ones of its own. */
function frameLengths(rounds) {
  let last = FRAME_S;
  const update = rounds.update;
  rounds.update = (dt, ...rest) => {
    last = dt;
    return update.call(rounds, dt, ...rest);
  };
  return () => last;
}

/** What the canary's run missed: nothing, if each of its faults was found among its `problems`. */
function missedByCanary(problems, say) {
  return Object.entries(FOUND_BY).flatMap(([fault, words]) => {
    const found = problems.filter((problem) => words.test(problem));
    say(`canary: ${fault}, found ${found.length} times${found.length ? ` (${found[0]})` : ''}`);
    return found.length ? [] : [`the canary: ${fault}, and nothing found it`];
  });
}

/** The followed rounds `names` (all by default): each said in a line, the problems of all of them returned. `tries`:
 *  the same rounds once for each of these sets of tunable values, one after another in the one room. `canary`: his
 *  legs' easing and his steps taken away, which must be caught (the problems are then what it missed). */
export async function scholarDay(options) {
  const { names = ROUNDS, trail = false, justLegs = false, tunes = {}, canary = false, say = console.log } = options;
  const { tries = canary ? CANARY : [{}] } = options;
  const { host, step, scholar, rounds } = await hisLibrary(tunes);
  const measure = await host.load('/tools/lab/page/scholarRounds.ts');
  const { follow, gripsSwept, jumpsOf, lineOf, problemsOf, UNEVEN } = measure;
  const { jointsOf } = await host.load('/tools/lab/page/scholar.ts');
  const jumps = justLegs ? new BeatJumps(scholar, rounds, jointsOf(scholar)) : null;
  const legs = trail ? new LegTrail(scholar, rounds) : null;
  const feet = new FeetWatch(scholar, rounds);
  const frameOf = frameLengths(rounds);
  // (what `follow` asks of the lab: a frame stepped)
  const lab = {
    step: async (count) => {
      for (let i = 0; i < count; i++) {
        step();
        feet.read(frameOf());
        legs?.read();
      }
    },
  };
  const problems = [];
  try {
    for (const [at, set] of tries.entries()) {
      for (const [path, numbers] of Object.entries(set)) globalThis.__tune(path, numbers);
      if (tries.length > 1) say(`== try ${at + 1}: ${JSON.stringify(set)}`);
      for (const name of names) {
        const began = performance.now();
        rounds.hold = true;
        for (let f = 0; f < SITS_IN && scholar.act.sit < 1; f++) step();
        step();
        if (name === 'grips') {
          if (justLegs) continue;
          const swept = await gripsSwept(lab, scholar, rounds);
          problems.push(...swept.problems);
          say([...swept.lines, ...(tries.length > 1 ? swept.problems : [])].join('\n'));
          say(`-- grips: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          continue;
        }
        rounds.hold = false;
        const uneven = name === 'uneven';
        rounds.begin(uneven ? 'browse' : name);
        if (jumps) {
          jumps.was = null;
          const update = rounds.update;
          let dt = FRAME_S;
          if (uneven) rounds.update = (_dt, ...rest) => update.call(rounds, dt, ...rest);
          const back = () => scholar.act.sit >= 1 && rounds.doing === 'reading at his table';
          for (let f = 0; f < ROUND_FRAMES && !(f > 30 && back()); f++) {
            if (uneven) dt = UNEVEN[f % UNEVEN.length];
            step();
            jumps.read(dt);
            legs?.read(dt);
          }
          rounds.update = update;
          say(`${name}, his joints and hips at their worst in each beat:\n${jumps.take().join('\n')}`);
          say(`-- ${name}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          if (legs) say(legs.take().join('\n'));
          continue;
        }
        feet.start();
        const round = await follow(lab, scholar, rounds, false, undefined, uneven ? UNEVEN : undefined);
        // (a joint's turn a frame is judged on the game's frames alone: a frame of 50 ms turns it three times as far)
        const found = [...(uneven ? jumpsOf(name, round) : problemsOf(name, round)), ...feet.problems(name)];
        problems.push(...found);
        say(`${lineOf(name, round)}\n${feet.line()}\n-- ${name}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
        if (tries.length > 1) say(found.map((problem) => `  ${problem}`).join('\n'));
        if (legs) say(legs.take().join('\n'));
      }
    }
  } finally {
    await host.close();
  }
  if (canary) return missedByCanary(problems, say);
  return problems;
}
