// `lab castle`: the castle's room (data/houses/castle.ts, a demonstration of Bulwark's virtual geometry), its 25,000
// stones made in code and drawn as clusters (engine/clustered.ts): its room built (the stones made in workers, timed by
// the browser's clock, and what the page's thread spent handing them to the engine), the hero walked from where he
// arrives through the gate into the courtyard and at the wall beside it (held back), then the GPU time and the page's
// render at its views with the free camera, each beside the same view with the stones hidden, and a picture of each.
// The views are timed in turns, with and without the stones, so a load on the shared GPU falls on both. The stones
// count as drawn where every kind's clusters were cut that frame and the frame has more draws than without them; the
// canary leaves them out of the "with" frames, and every view must then fail. The walk into the keep's hall by its
// door, every frame drawn, must have no frame drop out (the canary draws one of them black), nor what's over the hall
// be left out with the camera under its ceiling (from above it is), nor the camera taken round him in its doorway go
// dark. The hall's sky, baked into the light cache, must light it less than the open sky's plain fill, its shade's
// red be over its blue as the sunlit floor's light sent on warms it, and the sun light most of its shade; the canary
// bakes it without its boxes, the hall then lit as in the open, and all three must fail.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { render, faceCamera, settleCamera } from '../../../src/core/renderer';
import { putAway } from '../../../src/perf/consent';
import * as quality from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { RUST } from '../../../src/engine';
import { clusteredState } from '../../../src/engine/clustered';
import { ARRIVE, CASTLE } from '../../../src/data/houses/castle';
import { castleBuilt } from '../../../src/world/castleRoom';
import { BOULDER_UP, KINDS, PLINTH_OUT, castleLayout } from '../../../src/world/castleLayout';
import { G } from '../../../src/state';
import { medianOf, timedRenders } from './gpuTurns';
import { endFlight, flewFrom, flyTo, takeFlight, whereFlown, type Flown } from './perfFly';
import { stand, viewAs } from './houses';
import { goInto } from './decorStand';
import { faultsSoFar } from '../../../src/engine/said';
import { HALL, HALL_HALF } from '../../../src/world/castleKeep';
import { BAY } from '../../../src/world/castleVault';
import { drawFrame, lightOf, type Canvas } from './light';
import { TUNE } from '../../../src/engine/globals';
import type { Room } from '../../../src/world/rooms';
import type { DirectionalLight } from '../../../src/engine/api/index.ts';

export interface CastleCommand {
  frames: number;
  rounds: number;
  level?: string;
  canary: boolean;
  tune: Record<string, number[]>;
}

/** the frames let pass at a view before it's timed (the cut's second pass reads the frame before's depth) */
const SETTLE = 20;
/** the longest waited for every kind's clusters to reach the engine after the room opened (ms, the browser's) */
const READY_MS = 60_000;
/** the most frames a walk takes */
const MOST_FRAMES = 900;

interface View { name: string; flown: Flown }

