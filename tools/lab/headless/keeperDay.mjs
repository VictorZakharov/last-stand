// `lab keeperday`: the tavern's keeper worked through a part of his day in Node, nothing drawn, and read every frame by
// the watch `lab tavern` reads him with (page/tavern.ts `Watch`). A part takes 25 to 70 s where the whole browser run
// takes 6 to 12 minutes, so a fault of how he moves is found and tuned here and confirmed there. It can't read what
// needs his hands' sculpts or a picture: his palm on the bar, his rag, his fists' skin, what he looks like.
import { gameHost } from './host.mjs';
import { startEngine } from './engine.mjs';
import { buildHero } from './hero.mjs';
import { FeetTrail } from './feetTrail.mjs';
import { HandTrail } from './handTrail.mjs';
import { drawWays } from './keeperWaysMap.mjs';
import { FRAME_S, seatFolk, stageRoom } from './stage.mjs';

/** the frames given him to reach a task's work, to do it, and to clear one mug from the bar to its shelf */
const COMES_IN = 1500, WORKS_IN = 900, CLEAR_IN = 2400;
/** the frames a hero stands at the bar before he asks for his first ale */
const WAITS_FOR = 240;
/** a reading that only says nothing was there to read: a part with no wipe
 * has no rag spread, and that's no fault of his */
const NOTHING_READ = /never (read|walked at his pace|seen laid on a top)/;
/** the readings said after each part */
const SAID = [
  'limbs',
  'lean',
  'tools',
  'carry',
  'handsClear',
  'flatHands',
  'broomApron',
  'reachWait',
  'rag',
  'wrists',
  'grips',
];
/** the frames he's given at his stand before the day: made with his arms
 * hanging, he takes them in as he stands there */
const SETTLES_IN = 60;
/** he's read as drawn, his clothes against the room's every triangle, one frame in so many (14 ms a reading) */
const DRAWN_EVERY = 8;
/** how far nearer the back counter than he is he's read, the canary of that (m) */
const DRAWN_NEARER = 0.2;
/** where the hero stands: out of his way by the door, and at the bar (room m, and his facing) */
const BY_THE_DOOR = [0.3, 2.9, 0];
/** where along the bar a hero is served (room z) */
const STOOD_AT = [-1.6, 0.4, 1];
/** talked to about his work: how many times, at which tasks, the frames of
 * a talk's flight in and out, and how far off the
 *  picture's middle his face may be (of half of it) */
const TALKS = 30,
  TALKED_AT = ['sweep', 'longTable', 'stoke', 'plates', 'wipeBar'],
  FLOWN_IN = 100,
  FLOWN_OUT = 90,
  IN_PICTURE = 0.85;

/** His room staged, him in it and the watch on him: what the parts drive. */
async function keepersRoom() {
  const host = await gameHost({ width: 1920, height: 1080 });
  await host.load('/src/ui/overlay/glyphs.ts');
  await startEngine(host.load);
  const { room, G, api } = await stageRoom(host.load, 'tavern');
  await seatFolk(host, room);
  const tv = room.tavern();
  const { Watch } = await host.load('/tools/lab/page/tavern.ts');
  const { BAR, MUG_COUNT } = await host.load('/src/data/tavern.ts');
  // (never sat by the room's stools as he waits out of the way)
  G.player.sitting = {};
  const watch = new Watch(tv);
  const { DrawnClear } = await host.load('/tools/lab/page/keeperDrawn.ts');
  const drawn = new DrawnClear();
  const stand = (x, z, facing) => G.player.place(room.group.localToWorld(new api.Vec3(x, 0, z)), facing);
  stand(...BY_THE_DOOR);
  return {
    host,
    room,
    G,
    api,
    tv,
    watch,
    drawn,
    stand,
    atBar: [BAR.x - BAR.half - 0.45, -0.4, Math.PI / 2],
    BAR,
    mugs: MUG_COUNT,
  };
}

/** The day stepped a frame at a time, the watch reading each. */
class Day {
  frame = 0;
  problems = [];
  lines = [];

  constructor(staged, trace) {
    Object.assign(this, staged);
    this.trace = trace;
    this.doing = '';
  }

