// Cold entry through the actual touch control, including the keep's return to the held ward.
import { detailOnPage, type Lab, type Report } from '../lab';
import { setTunes } from '../tunes';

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

interface CastleOptions {
  canary: boolean; entry?: boolean; key?: boolean; furnitureOnly?: boolean; view?: 'top' | 'third' | 'first';
  tune?: Record<string, number[]>;
}

/** Take the player through the ward or check the furniture on both floors. */
export async function castle(lab: Lab, options: CastleOptions): Promise<Report> {
  const { perfClock } = await import('../../../../src/core/perfClock');
  const { observePerfHud } = await import('../../../../src/ui/perfHud');
  const fallback = options.canary ? (await import('../../../../src/world/castle/boardAhead')).boardWorker : null;
  if (fallback) fallback.enabled = false;
  setTunes(options.tune ?? {});
  const saved = perfClock.now;
  const drawing = lab.drawing;
  lab.drawing = !options.furnitureOnly;
  detailOnPage(false);
  perfClock.now = window.__labClock.realNow;
  observePerfHud(true);
  try { return await route(lab, options); }
  finally {
    if (fallback) fallback.enabled = true;
    perfClock.now = saved;
    observePerfHud(false);
    detailOnPage(true);
    lab.drawing = drawing;
  }
}

