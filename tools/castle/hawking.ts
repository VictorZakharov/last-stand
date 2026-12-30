// Follow Needle's feet in Wren's own frame, on the glove and from takeoff to landing.
import { CASTLE_FOLK, FALCON_AT } from '../../src/data/castle';
import { fromWalls, groundAt, KEEP, KEEP_ROOF, RING, TOWER, WALLS } from '../../src/data/castlePlan';
import { Node, Raycaster, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { fistOn, preloadHands } from '../../src/entities/models/hands';
import { toGroup } from '../../src/entities/models/head';
import { sampleRate } from './sampling';
import { birdCalls } from './birdCalls';
import { transitions } from './transitions';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { needle } from '../../src/world/castle/birds';
import { Company } from '../../src/world/castle/company';
import { FIST } from '../../src/world/castle/fist';
import type { Body } from '../../src/world/castle/folk';
import type { Head } from '../../src/world/castle/folkHead';
import { castleMats } from '../../src/world/castle/mats';
import { castleTalk } from '../../src/world/castle/talking';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';

/** Where Needle rests when the falconer is away. */
export const block = new Vec3(FALCON_AT.x, groundAt(FALCON_AT.x, FALCON_AT.z) + 1.105, FALCON_AT.z);

/** Check the tether, glove and bird through each flight. */
export function falconry(room: Node) {
  const wren = room.getObjectByName('castle falconer')!;
  const bird = room.getObjectByName('Needle')!;
  const reward = wren.getObjectByName('falcon reward')!;
  const tether = wren.getObjectByName('glove tether')!;
  const hand = wren.userData.tetherHand;
  const model = wren.userData.hawkingFace as Head;
  const mouth = toGroup(-6, 52, model.midZ(52));
  const finger = new Vec3(), pad = new Vec3(), pinch = new Vec3();
  let first = 0, second = 0, missLip = 0, pinchWidth = 0, breath = 0, bend = 0;
  const byLip = new Vec3();
  const lip = new Vec3();
  let skinnedGap = 0;
  let brow = Infinity, across = 0, palmDown = Infinity;
  let pulled = 0, wound = 0, mistake = 0, wrist = 0, awkward = '', furthest = 0, slipping = '';
  const palm = reward.parent!;
  const beak = bird.getObjectByName('falcon head')!;
  const tip = new Vec3(), food = new Vec3(), point = new Vec3(), down = new Vec3(0, -1, 0);
  const ray = new Raycaster();
  const billMiss = new Vec3();
  const skin = palm.children.filter(n => (n as Mesh).isMesh && n.visible);
  let under = Infinity, over = -Infinity, detached = 0, portion = 0;
  let worstAt = '';
  let start = '';
  const bag = wren.getObjectByName('game bag')!;
  let carrying = false, found = 0, edge = Infinity, bendFeed = 0;
  let rimAt = '', bent = '';
  let depth = 0, into = '', gathered = 0, touched = false;
  const location = (p: Vec3) => p.toArray().map(a => a.toFixed(4)).join(',');
  let closest = Infinity, farthest = 0, pecks = 0, missing = 0, low = Infinity, high = -Infinity;
  beak.traverse(node => {
    if (!(node as Mesh).isMesh) return;
    const p = (node as Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      beak.worldToLocal(node.localToWorld(point.set(p.getX(i), p.getY(i), p.getZ(i))));
      if (point.z > tip.z) tip.copy(point);
    }
  });
  if (tip.z < 0.086 || !skin.length) throw Error('Missing falcon bill or hand');
  const head = wren.getObjectByName('head pivot')!;
  const face = new Vec3(), v = new Vec3();
  let nearest = Infinity, near = '', flyingFrames = 0;
  const parts: Mesh[] = [];
  bird.traverse(part => { if ((part as Mesh).isMesh) parts.push(part as Mesh); });
  const last = new Vec3();
  let frames = 0, worst = 0, when = '', flights = 0, air = false, jump = 0, height = 0;
  let missed = 0, meals = 0, lead = 0, turns = 0;
  let clear = Infinity, hazard = '';
  // Allow the full span even in a bank. Use the highest battlement and include the projecting roof.
  function check(name: string, distance: number) {
    if (distance >= clear) return;
    clear = distance;
    hazard = name + ' at ' + bird.position.toArray().map(v => v.toFixed(2)).join(',');
  }
  function sample() {
    const { action, phase } = wren.userData;
    if (action === 'whistle' && phase >= 0.235 && phase <= 0.49) {
      hand.f[0].j[2].localToWorld(finger.set(0, -hand.f[0].len[2], 0));
      hand.thumb.j[2].localToWorld(pad.set(0, -hand.thumb.len[2], 0));
      pinchWidth = Math.max(pinchWidth, finger.distanceTo(pad));
      model.group.worldToLocal(pinch.copy(finger).lerp(pad, 0.5)).sub(mouth);
      bend = Math.max(bend, v.set(0, -1,
        0).applyQuaternion(hand.vis.quaternion).applyQuaternion(hand.vis.parent.quaternion).angleTo(down) * 180
          / Math.PI);
      if (phase <= 0.3 || phase >= 0.435) {
        const surface = hand.bareSkin as Mesh;
        hand.vis.updateWorldMatrix(true, true);
        model.group.localToWorld(lip.copy(mouth));
        let gap = Infinity;
        for (let i = 0; i < surface.geometry.attributes.position.count; i++) {
          surface.getVertexPosition(i, v).applyMatrix4(surface.matrixWorld).sub(lip);
          gap = Math.min(gap, v.lengthSq());
        }
        skinnedGap = Math.max(skinnedGap, Math.sqrt(gap));
        if (phase <= 0.3) first++;
        else second++;
        if (missLip < pinch.length()) {
          missLip = pinch.length();
          byLip.copy(pinch);
        }
      } else breath = Math.max(breath, pinch.z);
    }
    if ((action === 'glove' || action === 'knot') && phase > 0.26 && phase < 0.74) {
      if (action === 'glove') pulled++;
      else wound++;
      const grip = fistOn(hand, tether, 0.009);
      const miss = Math.hypot(grip.off, grip.along);
      if (miss > mistake) {
        mistake = miss;
        slipping = action + ' ' + phase.toFixed(3);
      }
      v.set(0, -1, 0).applyQuaternion(hand.vis.quaternion).applyQuaternion(hand.vis.parent.quaternion);
      const angle = v.angleTo(down) * 180 / Math.PI;
      if (angle > wrist) {
        wrist = angle;
        awkward = action + ' ' + phase.toFixed(3);
      }
      furthest = Math.max(furthest, Math.abs(tether.position.x - wren.worldToLocal(v.copy(FIST.at)).x));
    }
    if (reward.visible && action !== 'feed') missing++;
    if (reward.visible) {
      if (!carrying) {
        const seat = bag.worldToLocal(reward.getWorldPosition(point));
        start = location(seat);
        if (Math.abs(seat.x) < 0.035 && Math.abs(seat.z) < 0.044 && seat.y < -0.015 && seat.y > -0.11) found++;
        else missing++;
      }
      // Follow the back of the morsel along the hand normal, even while
      // the hand is still turning over or the bird takes the last bite.
      palm.updateWorldMatrix(true, true);
      const towards = point.set(0, 0, 1).transformDirection(palm.matrixWorld);
      reward.localToWorld(food.set(0, 0, 0.0115));
      ray.set(food.addScaledVector(towards, -0.045), towards);
      const gap = (ray.intersectObjects(skin)[0]?.distance ?? Infinity) - 0.045;
      if (gap > over) worstAt = phase.toFixed(3);
      under = Math.min(under, gap);
      over = Math.max(over, gap);
      if (gap > 0.003 || gap < -0.003) detached++;
      portion++;
    }
    if (action !== 'feed') touched = false;
    if (action === 'feed') {
      const angle = down.angleTo(point.copy(down).applyQuaternion(palm.quaternion)) * 180 / Math.PI;
      if (angle > bendFeed) bent = phase.toFixed(3);
      bendFeed = Math.max(angle, bendFeed);
    }
    if (bag.getWorldPosition(food).distanceTo(palm.getWorldPosition(point)) < 0.312) {
      palm.updateWorldMatrix(true, true);
      const mesh = hand.bareSkin;
      const pose = mesh.poser();
      const distance = (p: Vec3, radius: number, part: string) => {
        bag.worldToLocal(p);
        const x = Math.abs(p.x), z = Math.abs(p.z);
        if (x < 0.055 && z < 0.054 && !radius) {
          if (p.y < depth) {
            depth = p.y;
            into = location(p) + ' ' + part + ' at ' + phase.toFixed(3);
          }
          if (p.y <= -0.073) touched = true;
        }
        const side = Math.max(Math.abs(x - 0.068) - 0.006, z - 0.072, p.y, -0.142 - p.y);
        const end = Math.max(Math.abs(z - 0.066) - 0.006, x - 0.065, p.y + (p.z > 0 ? 0.035 : 0), -0.142 - p.y);
        const dx = Math.abs(x - 0.018) - 0.0095, dz = Math.abs(p.z + 0.086) - 0.0175;
        const dy = Math.abs(p.y - 0.057) - 0.096;
        const straps = radius ? Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz)) : Math.max(dx, dy, dz);
        const base = Math.max(x - 0.074, z - 0.072, p.y + 0.134, -0.15 - p.y);
        const gap = Math.min(side, end, base, straps) - radius;
        if (gap < edge) {
          edge = gap;
          rimAt = part + ' ' + action + ' at ' + phase.toFixed(3) + ' ' + location(p);
        }
      };
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
        distance(pose(i, point).applyMatrix4(mesh.matrixWorld), 0, 'hand');
      for (let i = 0; i < 4; i++)
        distance(palm.parent!.localToWorld(point.set(0, 0.026 + i * 0.017, 0)), 0.052, 'cuff');
    }
    if (reward.visible && !carrying && touched) gathered++;
    carrying = reward.visible;
    if (action === 'feed' && phase >= 0.41 && phase <= 0.576) {
      if (!reward.visible) missing++;
      reward.getWorldPosition(food);
      if (phase >= 0.516) {
        const distance = beak.localToWorld(point.copy(tip)).distanceTo(food);
        if (distance > farthest) beak.worldToLocal(billMiss.copy(food)).sub(tip);
        closest = Math.min(closest, distance);
        farthest = Math.max(farthest, distance);
        pecks++;
      }
      if (phase <= 0.54) {
        palm.updateWorldMatrix(true, true);
        ray.set(point.copy(food).addScaledVector(down, -0.08), down);
        const gap = (ray.intersectObjects(skin)[0]?.distance ?? Infinity) - 0.08 - 0.0115
          * point.setFromMatrixScale(palm.matrixWorld).x;
        low = Math.min(low, gap);
        high = Math.max(high, gap);
      }
    }
    const at = bird.position;
    const gap = at.distanceTo(FIST.at);
    const above = at.y - FIST.at.y;
    const x = Math.abs(at.x - KEEP.x), z = Math.abs(at.z - KEEP.z);
    check('keep', Math.max(x - KEEP.half - 0.85, z - KEEP.deep - 0.85, at.y - KEEP_ROOF - 1.8));
    check('turret', Math.max(Math.hypot(x - KEEP.turret.x, z - KEEP.turret.z) - KEEP.turret.r - 0.36, at.y
      - KEEP_ROOF - (at.z > KEEP.z ? 10.5 : 2.6)));
    check('curtain', Math.max(fromWalls(at.x, at.z), at.y - WALLS.top - 1));
    for (const [tx, tz] of RING) check('wall tower', Math.max(Math.hypot(at.x - tx, at.z - tz) - TOWER.r
      - TOWER.over, at.y - WALLS.top - 6));
    head.localToWorld(face.set(0, 0.095, 0.036));
    if (at.distanceTo(face) < 0.95 && (gap > 0.002 || frames % 6 === 0)) {
      if (gap > 0.002) flyingFrames++;
      bird.updateWorldMatrix(true, true);
      for (const part of parts) {
        let parent: Node | null = part;
        while (parent && parent !== bird && parent.visible) parent = parent.parent;
        if (parent !== bird) continue;
        const p = part.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(part.matrixWorld);
          const clearance = face.distanceTo(v) - 0.135;
          if (clearance < nearest) {
            nearest = clearance;
            near = action + ' ' + phase.toFixed(3);
          }
        }
      }
    }
    if (frames++) jump = Math.max(jump, last.distanceTo(at));
    last.copy(at);
    height = Math.max(height, above);
    if (action === 'feed' || action === 'glove' || action === 'knot') {
      if (action === 'feed') meals++;
      if (gap > 0.002) missed++;
      if (!when || worst < gap) {
        worst = gap;
        when = action + ' ' + phase.toFixed(3);
      }
    }
    if (action === 'shade' && phase > 0.25 && phase < 0.75) {
      turns++;
      head.worldToLocal(hand.vis.localToWorld(pad.set(0, -0.115, -0.022)));
      brow = Math.min(brow, pad.y);
      across = Math.max(across, Math.abs(pad.x));
      // The exposed palm points along -Z. The back of the hand should face up.
      palmDown = Math.min(palmDown, v.set(0, 0, 1).transformDirection(hand.vis.matrixWorld).y);
      if (above < 2) lead++;
    }
    if (!air && above > 2) flights++;
    air = above > 2;
  }
  function report(measured: string[], faults: string[], hz = 30) {
    measured.push('Reward contact ' + portion + ', unsupported ' + detached + ', gap ' + under.toFixed(4)
      + ' to ' + over.toFixed(4) + ' at ' + worstAt + ', pickup ' + start);
    if (!portion || detached) faults.push('Reward off the hand');
    measured.push('Reward bag ' + found + ' pickups, nearest ' + edge.toFixed(4) + ' ' + rimAt
      + ', bend ' + bendFeed.toFixed(2) + ' at ' + bent);
    measured.push('Reward reach ' + into + ', touched before pickup ' + gathered);
    if (gathered !== found || depth < -0.078) faults.push('Fingers missed the food or went through it');
    if (!found || !Number.isFinite(edge) || edge < 0 || bendFeed > 65)
      faults.push('Missed or clipped the game bag or bent wrist');
    measured.push(`Needle ${flights} flights, high ${height.toFixed(2)}, largest step ${jump.toFixed(3)} m, ${
      lead}/${turns} false climbs`);
    measured.push(`Needle ${meals} feeding frames, ${missed} off the cuff, max ${worst.toFixed(4)} m at ${when}`);
    measured.push(`Needle face clearance ${nearest.toFixed(4)} at ${near}, ${flyingFrames} frames`);
    measured.push(`Needle visor height ${brow.toFixed(3)}, across ${across.toFixed(3)}, palm down ${
      palmDown.toFixed(3)}`);
    if (brow < 0.14 || across > 0.09 || palmDown < 0.72) faults.push('Hand missed the brow or faced skyward');
    measured.push(`Needle flight clearance ${clear.toFixed(3)} m from ${hazard}`);
    measured.push(`Needle whistle ${first}/${second}, offset ${byLip.toArray().map(x => x.toFixed(4))}, width ${
      pinchWidth.toFixed(4)}, rest ${breath.toFixed(4)}, wrist ${bend.toFixed(1)}`);
    measured.push(`Needle nearest fingertip skin to lip, worst gap ${skinnedGap.toFixed(4)} m`);
    if (first < 10 || second < 10 || missLip > 0.018 || pinchWidth > 0.03 || bend > 65 || breath < 0.021
      || skinnedGap > 0.012) faults.push('Missed two-note whistle');
    measured.push(`Needle leash ${pulled} pull, ${wound} wind, miss ${mistake.toFixed(4)} at ${
      slipping}, travel ${furthest.toFixed(3)}, wrist ${wrist.toFixed(1)} at ${awkward}`);
    if (Math.min(pulled, wound) * 30 < 85 * hz || mistake > 0.008 || wrist > 65
      || furthest < 0.075) faults.push('Loose or bent grip on glove strap');
    measured.push(`Needle bill ${pecks} samples, distance ${closest.toFixed(4)} to ${farthest.toFixed(
      4)}, palm gap ${low.toFixed(4)} to ${high.toFixed(4)}, missing ${missing}, offset ${billMiss.toArray().map(
        x => x.toFixed(4))}`);
    if (pecks < 10 || farthest > 0.018 || missing || high > 0.003 || low < -0.003) faults.push('Missed the morsel');
    if (clear < 0.65) faults.push('Falcon flew too close to the masonry');
    if (flyingFrames < 10 || nearest < 0.025) faults.push('Falcon clipped Wren on landing or takeoff');
    if (flights < 2 || height < 20 || jump * hz > 21.6 || lead || turns < 3 * hz)
      faults.push('Falcon flight or false climb');
    if (meals * 30 < 175 * hz || missed) faults.push('Handled the falcon while away');
  }
  return { sample, report };
}

