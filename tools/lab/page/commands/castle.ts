// Cold entry through the actual touch control, including the keep's return to the held ward.
import type { Lab, Report } from '../lab';

/** Where each batch of the ward's still stone came from, as its opening marked it. One built on the page was refused as
 *  it came from its worker (a material the worker doesn't know, a light, a moving part), and costs the opening its
 *  time. */
function sceneryFrom(): { line: string; onPage: string[] } {
  const marks = performance.getEntriesByType('mark')
    .map(({ name }) => name.match(/^room castle: (\w+) (cached|generated|fallback)$/))
    .filter((mark) => mark !== null);
  const onPage = marks.filter(([, , how]) => how === 'fallback').map(([, part]) => part);
  return { line: 'Scenery by workers: ' + (marks.length - onPage.length) + ' of ' + marks.length + ' batches', onPage };
}

export async function castle(lab: Lab, { canary }: { canary: boolean }): Promise<Report> {
  const { toVillage } = await import('../village');
  const { untilInRealTime } = await import('../villageWaits');
  const { showTouchControls } = await import('../touchStick');
  const { standAt } = await import('../decorStand');
  const { villageObject, objectNear, holdShare, labelSays } = await import('../../../../src/game/village');
  const { FOLK_THERE } = await import('../../../../src/data/castle');
  const { HOUSES } = await import('../../../../src/data/houses');
  const { G } = await import('../../../../src/state');
  const lines = [innerWidth + 'x' + innerHeight + '@' + devicePixelRatio];
  const problems: string[] = [];
  const { holdHour } = await import('../../../../src/game/clock');
  await toVillage(lab);
  holdHour(11); // All shifts on duty. The studio also exercises supper and both night watches.
  // Read the actual prompt geometry at 60 Hz. The old 24-step fill repeats widths.
  await approach('castleArch');
  const arch = villageObject('castleArch')!;
  const { FINISH_TIMED } = await import('../../../../src/world/houses');
  const { roomOpeningNow } = await import('../../../../src/game/rooms');
  const { PIPELINES, PIPELINES_ASKED } = await import('../../../../src/engine/pipelinesAside');
  const browser = window.__labClock;
  // Use the browser's elapsed time for movement and the 0.9 s hold. Counting
  // fixed 60 Hz ticks on a busy GPU otherwise stretches both by several seconds.
  async function liveStep(previous: number, key = false): Promise<number> {
    await browser.realFrame();
    const now = browser.realNow();
    const frame = browser.frame;
    try {
      browser.frame = now - previous;
      await lab.step(1, key ? () => ({ keys: ['e'] }) : undefined);
    } finally { browser.frame = frame; }
    return now;
  }
  const { perfClock } = await import('../../../../src/core/perfClock');
  const { roomBuildShare } = await import('../../../../src/world/roomMarks');
  const samples: { held: number; fill: number }[] = [];
  let longest = 0;
  for (let frame = 0; frame < 45; frame++) {
    const start = window.__labClock.realNow();
    await lab.step(1, () => ({ keys: ['e'] }));
    samples.push({ held: holdShare(), fill: labelSays(arch).fill });
    // Let the worker replies arrive while the player is holding the key.
    await window.__labClock.realFrame();
    longest = Math.max(longest, window.__labClock.realNow() - start);
  }
  const widths = new Set(samples.map(s => s.fill)).size;
  lines.push('E at the arch: ' + widths + ' distinct widths in ' + samples.length + ' frames, longest gap '
    + longest.toFixed(1) + ' ms, scenery ' + ((roomBuildShare.get('castle') ?? 0) * 100) + '%');
  const follows = (values: typeof samples) => values.every(({ held, fill }, i) =>
    held > (values[i - 1]?.held ?? 0) && Math.abs(held - fill) <= 0.0001);
  if (!follows(samples)) problems.push('Arch prompt did not follow E continuously');
  if (canary && follows(samples.map(s => ({ ...s, fill: Math.round(s.fill * 24) / 24 })))) {
    problems.push('Missed the old 24-step arch prompt');
  }
  await lab.step(2);
  if (holdShare() || labelSays(arch).fill || G.arena.room) problems.push('Releasing E did not cancel entry');
  await showTouchControls(lab);

  async function approach(id: string) {
    const obj = villageObject(id);
    if (!obj) throw new Error('Missing castle object ' + id);
    const [x, z] = obj.stand;
    // (on their own floor: under the housekeeper's, she's out of reach)
    await standAt(lab, x, z, 0, undefined, obj.floor ?? 0);
    const near = objectNear()?.id;
    if (near !== id) problems.push('Expected ' + id + ' in reach, got ' + (near ?? 'nothing'));
  }

  /** Every bed of the place come to, one of each kind lain on, and a chair sat in: `least` of each there must be. */
  async function furniture(least: { benches: number; beds: number; chairs: number }) {
    const { seatSpot } = await import('../../../../src/world/seats');
    const hero = G.player, sitting = hero.sitting;
    const { breaches, drawnHand, measureBody } = await import('../../../../src/entities/models/anatomy');
    const extension = new Map<string, number>();
    function pose(label: string, done: boolean) {
      const joints = hero.model.joints!;
      const angles = measureBody(joints, { L: drawnHand(joints.handL), R: drawnHand(joints.handR) });
      if (sitting.drawingChair) {
        const bad = breaches(angles, 5).find(({ name }) => /^(shoulder|elbow|wrist)/.test(name));
        if (bad) throw Error(label + ' ' + bad.name + ' out of range by ' + bad.by.toFixed(1) + ' degrees');
      }
      const low = Math.min(angles['hipL.flexion'], angles['hipR.flexion']);
      extension.set(label, Math.min(extension.get(label) ?? Infinity, low));
      return done;
    }
    const benches = G.arena.seats.filter(s => s.outline.some(part => part.root.name === 'hall bench'));
    if (benches.length < least.benches) throw Error('Missing great hall benches');
    for (const bench of benches) {
      if (!seatSpot(bench, (bench.ax + bench.bx) / 2, (bench.az + bench.bz) / 2, hero.radius)) {
        throw Error('Blocked hall bench at ' + [bench.ax, bench.az]);
      }
    }
    if (benches.length) lines.push(benches.length + ' hall benches reachable');
    const beds = G.arena.seats.filter(s => s.bed);
    const chairs = G.arena.seats.filter(s => s.tap && s.entry);
    if (beds.length < least.beds || chairs.length < least.chairs) {
      throw Error('Missing Castle seats or beds: ' + beds.length + ' beds, ' + chairs.length + ' chairs');
    }
    for (const kind of new Set(beds.map(b => b.bed))) {
      const row = beds.filter(b => b.bed === kind);
      const first = row[0];
      const floor = first.floor ?? 0;
      await standAt(lab, first.ax + first.faces!.x, first.az + first.faces!.z, 0, 'top', floor);
      for (const bed of row) {
        const f = bed.faces!;
        const side = [1, -1].find(sign => seatSpot(bed, bed.ax + sign * f.x, bed.az + sign * f.z, hero.radius));
        if (!side) throw Error('Blocked bed at ' + [bed.ax, bed.az]);
        if (bed !== first) continue;
        const away = bed.sit + 0.5;
        await standAt(lab, bed.ax + side * f.x * away, bed.az + side * f.z * away, 0, 'top', floor);
        if (!sitting.useAt(hero, bed)) throw Error('Could not use bed on floor ' + floor);
        const trace: string[] = [];
        await lab.until(() => {
          const phase = sitting.walking ? 'walk' : sitting.placed ? 'on bed' : sitting.asking ? 'sit' : 'idle';
          if (!trace.at(-1)?.startsWith(phase)) trace.push(phase + ' ' + hero.pos.toArray().join(','));
          return pose('bed ' + phase, Math.abs(sitting.pose?.recline ?? 0) === 1);
        }, 650, 'Did not lie down on ' + floor)
          .catch(e => { throw Error(e.message + ' ' + trace.join(' → ')); });
        const head = hero.model.joints!.head.getWorldPosition(hero.pos.clone());
        const along = (head.x - bed.ax) * f.z - (head.z - bed.az) * f.x;
        const high = head.y - floor - bed.bed!;
        if (along < 0.45 || along > 0.94 || high < 0.165 || high > 0.215) {
          throw Error('Head off pillow on ' + floor + ' by ' + [along, high]);
        }
        await lab.step(1, () => ({ keys: ['e'] }));
        await lab.until(() => pose('leave bed', !sitting.under), 450, 'Did not get off the bed');
      }
    }
    const chair = chairs[0], from = chair.entry!;
    await standAt(lab, from.x, from.z, 0, 'top', chair.floor);
    if (!sitting.useAt(hero, chair)) throw Error('Chair rejected tap');
    await lab.until(() => pose('chair entry', sitting.sat), 560, 'Could not sit in the chair at '
      + [chair.ax, chair.az, chair.floor] + ' from ' + [from.x, from.z] + ': '
      + (sitting.walking ? 'still walking' : 'not walking'));
    if (sitting.pose?.recline !== undefined || sitting.seat !== chair) throw Error('Wrong chair pose');
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.until(() => pose('chair exit', !sitting.under), 340, 'Could not leave the chair');
    const flexion = [...extension].map(([key, degrees]) => key + ' ' + degrees.toFixed(1)).join(', ');
    lines.push('Minimum hip flexion in degrees ' + flexion);
    lines.push(beds.length + ' accessible beds, lay down on one of each kind and used one of '
      + chairs.length + ' chairs');
  }

  /** what the keep's floors hold for him to rest on, at the least */
  const RESTS: Readonly<Record<string, Parameters<typeof furniture>[0]>> = {
    // sorted
    castleHigh: { benches: 0, beds: 3, chairs: 5 },
    castleKeep: { benches: 4, beds: 10, chairs: 10 },
  };
  /** what he has rested on already: the keep is come to twice */
  const rested = new Set<string>();

  for (const [door, room] of [
    ['castleArch', 'castle'], ['keepDoor', 'castleKeep'], ['castleStair-first-northeast', 'castleHigh'],
    ['castleStair-second-northeast', 'castleKeep'], ['castleKeepOut', 'castle'], ['castleOut', null],
  ] as const) {
    if (door === 'keepDoor') {
      // Walk straight from the arrival point. Visiting the speakers first gives
      // the builder extra time, teleporting to the door gives it none.
      const { Vec3 } = await import('../../../../src/engine/api/index.ts');
      const { roomHanded, roomReady } = await import('../../../../src/game/roomsAhead');
      const [x, z] = villageObject(door)!.stand;
      const saved = perfClock.now;
      perfClock.now = window.__labClock.realNow;
      let frames = 0;
      try {
        G.player.walkTo = new Vec3(x, 0, z);
        let last = browser.realNow();
        while (objectNear()?.id !== door && G.player.walkTo && frames < 900) {
          last = await liveStep(last);
          frames++;
        }
        G.player.walkTo = null;
        // objectNear changes on the movement tick, before the HUD refreshes.
        await lab.step(2);
        if (objectNear()?.id !== door) throw Error('Keep walk missed the door after ' + frames + ' frames');
        lines.push('Keep approach frames ' + frames + ', built ' + G.arena.roomIsBuilt(room) +
          ', uploaded ' + roomHanded(room) + ', ready ' + roomReady(room));
      } finally { perfClock.now = saved; }
    } else await approach(door);
    const use = document.querySelector('#touch-village .tv-use')?.getBoundingClientRect();
    if (!use?.width && door !== 'keepDoor') throw new Error('No touch Use at ' + door);
    const at = use?.width ? { x: use.left + use.width / 2, y: use.top + use.height / 2 } : null;
    const arrived = () => (G.arena.room ?? null) === room;
    if (at && door !== 'keepDoor') {
      await lab.touchDown(at);
      await lab.step(4);
      await lab.touchUp();
      await lab.step(12);
      if (arrived()) throw new Error('A short tap took the player through ' + door);
    }
    const prebuilt = room && G.arena.roomIsBuilt(room);
    const asked = PIPELINES_ASKED.length;
    const compiling = PIPELINES.compiling;
    const held = window.__labClock.realNow();
    const clock = perfClock.now;
    // A frozen clock makes a time-sliced room build finish in one hold frame.
    if (door === 'keepDoor') perfClock.now = window.__labClock.realNow;
    try {
      if (at) await lab.touchDown(at);
      if (door === 'keepDoor') {
        let last = held;
        while (!arrived() && !roomOpeningNow() && last - held < 6000) last = await liveStep(last, !at);
        if (!arrived() && !roomOpeningNow()) throw Error('Keep hold did not start entry');
      } else await lab.step(58);
      if (at) await lab.touchUp();
      if (!await untilInRealTime(lab, arrived, 3000)) throw new Error('Could not enter through ' + door);
      if (door === 'keepDoor') {
        await lab.step(1);
        lines.push('Keep from press through first frame (ms) ' + Math.round(window.__labClock.realNow() - held));
      }
    } finally {
      perfClock.now = clock;
    }
    if (door === 'keepDoor') {
      const { builtMs, waitedMs, pauses } = prebuilt ? { builtMs: 0, waitedMs: 0, pauses: 0 } : FINISH_TIMED;
      lines.push('Keep pipelines at press ' + compiling + ', requested during entry ' + (PIPELINES_ASKED.length - asked));
      if (compiling || asked < PIPELINES_ASKED.length) lines.push('Latest pipeline sources ' + PIPELINES_ASKED.slice(Math.max(0, asked - compiling))
        .map(p => p.mesh || p.what).join(', '));
      lines.push('Keep work after hold (ms) building ' + Math.round(builtMs) + ', waiting ' + Math.round(waitedMs) + ', pauses ' + pauses);
      const prefix = 'room castleKeep: ';
      const phases = performance.getEntriesByType('mark').filter(m => m.name.startsWith(prefix) && m.startTime >= held);
      lines.push('Keep from hold (ms) ' + phases.map(m => m.name.slice(prefix.length) + ' ' + Math.round(m.startTime - held)).join(', '));
    }
    lines.push(door + ' to ' + (room ?? 'village'));
    if (!room) break;
    const house = HOUSES[room];
    const speakers = (house.objects?.(house.half) ?? []).filter(o => o.use === 'talk');
    const present = new Set<string>(FOLK_THERE);
    if (canary && door === 'castleArch') present.delete('smith');
    const missing = speakers.filter(o => !present.has(o.id)).map(o => o.id);
    const expected = canary && door === 'castleArch' ? 'smith' : '';
    if ((!speakers.length && room !== 'castleHigh') || missing.join() !== expected) {
      problems.push(door + ' unexpected missing speakers on arrival: ' + missing.join(', '));
    }
    lines.push('Speakers present ' + (speakers.length - missing.length) + '/' + speakers.length);
    await lab.step(20);
    if (door === 'castleArch') {
      const { line, onPage } = sceneryFrom();
      lines.push(line);
      if (onPage.length) problems.push('Built on the page, refused from the worker: ' + onPage.join(', '));
      const { seatSpot } = await import('../../../../src/world/seats');
      const chair = G.arena.seats.find(s => s.outline.some(part => part.root.name === 'castellan chair'));
      if (!chair) throw Error('Castellan chair missing from ' + G.arena.seats.map(s => s.outline[0]?.root.name));
      if (!seatSpot(chair, chair.ax, chair.az, G.player.radius)) throw Error('Blocked castellan chair');
      lines.push('Castellan chair reachable');
    }
    if (RESTS[room] && !rested.has(room)) {
      rested.add(room);
      // The lab normally suppresses sitting on every hero to keep unrelated scenes still.
      const hero = G.player, couldSit = hero.sits;
      hero.sits = true;
      try { await furniture(RESTS[room]); }
      finally { hero.sits = couldSit; }
    }
    if (door === 'castleKeepOut' || door === 'keepDoor') for (const speaker of speakers) await approach(speaker.id);
  }
  return { text: lines.join('\n'), problems };
}