async function route(lab: Lab, { canary, entry, key, furnitureOnly, view }: CastleOptions): Promise<Report> {
  const { lastPerfFrame } = await import('../../../../src/ui/perfHud');
  const { toVillage } = await import('../village');
  const { untilInRealTime } = await import('../villageWaits');
  const { showTouchControls } = await import('../touchStick');
  const { standAt } = await import('../decorStand');
  const { villageObject, objectNear, holdShare, labelSays } = await import('../../../../src/game/village');
  const { FOLK_THERE } = await import('../../../../src/data/castle');
  const { HOUSES, insideOf } = await import('../../../../src/data/houses');
  const { G } = await import('../../../../src/state');
  const { breaches, drawnHand, measureBody, ROM } = await import('../../../../src/entities/models/anatomy');
  const lines = [innerWidth + 'x' + innerHeight + '@' + devicePixelRatio];
  const problems: string[] = [];
  const { holdHour } = await import('../../../../src/game/clock');
  await toVillage(lab);
  if (view) await lab.useView(view);
  holdHour(11); // All shifts on duty. The studio also exercises supper and both night watches.
  /** what the keep's floors hold for him to rest on, at the least */
  const RESTS: Readonly<Record<string, Parameters<typeof furniture>[0]>> = {
    // sorted
    castleHigh: { benches: 0, beds: 3, chairs: 5 },
    castleKeep: { benches: 4, beds: 10, chairs: 10 },
  };
  async function rest(room: string) {
    const hero = G.player, couldSit = hero.sits;
    hero.sits = true;
    try { await furniture(RESTS[room]); }
    finally { hero.sits = couldSit; }
  }
  if (furnitureOnly) {
    const { goInto, outOfRooms } = await import('../roomsEntered');
    for (const room of ['castleKeep', 'castleHigh'] as const) {
      await goInto(lab, room);
      try { await rest(room); }
      finally { outOfRooms(); }
    }
    return { text: lines.join('\n'), problems };
  }
  // The open road has no hold prompt. Keep testing the actual door holds at the keep.
  const arch = villageObject('castleArch')!;
  if (arch.use !== 'enter' || arch.into !== 'wagon') throw Error('Castle arch must lead to Highwarden Road');
  await standAt(lab, ...arch.stand, Math.atan2(0.8, -0.6));
  const { FINISH_TIMED, PIECES_TIMED, PIECES_NAMED } = await import('../../../../src/world/houses');
  const { enterRoom, roomHere, roomOpeningNow } = await import('../../../../src/game/rooms');
  const { wagonTrip } = await import('../../../../src/game/wagon');
  const { PIPELINES, PIPELINES_ASKED } = await import('../../../../src/engine/pipelinesAside');
  const browser = window.__labClock;
  const { behindFrame, buildingSoon } = await import('../../../../src/game/behind');
  const gaps: number[] = [], work: number[] = [];
  const buckets = new Map<string, number[]>();
  const ticks: ReturnType<typeof lastPerfFrame>[] = [];
  function record(ms: number) {
    work.push(ms);
    const frame = lastPerfFrame();
    ticks.push(frame);
    if (!frame) return;
    const { cpu, rnd, upd, stages } = frame;
    for (const [name, value] of Object.entries({ cpu, rnd, upd, outside: ms - cpu, behind: behindFrame.ms,
      soon: buildingSoon() ? behindFrame.ms : 0, ...stages })) {
      if (!buckets.has(name)) buckets.set(name, []);
      buckets.get(name)!.push(value);
    }
  }
  function reportFrames(where: string) {
    if (where === 'Walk') {
      // Match the recorder's first five seconds of play outside. Slice before
      // sorting the frame series below or we'd select the cheapest frames.
      let elapsed = 0, count = 0;
      while (count < gaps.length && elapsed < 5000) elapsed += gaps[count++];
      const means = ['cpu', 'upd', 'rnd', 'arena', 'player'].map(name => {
        const values = buckets.get(name)?.slice(0, count) ?? [];
        return name + ' ' + (values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : 'n/a');
      });
      lines.push('First walk ' + elapsed.toFixed(0) + ' ms, ' + count + ' frames, mean ms ' + means.join(', '));
    }
    const peak = gaps.indexOf(Math.max(...gaps));
    lines.push(where + ' peak at frame ' + (peak + 1) + ', previous tick ms ' +
      (work[where === 'Arch' ? peak : peak - 1]?.toFixed(1) ?? 'none') +
      ', first gap ms ' + gaps[0].toFixed(1));
    const stats = (times: number[]) => {
      times.sort((a, b) => a - b);
      return 'p95 ' + times[Math.floor(times.length * .95)].toFixed(1) + ' max ' + times[times.length - 1].toFixed(1) +
        ' over 20 ms ' + times.filter(t => t >= 20).length + '/' + times.length;
    };
    lines.push(where + ' gap ' + stats(gaps) + ', step ' + stats(work));
    lines.push(where + ' stage p95/max ' + [...buckets].map(([name, values]) => {
      values.sort((a, b) => a - b);
      return values[values.length - 1] >= 2 ? name + ' ' + values[Math.floor(values.length * .95)].toFixed(1)
        + '/' + values[values.length - 1].toFixed(1) : '';
    }).filter(Boolean).join(', '));
    buckets.clear();
    ticks.length = gaps.length = work.length = 0;
  }
  // Use the browser's elapsed time for movement and the 0.9 s hold. Counting
  // fixed 60 Hz ticks on a busy GPU otherwise stretches both by several seconds.
  let low = Infinity, worstHip = '';
  function trackApproach(dt: number) {
    const { model, vel, pos, facing, walkTo } = G.player;
    const angles = measureBody(model.joints!);
    for (const side of ['L', 'R']) {
      const angle = angles['hip' + side + '.flexion'];
      if (angle >= low) continue;
      low = angle;
      worstHip = (walkTo ? 'walking' : 'stopping') + ' at ' + pos.x.toFixed(2) + ',' + pos.z.toFixed(2)
        + ', facing ' + facing.toFixed(2) + ', speed ' + vel.length().toFixed(2) + ', ' + dt.toFixed(1)
        + ' ms, hip ' + side + ' ' + low.toFixed(1) + '°';
    }
  }
  async function liveStep(previous: number, key = false): Promise<number> {
    await browser.realFrame();
    const now = browser.realNow();
    const frame = browser.frame;
    try {
      browser.frame = now - previous;
      await lab.step(1, key ? () => ({ keys: ['e'] }) : undefined);
    } finally { browser.frame = frame; }
    gaps.push(now - previous);
    record(browser.realNow() - now);
    trackApproach(now - previous);
    return now;
  }
  const { roomBuildShare, wardWork } = await import('../../../../src/world/roomMarks');
  const prompt = () => objectNear()?.id === arch.id || labelSays(arch).shown || holdShare() > 0;
  let longest = 0;
  for (let frame = 0; frame < 45; frame++) {
    const start = window.__labClock.realNow();
    await lab.step(1, () => ({ keys: ['e'] }));
    if (prompt() || roomOpeningNow() || G.arena.room) throw Error('Holding E activated the open arch');
    record(browser.realNow() - start);
    // Let the worker replies arrive while the player is holding the key.
    await window.__labClock.realFrame();
    longest = Math.max(longest, window.__labClock.realNow() - start);
    gaps.push(browser.realNow() - start);
  }
  reportFrames('Arch');
  lines.push('E at the arch: no prompt or action, longest gap '
    + longest.toFixed(1) + ' ms, road scenery ' + ((roomBuildShare.get('wagon') ?? 0) * 100) + '%');
  await lab.step(2);
  if (prompt() || G.arena.room) problems.push('Releasing E activated the open road');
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
    const extension = new Map<string, number>();
    let lowest = Infinity, worst = '', frame = 0;
    function pose(label: string, done: boolean) {
      const joints = hero.model.joints!;
      const angles = measureBody(joints, { L: drawnHand(joints.handL), R: drawnHand(joints.handR) });
      if (sitting.drawingChair) {
        const bad = breaches(angles, 5).find(({ name }) => /^(shoulder|elbow|wrist)/.test(name));
        if (bad) throw Error(label + ' ' + bad.name + ' out of range by ' + bad.by.toFixed(1) + ' degrees');
      }
      const low = Math.min(angles['hipL.flexion'], angles['hipR.flexion']);
      if (low < lowest) {
        lowest = low;
        const side = low === angles['hipL.flexion'] ? 'L' : 'R';
        const { x, z } = hero.pos;
        worst = `${label} frame ${frame}, ${side} hip ${low.toFixed(1)}° at ${x.toFixed(2)},${z.toFixed(2)}`
          + `, facing ${hero.facing.toFixed(2)}, velocity ${hero.vel.x.toFixed(2)},${hero.vel.z.toFixed(2)}`;
      }
      frame++;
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
        frame = 0;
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
    frame = 0;
    if (!sitting.useAt(hero, chair)) throw Error('Chair rejected tap');
    await lab.until(() => pose('chair entry', sitting.sat), 560, 'Could not sit in the chair at '
      + [chair.ax, chair.az, chair.floor] + ' from ' + [from.x, from.z] + ': '
      + (sitting.walking ? 'still walking' : 'not walking'));
    if (sitting.pose?.recline !== undefined || sitting.seat !== chair) throw Error('Wrong chair pose');
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.until(() => pose('chair exit', !sitting.under), 340, 'Could not leave the chair');
    const flexion = [...extension].map(([key, degrees]) => key + ' ' + degrees.toFixed(1)).join(', ');
    lines.push('Minimum hip flexion in degrees ' + flexion);
    lines.push('Lowest ' + worst);
    if (lowest < ROM['hip.flexion'][0]) problems.push('Overextended hip on ' + G.arena.room + ' ' + worst);
    lines.push(beds.length + ' accessible beds, lay down on one of each kind and used one of '
      + chairs.length + ' chairs');
  }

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
      const ahead = await import('../../../../src/game/roomsAhead');
      const { roomHanded, roomReady } = ahead;
      const [x, z] = villageObject(door)!.stand;
      let frames = 0;
      const fights = () => performance.getEntriesByType('mark').filter(m => /^fight in the .* near$/.test(
        m.name)).length;
      const before = fights();
      G.player.walkTo = new Vec3(x, 0, z);
      let last = browser.realNow();
      // Timed, never counted in frames: a 240 Hz screen draws 900 of them before he is half way.
      const givenUp = last + 30_000;
      const between: (typeof ahead.keepWork)[] = [];
      const courtyard: (typeof wardWork)[] = [];
      while (objectNear()?.id !== door && G.player.walkTo && last < givenUp) {
        const { build, hand, seat, slices } = ahead.keepWork;
        last = await liveStep(last);
        courtyard.push({ ...wardWork });
        between.push({ build: ahead.keepWork.build - build, hand: ahead.keepWork.hand - hand,
          seat: ahead.keepWork.seat - seat, slices: ahead.keepWork.slices - slices });
        frames++;
      }
      G.player.walkTo = null;
      // Pair the gap with the tick that preceded it. Leave idle and
      // unsampled time unassigned rather than counting it as GPU time.
      const worst = gaps.map((gap, i) => ({ gap, i })).sort((a, b) => b.gap - a.gap).slice(0, 6);
      for (const { gap, i } of worst) {
        const tick = i ? work[i - 1] : 0;
        const sample = ticks[i - 1];
        const stages = sample ? ['player ' + (sample.stages.player ?? 0).toFixed(1),
          'arena ' + (sample.stages.arena ?? 0).toFixed(1), 'rnd ' + sample.rnd.toFixed(1)] : ['unmeasured'];
        const ward = courtyard[i - 1];
        if (ward) for (const [name, time] of Object.entries(ward)) stages.push(name + ' ' + time.toFixed(1));
        const { build, hand, seat, slices } = between[i];
        const keep = build + hand + seat;
        lines.push('Walk #' + (i + 1) + ' gap ' + gap.toFixed(1) + ', tick ' + tick.toFixed(1) +
          ' (' + stages.join(', ') + '), keep ' + keep.toFixed(1) + ' (' + slices + ' slices, build ' +
          build.toFixed(1) + ', hand ' + hand.toFixed(1) + ', seat ' + seat.toFixed(1) +
          '), other ' + (gap - tick - keep).toFixed(1));
      }
      lines.push('Walk keep totals ms ' + (['build', 'hand', 'seat'] as const).map(part =>
        part + ' ' + between.reduce((sum, step) => sum + step[part], 0).toFixed(1)).join(', '));
      for (const name of Object.keys(wardWork) as (keyof typeof wardWork)[]) {
        buckets.set(name, courtyard.map(frame => frame[name]));
      }
      reportFrames('Walk');
      if (fights() > before) problems.push('A village portal started preparing a fight inside the ward');
      lines.push('Keep slowest pieces ' + PIECES_TIMED.map((ms, i) => ({ ms, name: PIECES_NAMED[i] }))
        .filter(p => p.name.includes('keep ')).sort((a, b) => b.ms - a.ms).slice(0, 16)
        .map(p => p.name + ' ' + p.ms.toFixed(1)).join(', '));
      // objectNear changes on the movement tick, before the HUD refreshes.
      await lab.step(2);
      trackApproach(browser.frame);
      if (objectNear()?.id !== door) throw Error('Keep walk missed the door after ' + frames + ' frames, at '
        + G.player.pos.toArray().map(part => part.toFixed(1)).join(', '));
      lines.push('Keep approach frames ' + frames + ', built ' + G.arena.roomIsBuilt(room) +
        ', uploaded ' + roomHanded(room) + ', ready ' + roomReady(room));
    } else if (door !== 'castleArch') await approach(door);
    const use = document.querySelector('#touch-village .tv-use')?.getBoundingClientRect();
    if (door === 'castleArch' && use?.width) throw Error('Touch Use offered at the open arch');
    if (!use?.width && door !== 'keepDoor' && door !== 'castleArch') throw new Error('No touch Use at ' + door);
    const at = use?.width && !(key && door === 'keepDoor') ? { x: use.left + use.width / 2, y: use.top
      + use.height / 2 } : null;
    const destination = door === 'castleArch' ? 'wagon' : room;
    const arrived = () => roomHere() === destination;
    if (at && door !== 'keepDoor') {
      const from = roomHere();
      await lab.touchDown(at);
      await lab.step(4);
      await lab.touchUp();
      await lab.step(12);
      if (roomHere() !== from || roomOpeningNow()) throw new Error('A short tap started entry through ' + door);
    }
    const prebuilt = room && G.arena.roomIsBuilt(room);
    const asked = PIPELINES_ASKED.length;
    const compiling = PIPELINES.compiling;
    const held = window.__labClock.realNow();
    if (at) await lab.touchDown(at);
    else if (key && door === 'keepDoor') await lab.keyDown('KeyE');
    if (door === 'keepDoor') {
      lines.push('Keep ' + (at ? 'touch' : 'key') + ' input delivery ms ' + (browser.realNow() - held).toFixed(1));
      let last = held;
      let peak = 0;
      try {
        while (!arrived() && !roomOpeningNow() && last - held < 6000) {
          last = await liveStep(last, !at);
          peak = Math.max(peak, holdShare());
        }
      } finally {
        if (!at && key) await lab.keyUp('KeyE');
      }
      if (!arrived() && !roomOpeningNow()) throw Error('Keep hold did not start entry, peak ' + peak +
        ', nearest ' + objectNear()?.id + ', first gap ' + gaps[0] + ' ms');
      if (gaps.length > 1) lines.push('Keep gaps after first frame max ms ' + Math.max(...gaps.slice(1)).toFixed(1));
      reportFrames('Keep hold');
    } else if (door === 'castleArch') await (await import('../publicRoad')).takePublicRoad(lab);
    else await lab.step(58);
    if (at) await lab.touchUp();
    if (!await untilInRealTime(lab, arrived, 3000)) throw new Error('Could not enter through ' + door);
    if (door === 'castleArch') {
      await lab.step(1);
      const trip = wagonTrip();
      if (!trip || trip.escort || trip.phase !== 'escort') {
        throw Error('Castle arch did not start the public road on foot');
      }
      lines.push('castleArch to wagon on foot (ms) ' + Math.round(browser.realNow() - held));
      // The wagon lab plays the road and bridge. Keep the same ward starting line for the timed walk to the keep.
      G.player.walkTo = null;
      const began = browser.realNow();
      enterRoom('castle');
      if (!await untilInRealTime(lab, () => roomHere() === room, 3000)) throw Error('Could not enter the ward');
      const ward = insideOf(room);
      if (Math.hypot(G.player.pos.x - ward.x, G.player.pos.z - ward.z) > 0.1) throw Error('Wrong ward starting point');
      lines.push('Direct ward entry (ms) ' + Math.round(browser.realNow() - began));
      const prefix = 'room castle: ';
      const marks = performance.getEntriesByType('mark').filter(m => m.name.startsWith(prefix));
      const opening = marks.find(m => m.name === prefix + 'its bar asked for');
      if (!prebuilt && !opening) problems.push('Missing ward opening time');
      const start = opening?.startTime ?? began;
      lines.push('Ward from bar request (ms) ' + marks.map(m => m.name.slice(prefix.length) + ' '
        + Math.round(m.startTime - start)).join(', '));
      // These used to be twenty unmeasured steps before the walk. At the
      // landing the garden can be closer in x than it is along the road.
      const { x, z } = G.player.pos;
      let last = browser.realNow();
      for (let i = 0; i < 20; i++) {
        last = await liveStep(last);
        for (const [name, time] of Object.entries(wardWork)) {
          if (!buckets.has(name)) buckets.set(name, []);
          buckets.get(name)!.push(time);
        }
      }
      lines.push('Landing at ' + x.toFixed(1) + ',' + z.toFixed(1) + ' mean ms ' +
        [...buckets].map(([name, values]) => name + ' ' +
          (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)).join(', '));
      reportFrames('Landing');
    }
    if (door === 'keepDoor') {
      await lab.step(1);
      lines.push('Keep from press through first frame (ms) ' + Math.round(window.__labClock.realNow() - held));
    }
    if (door === 'keepDoor') {
      const { builtMs, waitedMs, pauses } = prebuilt ? { builtMs: 0, waitedMs: 0, pauses: 0 } : FINISH_TIMED;
      for (const label of ['wall finishes', 'hall furnishings', 'furnishings', 'stair furnishings',
        'chess', 'upstairs furnishings']) {
        const props = performance.getEntriesByType('mark').find(m => m.name.startsWith('room castleKeep: '
          + label + ' from worker '));
        const count = props?.name.split(' ').pop();
        lines.push('Keep ' + label + ' from worker ' + (count ?? 'unknown'));
        if (label === 'chess' && count !== (canary ? '0' : '1')) problems.push('Unexpected chess worker path');
      }
      lines.push('Keep approach lowest ' + worstHip);
      if (!worstHip || low < ROM['hip.flexion'][0]) problems.push('Check keep approach hip ' + worstHip);
      const { tablesKept } = await import('../../../../src/world/chessTable');
      const kit = tablesKept().find(([venue]) => venue === 'castleKeep')?.[1];
      if (!kit || !kit.table.board.parent || kit.pool.size !== 12 ||
          [...kit.pool.values()].some(list => !list.length || list.some(piece => piece.parent !== kit.table.board)) ||
          [kit.table.seats.w, kit.table.seats.b].some(seat => !G.arena.seats.includes(seat) ||
            !seat.circles.length || seat.circles.some(circle => !G.arena.obstacles.includes(circle)))) {
        problems.push('Keep chess board, pieces or chairs detached');
      } else lines.push('Keep chess board linked to both chairs and all 12 piece pools');
      if (kit && !canary) {
        const { assembled } = (await import('../../../../src/world/castle/boardAhead')).boardWorker;
        const drawn = kit.set.filter(mesh => mesh.name === 'chess set');
        if (!drawn.length || drawn.some(mesh => !assembled.has(mesh) || mesh.parent !== kit.table.board)) {
          problems.push('Keep redrew or lost the worker chess set before play');
        } else lines.push('Keep retained the assembled chess set through entry');
      }
      lines.push('Keep pipelines at press ' + compiling + ', requested during entry ' + (PIPELINES_ASKED.length
        - asked));
      if (compiling || asked < PIPELINES_ASKED.length) lines.push('Latest pipeline sources '
        + PIPELINES_ASKED.slice(Math.max(0, asked - compiling))
        .map(p => p.mesh || p.what).join(', '));
      lines.push('Keep work after hold (ms) building ' + Math.round(builtMs) + ', waiting '
        + Math.round(waitedMs) + ', pauses ' + pauses);
      const prefix = 'room castleKeep: ';
      const marks = performance.getEntriesByType('mark').filter(m => m.name.startsWith(prefix));
      const indoor = marks.filter(m => /(?:decor|board) worker|scenery \d+%|clothes prepared/.test(m.name));
      if (indoor.length) lines.push('Keep since first request (ms) ' + indoor.map(m =>
        m.name.slice(prefix.length) + ' ' + Math.round(m.startTime - indoor[0].startTime)).join(', '));
      const phases = marks.filter(m => m.startTime >= held);
      lines.push('Keep from hold (ms) ' + phases.map(m => m.name.slice(prefix.length) + ' '
        + Math.round(m.startTime - held)).join(', '));
    }
    if (door !== 'castleArch') lines.push(door + ' to ' + (room ?? 'village'));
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
    if (entry && door === 'keepDoor') break;
    if (door !== 'castleArch') await lab.step(20);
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
      await rest(room);
    }
    if (door === 'castleKeepOut' || door === 'keepDoor') for (const speaker of speakers) await approach(speaker.id);
  }
  return { text: lines.join('\n'), problems };
}