  step() {
    this.G.time += FRAME_S;
    // (a hero of the game's own in the stand-in's place: a part that reads the hero too)
    this.G.player.update?.(FRAME_S, true);
    this.room.always(FRAME_S);
    this.room.update(FRAME_S, this.G.time);
    if (!this.unread) this.watch.read();
    this.frame++;
    if (!this.unread && this.frame % DRAWN_EVERY === 0) this.readDrawn();
    this.trail?.read(this.tv, this.unread);
    if (!this.trace) return;
    const { job, step, where } = this.tv.doing();
    if (this.doing === `${job}: ${step}`) return;
    this.doing = `${job}: ${step}`;
    console.log(`  frame ${this.frame} ${this.doing} ${where.slice(0, 200)}`);
  }

  /** Him as he's drawn now, against the room. */
  readDrawn() {
    const { job, step } = this.tv.doing(), him = this.tv.keeper(), { position, rotation } = him.root;
    const place = [position.x, position.z, rotation.y].map((v) => v.toFixed(2));
    this.drawn.read(him, `${job}: ${step}, he at ${place[0]}, ${place[1]} facing ${place[2]}`);
  }

  /** Stepped with nobody in the room: he works on, and nothing poses him or reads him. */
  alone = (count) => {
    const { arena } = this.G, { room } = arena;
    arena.room = null;
    this.undrawn(count);
    arena.room = room;
  };

  /** Stepped with nothing drawn, whoever is in the room: a party's late frame caught up. */
  undrawn = (count) => {
    for (let f = 0; f < count; f++) {
      this.G.time += FRAME_S;
      this.room.always(FRAME_S);
    }
  };

  /** Stepped until `done`, at most `most` frames: how many it took, or -1. */
  frames = async (most, done = () => false) => {
    for (let f = 0; f < most; f++) {
      this.step();
      if (done()) return f;
    }
    return -1;
  };

  /** The same with the watch not reading him: he's put somewhere at once, or a frame is late. */
  framesUnread = async (most, done) => {
    this.unread = true;
    const took = await this.frames(most, done);
    this.unread = false;
    this.watch.forget();
    return took;
  };

  /** Stepped to `done`, or said as a problem. */
  async until(most, done, said) {
    if (await this.frames(most, done) >= 0) return;
    const { job, step } = this.tv.doing();
    this.problems.push(`${said} (${job}: ${step})`);
  }

  /** An ale poured and pushed to the hero. */
  async serveOne(said, within = WORKS_IN) {
    const waiting = () => this.tv.mugs.mugs.filter((mug) => mug.place.at === 'bar' && mug.full > 0.5).length;
    const before = waiting();
    this.room.serveAle(this.G.player);
    const came = () => waiting() > before, asked = this.problems.length;
    await this.until(within, came, `${said} never came in ${(within * FRAME_S).toFixed(0)} s`);
    // (a late one waited for all the same: taken for the next ale, it left
    // the last one full on a bar said to be drunk up)
    if (this.problems.length > asked) await this.frames(CLEAR_IN, came);
    await this.frames(120);
  }

  /** Every ale on the bar drunk, its mug left there and cleared away. */
  async clearBar(said) {
    for (const mug of this.tv.mugs.mugs) {
      if (mug.place.at === 'bar') this.tv.mugs.move(mug.id, mug.place, { full: 0.03, dirty: true });
    }
    await this.until(CLEAR_IN * STOOD_AT.length, this.allShelved, `${said}: its mug never came back to the shelf`);
  }

  take({ lines, problems }) {
    this.lines.push(...lines);
    this.problems.push(...problems);
  }

  /** The hero by the door again, and him at a quiet task with nothing in his hands: a part begun with the poker still
   *  in his fist read it 14 cm into his thigh. */
  async clearUp() {
    this.stand(...BY_THE_DOOR);
    this.tv.dropTasks();
    this.tv.setTask('plates');
    await this.frames(COMES_IN, () => this.tv.doing().job === 'plates' && this.tv.doing().step !== 'walk');
    this.watch.forget();
  }

  allShelved = () => this.tv.mugs.counts().clean === this.mugs
    && !this.tv.mugs.mugs.some((mug) => mug.place.at === 'keeper');
}

/** A mug left at each of the places round the tables from `first` to `last`, each collected, washed and shelved. */
async function mugsRound(day, first, last) {
  const { tablePickups } = await day.host.load('/tools/lab/page/keeperTableCollect.ts');
  const { aroundTables } = await day.host.load('/tools/lab/page/keeperKit.ts');
  const places = aroundTables().slice(first, last);
  day.take(await tablePickups(day.tv, day.frames, () => day.watch.forget(), CLEAR_IN, places));
}

