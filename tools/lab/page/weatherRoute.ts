import { render, stageCamera } from '../../../src/core/renderer';
import { PLACES } from '../../../src/data/castle';
import { byFountain, ROTUNDA } from '../../../src/data/castleGarden';
import { GATE, inFrame } from '../../../src/data/castlePlan';
import { PORTICO, TERRACE } from '../../../src/data/village';
import { CROFT } from '../../../src/data/wagonStops';
import { roadX, WAGON_END } from '../../../src/data/wagon';
import { RUST } from '../../../src/engine';
import { heldHour, holdHour } from '../../../src/game/clock';
import { showUi } from '../../../src/game/trialRise';
import { villageObject } from '../../../src/game/village';
import { wagonTrip } from '../../../src/game/wagon';
import { weather, WeatherState } from '../../../src/game/weatherState';
import { G } from '../../../src/state';
import { standAt } from './decorStand';
import type { Lab, Pictured, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { takePublicRoad } from './publicRoad';
import { Mesh, type Node, Vec3 } from './sceneApi.ts';
import { undrawn } from './unposed';
import { toVillage } from './village';
import { untilInRealTime } from './villageWaits';
import { wagonTrack } from './wagonTrack';

type Stop = 'village' | 'road' | 'croft' | 'castle' | 'cook' | 'garden' | 'mews';

/** Each ward camera checks every shelter, including those out of sight. */
export interface WeatherOptions {
  view: Stop | 'all';
  film: boolean;
  returning: boolean;
  canary: boolean;
}

// Keep the ordinary performance comparison at the fountain. For the
// return check, stand across the western approach without blocking both.
async function frame(lab: Lab, stop: Stop, returning: boolean) {
  const shot = (pos: Vec3, look: Vec3, fov: number) => stageCamera({ pos, look, fov, glide: Infinity }, true);
  if (stop === 'village') {
    if (returning) await standAt(lab, TERRACE.x - 1.34, -6.88, Math.PI);
    else await standAt(lab, TERRACE.x, -5.42, Math.PI);
    shot(new Vec3(-1.5, 6.9, 3.9), new Vec3(-1.5, 0.7, -6.3), 57);
  } else if (stop === 'road') {
    await standAt(lab, roadX(131), 131, Math.PI);
    shot(new Vec3(roadX(135) - 0.9, 1.87, 135), new Vec3(roadX(123), 1.12, 123), 53);
  } else if (stop === 'croft') {
    await standAt(lab, CROFT.x + 6.3, CROFT.z + 0.8, -Math.PI / 2);
    shot(new Vec3(CROFT.x + 9.2, 2.38, CROFT.z - 4.17), new Vec3(CROFT.x + 3.5, 1.66, CROFT.z), 47);
  } else if (stop === 'garden') {
    const [x, z] = byFountain(7.8, 4.4);
    await standAt(lab, x - 1, z - 5.8, 0);
    // The long diagonal is across the screen. Looking straight down
    // the path loses the rose bed or the rotunda behind the hedge.
    shot(new Vec3(x - 7, 10.5, z - 7), new Vec3(x, 1.6, z), 49);
  } else if (stop === 'mews') {
    const [x, z] = inFrame(PLACES.mews, -2.2, 3.6);
    const [cx, cz] = inFrame(PLACES.mews, 1.7, 11.2);
    await standAt(lab, cx, cz, PLACES.mews.turn + Math.PI);
    shot(new Vec3(cx, 3.9, cz), new Vec3(x, 1.18, z), 53);
  } else if (stop === 'castle') {
    await standAt(lab, 4.15, 17.8, 0);
    shot(new Vec3(6.2, 3.85, 10.4), new Vec3(7, 1.17, 20.25), 48);
  } else {
    await standAt(lab, -27, -21.5, Math.PI);
    shot(new Vec3(-26, 3.38, -18.43), new Vec3(-28.8, 1.1, -24.5), 52);
  }
}

function participants(stop: Stop) {
  function follow(name: string, x: number, z: number, post?: number) {
    const root = stop === 'village' ? G.arena.groupOf('village') : G.arena.roomOf('castle').group;
    const found: Node[] = [];
    root.traverse(node => {
      if (node.name === name && (post === undefined || node.userData.post === post)) found.push(node);
    });
    if (found.length !== 1) throw Error('Expected one ' + name + ', found ' + found.length);
    const actor = found[0];
    const last = actor.position.clone();
    const at = () => actor.position.toArray().map(value => value.toFixed(2)).join(',');
    const start = at();
    const distance = () => Math.hypot(actor.position.x - x, actor.position.z - z);
    let jump = 0, worstAt = '';
    return {
      actor, name, distance, start, at,
      sample(measuring = true) {
        const travel = last.distanceTo(actor.position);
        if (measuring && travel > jump) {
          jump = travel;
          worstAt = last.toArray().map(v => v.toFixed(2)).join(',') + ' to ' + at();
        }
        last.copy(actor.position);
      },
      worstAt: () => worstAt,
      worst: () => jump,
    };
  }
  if (stop === 'road' || stop === 'croft') return [];
  if (stop === 'village') {
    const bay = (PORTICO.x[0] + PORTICO.x[1]) / 2;
    return [
      follow('Fountain neighbour west', TERRACE.x - bay, PORTICO.z - 0.15),
      follow('Fountain neighbour east', TERRACE.x + bay, PORTICO.z - 0.15),
    ];
  }
  return [
    follow('castle gateSergeant', GATE.x + 1.25, GATE.z - GATE.deep + 0.8),
    follow('castle guard', GATE.x - 1.25, GATE.z - GATE.deep + 0.92, 2),
    follow('castle cook', ...inFrame(PLACES.stores, -1.36, 1.26)),
    follow('castle gardener', ...byFountain(ROTUNDA.east, 0)),
    follow('castle falconer', ...inFrame(PLACES.mews, -0.4, 1.9)),
  ];
}

function geometry(name: string) {
  const mesh = G.scene.getObjectByName(name);
  if (!mesh?.visible) return 0;
  if (!(mesh instanceof Mesh)) throw Error('Expected a mesh for ' + name);
  return mesh.geometry.drawRange.count / 3;
}

/** Hold this exact pose and camera through both sides. Comparing the dry
 * approach with the peak also counted shadow refreshes, new trees and
 * characters walking into the frame. */
function layerCost() {
  const layers = ['Driving rain and spray', 'Rainwater in hollows'].map(name => {
    const mesh = G.scene.getObjectByName(name);
    if (!mesh?.visible) throw Error('Missing storm layer ' + name);
    return mesh;
  });
  function read(rain: boolean, pools: boolean) {
    layers[0].visible = rain;
    layers[1].visible = pools;
    let draws = 0, triangles = 0;
    for (let i = 0; i < 4; i++) {
      render();
      const stats = RUST.bridge?.stats;
      if (!stats) throw Error('Missing frame counters');
      draws = Math.max(draws, stats.draws);
      triangles = Math.max(triangles, stats.triangles);
    }
    return { draws, triangles };
  }
  try {
    // Turning off a transparent mesh can join two other groups of
    // instances. Read each layer alone, and repeat the control after
    // both, so extra batches are distinct from a change in the scene.
    const before = read(false, false);
    const rain = read(true, false), pools = read(false, true);
    const withRain = read(true, true), after = read(false, false);
    const detail = [before, rain, pools, withRain, after].map(x => x.draws + '/' + x.triangles).join(', ');
    const draws = withRain.draws - after.draws, triangles = withRain.triangles - after.triangles;
    if (draws === 2) return { draws, triangles, detail, direct: draws, submitted: triangles };
    const others = G.scene.children.filter(node => node.visible && !layers.includes(node));
    try {
      for (const node of others) node.visible = false;
      const empty = read(false, false), weatherOnly = read(true, true);
      const alone = [empty, weatherOnly].map(x => x.draws + '/' + x.triangles).join(', ');
      return { draws, triangles, detail: detail + ', isolated off/on ' + alone,
        direct: weatherOnly.draws - empty.draws, submitted: weatherOnly.triangles - empty.triangles };
    } finally {
      for (const node of others) node.visible = true;
    }
  } finally {
    for (const mesh of layers) mesh.visible = true;
  }
}

// The quality ladder sometimes draws shadows every second frame. Use a
// whole pair, like the in-game performance overlay, on both sides.
async function counts(lab: Lab) {
  let draws = 0, triangles = 0;
  lab.drawing = true;
  await lab.step(2, undefined, () => {
    const stats = RUST.bridge?.stats;
    if (stats) {
      draws = Math.max(draws, stats.draws + stats.shadowDraws);
      triangles = Math.max(triangles, stats.triangles);
    }
  });
  const rain = geometry('Driving rain and spray');
  const pools = geometry('Rainwater in hollows');
  const parts = rain && G.scene.getObjectByName('Driving rain and spray')?.userData.weather;
  const { falling, streams, splashes, leaves } = parts || { falling: 0, streams: 0, splashes: 0, leaves: 0 };
  if (falling + streams + splashes + leaves !== rain) throw Error('Unaccounted storm triangles');
  return { draws, triangles, rain, pools, falling, streams, splashes, leaves };
}

function forecast(time: number) {
  // Skip only unfilmed intervals. Integrate wetting and drying in small
  // increments. The game advances the whole approach, flash and return.
  while (weather.time + 0.1 < time) weather.step(0.1, false);
  if (weather.time < time) weather.step(time - weather.time, false);
}

/** Check a full shower and the walk back under a fixed midday sun. */
export async function weatherRoute(lab: Lab, { view, film, returning, canary }: WeatherOptions,
  progress?: (message: string) => Promise<void>): Promise<Report> {
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  type Sender = (jpeg: string) => Promise<void>;
  const send = (window as Window & { __weatherFrame?: Sender }).__weatherFrame;
  const hour = heldHour();
  const saved = { ...weather };
  const drawing = lab.drawing;
  let effects: Awaited<ReturnType<typeof wagonTrack>> | undefined;
  let frames = 0;
  async function passage(stop: Stop) {
    await progress?.('framing ' + stop);
    Object.assign(weather, new WeatherState());
    await frame(lab, stop, returning);
    showUi(false);
    lab.drawing = true;
    await lab.step(6);
    const people = participants(stop);
    const measure = async (stage: string) => {
      await progress?.(stop + ' ' + stage + ' at t=' + weather.time.toFixed(2));
      // Bring in any pipelines requested by the first wet frame before
      // counting. Otherwise the first GPU pair may miss the rain draw.
      moments.push(await lab.screen(stop + ' ' + stage));
      const m = await counts(lab);
      if (!m.draws || !m.triangles) problems.push(stop + ' missing frame stats');
      lines.push(stop + ' ' + stage + ': ' + m.draws + ' draws, ' + m.triangles + ' triangles, ' +
        m.falling + ' drops, ' + m.streams + ' runoff, ' + m.splashes + ' spray, ' + m.leaves + ' leaves, ' +
        m.pools + ' water, wet ' + weather.wet.toFixed(3));
      return m;
    };
    const clear = await measure('clear');
    if (clear.rain || clear.pools) problems.push(stop + ' still wet before rain');
    let flash = 0;
    async function run(seconds: number, record: boolean) {
      // The draw-count probes advance their own frames between runs.
      // Only compare adjacent 30 Hz samples inside a continuous run.
      for (const person of people) person.sample(false);
      // Keep the same 60 Hz input, rig and sound ticks with and without a
      // film. Only send the second of a recorded pair to Bulwark's GPU.
      for (let i = 0; i < seconds * 30; i++) {
        lab.drawing = false;
        await undrawn(() => lab.step(record ? 1 : 2));
        if (record) {
          lab.drawing = true;
          await lab.step(1);
        }
        flash = Math.max(flash, weather.flash);
        for (const person of people) person.sample();
        if (record && send) {
          effects?.frame(frames++);
          await send(canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.94).split(',')[1]);
        }
        if ((i + 1) % 300 === 0) {
          await progress?.(stop + ' t=' + weather.time.toFixed(2) + ', ' + frames + ' frames saved');
        }
      }
    }
    const road = stop === 'road' || stop === 'croft';
    forecast(road ? 163 : 150);
    await run(road ? 7 : 20, film && !returning);
    const peak = await measure('storm');
    if (!weather.shelter || weather.rain < 0.65 || flash < 0.7) problems.push(stop + ' missed storm or lightning');
    if (!peak.falling || !peak.pools) problems.push(stop + ' missing rain or standing water');
    if (stop === 'croft' && !peak.streams) problems.push('Missing runoff on woodland cottage');
    if (peak.rain && peak.pools) {
      const cost = layerCost();
      lines.push(stop + ' storm layers at fixed pose: ' + cost.draws + ' draws, ' + cost.triangles +
        ' triangles, submitted ' + (peak.rain + peak.pools) + ', peak flash ' + flash.toFixed(2));
      lines.push('Draws/triangles, off, rain, pools, both, off: ' + cost.detail);
      if (cost.direct !== 2) problems.push(stop + ' expected two storm draws, got ' + cost.direct);
      // In the west lane each transparent sheet can split one existing
      // batch. Keep the old square and all other control views at two.
      const limit = returning && stop === 'village' ? 4 : 2;
      if (cost.draws < 2 || cost.draws > limit) problems.push(stop + ' scene added ' + cost.draws + ' draws');
      if (cost.triangles !== peak.rain + peak.pools || cost.triangles !== cost.submitted)
        problems.push(stop + ' wrong storm triangle count');
    }
    // Leave time after the initial rush to finish a cut or recall a bird.
    // Keep the initial 20 s deadline for everyone without tools.
    const extra = people.filter(p => p.name === 'castle gardener' || p.name === 'castle falconer');
    const portrait = stop === 'garden' || stop === 'mews';
    for (const p of people) {
      if (p === extra[0]) {
        let waited = 0;
        while (waited < 26 && extra.some(person => person.distance() > 0.3)) {
          await run(1, portrait && film && !returning);
          waited++;
        }
        if (waited) lines.push('Shelter after finishing work: ' + (20 + waited) + ' seconds');
        if (portrait && film && !returning) await run(1, true);
      }
      const old = p.actor.position.x;
      if (canary && p === people[0]) p.actor.position.x += 3;
      const gap = p.distance();
      if (!p.actor.visible || gap > 0.3) problems.push(p.name + ' missed shelter by ' + gap.toFixed(2) + ' m');
      lines.push(p.name + ' ' + p.start + ' to ' + p.at());
      p.actor.position.x = old;
    }
    forecast(road ? 310 : 306);
    if (!road) await run(stop === 'village' ? 26 : 21, film && returning);
    const drying = await measure('after rain');
    if (weather.shelter || weather.rain || drying.falling || drying.streams || drying.splashes || !drying.pools) {
      problems.push(stop + ' wrong drying phase');
    }
    for (const p of people) {
      lines.push(p.name + ' returned to ' + p.at() + ', max step ' + p.worst().toFixed(3) + ' m');
      if (p.distance() < 1.2 || !p.actor.visible) problems.push(p.name + ' still under cover');
      // A villager stranded on the stairs has also left the portico.
      // Both must clear the visitor and finish the bend onto the square.
      if (stop === 'village' && p.actor.position.z < -4.95) problems.push(p.name + ' stuck before the square');
      if (p.worst() > (stop === 'village' ? 0.106 : 0.45))
        problems.push(p.name + ' jumped between frames from ' + p.worstAt());
    }
    // The wetting clock decays over 54 seconds. Wait for all traces to
    // evaporate before the next forecast's first drops at about 673 s.
    forecast(662);
    const dry = await counts(lab);
    lines.push(stop + ' fully dry: ' + dry.rain + ' airborne, ' + dry.pools + ' water');
    if (weather.wet || weather.rain || dry.rain || dry.pools) problems.push(stop + ' did not fully dry');
    stageCamera(null, true);
    showUi(true);
    Object.assign(weather, new WeatherState());
  }
  try {
    holdHour(12);
    await progress?.('entering village');
    await toVillage(lab);
    await progress?.('village boot complete');
    await lab.reduceMotion(false);
    if (film) effects = await wagonTrack(true);
    if (view === 'all' || view === 'village') await passage('village');
    if (view !== 'village') {
      await progress?.('entering public road through arch');
      const gate = villageObject('castleArch')!;
      await standAt(lab, ...gate.stand, Math.PI / 2);
      await takePublicRoad(lab);
      await progress?.('public road ready');
      if (view === 'all' || view === 'road') await passage('road');
      if (view === 'all' || view === 'croft') await passage('croft');
      if (view !== 'road' && view !== 'croft') {
        await progress?.('entering ward');
        // Arrive at the actual seam. A door request while the hero is
        // still walking out of the village can cancel itself on motion.
        await standAt(lab, roadX(WAGON_END), WAGON_END, Math.PI);
        if (!await untilInRealTime(lab, () => G.arena.room === 'castle', 3000)) {
          throw Error('Ward never opened from ' + G.arena.room + ' at ' + G.player.pos.z +
            ' during ' + wagonTrip()?.phase);
        }
        await passage(view === 'all' ? 'castle' : view);
      }
    }
    await effects?.finish(frames);
    return { text: lines.join('\n'), moments, problems };
  } finally {
    effects?.stop();
    stageCamera(null, true);
    showUi(true);
    holdHour(hour);
    Object.assign(weather, saved);
    lab.drawing = drawing;
    await lab.reduceMotion(true);
  }
}
