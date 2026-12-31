// `lab scholarday`: Brother Hollis's rounds in Node, nothing drawn, each followed frame by frame by the measure
// `lab scholar` follows them with (page/scholarRounds.ts `follow`). A round takes seconds where the browser's run takes
// five minutes, so how he sits, rises and walks is tuned here and confirmed there. It can't read what needs a frame
// drawn, a talk or a hero in his way.
import { gameHost } from './host.mjs';
import { startEngine } from './engine.mjs';
import { LateComer } from './lateComer.mjs';
import { BeatJumps, FeetWatch, LegTrail } from './legTrail.mjs';
import { FRAME_S, seatFolk, stageRoom } from './stage.mjs';
import { seededRandom } from '../node/seededRandom.mjs';

/** where the hero stands, off the door and clear of his ways (room m) */
const AWAY = [1.6, 2.5];
/** the most frames he's given to be sat at his table before a round */
const SITS_IN = 600;
/** the frames his coat is given to hang before the first round */
const HANGS_IN = 30;
/** the frames he's sat reading before a round, to say what they take (`--legs`) */
const READS = 240;
/** the most frames a round takes (`--legs`) */
const ROUND_FRAMES = 6000;
/** the rounds, in the order `lab scholar` asks them; `uneven` is a browse on frames of uneven lengths, and `loop` his
 *  reading at his table, all 64 seconds of it, last, as it leaves his place in it changed. (`grips`, asked for by
 *  name: a book taken at every spot of the cases, its lowest and its highest, `lab scholar --grips`'s sweep;
 *  `spots`: a browse from each, his hands and his book against the room's furniture) */
export const ROUNDS = ['browse', 'keep', 'restock', 'tidy', 'globe', 'uneven', 'loop'];
/** the canary's faults, planted in turn, each set over the one before it: his feet left to wait till their places are
 *  30 cm off and then going all the way in 0.1 s, however far, and that put back; his coat's lengths gone over once a
 *  step, too seldom to hold it, and it as fast as it's thrown (`coatCloth.ts`), and his hands held off his thighs, and
 *  those put back; then his legs shown at once where his gait has them, its snaps with them; his feet dragged along by
 *  his pose, no step taken; his soles' height forgotten as he sits (`calmLegs.ts`); his coat not kept off his legs, its
 *  cord let stand off it, and it held out round a seat wider than it's cut, and he turning about as fast as he likes */
const CANARY = [{
  'calmSteps.at': [0.3], 'calmSteps.settles': [0.3], 'calmSteps.time': [0.1],
  'calmSteps.away': [0], 'calmSteps.turns': [0],
}, {
  'calmSteps.at': [0.05], 'calmSteps.settles': [0.03], 'calmSteps.time': [0.2],
  'calmSteps.away': [0.75], 'calmSteps.turns': [0.25],
  'scholarOnThighs.over': [0.12],
}, {
  'scholarOnThighs.over': [0.028],
  'scholarCalm.feet': [1000], 'scholarCalm.body': [1000], 'scholarCalm.soft': [0], 'scholarCalm.shoe': [0],
  'calmSteps.at': [0], 'calmSteps.settles': [0], 'calmSteps.time': [0.001],
  'coatClothBody.knee': [0], 'coatClothBody.shin': [0], 'coatClothDrawn.boot': [0], 'coatClothCord.off': [0.02],
  'coatClothBody.seat': [0.125], 'scholarTurn.most': [9],
}];
/** what each of them must be found by */
const FOUND_BY = {
  'a leg snapping': /(thigh|knee|ankle)[LR]/,
  'a foot dragged': /along the floor/,
  'a sole in the floor': /in the floor/,
  'a hand hung in the air': /neither hand/,
  'a foot flung': /as it steps/,
  'a spin on the spot': /turns about/,
};

/** The library staged with him sat in it, and what steps it. `day`: which of his days: he seeds it by the page's
 *  random numbers as he's built, and so many are drawn before. */