/** Half his tasks broken off by a talk at moments all through them (`keeperBrokenOff.ts`). */
async function brokenOffHalf(day, canary, half) {
  const { brokenOff } = await day.host.load('/tools/lab/page/keeperBrokenOff.ts');
  const { KEEPER_EDGE } = await day.host.load('/src/world/keeperEdge.ts');
  // (the canary's: his hands sent through the counters' edges and hanging free in the aisle, as they were)
  KEEPER_EDGE.through = canary;
  day.stand(...day.atBar);
  day.take(await brokenOff(day.tv, {
    frames: day.frames,
    serveAndClear: async () => {
      // (a mug left on the bar put away: only so many stand on it)
      for (const { id, place } of day.tv.mugs.mugs) {
        if (place.at === 'bar') day.tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false });
      }
      await day.serveOne('broken off: an ale');
      await day.clearBar('broken off: an ale');
    },
  }, half, day.tasks));
  KEEPER_EDGE.through = false;
  const hung = day.watch.handsClear.problems().some((problem) => problem.includes('free hand'));
  if (canary && !hung) day.problems.push('broken off canary: his hands hanging into the counters went unseen');
}

/** The parts of his day, by name: each drives him, `canary` planting its faults where it has any. */
const PARTS = {
  async tasks(day, canary) {
    if (canary) {
      const { tasksRead } = await day.host.load('/tools/lab/page/tavern.ts');
      return day.take(await tasksRead(day.watch, day.tv, day.frames, canary, day.tasks));
    }
    const { ROOM_TASKS, tasksWhole } = await day.host.load('/tools/lab/page/keeperTasksWhole.ts');
    day.take(await tasksWhole(day.tv, day.frames, day.tasks ?? ROOM_TASKS));
    await day.frames(day.tasks ? 60 : 1200);
  },
  async quiet(day) {
    const { QUIET_TASKS, tasksWhole } = await day.host.load('/tools/lab/page/keeperTasksWhole.ts');
    day.take(await tasksWhole(day.tv, day.frames, QUIET_TASKS));
  },
  async clear(day) {
    const apart = (day.BAR.to - day.BAR.from - 0.6) / (day.mugs - 1);
    for (const { id } of day.tv.mugs.mugs) {
      day.tv.mugs.move(
        id,
        { at: 'bar', x: day.BAR.x - 0.1, z: day.BAR.from + 0.3 + id * apart },
        { full: 0.03, dirty: true }
      );
    }
    await day.until(CLEAR_IN * day.mugs, day.allShelved, 'clear: his mugs never all came back to the shelf');
    day.lines.push(`clear: ${JSON.stringify(day.tv.mugs.counts())} after ${(day.frame / 60).toFixed(0)} s`);
  },
  // (before a hero is served: one given his ale no longer calls him back)
  async turnback(day, canary) {
    const { turnBack } = await day.host.load('/tools/lab/page/keeperTurnBack.ts');
    const { KEEPER_TURNS } = await day.host.load('/src/world/tavernKeeper.ts');
    KEEPER_TURNS.arcBack = canary;
    const turned = await turnBack(async () => day.step(), day.tv, day.tv.keeper(), () => day.stand(...day.atBar));
    KEEPER_TURNS.arcBack = false;
    day.lines.push(...turned.lines);
    if (!canary) day.problems.push(...turned.problems);
    else if (!turned.problems.length) day.problems.push('turn back canary: his arc went unseen');
  },
  async serve(day) {
    day.stand(...day.atBar);
    await day.until(COMES_IN, () => day.tv.doing().step === 'attend', 'serve: he never came to the bar');
    await day.frames(WAITS_FOR);
    day.problems.push(...day.watch.choreHands.waitProblems());
    for (let served = 0; served < 4; served++) {
      await day.serveOne(`serve: ale ${served + 1}`);
      await day.clearBar(`serve: ale ${served + 1}`);
    }
  },
  // (an ale in the mug from each place on the shelf: only the first is taken from in the parts before)
  async shelf(day) {
    day.stand(...day.atBar);
    // (called: a hero he has served, as after `serve`, no longer calls him by standing there)
    const { keeperTalk } = await day.host.load('/src/world/tavernKeeper.ts');
    keeperTalk.toBar = true;
    await day.until(COMES_IN, () => day.tv.doing().step === 'attend', 'shelf: he never came to the bar');
    keeperTalk.toBar = false;
    const { mugs } = day.tv;
    for (let slot = 0; slot < day.mugs; slot++) {
      const [first, there] = [mugs.get(0), mugs.mugs.find((mug) => mug.place.slot === slot)];
      if (there !== first) {
        mugs.move(there.id, first.place);
        mugs.move(first.id, { at: 'shelf', slot });
        await day.framesUnread(1);
      }
      await day.serveOne(`shelf: the ale in the mug from place ${slot + 1}`);
      mugs.move(first.id, { at: 'shelf', slot }, { full: 0, dirty: false });
      await day.framesUnread(1);
    }
    day.lines.push(`shelf: an ale poured in the mug from each of its ${day.mugs} places`);
  },
  // (every mug left dirty along the bar and an ale asked for: one washed first, then served)
  async alldirty(day) {
    day.stand(...day.atBar);
    const { BAR } = await day.host.load('/src/data/tavern.ts');
    const { mugs } = day.tv;
    const apart = (BAR.to - BAR.from - 0.6) / (day.mugs - 1);
    for (const mug of mugs.mugs) {
      mugs.move(mug.id, { at: 'bar', x: BAR.x - 0.1, z: BAR.from + 0.3 + mug.id * apart }, { full: 0.03, dirty: true });
    }
    await day.framesUnread(1);
    await day.serveOne('all dirty: the ale', CLEAR_IN);
    for (const mug of mugs.mugs)
      if (mug.place.at === 'bar') mugs.move(mug.id, { at: 'shelf', slot: mug.id }, { full: 0, dirty: false });
    await day.framesUnread(1);
    day.lines.push(`all dirty: one of ${day.mugs} mugs washed and served`);
  },
  // (an ale slid to a hero at each of seven places along the bar, and its mug drawn in again)
  async slides(day, canary) {
    const { mugSlides, secondAles } = await day.host.load('/tools/lab/page/mugSlides.ts');
    const { MUG_SLIDES } = await day.host.load('/src/world/mugOnBar.ts');
    // (the canary's: each mug at its top speed from its first frame, and straight through what's in its way, as it was)
    MUG_SLIDES.flung = MUG_SLIDES.through = canary;
    const [x, , facing] = day.atBar;
    const drives = {
      frames: day.frames,
      stand: (z) => day.stand(x, z, facing),
      serve: () => day.room.serveAle(day.G.player),
      forget: () => day.watch.forget(),
    };
    const slid = await mugSlides(day.tv, drives);
    MUG_SLIDES.flung = MUG_SLIDES.through = false;
    // (the canary's: the bends of its way read at a few points alone, as they were)
    MUG_SLIDES.coarse = canary;
    const second = await secondAles(day.tv, drives);
    MUG_SLIDES.coarse = false;
    slid.lines.push(...second.lines);
    slid.problems.push(...second.problems);
    day.lines.push(...slid.lines);
    if (!canary) day.problems.push(...slid.problems);
    else {
      for (const fault of ['flung', 'into the keg', 'into the first']) {
        if (!slid.problems.some(problem => problem.includes(fault)))
          day.problems.push(`slides canary: a mug ${fault} went unseen`);
      }
    }
  },
  async calledback(day, canary) {
    const { calledBack } = await day.host.load('/tools/lab/page/keeperCalledBack.ts');
    const { KEEPER_EDGE } = await day.host.load('/src/world/keeperEdge.ts');
    // (the canary's: his hand hanging by his belt lifted over the bar's
    // edge, and his rag not waiting for it, as they were)
    KEEPER_EDGE.fromBelow = KEEPER_EDGE.ragEarly = canary;
    day.stand(...day.atBar);
    day.take(await calledBack(day.tv, day.frames, () => {
      // (each ale he pushed over before gone from the bar: only so many stand on it)
      for (const { id, place } of day.tv.mugs.mugs) {
        if (place.at === 'bar') day.tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false });
      }
      day.watch.forget();
      day.room.serveAle(day.G.player);
    }));
    KEEPER_EDGE.fromBelow = KEEPER_EDGE.ragEarly = false;
    const inTheAir = day.watch.rag.heldProblems().some(problem => problem.includes('it changed over'));
    if (canary && !inTheAir)
      day.problems.push('called back canary: his rag taken with his hand off his belt went unseen');
    // (the canary's: his hand brought down onto the mug by the back of his fist, never near enough, as it was)
    KEEPER_EDGE.byKnuckles = canary;
    await day.clearBar('called back: an ale');
    KEEPER_EDGE.byKnuckles = false;
    if (canary && !day.watch.reachWait.problems().length)
      day.problems.push('called back canary: his hand held over the mug went unseen');
  },
  // (called to a game of chess all through his work: his cloth goes with him, or was left spread on the bar)
  async chesscloth(day, canary) {
    const { clothAtChess } = await day.host.load('/tools/lab/page/keeperClothAtChess.ts');
    day.take(await clothAtChess(day, canary));
    day.watch.forget();
  },
  brokenoff: (day, canary) => brokenOffHalf(day, canary, 0),
  brokenoffmore: (day, canary) => brokenOffHalf(day, canary, 1),
  // (the mugs heroes leave on the tables cleared (`tables`, `tablesmore`), and ales pushed to each end of the bar
  // (`reaches`): the whole `lab tavern` found his hands in three tops there that no other part takes him to)
  tables: (day) => mugsRound(day, 0, 4),
  tablesmore: (day) => mugsRound(day, 4),
  async reaches(day) {
    const { ALE_WAITS_MOST } = await day.host.load('/tools/lab/page/keeperAleWaits.ts');
    for (const z of STOOD_AT) {
      day.stand(day.atBar[0], z, day.atBar[2]);
      // (after another part he's asked at the plates' shelf, the far end
      // from the tap: 19 s, which failed the 15 of an ale
      // asked for at the bar)
      await day.serveOne(`reaches: the ale at ${z}`, ALE_WAITS_MOST / FRAME_S);
    }
    await day.clearBar('reaches: an ale left on the bar');
  },
  // (a hero in each of his narrow ways, his work broken off at random: a wipe begun and left where no whole task does)
  async inway(day) {
    const { stuckRuns } = await day.host.load('/tools/lab/page/keeperStuck.ts');
    const run = async (count) => { await day.frames(count); };
    day.take(await stuckRuns(day.tv, run, () => day.room.group, () => day.watch.forget(), false));
  },
  async ways(day) {
    const { plannedWays, longWays, openBoth } = await day.host.load('/tools/lab/page/keeperWays.ts');
    day.take(plannedWays(day.tv, day.room.seats));
    day.lines.push(`his long ways drawn over the floor: ${drawWays(longWays(day.tv), openBoth, day.tv.fits)}`);
  },
  async round(day, canary) {
    const { roundTheBar } = await day.host.load('/tools/lab/page/keeperRoundBar.ts');
    day.take(await roundTheBar(day.tv, day.frames, canary));
  },
  // (talked to wherever he is, by the talk's own camera, an ale asked for in every third: #1760)
  async talks(day, canary) {
    const { talkedTo } = await day.host.load('/tools/lab/page/keeperTalkedTo.ts');
    day.take(
      await talkedTo(
        day,
        { talks: TALKS, tasks: TALKED_AT, flownIn: FLOWN_IN, flownOut: FLOWN_OUT, inPicture: IN_PICTURE },
        canary
      )
    );
  },
  // (his hand let go of the bar on a fast screen: 360 frames a second left his arm stuck out, #1760)
  async fastscreen(day, canary) {
    const { fastScreen } = await day.host.load('/tools/lab/page/keeperFastScreen.ts');
    day.take(fastScreen(day, canary));
    day.watch.forget();
  },
  async hops(day, canary) {
    const { keeperHops } = await day.host.load('/tools/lab/page/keeperHops.ts');
    const { turnedOff } = await day.host.load('/tools/lab/page/keeperTurnedOff.ts');
    if (!canary) day.take(await keeperHops(day.tv, day.frames, () => day.watch.forget()));
    day.take(await turnedOff(day.tv, day.frames, canary));
  },
  async alewaits(day, canary) {
    const { aleWaits } = await day.host.load('/tools/lab/page/keeperAleWaits.ts');
    day.take(await aleWaits(day.tv, {
      frames: day.frames,
      ask: () => day.room.serveAle(day.G.player),
      clear: () => day.clearBar('ale waits: an ale'),
    }, canary));
  },
  async sweepoff(day, canary) {
    const { sweepsOff } = await day.host.load('/tools/lab/page/keeperSweepOff.ts');
    const { limbs, gait, choreHands, turnWait, tools } = day.watch;
    day.take(
      await sweepsOff(
        day.tv,
        {
          frames: day.frames,
          forget: () => day.watch.forget(),
          said: () => [limbs.said(), gait.said(), choreHands.said(), tools.said()],
          problems: () =>
            [limbs, gait, turnWait, tools].flatMap(part => part.problems()).concat(choreHands.sweepProblems()),
        },
        canary
      )
    );
  },
  // (the bar's cask and the poker come to from his other work: his day comes to each from one place alone)
  async starts(day, canary) {
    const { startsFrom } = await day.host.load('/tools/lab/page/keeperStarts.ts');
    const { KEEPER_BAR_WIPE } = await day.host.load('/src/world/tavernKeeper.ts');
    KEEPER_BAR_WIPE.underCask = canary;
    day.take(await startsFrom(day.tv, day.frames));
    KEEPER_BAR_WIPE.underCask = false;
    const seen = day.watch.furniture.problems().some((problem) => problem.includes('went into the cask'));
    if (canary && !seen) day.problems.push('starts canary: his towel wiped under the cask went unseen');
  },
  // (called off the bar's cask to each of his other tasks, his arm out over it: `takes` met it by chance alone)
  async offcask(day, canary) {
    const { offCask } = await day.host.load('/tools/lab/page/keeperOffCask.ts');
    const { OFF_CASK } = await day.host.load('/src/world/tavernKeeper.ts');
    // (the canary's: he turns at once with his arm out over it, as he did)
    if (canary) OFF_CASK.waits = 0;
    const reader = { frames: day.frames, readDrawn: () => day.readDrawn() };
    const { lines, problems } = await offCask(day.tv, reader, day.tasks);
    OFF_CASK.waits = 1;
    day.lines.push(...lines, day.watch.turnWait.said());
    if (!canary) {
      day.problems.push(...problems);
      return;
    }
    const sleeveSeen = day.drawn.take().problems.some((problem) => problem.includes('sleeve'));
    if (!problems.length) day.problems.push('off the cask canary: his hand turned through it went unseen');
    if (!sleeveSeen) day.problems.push('off the cask canary: his sleeve through the tap went unseen');
  },
  // (a hero walking in on him at his work and in mid-stride: his body wasn't posed while nobody was there)
  async seen(day, canary) {
    const { seenAgain, seenAfterTurn } = await day.host.load('/tools/lab/page/keeperSeen.ts');
    const { FOLK_PLACED } = await day.host.load('/src/entities/models/folkGait.ts');
    const { KEEPER_SEEN } = await day.host.load('/src/world/tavernKeeper.ts');
    KEEPER_SEEN.cold = canary;
    day.take(await seenAgain(day.tv, day.frames, day.alone, () => day.watch.forget()));
    KEEPER_SEEN.cold = false;
    const sank = () => day.watch.gait.problems().some((problem) => problem.includes('his hips sank'));
    if (canary && !sank()) day.problems.push('seen canary: his legs begun cold in mid-stride went unseen');
    // (his tools put by first: sent off with the broom in his hand, it swung through him)
    await day.clearUp();
    // (read afresh: the canary before it left its own sunk hips read)
    if (canary) day.watch.gait.sunk.value = 0;
    FOLK_PLACED.asLastStood = canary;
    day.take(await seenAfterTurn(day.tv, day.frames, day.alone, () => day.watch.forget()));
    FOLK_PLACED.asLastStood = false;
    if (canary && !sank()) day.problems.push('seen canary: his feet set to a turn he was last seen in went unseen');
  },
  // (what one hero alone at a steady rate never meets: late frames, his
  // last resort with a tool in his hand, no mug left)
  async awry(day, canary) {
    const { awry } = await day.host.load('/tools/lab/page/keeperAwry.ts');
    day.take(await awry(day.tv, {
      frames: day.frames,
      unread: day.framesUnread,
      undrawn: day.undrawn,
      serve: () => day.room.serveAle(day.G.player),
      forget: () => day.watch.forget(),
    }, canary));
    day.watch.forget();
  },
  // (every part reads him so; here his closest work, and the canary: read nearer the back counter than he is)
  async drawn(day, canary) {
    day.drawn.nearer.x = canary ? DRAWN_NEARER : 0;
    for (const task of ['count', 'lookBottles']) {
      day.tv.setTask(task);
      await day.frames(COMES_IN, () => day.tv.doing().job === task && day.tv.doing().step !== 'walk');
      await day.frames(60);
    }
    const { lines, problems } = day.drawn.take();
    day.drawn.nearer.x = 0;
    day.lines.push(...lines);
    if (!canary) day.problems.push(...problems);
    else if (!problems.length) day.problems.push('drawn canary: his clothes in the back counter went unseen');
  },
  // (a real hero sat at the round table and served there: the ranger, whose wrist it was that jumped)
  async takes(day, canary) {
    const { seatedTakes } = await day.host.load('/tools/lab/page/seatedTakes.ts');
    const { player, players } = day.G;
    const hero = await buildHero(day.host.load, 'ranger');
    day.take(await seatedTakes(hero, day.room, day.frames, canary));
    Object.assign(day.G, { player, players });
  },
};
/** Parts of the keeper’s day selectable from the command line. */
export const DAY_PARTS = Object.keys(PARTS);
/** the parts with a planted fault of their own: with `--canary` the watch's other findings are the plant's */
const PLANTED = new Set([
  'tasks',
  'hops',
  'alewaits',
  'round',
  'turnback',
  'sweepoff',
  'calledback',
  'chesscloth',
  'brokenoff',
  'brokenoffmore',
  'takes',
  'starts',
  'offcask',
  'seen',
  'slides',
  'talks',
  'fastscreen',
  'awry',
  'drawn',
]);