/** Exercise the falconer without building the ward. */
export async function hawking(names: string[] = []) {
  const hz = sampleRate(names);
  const dt = 1 / hz;
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle', obstacles: [],
    wall: { most: 72, clearInterior() {}, standsIn: () => true } } as unknown as typeof G.arena;
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const measured: string[] = [], faults: string[] = [];
  await birdCalls(measured, faults);
  const mats = castleMats();
  for (const hour of [10, 17, 1]) {
    holdHour(hour);
    const group = new Node();
    const sounds: string[] = [];
    const falcon = needle(group, undefined, cue => {
      sounds.push(cue);
      const at = FIST.whistle;
      if ((cue === 'first' && !(at >= 0.235 && at <= 0.3)) || (cue === 'second' && !(at >= 0.435 && at <= 0.49)))
        faults.push('Whistle while hand away from lips');
    });
    const company = new Company({ group, mats, obstacles: [], floorAt: groundAt });
    for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'falconer'))) await wait;
    const wren = group.getObjectByName('castle falconer')!;
    if (hour === 17) {
      const strap = wren.getObjectByName('glove tether')!;
      const { j } = wren.userData.motionRig as Body;
      const eye = new Vec3(), cuff = new Vec3(), start = new Vec3();
      let called = false, hidden = 0, walking = 0, detached = 0, phase = 0;
      for (let frame = 0; frame < 48 * hz; frame++) {
        G.time = (frame + 1) * dt;
        company.update(dt, G.time, falcon.at);
        falcon.update(G.time, dt);
        if (!called && FIST.whistle >= 0.34) {
          called = true;
          holdHour(18);
          start.copy(wren.position);
        }
        if (!called) continue;
        phase = Math.max(phase, FIST.whistle);
        if (!strap.visible || !wren.visible) hidden++;
        if (wren.position.distanceTo(start) < 0.25) continue;
        walking++;
        strap.localToWorld(eye.set(0, 0.124, 0));
        j.elbowL.localToWorld(cuff.set(0, -0.201, 0));
        cuff.y -= 0.051 * wren.scale.y;
        detached = Math.max(detached, eye.distanceTo(cuff));
        if (walking >= 4 * hz) break;
      }
      measured.push(`Supper whistle ${phase.toFixed(3)}, ${walking} walking, ${hidden} hidden, gap `
        + detached.toFixed(4) + ' m');
      if (phase < 0.73 || walking < 4 * hz || hidden || detached > 0.002) faults.push('Tether or whistle at supper');
      continue;
    }
    const work = falconry(group);
    const movement = transitions(wren);
    let last = '', gap = 0, paused = false;
    for (let frame = 0; frame < (hour === 10 ? 90 : 42) * hz; frame++) {
      G.time = (frame + 1) / hz;
      company.update(dt, G.time, falcon.at);
      falcon.update(G.time, dt);
      if (hour === 1) {
        gap = Math.max(gap, falcon.at.distanceTo(block));
        continue;
      }
      work.sample();
      movement.sample(G.time);
      if (!paused && wren.userData.action === 'feed' && wren.userData.phase > 0.425) {
        paused = true;
        const previous = castleTalk.with, { phase } = wren.userData;
        try {
          castleTalk.with = 'falconer';
          for (let i = 0; i < 0.8 * hz; i++) {
            company.update(dt, G.time, falcon.at);
            falcon.update(G.time, dt);
            work.sample();
          }
          if (wren.userData.phase !== phase) faults.push('Lost feeding gesture during conversation');
        } finally {
          castleTalk.with = previous;
        }
      }
      if (wren.userData.task === last) continue;
      last = wren.userData.task;
      if (last && G.time < 45) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    if (hour === 10) {
      if (!paused) faults.push('Missed conversation while feeding');
      measured.push('Mews sounds ' + sounds.join(' '));
      const flight = 'first launch second cry land';
      if (sounds.join(' ') !== 'land ' + flight + ' ' + flight)
        faults.push('Missed whistle or unsynchronised flight');
      sounds.length = 0;
      work.report(measured, faults, hz);
      movement.report(measured, faults, hz);
      // A visitor keeps Wren talking from just after launch until the bird is back.
      // Resuming the second note of this whistle must not send her away again.
      const previous = castleTalk.with;
      let interrupted = false, resumed = false, landed = false, again = false;
      try {
        let recall = 0;
        for (let frame = 0; frame < 70 * hz; frame++) {
          G.time += dt;
          company.update(dt, G.time, falcon.at);
          falcon.update(G.time, dt);
          if (!interrupted && FIST.whistle > 0.38 && FIST.away) {
            castleTalk.with = 'falconer';
            interrupted = true;
          }
          if (!interrupted) continue;
          if (!landed && !FIST.away && falcon.at.distanceTo(FIST.at) < 0.001) {
            landed = true;
            castleTalk.with = previous;
          }
          if (landed && FIST.whistle > 0.45) resumed = true;
          if (landed && FIST.away) again = true;
          if (resumed && wren.userData.action === 'falcon' && ++recall === 2 * hz) break;
        }
      } finally {
        castleTalk.with = previous;
      }
      measured.push(`Needle interrupted ${interrupted}, returned ${landed}, resumed ${resumed}, second launch ${
        again}`);
      measured.push('Interrupted sounds ' + sounds.join(' '));
      if (sounds.join(' ') !== 'first launch cry land')
        faults.push('Replayed whistle after interruption');
      if (!resumed || again) faults.push('Lost or repeated a whistle after talking');
      // Wren leaves just as Needle makes the last approach to the glove.
      let jumped = 0;
      const last = falcon.at.clone();
      for (let frame = 0; frame < 32 * hz; frame++) {
        if (frame === 26 * hz) {
          if (!(falcon.at.y > block.y + 1 && FIST.held)) faults.push('Missed the descent at supper');
          // The full ward checks the shift itself. Withdraw the glove at the difficult instant here.
          FIST.held = false;
        }
        G.time += dt;
        if (frame < 26 * hz) company.update(dt, G.time, falcon.at);
        falcon.update(G.time, dt);
        jumped = Math.max(jumped, falcon.at.distanceTo(last));
        last.copy(falcon.at);
      }
      measured.push(`Needle supper step ${jumped.toFixed(3)} m, block gap ${falcon.at.distanceTo(block).toFixed(3)}`);
      if (FIST.held || jumped > 0.72 || falcon.at.distanceTo(block) > 0.002) faults.push('Lost the block at supper');
    }
    else {
      measured.push(`Needle off-duty distance to block ${gap.toFixed(4)} m`);
      if (gap > 0.002 || wren.visible || sounds.length) faults.push('Abandoned falcon or whistle at night');
      // Seek into the second contact and redraw. Neither frame advances
      // through the actual breath, even though her hand is at her lips.
      FIST.held = true;
      FIST.whistle = 0.46;
      falcon.update(G.time + 8, dt);
      falcon.update(G.time + 8, 0);
      if (sounds.length) faults.push('Replayed bird sound after seek');
    }
  }
  return { measured, faults };
}
