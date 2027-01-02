import { stageCamera } from '../../../src/core/renderer';
import { GATE } from '../../../src/data/castlePlan';
import { gap, trails, type Mark } from '../../../src/data/forestTrails';
import { atGate } from '../../../src/data/villageGrown';
import { BANK, roadX, WAGON_END } from '../../../src/data/wagon';
import { breaches, drawnHand, measureBody } from '../../../src/entities/models/anatomy';
import type { LegIK } from '../../../src/entities/models/ik';
import { town, walkHighroad } from '../../../src/game/highroad';
import { useOffered } from '../../../src/game/keyTakers';
import { memories } from '../../../src/game/neighbourMemory';
import { roomReady } from '../../../src/game/roomsAhead';
import { showUi } from '../../../src/game/trialRise';
import { TRIAL, trialFoe } from '../../../src/game/trialState';
import { wagonTrip } from '../../../src/game/wagon';
import { hasWagonReward } from '../../../src/game/wagonReward';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { standAt } from './decorStand';
import type { Frame, Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { undrawn } from './unposed';
import { untilInRealTime } from './villageWaits';

/** Every frame, including both sides of each change of coordinates. */
export function forestStride() {
  const hero = G.player;
  const joints = hero.model.joints!;
  const legs = joints.root.userData.legs as LegIK;
  let frame = 0;
  let previous = 'start';
  const stride = { segment: 'east gate', watch };
  const ranges = new Map<string, { low: number; high: number }>();
  const worst = new Map<string, { by: number; why: string }>();
  function watch() {
    frame++;
    joints.root.updateMatrixWorld(true);
    const hands = { L: drawnHand(joints.handL), R: drawnHand(joints.handR) };
    const angles = measureBody(joints, hands);
    const point = (p: {x: number; z: number}) => p.x.toFixed(2) + ', ' + p.z.toFixed(2);
    const now = (G.arena.room ?? 'village') + ' ' + point(hero.pos);
    for (const [name, angle] of Object.entries(angles)) {
      if (!name.startsWith('hip')) continue;
      const range = ranges.get(name) ?? { low: Infinity, high: -Infinity };
      range.low = Math.min(range.low, angle);
      range.high = Math.max(range.high, angle);
      ranges.set(name, range);
    }
    for (const { name, value, by } of breaches(angles, 5)) {
      if ((worst.get(name)?.by ?? 0) >= by) continue;
      const i = name.includes('R.') ? 1 : 0;
      const foot = legs.feet[i];
      const knee = angles[i ? 'kneeR.flexion' : 'kneeL.flexion'];
      const why = name + ' ' + value.toFixed(2) + ' deg, ' + stride.segment + ' f' + frame +
        ' from ' + previous + ' to ' + now + ', ' + foot.state + ' foot at ' + point(foot.P) +
        ', ' + hero.vel.length().toFixed(2) + ' m/s, knee ' + knee.toFixed(1);
      worst.set(name, { by, why });
    }
    previous = now;
  }
  function report(lines: string[], problems: string[]) {
    if (ranges.size !== 6) problems.push('Missing hip measurement');
    for (const [name, { low, high }] of ranges) {
      lines.push(name + ' ' + low.toFixed(2) + '..' + high.toFixed(2) + ' deg');
      if (!Number.isFinite(low + high)) problems.push('Invalid ' + name);
    }
    for (const { why } of worst.values()) problems.push(why);
  }
  return Object.assign(stride, { report });
}

// Each scene begins on foot. Stands between scenes keep the transit and
// three ordinary road raids out of the short contact and combat checks.
export async function wagonForest(lab: Lab, canary: boolean, stride: ReturnType<typeof forestStride>,
  capture?: () => Promise<void>): Promise<Report> {
  const hero = G.player;
  if (hero.cls.id !== 'ranger') throw Error('Use wagon --forest --class ranger');
  const journal = memories(G.profile);
  if (journal.rescued || journal.hunted) throw Error('The forest test needs a fresh profile session');
  const room = G.arena.roomOf('wagon');
  const sites = room.group.getObjectByName('Forest trails')!;
  const man = room.group.getObjectByName('Injured carter')!;
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const wolfHere = () => G.enemies.find(e => e.type === 'roadWolf' && e.alive);
  const point = (p: Mark, dy: number) => new Vec3(p.x, groundHeight(p.x, p.z) + dy, p.z);
  const view = (p: Mark, x: number, y: number, z: number, height: number, fov = 49) => {
    stageCamera({ pos: point(p, y).add(new Vec3(x, 0, z)), look: point(p, height), fov, glide: Infinity }, true);
  };
  async function tick(input?: Frame) {
    lab.drawing = false;
    await undrawn(() => lab.step(capture ? 1 : 2, () => input ?? {}));
    if (capture) {
      lab.drawing = true;
      await lab.step(1, () => input ?? {});
      await capture();
    }
  }
  async function still(label: string) {
    lab.drawing = true;
    moments.push(await lab.screenNow(label));
  }
  function confirmSite(index: number) {
    const { home } = trails[index].traveller;
    if (!TRIAL.on || !sites.visible || !man.visible || gap(home, man.position) > 0.01) {
      throw Error('Wrong or invisible carter on visit ' + index + ' at ' + man.position.toArray());
    }
    if (!room.obstacles.some(o => o.moves && gap(o, home) < 0.2)) throw Error('No patient collision');
    if (Math.abs(man.position.y - groundHeight(home.x, home.z)) > 0.08) throw Error('Patient above the bank');
  }
  function empty(index: number) {
    if (canary && !index) TRIAL.on = true;
    if (TRIAL.on || G.enemies.some(trialFoe) || wolfHere()) problems.push('Trial leaked on exit ' + index);
    if (sites.visible || useOffered()?.verb === 'Give aid') problems.push('Patient leaked on exit ' + index);
    const home = trails[index].traveller.home;
    if (room.obstacles.some(o => o.moves && gap(o, home) < 0.5)) problems.push('Stale baggage');
    lines.push('Exit ' + index + ' into ' + (G.arena.room ?? 'village') + ', trial ' + TRIAL.on);
    if (canary && !index) TRIAL.on = false;
  }
  async function throughArch(index: number) {
    stride.segment = 'turn through arch ' + index;
    const [x, z] = atGate(0, -1.15);
    await standAt(lab, x - town.x, z - town.z, 0);
    walkHighroad();
    await lab.until(() => !G.arena.room && !wagonTrip(), 180, 'No return through the village arch');
    empty(index);
    // Turn back immediately on the first visit. On the last, finish the
    // same click in village coordinates instead of issuing another order.
    if (!index) return;
    stride.segment = 'walk past arch';
    const [tx, tz] = atGate(0, 3);
    const target = { x: tx, z: tz };
    const left = () => gap(hero.pos, target);
    const crossing = left();
    await undrawn(() => lab.step(150));
    const line = 'Walk into village, distance left ' + crossing.toFixed(2) + ' -> ' + left().toFixed(2) + ' m';
    lines.push(line);
    if (crossing < 1.8 || left() > 0.12 || hero.vel.length() > 0.2 || G.arena.room) problems.push(line);
  }
  async function interruptGate() {
    const heading = Math.atan2(0.8, -0.6);
    for (const by of ['keys', 'click']) {
      stride.segment = 'cancel gate walk by ' + by;
      await standAt(lab, ...atGate(0, 7.5), heading, 'top');
      walkHighroad();
      const order = hero.walkTo;
      await undrawn(() => lab.step(14));
      const pace = hero.vel.length();
      if (!order || order !== hero.walkTo || pace < 1.4 || pace > 2.16) throw Error('No gate approach ' + pace);
      const [x, z] = atGate(0, 3);
      const aim = new Vec3(x, 0, z);
      const speeds = await undrawn(() => lab.step(27, f => by === 'keys'
        ? { keys: ['w', 'd'] } : { m0: !f, aim }, () => hero.vel.length()));
      const peak = Math.max(...speeds);
      const replaced = by === 'keys' ? !hero.walkTo : hero.walkTo && gap(hero.walkTo, aim) < 0.12;
      await undrawn(() => lab.step(100));
      const line = by + ' interrupted gate walk, ' + pace.toFixed(2) + ' -> ' + peak.toFixed(2) + ' m/s';
      lines.push(line);
      if (!replaced || peak < 3 || G.arena.room || by === 'click' && gap(hero.pos, aim) > 0.14) {
        problems.push(line + ', ended ' + gap(hero.pos, aim).toFixed(2) + ' m from click, replaced=' + !!replaced);
      }
    }
  }
  stride.segment = 'following the prints';
  try {
    const { wolf } = trails[0];
    confirmSite(0);
    const spoor = wolf.points[0];
    await standAt(lab, roadX(spoor.z), spoor.z, -Math.PI / 2);
    const predator = wolfHere();
    if (!predator || !trialFoe(predator)) throw Error('No living forest predator');
    showUi(false);
    view(spoor, 1.65, 1.97, 1.65, 0.1, 47);
    for (let f = 0; f < 55; f++) {
      if (f === 17) hero.walkTo = point(spoor, 0);
      await tick();
      if (f === 11) await still('The trail into the trees');
    }
    if (predator.brain.hunting || gap(wolf.home, predator.pos) > 3.5) throw Error('Wolf left its territory');
    const clearing = wolf.points[2];
    showUi(true);
    stride.segment = 'hunting';
    view(clearing, 2.94, 3.28, 4.2, 0.64, 56);
    hero.walkTo = point(clearing, 0);
    let firing = 0;
    for (let f = 0; f < 390 && !journal.hunted; f++) {
      if (predator.brain.hunting || firing) {
        hero.walkTo = null;
        const aim = predator.pos.clone();
        aim.y = groundHeight(aim.x, aim.z) + 0.59;
        await tick({ aim, m0: firing++ % 42 < 21 });
      } else await tick();
      if (firing === 10) await still('Hunting the grey wolf');
    }
    if (!journal.hunted || predator.alive || !firing || !hero.alive) {
      throw Error('Hunt failed ' + JSON.stringify({ firing, hp: predator.life, player: hero.life,
        wolf: predator.pos.toArray(), here: hero.pos.toArray() }));
    }
    for (let i = 0; i < 46; i++) await tick();
    lines.push('Ranger hunted wolf in ' + firing + ' firing frames');
    stride.segment = 'arch return';
    stageCamera(null, true);
    await throughArch(0);
    walkHighroad();
    await lab.until(() => !!wagonTrip() && TRIAL.on, 220, 'No second crossing');
    confirmSite(1);
    const { traveller, wolf: second } = trails[1];
    const { home, side } = traveller;
    stride.segment = 'approach';
    await standAt(lab, roadX(home.z), home.z, side * Math.PI / 2);
    const beside = { x: home.x - side * 1.51, z: home.z - side * 0.24 };
    hero.walkTo = point(beside, 0);
    await lab.until(() => useOffered()?.verb === 'Give aid', 200, 'No touch offer on approach');
    const offer = useOffered()!;
    offer.use();
    await lab.step(18);
    if (journal.rescued) throw Error('First aid completed instantly');
    stride.segment = 'interrupted aid';
    hero.walkTo = point({ x: roadX(home.z), z: home.z }, 0);
    await lab.until(() => gap(hero.pos, home) > 3, 180, 'Could not leave patient');
    await undrawn(() => lab.step(145));
    if (journal.rescued) throw Error('Aid completed after walking away');
    stride.segment = 'return to patient';
    view(home, -side * 3.43, 2.35, 2.9, 0.7, 46);
    hero.walkTo = point(beside, 0);
    let treated = 0;
    for (let f = 0; f < 230; f++) {
      const d = gap(hero.pos, home);
      if (d < 1.72 && useOffered()?.verb === 'Give aid' && !treated) treated = 1;
      if (treated === 1) {
        showUi(false);
        view(home, -side * 1.39, 1.58, 1.77, 0.87, 43);
      }
      await tick(treated === 1 ? { keys: ['e'] } : undefined);
      if (treated) {
        if (treated === 34) await still('Binding the forearm');
        if (treated === 98) await still('The carter thanks the Ranger');
        if (treated++ > 134) break;
      }
    }
    if (!treated || !journal.rescued || useOffered()?.verb === 'Give aid') throw Error('No completed aid');
    lines.push('Interrupted touch aid, returned and helped using E');
    showUi(true);
    stride.segment = 'spoken thanks';
    const talk = useOffered();
    if (talk?.verb !== 'Talk') throw Error('The carter cannot be addressed after aid');
    talk.use();
    const words = () => document.querySelector('#neighbour-choices span')?.textContent;
    const ready = () => document.querySelector<HTMLButtonElement>('#neighbour-work')?.disabled === false;
    for (let i = 0; i < 175 && !ready(); i++) await tick();
    if (!ready() || !words()?.includes('bandage')) throw Error('Missing thanks for the bandage ' + words());
    lines.push(words()!);
    await still('Talking after treatment');
    const report = document.querySelector<HTMLButtonElement>('#neighbour-follow')!;
    if (report.disabled || report.textContent !== 'Grey wolf') throw Error('Cannot tell the carter about the wolf');
    if (capture) for (let i = 0; i < 38; i++) await tick();
    await lab.clickOn(report);
    await tick();
    for (let i = 0; i < 190 && !ready(); i++) await tick();
    if (!ready() || !words()?.includes('listening for it')) throw Error('No reply to the hunt ' + words());
    if (!report.disabled) throw Error('A second report was offered to the same carter');
    lines.push(words()!);
    await still('The carter hears about the wolf');
    if (capture) for (let i = 0; i < 18; i++) await tick();
    await tick({ keys: ['e'] });
    await tick();
    if (G.player.neighbourLook || ready()) throw Error('Still talking after leaving the carter');
    if (capture) for (let i = 0; i < 18; i++) await tick();
    stride.segment = 'ward return';
    stageCamera(null, true);
    await standAt(lab, roadX(second.home.z), second.home.z, Math.PI);
    if (!wolfHere()) throw Error('No second wolf to test at the bridge');
    if (!await untilInRealTime(lab, () => roomReady('castle'), 1800)) throw Error('Ward not ready');
    await standAt(lab, roadX(WAGON_END), WAGON_END, Math.PI);
    await lab.until(() => G.arena.room === 'castle', 180, 'Ward crossing failed');
    empty(1);
    await standAt(lab, GATE.x, BANK + 0.4, 0);
    await lab.until(() => !!wagonTrip()?.returning && TRIAL.on, 180, 'No inbound crossing');
    confirmSite(2);
    await standAt(lab, roadX(trails[2].wolf.home.z), trails[2].wolf.home.z, 0);
    if (!wolfHere()) throw Error('No inbound wolf to test at the arch');
    await throughArch(2);
    offer.use();
    if (hasWagonReward() || wagonTrip()) problems.push('Forest crossing started an escort or issued its reward');
    await interruptGate();
    stride.watch();
    stride.report(lines, problems);
    return { text: lines.join('\n'), moments, problems };
  } finally {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(stride.watch), 1);
    showUi(true);
    stageCamera(null, true);
  }
}