/** The bar's and the back counter's tops (room m), as a hand's trail reads them. */
async function counters(host) {
  const { BAR, BACK } = await host.load('/src/data/tavern.ts');
  const along = ({ from, to }) => ({ z: (from + to) / 2, hz: (to - from) / 2 });
  return [
    { x: BAR.x, hx: BAR.half, y: BAR.top, ...along(BAR) },
    { x: (BACK.front + BACK.wall) / 2, hx: (BACK.wall - BACK.front) / 2, y: BACK.top, ...along(BACK) },
  ];
}

/** The parts named, in his day's own order: what's wrong with it. What each part read is told to `say` as it ends
 *  (kept to the day's end, a run stopped by its timeout had said nothing). */
export async function keeperDay({ parts, canary, trace, trail = null, tasks = null, tunes = {}, say = console.log }) {
  const staged = await keepersRoom(), day = new Day(staged, trace);
  // (the tasks being tuned alone: his whole round of them takes two minutes a try)
  day.tasks = tasks;
  for (const [path, numbers] of Object.entries(tunes)) globalThis.__tune(path, numbers);
  const { Vec3 } = staged.api;
  if (trail === 'feet') day.trail = new FeetTrail({ Vec3 });
  else if (trail) day.trail = new HandTrail({ side: trail, tops: await counters(staged.host), Vec3 });
  try {
    for (const name of DAY_PARTS.filter((part) => parts.includes(part))) {
      const began = performance.now();
      if (day.frame) await day.clearUp();
      else {
        await day.frames(SETTLES_IN);
        day.watch.forget();
      }
      day.trail?.begin?.();
      await PARTS[name](day, canary);
      const planted = canary && PLANTED.has(name);
      if (name !== 'ways' && !planted) {
        const seen = day.watch.problems().filter((problem) => !NOTHING_READ.test(problem));
        day.problems.push(...seen.map((problem) => `${name}: ${problem}`));
      }
      const { lines, problems } = day.drawn.take();
      if (!planted) day.problems.push(...problems.map((problem) => `${name}: ${problem}`));
      if (name !== 'ways' && name !== 'drawn') day.lines.push(...lines);
      if (name !== 'ways') day.lines.push(...SAID.map((part) => day.watch[part].said()));
      if (!planted) day.lines.push(...day.watch.trail.faults.splice(0));
      day.lines.push(`-- ${name}: ${((performance.now() - began) / 1000).toFixed(0)} s`);
      say(day.lines.splice(0).join('\n'));
    }
  } finally {
    await staged.host.close();
  }
  return day.problems;
}