async function hisLibrary(tunes, day) {
  const host = await gameHost({ width: 1920, height: 1080 });
  await host.load('/src/ui/overlay/glyphs.ts');
  await startEngine(host.load);
  // (before he's built: some of what's tuned is read once, as his legs' solver is)
  await host.load('/src/world/scholarRounds.ts');
  for (const [path, numbers] of Object.entries(tunes)) globalThis.__tune(path, numbers);
  const { room, G, api } = await stageRoom(host.load, 'library');
  const { placeLife } = await host.load('/src/net/placeLife.ts');
  placeLife.enter('library');
  // (from the numbers' start, whatever the modules drew as they loaded: an import more, and he had another day)
  seededRandom();
  for (let drawn = 0; drawn < day; drawn++) Math.random();
  await seatFolk(host, room);
  const away = room.group.localToWorld(new api.Vec3(AWAY[0], 0, AWAY[1]));
  G.player.place(away, Math.PI);
  const step = () => {
    G.time += FRAME_S;
    // (his rounds go on by the place's own time, stepped before its room as the arena does: unstepped, he sat on)
    placeLife.step(FRAME_S);
    room.update(FRAME_S, G.time);
  };
  // (his coat hung before he's read, as it has before a player sees him: read at once, it was through his table)
  for (let frame = 0; frame < HANGS_IN; frame++) step();
  return { host, step, scholar: room.folk(), rounds: room.rounds(), group: room.group, away };
}

/** A book of the shelves kept on his table's stack, nothing judged: what a restock played first in a room has to
 * shelve. */
function bookKept(step, scholar, rounds, atShelf) {
  rounds.hold = false;
  rounds.begin('keep');
  const kept = () => rounds.gaps > 0 && scholar.act.sit >= 1 && rounds.doing === 'reading at his table';
  for (let f = 0; f < ROUND_FRAMES && !kept(); f++) {
    step();
    atShelf.note(rounds.doing);
  }
  rounds.hold = true;
}

/** What his rounds and his pose take of a frame: sat reading, and through a round, sat and up apart. */
class FrameCost {
  constructor(scholar, rounds) {
    this.taken = { reading: [], sat: [], up: [] };
    const { update } = rounds;
    this.done = () => { rounds.update = update; };
    rounds.update = (...args) => {
      const from = performance.now();
      const result = update.apply(rounds, args);
      const sat = scholar.act.sit >= 1 ? 'sat' : 'up';
      this.taken[rounds.hold ? 'reading' : sat].push(performance.now() - from);
      return result;
    };
  }