/** A view from `from` looking at `to` (the camera looks down -z at no turn). */
function looking(from: [number, number, number], to: [number, number, number]): Flown {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  return { pos: new Vec3(...from), yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

function views(): View[] {
  const { half, thick } = CASTLE.wall;
  const face = -half - thick / 2, top = CASTLE.tower.high;
  // (the first boulder laid: its heap's middle, near enough)
  const heap = castleLayout().stones.find((stone) => KINDS[stone.kind].boulder)!;
  return [
    { name: 'before the gate', flown: looking([0, 1.7, ARRIVE.z + 6], [0, 6, face]) },
    { name: 'a wall\'s stones from 1.5 m', flown: looking([8, 1.6, face - 1.5], [8, 1.6, face]) },
    { name: 'the courtyard and the keep', flown: looking([-14, 1.7, -half + 8], [0, 12, 0]) },
    { name: 'a tower\'s battlements', flown: looking([-half + 8, top + 3, -half - 8], [-half, top + 0.5, -half]) },
    { name: 'a heap of boulders', flown: looking([heap.x + 5, 2.2, heap.z + 5], [heap.x, 0.3, heap.z]) },
    { name: 'panorama from 60 m up', flown: looking([-70, 60, -110], [0, 8, 0]) },
    { name: 'overhead, 180 m up', flown: { pos: new Vec3(0, 180, 0.1), yaw: 0, pitch: -1.5703 } },
    { name: 'the keep\'s hall from its door', flown: looking([1.5, 1.7, -HALL_HALF + 0.5], [-3, 2.4, HALL_HALF]) },
    { name: 'the hall toward its door', flown: looking([3, 1.7, HALL_HALF - 1.5], [-0.5, 1.6, -HALL_HALF]) },
    { name: 'the vault from beside a column', flown: looking([BAY - 0.9, 1.7, -BAY - 1.2], [BAY + 2.5, 7, BAY]) },
    { name: 'a column', flown: looking([-BAY + 2.4, 1.7, -BAY - 2], [-BAY, 2.6, -BAY]) },
  ];
}

/** The share of the castle's triangles at the finest on faces that can be seen (%): a wall stone's facing out of
 *  the wall (its own +z), and the rest's (a battlement's and a boulder's) above the ground's line. */
function facingOut(): string {
  let seen = 0, all = 0;
  for (const mesh of castleBuilt.meshes) {
    const index = mesh.geometry.index!.array, normal = mesh.geometry.getAttribute('normal')!;
    const position = mesh.geometry.getAttribute('position')!;
    const kind = mesh.name.match(/stones (\d+)/);
    const box = kind && KINDS[Number(kind[1])];
    let here = 0;
    for (let t = 0; t < index.length; t += 3) {
      const nz = normal.getZ(index[t]) + normal.getZ(index[t + 1]) + normal.getZ(index[t + 2]);
      const y = position.getY(index[t]);
      // (a boulder sunk by 18% of its height, a battlement standing on its bottom)
      if (box && box.open ? nz > 1.5 : y > -box!.size[1] * (box!.boulder ? BOULDER_UP : 0.49)) here++;
    }
    seen += here * mesh.count;
    all += index.length / 3 * mesh.count;
  }
  return (seen / all * 100).toFixed(0);
}

/** W held from (x, z) facing the castle, till he's past `until` along z or stopped: where he got along z. */
async function walk(lab: Lab, x: number, z: number, until: number): Promise<number> {
  await stand(lab, [x, z], 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  let still = 0, last = G.player.pos.z;
  for (let frame = 0; frame < MOST_FRAMES && G.player.pos.z < until; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    faceCamera(0);
    still = Math.abs(G.player.pos.z - last) < 0.002 ? still + 1 : 0;
    last = G.player.pos.z;
    if (still > 60) break;
  }
  return G.player.pos.z;
}

export async function castle(lab: Lab, command: CastleCommand): Promise<Report> {
  for (const [path, values] of Object.entries(command.tune)) window.__tune?.(path, values);
  if (command.level) quality.useQuality(command.level as QualityLevel);
  if (!RUST.bridge?.handle) throw new Error('lab: castle: the engine has not started');
  const opened = window.__labClock.realNow();
  await goInto(lab, 'castle');
  const builtMs = window.__labClock.realNow() - opened;
  const ours = (): ReturnType<typeof clusteredState> => clusteredState().filter((s) => s.name.startsWith('castle'));
  const drawing = lab.drawing;
  lab.drawing = true;
  const readyFrom = window.__labClock.realNow();
  while (ours().some((s) => !s.clusters && !s.failed) && window.__labClock.realNow() - readyFrom < READY_MS) {
    render();
    await window.__labClock.realFrame();
  }
  lab.drawing = drawing;
  const stones = ours();
  const failed = stones.filter((s) => s.failed || !s.clusters);
  if (!stones.length || failed.length) {
    throw new Error(`lab: castle: its stones never reached the engine: ${failed.map((s) => s.failed).join('; ')}`);
  }
  const finest = stones.reduce((sum, s) => sum + s.levels[0].triangles, 0);
  const handed = stones.reduce((sum, s) => sum + s.handedMs, 0);
  const lines = [
    `the castle's room, ${quality.qualityLevel()}, ${innerWidth * devicePixelRatio}x${innerHeight * devicePixelRatio} `
      + 'drawn',
    `  ${castleBuilt.stones} stones of ${castleBuilt.kinds} kinds (${finest.toLocaleString('en')} triangles made, `
      + `${stones.reduce((sum, s) => sum + s.clusters, 0)} clusters): `
      + `${(castleBuilt.triangles / 1e9).toFixed(3)} billion triangles at the finest, each kept as the surface `
      + 'needs it '
      + `within 0.1 mm (of ${(castleBuilt.dense / 1e9).toFixed(2)} billion made), ${facingOut()}% of them on faces `
      + 'that can be seen (facing out of the wall, or a boulder\'s above the ground)',
    `  a kind's triangles by level: ${stones.slice(0, 3).map((s) => s.levels.map((l) => l.triangles).join('/'))
      .join('; ')} ...`,
    `  built in ${builtMs.toFixed(0)} ms (the stones made in workers, the browser's clock), the room's own part on `
      + `the page ${castleBuilt.madeMs.toFixed(0)} ms from the stones' asking; handed to the engine in `
      + `${handed.toFixed(0)} ms on the page's thread`,
  ];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  // --- the walks: through the gate into the courtyard, and at the wall beside it ---
  await viewAs(lab, 'third');
  const { half, thick } = CASTLE.wall;
  const inside = -half + thick / 2 + 3;
  const gate = await walk(lab, 0, ARRIVE.z, inside);
  lines.push(`  W held from where he arrives at the gate: to z ${gate.toFixed(2)} (the courtyard from ${inside})`);
  if (gate < inside) problems.push(`the walk through the gate stopped at z ${gate.toFixed(2)}, short of the courtyard`);
  const face = -half - thick / 2 - PLINTH_OUT;
  const wall = await walk(lab, 12, ARRIVE.z, inside);
  lines.push(`  W held at the wall 12 m right of the gate: stopped at z ${wall.toFixed(2)} (its face at ${face})`);
  if (wall > face) problems.push(`walked into the wall: to z ${wall.toFixed(2)}, past its face at ${face}`);
  // (into the keep's hall by its door, and at its wall beside the door)
  const hall = -HALL_HALF + 2;
  const door = await walk(lab, 0, -CASTLE.keep.half - 8, hall);
  lines.push(`  W held from before the keep's door: to z ${door.toFixed(2)} (the hall from ${hall})`);
  if (door < hall) problems.push(`the walk into the keep's hall stopped at z ${door.toFixed(2)}`);
  await walkedIn(lab, lines, problems, moments, command.canary);
  const keepFace = -CASTLE.keep.half - PLINTH_OUT - 0.05;
  const beside = await walk(lab, 5, -CASTLE.keep.half - 8, hall);
  lines.push(`  W held at the keep 5 m right of its door: stopped at z ${beside.toFixed(2)} (its face at ${keepFace})`);
  if (beside > keepFace) problems.push(`walked into the keep: to z ${beside.toFixed(2)}, past its face`);
  await sky(lab, lines, problems, moments, command.canary);
  lines.push(`  GPU ms by the engine's timestamps, the median of ${command.rounds} turns of ${command.frames} frames `
    + 'each way: with the stones | without | their cost; the frame\'s draws; the page\'s render with | without');
  const show = (shown: boolean): void => { for (const mesh of castleBuilt.meshes) mesh.visible = shown; };
  lab.drawing = true;
  takeFlight();
  const realNow = (): number => window.__labClock.realNow();
  const frameAt = async (view: View, shown: boolean) => {
    show(shown);
    flyTo(view.flown);
    await lab.step(SETTLE);
    if (!flewFrom(view.flown)) throw new Error(`lab: castle: the free camera never flew to ${view.name}`);
    const cpu: number[] = [];
    const times = await timedRenders(() => {
      const began = realNow();
      render();
      cpu.push(realNow() - began);
    }, command.frames);
    return { times, draws: RUST.bridge!.stats.draws, cpu, cut: ours().filter((s) => s.drawn).length };
  };
  try {
    for (const view of views()) await frameAt(view, true);
    for (const view of views()) {
      const withIt: number[] = [], without: number[] = [], cpuWith: number[] = [], cpuWithout: number[] = [];
      let drawsWith = 0, drawsWithout = 0, cut = 0;
      for (let round = 0; round < command.rounds; round++) {
        const off = await frameAt(view, false);
        const on = await frameAt(view, !command.canary);
        without.push(medianOf(off.times));
        withIt.push(medianOf(on.times));
        cpuWith.push(medianOf(on.cpu));
        cpuWithout.push(medianOf(off.cpu));
        drawsWith = on.draws;
        drawsWithout = off.draws;
        cut = on.cut;
      }
      putAway();
      moments.push(await lab.screen(`castle: ${view.name}`));
      const [a, b] = [medianOf(withIt), medianOf(without)];
      lines.push(`  ${view.name} (${whereFlown(view.flown)}): ${a.toFixed(2)} | ${b.toFixed(2)} | `
        + `${(a - b).toFixed(2)} `
        + `ms; ${drawsWith} draws (${drawsWithout} without); the page's render ${medianOf(cpuWith).toFixed(2)} | `
        + `${medianOf(cpuWithout).toFixed(2)} ms`);
      if (cut !== stones.length || drawsWith <= drawsWithout) {
        problems.push(`${view.name}: the stones not drawn (${cut} of ${stones.length} kinds cut)`);
      }
    }
  } finally {
    show(true);
    endFlight();
    lab.drawing = drawing;
  }
  const faults = faultsSoFar();
  if (faults.length) problems.push(`the engine said: ${faults.slice(0, 8).join(' | ')}`);
  return { text: lines.join('\n'), problems, moments };
}

/** a frame of the walk into the hall may be no darker than this share of the frames round it */
const DIP_LEAST = 0.6;

/** The walk into the hall by its door, every frame drawn: its darkest frame against the frames a few either side
 *  of it, which must not drop out (play: "flicker or black" entering the keep). */
async function walkedIn(lab: Lab, lines: string[], problems: string[], moments: Pictured[],
  canary: boolean): Promise<void> {
  await stand(lab, [0, -CASTLE.keep.half - 6], 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  const lights: number[] = [], where: number[] = [];
  const hall = -HALL_HALF + 4;
  // (what's over the hall, left out from above alone: from play, its vault "briefly disappears" from the doorway)
  const over = (G.arena.roomOf('castle') as Room).group.getObjectByName('castle over the hall');
  let cutLow = 0, cutFirst = '';
  for (let frame = 0; frame < MOST_FRAMES && G.player.pos.z < hall; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    faceCamera(0);
    // (the canary: one frame of them drawn black)
    const exposure = TUNE.exposure;
    if (canary && frame === 40) TUNE.exposure = 0;
    lights.push(lightOf(drawFrame(lab)).mean);
    TUNE.exposure = exposure;
    where.push(G.player.pos.z);
    if (over && !over.visible && G.camera.position.y < HALL.high) {
      if (!cutLow++) cutFirst = `he at z ${G.player.pos.z.toFixed(2)}, the camera at ${G.camera.position.z.toFixed(2)}`;
    }
  }
  lines.push(`  what's over the hall left out with the camera under its ceiling: ${cutLow} frames of ${lights.length}`
    + (cutLow ? ` (first ${cutFirst})` : ''));
  if (!over) problems.push('the castle has nothing over its hall named as such');
  if (cutLow) problems.push(`the hall's vault left out ${cutLow} frames with the camera under it, ${cutFirst}`);
  // (and from above, his view top-down in the hall, left out: the hall seen into)
  await viewAs(lab, 'top');
  await stand(lab, [0, 0], 0);
  const fromAbove = !over?.visible;
  moments.push(await lab.screen('castle: the hall from above'));
  await viewAs(lab, 'third');
  lines.push(`  from above with him in the hall, what's over it ${fromAbove ? 'left out' : 'still drawn'}`);
  if (!fromAbove) problems.push('from above with him in the hall, its vault and the keep over it still drawn');
  let worst = 1, at = -1;
  for (let i = 0; i < lights.length; i++) {
    const round = [...lights.slice(Math.max(0, i - 4), i), ...lights.slice(i + 1, i + 5)];
    if (!round.length) continue;
    const share = lights[i] / Math.max(1e-6, medianOf(round));
    if (share < worst) { worst = share; at = i; }
  }
  const z = at >= 0 ? where[at].toFixed(2) : '-';
  lines.push(`  the walk in by the door, ${lights.length} frames: its darkest ${(worst * 100).toFixed(0)}% of `
    + `the frames round it (at z ${z}; ${DIP_LEAST * 100}% at least), its light from ${lights[0]?.toFixed(3)} `
    + `to ${lights[lights.length - 1]?.toFixed(3)}`);
  if (worst < DIP_LEAST) problems.push(`a frame of the walk into the hall dropped to ${(worst * 100).toFixed(0)}%`);
  // (the camera taken round him where he stands in the doorway and just inside it: it must not end in a wall)
  for (const z of [-CASTLE.keep.half + 1, -HALL_HALF + 0.5]) {
    await stand(lab, [0, z], 0);
    const round: number[] = [];
    let darkest = Infinity, darkAt = 0;
    for (let turn = 0; turn < 360; turn += 15) {
      faceCamera(turn * Math.PI / 180);
      await lab.step(3);
      const light = lightOf(drawFrame(lab)).mean;
      round.push(light);
      if (light < darkest) { darkest = light; darkAt = turn; }
    }
    const typical = medianOf(round);
    lines.push(`  the camera round him at z ${z.toFixed(1)}: its darkest ${(darkest / typical * 100).toFixed(0)}% `
      + `of the median (turned ${darkAt}°)`);
    if (darkest < typical * DIP_LEAST) {
      problems.push(`the camera round him at z ${z.toFixed(1)} went dark turned ${darkAt}°`);
      faceCamera(darkAt * Math.PI / 180);
      await lab.step(3);
      moments.push(await lab.screen(`castle: the camera dark at z ${z.toFixed(1)}, turned ${darkAt}`));
    }
  }
}

/** The darkest quarter of a frame's pixels (by their light), their mean red, green and blue as drawn. */
function shadeOf(frame: Canvas): [number, number, number] {
  const pixels: [number, number, number, number][] = [];
  for (let at = 0; at < frame.width * frame.height * 4; at += 16) {
    const [r, g, b] = [frame.pixels[at], frame.pixels[at + 1], frame.pixels[at + 2]];
    pixels.push([0.2126 * r + 0.7152 * g + 0.0722 * b, r, g, b]);
  }
  pixels.sort((a, b) => a[0] - b[0]);
  const quarter = pixels.slice(0, Math.max(1, pixels.length >> 2));
  const mean = [1, 2, 3].map((k) => quarter.reduce((sum, p) => sum + p[k], 0) / quarter.length);
  return [mean[0], mean[1], mean[2]];
}

/** the least the hall's shade's red may be over its blue: the references' is 1.55, and every stone mirroring the
 *  open sky, though under the keep's roof, had it at 1.09, a quarter of the shade the sky's blue */
const SHADE_WARM = 1.3;

/** the least the hall's shade may be by the sun's light sent on, over by the sky's alone (the eye held open alike):
 *  its sun pools light most of the hall, as the references' warm shade has it; under the open sky it's about even */
const SPILL_LEAST = 2;

/** the most the hall's light by its sky's bake may be of what the sky's plain fill lit it to: its roof keeps most
 *  of the sky off (it lights it to about 47%; the canary, the hall as in the open, to 83%) */
const HALL_MOST = 0.7;

/** The castle's sky as the light cache bakes it (engine/skylight.ts): its cells and how long the page took, that it
 *  isn't baked again frame by frame, the hall's GPU ms by it and by the sky's plain fill, and the hall pictured
 *  without it. The canary leaves its boxes out: the hall's sky then the open sky's, which the bake must tell. */
async function sky(lab: Lab, lines: string[], problems: string[], moments: Pictured[], canary: boolean): Promise<void> {
  const bridge = RUST.bridge!;
  const room = G.arena.roomOf('castle') as Room;
  const kept = room.skylight;
  if (canary && kept) room.skylight = { ...kept, boxes: kept.boxes.subarray(0, 0) };
  const view = { name: 'the hall', flown: looking([0, 1.7, -HALL_HALF + 1], [0, 1.2, HALL_HALF]) };
  const drawing = lab.drawing;
  lab.drawing = true;
  takeFlight();
  try {
    flyTo(view.flown);
    await lab.step(SETTLE);
    const baked = bridge.lightCacheNow();
    const times = await timedRenders(() => render(), 12);
    const after = bridge.lightCacheNow();
    lines.push(`  the sky baked into the light cache: ${baked.cells.toLocaleString('en')} cells of `
      + `${(baked.cell * 100).toFixed(0)} cm in ${baked.ms.toFixed(1)} ms on the page (${baked.bakes} bakes so far, `
      + `${after.bakes - baked.bakes} over 12 frames more)`);
    if (!baked.cells) problems.push('the castle\'s sky was never baked');
    if (after.bakes !== baked.bakes) problems.push('the castle\'s sky was baked again frame by frame');
    moments.push(await lab.screen('castle: the hall, its sky baked'));
    // (its shade's colour, the darkest quarter of the frame: the sunlit floor's light sent on warms it)
    const shade = shadeOf(drawFrame(lab)), warm = shade[0] / Math.max(shade[2], 1e-6);
    lines.push(`  the hall's shade: ${shade.map((c) => c.toFixed(3)).join(', ')}, red over blue ${warm.toFixed(2)} `
      + `(${SHADE_WARM} at least)`);
    if (!(warm >= SHADE_WARM)) problems.push(`the hall's shade cold: red over blue ${warm.toFixed(2)}`);
    // (its light as it is, the eye not opened in the dark, against the fill's)
    room.skylight = { ...room.skylight!, eye: { most: 1, goal: 0 } };
    await lab.step(2);
    const lit = lightOf(drawFrame(lab)).mean;
    moments.push(await lab.screen('castle: the hall, its sky baked, the eye not opened'));
    // (the sun's light sent on: the shade with the sun and with it put out, baked again, the eye held 8 times open)
    room.skylight = { ...room.skylight!, eye: { most: 8, goal: 1 } };
    const sun = room.group.children.find((child) => child.name === 'castle sun') as DirectionalLight;
    const lum = ([r, g, b]: number[]): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    await lab.step(SETTLE);
    const sunlit = lum(shadeOf(drawFrame(lab)));
    const strength = sun.intensity;
    sun.intensity = 0;
    await lab.step(SETTLE);
    const sunless = lum(shadeOf(drawFrame(lab)));
    sun.intensity = strength;
    lines.push(`  the hall's shade by the sunlit floor's light sent on: ${sunlit.toFixed(3)} with the sun, `
      + `${sunless.toFixed(3)} without (the eye 8 times open; ${SPILL_LEAST} times at least)`);
    if (!(sunlit >= sunless * SPILL_LEAST)) problems.push(`the hall's shade lit little by its sun pools`);
    room.skylight = undefined;
    await lab.step(SETTLE);
    const plain = await timedRenders(() => render(), 12);
    const filled = lightOf(drawFrame(lab)).mean;
    moments.push(await lab.screen('castle: the hall, the sky\'s plain fill'));
    const share = `${(lit / filled * 100).toFixed(0)}%`;
    lines.push(`  the hall: ${medianOf(times).toFixed(2)} ms GPU by the sky's bake, ${medianOf(plain).toFixed(2)} `
      + `by its plain fill; its light ${share} of the fill's (${HALL_MOST * 100}% at most)`);
    if (!(lit < filled * HALL_MOST)) problems.push(`the hall lit by its sky's bake as by the open sky: ${share}`);
  } finally {
    room.skylight = kept;
    endFlight();
    lab.drawing = drawing;
  }
}
