// Replay each handover on its real rig and compare the cargo to the handholds,
// the sliding pallets and the stationary racks. Include both directions.
import { type InstancedMesh, Mat4, Node, Raycaster, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import type { Obstacle } from '../../src/types';
import { larderRun } from '../../src/world/castle/cellarDelivery';
import { kitchenLift } from '../../src/world/castle/cellarDeliveryLift';
import { BINS, carryInside, putAway, RAIL } from '../../src/world/castle/cellarDeliveryPath';
import { LIFT, SERVE } from '../../src/world/castle/cellarDeliveryService';
import { COOK, dayBook, DISPATCH, GOODS, ISSUE, TRANSFER, type Goods } from '../../src/world/castle/dayBook';
import type { Body } from '../../src/world/castle/folk';
import { castleMats } from '../../src/world/castle/mats';
import type { Portage, Porters } from '../../src/world/castle/porter';
import { setRelief } from '../../src/world/ground';
import { drawerCords, palletBearings, pantryBearings, parcelSeat } from './cellarDeliveryBearings';
import { shiftCheck } from './indoorShift';
import { bearingFrame } from './sampling';
import { shutterCheck } from './shutters';
import { transitions } from './transitions';

async function open<T>(build: Generator<void | PromiseLike<unknown>, T, undefined>) {
  let step = build.next();
  while (!step.done) {
    await step.value;
    step = build.next();
  }
  return step.value;
}

/** Check the knee, toe and elbow against the joining edges, including
 * furniture belonging to the adjoining room builders. */
function furnitureClearance(crew: Node[], kitchen: boolean) {
  // West, east, bottom, top, north, south, in the room frame.
  const boxes = kitchen ? [
    [-16, -15.09, 0, 2.2, 2.95, 4.23], [-11.08, -10.19, 0, 2.2, 2.95, 4.23],
    [-15.87, -15.29, 0, 0.64, 2.13, 2.71], [-12.5, -9.9, 0, 0.92, 5.675, 6.725],
    [-16, -14.93, 0, 2, 4.95, 7.05], [-16, -8, 0, 2, 1.7, 2],
  ] : [
    [-16, -15.33, 0, 0.86, -2.55, 1.05], [-15, -12.8, 0, 1.8, 2.1, 2.6],
    [-12.25, -10.35, 0, 0.84, -0.05, 0.75], [-15.05, -9.05, 0, 1.8, -4.1, -3.62],
    [-15.28, -13.29, 0.512, 0.628, -3.37, -2.83], [-14.31, -13.29, 0.512, 0.628, -2.83, -2.17],
    ...GOODS.flatMap(load => {
      const { x } = BINS[load];
      const z = BINS[load].z + (load === 'chest' ? 0 : 0.087);
      const w = load === 'chest' ? 0.54 : 0.335, d = load === 'chest' ? 0.27 : 0.235;
      return [
        [x - w, x + w, 0.219, RAIL.high, z - d, z + d],
        [x - w + 0.036, x + w - 0.036, 0, 0.219, z - d + 0.142, z + d - 0.029],
      ];
    }),
  ];
  const at = new Vec3();
  let gap = Infinity, where = '';
  function read(bone: Node, name: string, radius: number, forward = 0) {
    bone.localToWorld(at.set(0, 0, forward));
    for (const [i, box] of boxes.entries()) {
      const [x0, x1, y0, y1, z0, z1] = box;
      const near = Math.hypot(Math.max(0, x0 - at.x, at.x - x1), Math.max(0, y0 - at.y, at.y - y1),
        Math.max(0, z0 - at.z, at.z - z1)) - radius;
      if (near < gap) {
        gap = near;
        where = name + ' at ' + G.time.toFixed(2) + ' box ' + i;
      }
    }
  }
  return {
    sample() {
      for (const member of crew) {
        const { j } = member.userData.motionRig as Body;
        for (const foot of [j.ankleL, j.ankleR]) read(foot, 'toe', 0.054, 0.174);
        for (const knee of [j.kneeL, j.kneeR]) read(knee, 'knee', 0.085);
        for (const arm of [j.elbowL, j.elbowR]) read(arm, 'elbow', 0.067);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Furniture ' + gap.toFixed(3) + ' m ' + where);
      if (!(gap > 0)) faults.push('Furniture strike ' + where);
    },
  };
}

function observe(team: Porters, stops: Obstacle[], hz: number, kitchen = false) {
  const furniture = furnitureClearance(team.crew, kitchen);
  const previous = new Vec3();
  const tracks = team.crew.map(transitions);
  let grip = 0, gap = 0, wrist = 0, curl = 1, held = 0, speed = 0, clear = Infinity;
  let last = '', detached = false, worst = '', clearance = '';
  const faults = new Set<string>();
  function sample(job: Portage, deck: Vec3, visible = true) {
    stride();
    const item = team.cargo[job.load];
    if (visible !== item.visible) faults.add(job.load + ' visibility');
    for (const man of team.crew) {
      const { x, z } = man.position;
      for (const prop of stops) {
        if (prop.moves) continue;
        const near = Math.hypot(x - prop.x, z - prop.z) - prop.r;
        if (near < clear) {
          clear = near;
          clearance = job.load + '@' + G.time.toFixed(2);
        }
      }
    }
    if (!visible) {
      last = '';
      return;
    }
    if (last === job.load) speed = Math.max(speed, previous.distanceTo(item.position) * hz);
    previous.copy(item.position);
    last = job.load;
    if (job.lift === 0) {
      const dist = deck.distanceTo(item.position);
      if (dist > gap) {
        gap = dist;
        worst = job.load + '@' + G.time.toFixed(2);
      }
    } else if (job.grip < 1) faults.add(job.load + ' released in air');
    if (job.grip < 1) return;
    const hands = team.contacts();
    held++;
    if (hands.length !== (job.load === 'chest' ? 4 : 2)) faults.add('missing ' + job.load + ' hand');
    for (const hand of hands) {
      grip = Math.max(grip, Math.hypot(hand.off, hand.along));
      wrist = Math.max(wrist, hand.wrist * 180 / Math.PI);
      curl = Math.min(curl, hand.curl);
    }
    if (!detached) {
      const y = item.position.y;
      item.position.y += 0.07;
      detached = team.contacts().some(h => Math.hypot(h.off, h.along) > 0.06);
      item.position.y = y;
    }
  }
  function report(label: string, seconds: number, measurements: string[], failures: string[]) {
    measurements.push(label + ' ' + held + ' held, grip ' + grip.toFixed(4) + ' m, wrist ' + wrist.toFixed(1)
      + '°, curl ' + curl.toFixed(2) + ', speed ' + speed.toFixed(2) + ' m/s, support ' + gap.toFixed(4)
      + ' m' + (worst ? ' ' + worst : '') + ', clearance ' + clear.toFixed(3) + ' m ' + clearance);
    if (!detached || held < seconds * hz) faults.add('incomplete');
    if (!(grip < 0.003 && wrist < 45 && curl > 0.55)) faults.add('grip');
    if (!(speed < 1.6 && gap < 0.001 && clear > 0.225)) faults.add('path');
    for (const issue of faults) failures.push(label + ' ' + issue);
    furniture.report(measurements, failures);
    for (const track of tracks) track.report(measurements, failures, hz);
  }
  function stride() {
    furniture.sample();
    for (const track of tracks) track.sample(G.time);
  }
  function reset() {
    last = '';
    for (const [i, man] of team.crew.entries()) {
      man.visible = false;
      tracks[i].sample(0);
      man.visible = true;
    }
  }
  return { sample, report, reset, stride };
}

/** Read the actual counter positions. A brass bead on the right of the
 * 85 mm gap is a spent measure, including when both rows are in use. */
function tally(station: Node, load: Goods) {
  const beads = station.getObjectByName('larder tally ' + load) as InstancedMesh;
  const matrix = new Mat4(), point = new Vec3();
  let count = 0;
  for (let i = 0; i < beads.count; i++) {
    beads.getMatrixAt(i, matrix);
    if (point.setFromMatrixPosition(matrix).x < -0.16 + i % 16 * 0.021) count++;
  }
  return count;
}

/** Read both the actual packages and their stoppers/ties. Shoot through the
 * four corners of the opening to catch a short or wrongly anchored blind. */
function reserveCheck(station: Node) {
  const ray = new Raycaster(), at = new Vec3(), matrix = new Mat4();
  const front = new Vec3(0, 0, 1), down = new Vec3(0, -1, 0);
  const seen = new Set<string>(), failures = new Set<string>();
  let cover = 0, clearance = 0, supported = 0, gap = 0, uncovered = false, floated = false;
  function check(load: Goods) {
    const body = station.getObjectByName('reserve ' + load + ' 0') as InstancedMesh;
    const cap = station.getObjectByName('reserve ' + load + ' 1') as InstancedMesh;
    const cloth = station.getObjectByName('reserve blind ' + load)!;
    const x = load === 'chest' ? 0.424 : 0.219;
    function covered() {
      cloth.updateWorldMatrix(true, false);
      for (const dx of [-x, x]) for (const y of [0.28, 0.476]) {
        cloth.parent!.localToWorld(at.set(dx, y, 0.35));
        ray.set(at, front);
        if (!cloth.visible || !ray.intersectObject(cloth).length) return false;
      }
      return true;
    }
    const vertices = body.geometry.attributes.position;
    let bottom = Infinity;
    for (let v = 0; v < vertices.count; v++) bottom = Math.min(bottom, vertices.getY(v));
    function miss(i: number) {
      body.getMatrixAt(i, matrix);
      body.localToWorld(at.set(0, bottom, 0).applyMatrix4(matrix));
      const seat = at.y;
      at.y += 0.012;
      ray.set(at, down);
      const hit = ray.intersectObject(station).find(point => point.object !== body && point.object !== cap);
      return Math.abs((hit?.point.y ?? Infinity) - seat);
    }
    return (u: number, count: number, out: boolean) => {
      if ([body, cap].some(piece => piece.count !== count || piece.visible !== (count > 0)
        || count > piece.instanceMatrix.count)) failures.add('Inventory ' + load);
      const near = Math.abs(u - TRANSFER.rack);
      if (near < 0.1) {
        if (!covered()) failures.add('Uncovered ' + load);
        cover++;
        if (!uncovered) {
          const height = cloth.scale.y;
          cloth.scale.y = 0.6;
          uncovered = !covered();
          cloth.scale.y = height;
          cloth.updateWorldMatrix(true, false);
        }
      } else if (near > 0.91 && near < 1 && count) {
        if (covered() || cloth.scale.y > 0.1) failures.add('Closed ' + load);
        clearance++;
        const key = load + (out ? ' issue' : ' receipt') + (u < TRANSFER.rack ? ' low' : ' high');
        if (seen.has(key)) return;
        seen.add(key);
        station.updateWorldMatrix(true, true);
        for (let i = 0; i < count; i++) {
          gap = Math.max(gap, miss(i));
          supported++;
        }
        if (!floated) {
          body.position.y += 0.02;
          floated = miss(0) > 0.019;
          body.position.y -= 0.02;
          body.updateWorldMatrix(true, false);
        }
      }
    };
  }
  const sample = { chest: check('chest'), sack: check('sack'), barrel: check('barrel'), basket: check('basket') };
  return {
    sample,
    report(measured: string[], faults: string[]) {
      measured.push('Reserves ' + seen.size + '/16, ' + supported + ' seats, gap ' + (gap * 1000).toFixed(2)
        + ' mm, blind ' + cover + ' closed, ' + clearance + ' open');
      if (!uncovered || !floated || !cover || !clearance || seen.size !== 16 || gap > 0.001)
        failures.add('Reserve drawer');
      faults.push(...failures);
    },
  };
}

/** Four receipts, a rejected load replaced from reserve, four issues and
 * all four kitchen deliveries. Seek each receipt independently. */
export async function cellarDeliveryCheck(hz = 30) {
  G.scene = new World();
  setRelief(null);
  await preloadHands();
  const mats = castleMats(true);
  const stops: Obstacle[] = [];
  const room = await open(larderRun(new Node(), mats, stops));
  const bell = room.station.getObjectByName('stores bell')!;
  let stroke = 0, answered = 0;
  const pallet = room.station.getObjectByName('larder pallet')!;
  const tracks = palletBearings(room.station, pallet);
  const reserves = reserveCheck(room.station);
  const seats = parcelSeat();
  const shutter = shutterCheck('cellar', room.station, room.station.getObjectByName('stores shutter')!,
    pallet, RAIL.from, RAIL.z);
  const cellar = observe(room.team, stops, hz);
  const measured: string[] = [], faults: string[] = [];
  let counted = 0, wrong = 0, tears = 0, intact = 0;
  function checkSeam(team: Porters) {
    const sack = team.cargo.sack;
    const fold = sack.getObjectByName('split grain seam')!;
    if (sack.getObjectByName('spilling grain')!.visible) faults.push('Grain leaking inside');
    if (fold.visible && fold.scale.x > 0.25 && fold.scale.x < 0.6) tears++;
    if (!fold.visible) intact++;
  }
  const deck = new Vec3();
  const phases = GOODS.map(load => ({ t: putAway(0, load), index: 0 }));
  phases.push({ t: putAway(2, 'basket'), index: 2 });
  phases.push({ t: putAway(3, 'chest'), index: 3 });
  // The four calls run back-to-back. Resetting the feet at each one would
  // put a bearer in a standing pose during his previous return walk.
  phases.push({ t: ISSUE - 1, index: 0 });
  for (const { t, index } of phases) {
    const opening = dayBook(index, 0), stocked = dayBook(index, ISSUE), closing = dayBook(index, COOK);
    cellar.reset();
    const until = t === ISSUE - 1 ? 76 : 16;
    for (let i = -5 * hz; i <= until * hz; i++) {
      G.time = t + i / hz;
      const run = room.step(i === -5 * hz ? 0 : 1 / hz, index, G.time);
      if (G.time >= DISPATCH && G.time < DISPATCH + 2.85) {
        stroke = Math.max(stroke, Math.abs(bell.rotation.z));
        if (room.team.crew.every(p => p.visible && p.userData.task === 'Answer the stores bell')) answered++;
      } else if (bell.rotation.z) throw Error('Stores bell rang outside dispatch');
      shutter.sample(run && room.team.cargo[run.load]);
      if (run?.load === 'chest' && run.u <= 6 && i % 3 === 0) tracks.sample();
      if (!run) {
        cellar.stride();
        continue;
      }
      const rack = BINS[run.load];
      if (Math.abs(run.u - TRANSFER.rack) <= 1) {
        const inventory = run.out
          ? (run.u <= TRANSFER.rack ? closing : stocked)
          : (run.u >= TRANSFER.rack ? stocked : opening);
        reserves.sample[run.load](run.u, inventory[run.load].stored, run.out);
      }
      // Compare with the actual height above the rack on both sides of
      // touchdown, allowing the exact frame of contact to fall either way.
      if (run.u > 6 && run.u < 9 && Math.abs(run.u - 7.73) > 0.01) {
        const up = room.team.cargo[run.load].position.y > RAIL.high + 1e-6;
        const expected = up ? (run.out ? closing : opening) : stocked;
        if (tally(room.station, run.load) !== expected[run.load].stored) wrong++;
        counted++;
      }
      if (run.u < 4) pallet.getWorldPosition(deck);
      else deck.set(rack.x, RAIL.high, rack.z);
      if (bearingFrame(i, hz) && (run.u <= 1 || run.u >= 8)) {
        const item = room.team.cargo[run.load];
        if (run.u <= 1) seats.sample('trolley', run.load, item, pallet);
        else seats.sample('rack', run.load, item, room.station);
      }
      cellar.sample(carryInside(run), deck);
    }
  }
  room.step(0, 2, 300);
  if (room.team.cargo.basket.visible) faults.push('refused oil entered the cellar');
  checkSeam(room.team);
  // Seek on receipt, on the shelf and again when taking down the very same
  // sack. Only a delivery with a split seam should still show a puckered fold.
  for (const t of [167, 300, ISSUE + 25]) {
    room.step(0, 8, t);
    if (!room.team.cargo.sack.visible) faults.push('Missing split sack');
    checkSeam(room.team);
  }
  room.step(0, 2, ISSUE);
  const expected = dayBook(2, ISSUE);
  for (const load of GOODS) {
    if (tally(room.station, load) !== expected[load].stored) faults.push(load + ' count');
  }
  measured.push('Racks ' + counted + ' readings, ' + wrong + ' wrong');
  reserves.report(measured, faults);
  if (!counted || wrong) faults.push('Tally changed away from rack');
  cellar.report('Cellar', 60, measured, faults);
  tracks.report(measured, faults);
  measured.push('Dispatch bell ' + stroke.toFixed(2) + ' rad, both porters answered ' + answered + ' frames');
  if (stroke < 0.32 || answered < 2.8 * hz) faults.push('Missed the stores call');
  shutter.report(measured, faults);
  const walls: Obstacle[] = [];
  const upper = await open(kitchenLift(new Node(), mats, walls));
  for (const index of [8, 9]) {
    upper.step(0, ISSUE + 42, index);
    if (!upper.team.cargo.sack.visible) faults.push('Missing pantry sack');
    checkSeam(upper.team);
  }
  measured.push(`Sacking ${tears} torn, ${intact} intact`);
  if (tears !== 4 || intact !== 2) faults.push('Sack changed on transfer');
  upper.step(0, ISSUE + 14, 0);
  pantryBearings(upper.lift.runners, upper.pantry.runners, measured, faults);
  const cords = [upper.lift, upper.pantry].map(shelf => drawerCords(shelf.runners));
  const kitchen = observe(upper.team, walls, hz, true);
  const lift = shutterCheck('lift', upper.lift.shutter.parent!.parent!, upper.lift.shutter,
    upper.lift.tray, LIFT.x, LIFT.z);
  const pantry = shutterCheck('pantry', upper.pantry.shutter.parent!.parent!, upper.pantry.shutter,
    upper.pantry.tray, SERVE.x, LIFT.z, -1);
  for (let i = 15 * hz; i <= 96 * hz; i++) {
    G.time = ISSUE + i / hz;
    const { active, t, job } = upper.step(1 / hz, G.time, 0);
    if (active && job.load === 'chest' && i % 3 === 0) for (const line of cords) line.sample();
    lift.sample(upper.team.cargo[job.load]);
    pantry.sample(upper.team.cargo[job.load]);
    const cupboard = t < 5 ? upper.lift : upper.pantry;
    cupboard.tray.getWorldPosition(deck);
    if (active && t < 13 && !job.lift && bearingFrame(i, hz))
      seats.sample(t < 5 ? 'lift' : 'pantry', job.load, upper.team.cargo[job.load], cupboard.tray);
    kitchen.sample(job, deck, active && t < 13);
    if (active && t >= 13 && upper.pantry.shutter.position.y > 0.72) faults.push('open pantry');
  }
  kitchen.report('Kitchen', 24, measured, faults);
  lift.report(measured, faults);
  pantry.report(measured, faults);
  cords[0].report('Lift', measured, faults);
  cords[1].report('Pantry', measured, faults);
  seats.report(measured, faults);
  shiftCheck(room.team, stops, false, hz, (dt, t, leaving) => {
    if (leaving) room.step(dt, 24, t, t, t);
    else room.step(dt, 0, t, -1, t);
  }, measured, faults);
  shiftCheck(upper.team, walls, true, hz, (dt, t, leaving) => {
    if (leaving) upper.step(dt, -1, 24, t, t);
    else upper.step(dt, t, 0, -1, t);
  }, measured, faults);
  return { measured, faults };
}