  line() {
    const said = ([name, times]) => {
      const sorted = times.toSorted((a, b) => a - b);
      const at = (share) => (sorted[Math.floor((sorted.length - 1) * share)] ?? 0).toFixed(3);
      return `${name} ${at(0.5)} ms (95th ${at(0.95)}, ${times.length} frames)`;
    };
    return `his update a frame: ${Object.entries(this.taken).map(said).join(', ')}`;
  }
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
 *  the same rounds once for each of these sets of tunable values, one after another in the one room. `day`: which of
 *  his days (`hisLibrary`). `share`: the grips' share of the spots (`gripsSwept`). `canary`: his
 *  legs' easing and his steps taken away, which must be caught (the problems are then what it missed). */
export async function scholarDay(options) {
  const { names = ROUNDS, trail = false, justLegs = false, tunes = {}, canary = false, say = console.log } = options;
  // (the sweep of his spots plants a stand of its own, and answers for it)
  const sweepAlone = names.length === 1 && names[0] === 'spots';
  const { tries = canary && !sweepAlone ? CANARY : [{}], day = 0, share } = options;
  const { host, step, scholar, rounds, group, away } = await hisLibrary(tunes, day);
  const measure = await host.load('/tools/lab/page/scholarRounds.ts');
  const { follow, gripsSwept, jumpsOf, lineOf, problemsOf, UNEVEN } = measure;
  const { jointsOf, walkLoop } = await host.load('/tools/lab/page/scholar.ts');
  const { handOverCoat } = await host.load('/tools/lab/page/scholarPalms.ts');
  const jumps = justLegs ? new BeatJumps(scholar, rounds, jointsOf(scholar)) : null;
  const legs = trail ? new LegTrail(scholar, rounds) : null;
  const feet = new FeetWatch(scholar, rounds, handOverCoat);
  const frameOf = frameLengths(rounds);
  // (what `follow` asks of the lab: a frame stepped)
  const lab = {
    step: async (count) => {
      for (let i = 0; i < count; i++) {
        step();
        feet.read(frameOf());
        legs?.read(frameOf());
      }
    },
    // (nothing is drawn here: what a reading would picture is said in its line)
    picture: () => null,
  };
  const problems = [];
  // (a hero stood where he shelves his book: he waits, and goes on as the hero steps off)
  const { HeroAtShelf } = await host.load('/tools/lab/page/scholarWaits.ts');
  const atShelf = new HeroAtShelf(scholar, away);
  const late = justLegs || canary ? null : new LateComer(rounds, group);
  try {
    for (const [at, set] of tries.entries()) {
      for (const [path, numbers] of Object.entries(set)) globalThis.__tune(path, numbers);
      if (tries.length > 1) say(`== try ${at + 1}: ${JSON.stringify(set)}`);
      for (const name of names) {
        const began = performance.now();
        rounds.hold = true;
        for (let f = 0; f < SITS_IN && scholar.act.sit < 1; f++) step();
        step();
        if (name === 'restock' && !rounds.gaps) bookKept(step, scholar, rounds, atShelf);
        if (name === 'loop') {
          if (justLegs) continue;
          const read = walkLoop(scholar, false);
          problems.push(...read.problems.map((problem) => `loop: ${problem}`));
          say(`his reading: ${read.lines.join('\n  ')}`);
          if (tries.length > 1) say(read.problems.map((problem) => `  ${problem}`).join('\n'));
          say(`-- loop: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          continue;
        }
        if (name === 'grips') {
          if (justLegs) continue;
          const swept = await gripsSwept(lab, scholar, rounds, share);
          problems.push(...swept.problems);
          say([...swept.lines, ...(tries.length > 1 ? swept.problems : [])].join('\n'));
          say(`-- grips: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          continue;
        }
        if (name === 'spots') {
          const { spotsSwept } = await host.load('/tools/lab/page/scholarSpots.ts');
          const swept = await spotsSwept({ step: async (count) => { for (let i = 0; i < count; i++) step(); } },
            scholar, rounds, canary);
          problems.push(...swept.problems);
          say(`${swept.lines.join('\n')}\n-- spots: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          continue;
        }
        const cost = jumps ? new FrameCost(scholar, rounds) : null;
        if (cost) for (let f = 0; f < READS; f++) step();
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
          cost.done();
          say(cost.line());
          say(`${name}, his joints and hips at their worst in each beat:\n${jumps.take().join('\n')}`);
          say(`-- ${name}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
          if (legs) say(legs.take().join('\n'));
          continue;
        }
        feet.start();
        const each = { keep: () => atShelf.note(rounds.doing), restock: () => atShelf.frame(rounds.doing) }[name];
        const round = await follow(lab, scholar, rounds, false, each, uneven ? UNEVEN : undefined);
        // (a joint's turn a frame is judged on the game's frames alone: a frame of 50 ms turns it three times as far)
        const found = [...(uneven ? jumpsOf(name, round) : problemsOf(name, round)), ...feet.problems(name)];
        if (name === 'restock') {
          found.push(...atShelf.problems());
          say(atShelf.line());
        }
        problems.push(...found);
        say(`${lineOf(name, round)}\n${feet.line()}\n-- ${name}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
        if (tries.length > 1) say(found.map((problem) => `  ${problem}`).join('\n'));
        if (legs) say(legs.take().join('\n'));
      }
    }
    const told = late?.read();
    if (told) say(told.line);
    problems.push(...told?.problems ?? []);
  } finally {
    await host.close();
  }
  if (canary && !sweepAlone) return missedByCanary(problems, say);
  return problems;
}
