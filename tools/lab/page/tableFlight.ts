// A real E press, camera arrival, a mouse crossing the badge and a return
// to play. Use the same views and kit hit tests the player sees.
import { G } from '../../../src/state';
import { Mesh, Vec3 } from '../../../src/engine/api/index.ts';
import { engineCanvas } from '../../../src/engine/index';
import { tooltipBox } from '../../../src/ui/tooltip';
import { cameraStaged, viewSettled } from '../../../src/core/renderer';
import { backToWarTable } from '../../../src/game/rooms';
import { setWarMode, warChallenge } from '../../../src/game/warTable';
import { seedTableRecords } from '../../../src/dev/tableLink';
import { showVillageCard, villageCardOf } from '../../../src/ui/villageCard';
import { orbitTable, panTable, zoomTable } from '../../../src/ui/warTableMotion';
import { useOf } from '../../../src/game/villageUses';
import { resolveWorld } from '../../../src/world/collision';
import { HERO_RADIUS } from '../../../src/data/balance';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { boxOf, middleOf, type Lab, type Pictured, type Report } from './lab';
import { markersOverFlags } from './tableMarkers';

// What the model draws in either hand, independent of the equipped inventory.
export function carriedParts(hero: typeof G.player): number {
  const { joints, hands } = hero.model;
  if (!joints || !hands) return 0;
  let count = 0;
  for (const joint of [joints.handL, joints.handR]) {
    for (const item of joint.children) {
      if (item === hands.L.vis || item === hands.R.vis) continue;
      item.traverseVisible(node => { if (node instanceof Mesh) count++; });
    }
  }
  return count;
}

/** Follow the camera to the War Table and back through player input. */
export async function tableFlight(lab: Lab, canary: boolean, film = false): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const table = HOUSE_OBJECTS.find(o => o.id === 'warTable')!;
  const centre = (selector: string) => middleOf(document.querySelector(selector)!);
  const hero = G.player;
  backToWarTable(hero.slot);
  await lab.until(() => G.arena.room === 'records', 300, 'no Homestead');
  seedTableRecords();
  setWarMode('challenge');
  await lab.step(310);
  await lab.reduceMotion(false);
  let frame = 0;
  let heroHidden = false;
  async function play(n: number, keys: string[] = []) {
    for (let i = 0; i < n; i++, frame++) {
      await lab.step(1, () => ({ keys }));
      if (!hero.obj.visible) heroHidden = true;
      if (film && frame % 3 === 0) moments.push(await lab.screenNow('plan-' + String(frame / 3).padStart(3, '0')));
    }
  }
  await play(12);
  const start = G.camera.position.clone();
  const armed = carriedParts(hero);
  await lab.step(1, () => ({ keys: ['e'] }));
  await play(32);
  const halfway = G.camera.position.clone();
  await play(54);
  if (!cameraStaged() || villageCardOf()?.use !== 'warTable') problems.push('E missed the table');
  const emptyHands = carriedParts(hero);
  if (emptyHands || (hero.gear.weapon && !armed)) problems.push('Could not verify the hero put down carried gear');
  if (halfway.distanceTo(start) < 0.1 || halfway.distanceTo(G.camera.position) < 0.1)
    problems.push('Camera cut on approach');
  const markers = markersOverFlags(canary ? innerWidth : 0);
  lines.push(...markers.lines);
  problems.push(...markers.problems);
  const begin = document.querySelector<HTMLButtonElement>('#btn-start')!;
  if (!begin.disabled || warChallenge() || boxOf(document.querySelector('#war-chals')!).width)
    problems.push('Challenge picked or open on arrival');
  const badge = document.querySelector('#war-feature')!;
  if (begin.textContent !== 'Select a challenge' || !badge.classList.contains('needs-choice'))
    problems.push('Missing challenge hint');
  const map = { x: innerWidth * 0.49, y: innerHeight * 0.48 };
  const fov = G.camera.fov;
  const initialForest = centre('#opt-biome [data-b="forest"]');
  await lab.mouseTo(map);
  await play(96);
  if (!engineCanvas()?.style.cursor.includes('zoom-in')) problems.push('Missing magnifier over the map');
  if (tooltipBox()) problems.push('Zoom hint appeared before two seconds');
  await play(50);
  if (!tooltipBox() || !document.getElementById('tooltip')?.textContent?.includes('Scroll up'))
    problems.push('No zoom hint after two seconds');
  await lab.wheel(map, -180);
  await play(28);
  const close = G.camera.fov;
  if (tooltipBox() || close >= fov - 1) problems.push('Wheel did not zoom in and dismiss the hint');
  const forest = centre('#opt-biome [data-b="forest"]');
  // The plaque stops horizontally at the controls. It should still track the forest down the map.
  lines.push(`Thornwood y: ${initialForest.y.toFixed(1)} → ${forest.y.toFixed(1)}`);
  if (forest.y < initialForest.y + 5 || forest.y >= innerHeight) problems.push('Thornwood did not track the lens');
  await lab.wheel(map, -200);
  await lab.wheel(map, -200);
  await play(24);
  if (!film) moments.push(await lab.screenNow('map-close'));
  const study = async (name: string) => {
    for (let i = 0; i < 4; i++) {
      await lab.wheel(map, -212);
      await play(7);
    }
    await play(22);
    const slope = -G.camera.getWorldDirection(new Vec3()).y;
    const crypt = boxOf(document.querySelector('#opt-biome [data-b="crypt"]')!);
    const wood = boxOf(document.querySelector('#opt-biome [data-b="forest"]')!);
    lines.push(`${name} pitch ${(Math.asin(slope) * 180 / Math.PI).toFixed(1)}°, FOV ${G.camera.fov.toFixed(1)}°`);
    if (slope > 0.65 || G.camera.fov > close * 0.42) problems.push('Could not get close to ' + name);
    if (crypt.top < innerHeight * 0.15 || wood.bottom > innerHeight * 0.85
      || (wood.left < crypt.right && wood.top < crypt.bottom)) problems.push('Crowded markers at ' + name);
    if (!film) moments.push(await lab.screenNow(name));
    if (name === 'pines') {
      const start = G.camera.position.clone();
      const orbit = async (dx: number, dy: number, steps: number) => {
        const to = (i: number) => ({ x: map.x + innerWidth * dx * i / steps, y: map.y + innerHeight * dy * i / steps });
        await lab.mouseDown(map, 'right');
        for (let i = 1; i <= steps; i++) {
          await lab.mouseTo(to(i));
          await play(2);
        }
        await lab.mouseUp(to(steps), 'right');
        await play(24);
        const dir = G.camera.getWorldDirection(new Vec3());
        const yaw = Math.atan2(-dir.x, -dir.z) * 180 / Math.PI, pitch = Math.asin(-dir.y) * 180 / Math.PI;
        lines.push(`Orbit ${yaw.toFixed(1)}°, tilt ${pitch.toFixed(1)}°`);
        if (Math.abs(yaw) > 60.1 || pitch < 25.8 || pitch > 76.5) problems.push('Orbit exceeded the stops');
        return { yaw, pitch };
      };
      const turned = await orbit(0.275, -0.14, 16);
      if (turned.yaw > -30 || turned.pitch < 45) problems.push('Right drag did not turn and tilt');
      if (!film) {
        moments.push(await lab.screenNow('orbit'));
        const top = await orbit(0.46, -0.43, 4);
        if (top.yaw > -59 || top.pitch < 75) problems.push('Missed upper stops');
        const down = await orbit(-0.46, 0.47, 4);
        if (down.pitch > 31) problems.push('Could not lower the lens');
        await orbit(-0.46, 0.18, 4);
        const end = await orbit(-0.14, 0, 4);
        if (end.yaw < 59) problems.push('Missed right stop');
      }
      const rotated = G.camera.position.clone();
      await lab.mouseTo(map);
      await play(6);
      if (start.distanceTo(rotated) < 0.1 || rotated.distanceTo(G.camera.position) > 0.001)
        problems.push('Orbit missed or kept turning after release');
    }
    for (let i = 0; i < 4; i++) await lab.wheel(map, 212);
    await play(24);
  };
  await study('cottages');
  // The eye can move closer to clear the hero. The point on the relief
  // under the middle of the screen is what must track the player's hand.
  const focus = () => {
    const ray = G.camera.getWorldDirection(new Vec3());
    return G.camera.position.clone().addScaledVector(ray, (0.846 - G.camera.position.y) / ray.y);
  };
  const beforeDrag = focus();
  await lab.mouseDown(map);
  const drag = (i: number) => ({ x: map.x - i * 9, y: map.y - i * 3 });
  for (let i = 1; i <= 18; i++) {
    await lab.mouseTo(drag(i));
    await play(2);
  }
  await lab.mouseUp(drag(18));
  await play(9);
  const released = focus();
  lines.push(
    `Pan: ${(released.x - beforeDrag.x).toFixed(3)} m across, ${(released.z - beforeDrag.z).toFixed(3)} m down`
  );
  if (released.x < beforeDrag.x + 0.06 || released.z < beforeDrag.z + 0.02)
    problems.push('Map did not follow the drag');
  await lab.mouseTo(map);
  await play(6);
  if (released.distanceTo(focus()) > 0.001) problems.push('Map kept dragging after release');
  await play(12, ['a', 'w']);
  await play(8);
  if (focus().x > released.x - 0.025 || focus().z > released.z - 0.025) problems.push('W+A did not pan up and left');
  await play(41, ['s', 'd']);
  await play(12, ['d']);
  await play(8);
  if (focus().x < released.x + 0.1 || focus().z < released.z + 0.1) problems.push('S+D did not pan down and right');
  await study('pines');
  await lab.wheel(map, 200);
  await lab.wheel(map, 200);
  await lab.wheel(map, 180);
  await play(26);
  lines.push(`Map FOV: ${fov.toFixed(1)} → ${close.toFixed(1)} → ${G.camera.fov.toFixed(1)}`);
  if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Wheel did not restore the map');
  if (!film) {
    const rose = { x: innerWidth * 0.235, y: innerHeight * 0.775 };
    await lab.mouseTo(rose);
    await play(12);
    moments.push(await lab.screenNow('overview'));
    await lab.click(rose);
    await lab.mouseDown(rose);
    await lab.mouseTo(map);
    await lab.mouseTo(rose);
    await lab.mouseUp(rose);
    await play(12);
    if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('A drag back to the same spot counted as a second click');
    // Two separate clicks through the same input path as a player, then the equivalent finger taps.
    for (const kind of ['click', 'tap'] as const) {
      const at = kind === 'click' ? rose : map;
      await lab[kind](at);
      await play(7);
      if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('A single ' + kind + ' zoomed the map');
      await lab[kind](at);
      await play(44);
      lines.push(`Double ${kind} FOV: ${fov.toFixed(1)} → ${G.camera.fov.toFixed(1)}`);
      if (G.camera.fov > fov * 0.65) problems.push('Double ' + kind + ' missed the close view');
      if (kind === 'click') moments.push(await lab.screenNow('compass'));
      await lab[kind](at);
      await play(6);
      await lab[kind](at);
      await play(44);
      if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Double ' + kind + ' did not restore the map');
    }
    const cursor = { x: innerWidth * 0.65, y: innerHeight / 2 };
    const ray = new Vec3(0.3, 0, 0.5).unproject(G.camera).sub(G.camera.position);
    const aim = G.camera.position.clone().addScaledVector(ray, (0.846 - G.camera.position.y) / ray.y);
    let slip = 0;
    await lab.wheel(cursor, -175);
    for (let i = 0; i < 30; i++) {
      await play(1);
      slip = Math.max(slip, Math.abs(aim.clone().project(G.camera).x - 0.3) / 2);
    }
    lines.push(`Wheel anchor travelled ${(slip * innerWidth).toFixed(1)} px`);
    if (slip > 0.003 || G.camera.fov > fov - 1) problems.push('Wheel slipped away from the pointer');
    await lab.wheel(cursor, 175);
    await play(30);
    // Mix wheel ticks with a steady drag, then pull back. Measure the actual
    // scale of the table under the lens, since both distance and FOV change.
    const scale = () => -G.camera.getWorldDirection(new Vec3()).y
      / ((G.camera.position.y - 0.846) * Math.tan(G.camera.fov * Math.PI / 360));
    const base = scale();
    let last = base, speed = 0, jump = 0, reverse = 0, tilt = 0, angularJump = 0;
    let angle = Math.asin(-G.camera.getWorldDirection(new Vec3()).y);
    for (const sign of [1, -1]) {
      for (let i = 0; i < 78; i++) {
        const dragPoint = { x: map.x - Math.min(30, i) * 2, y: map.y };
        if (i % 4 === 0 && i < 48) await lab.wheel(dragPoint, -sign * 115);
        if (sign > 0 && i === 1) await lab.mouseDown(map);
        if (sign > 0 && i > 1 && i <= 30) await lab.mouseTo(dragPoint);
        if (sign > 0 && i === 30) await lab.mouseUp(dragPoint);
        await play(1);
        const current = scale(), step = Math.log(current / last);
        const pitch = Math.asin(-G.camera.getWorldDirection(new Vec3()).y);
        const turn = (pitch - angle) * 180 / Math.PI;
        jump = Math.max(jump, Math.abs(step - speed));
        angularJump = Math.max(angularJump, Math.abs(turn - tilt));
        reverse = Math.max(reverse, -step * sign);
        last = current;
        speed = step;
        tilt = turn;
        angle = pitch;
      }
      if (sign > 0 && last < base * 8) problems.push('Mixed wheel and drag missed the close view');
    }
    lines.push(
      `Wheel + drag: worst scale reversal ${(100 * reverse).toFixed(2)}%, speed change ${
        (100 * jump).toFixed(2)
      }%, tilt change ${
        angularJump.toFixed(2)
      }°/frame²`
    );
    if (reverse > 0.001 || jump > 0.016 || angularJump > 0.25 || Math.abs(last / base - 1) > 0.002)
      problems.push('Wheel and drag shook the camera');
    // At the near edge a free tilt to 45 degrees put the lens inside the warrior's hair.
    const low = { x: map.x, y: map.y + innerHeight * 0.18 };
    const start = G.camera.position.clone();
    await lab.mouseDown(map, 'right');
    await lab.mouseTo(low);
    await play(12);
    const eye = G.camera.position;
    const gap = Math.hypot(eye.x - hero.pos.x, eye.z - hero.pos.z, Math.max(0, eye.y - hero.pos.y - 2.06));
    lines.push(`Low tilt clearance: ${gap.toFixed(3)} m`);
    if (eye.distanceTo(start) < 0.04 || gap < 0.32) problems.push('Low tilt missed or intersected the hero');
    await lab.mouseTo(map);
    await lab.mouseUp(map, 'right');
    await play(26);
    const yaw = () => {
      const dir = G.camera.getWorldDirection(new Vec3());
      return Math.atan2(-dir.x, -dir.z) * 180 / Math.PI;
    };
    const badge = centre('#war-feature');
    await lab.mouseDown(map, 'right');
    await lab.mouseTo(badge);
    await play(14);
    const overBadge = yaw();
    if (document.getElementById('vcard')?.classList.contains('war-west')) problems.push('Orbit opened a badge');
    await lab.mouseTo(centre('.war-mode[data-m="custom"]'));
    await play(14);
    const overTabs = yaw();
    lines.push(`Held orbit across badge and tabs: ${overBadge.toFixed(1)}° → ${overTabs.toFixed(1)}°`);
    if (overBadge < 25 || overTabs > -12) problems.push('Orbit stopped over controls');
    await lab.mouseUp(centre('.war-mode[data-m="custom"]'), 'right');
    await lab.wheel(map, 100);
    await lab.wheel(map, -100);
    await play(28);
  } else {
    await lab.click(centre('#war-inspect'));
    await play(28);
    await lab.click(centre('#war-inspect'));
    await play(24);
  }
  await lab.mouseTo(centre('#war-feature'));
  await play(24);
  await lab.wheel(centre('#war-chals'), -100);
  await play(6);
  if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Scrolling choices zoomed the map');
  await lab.click(centre('.war-chal[data-c="weak"]'));
  await play(9);
  await lab.mouseTo(centre('#war-record'));
  await play(30);
  if (!boxOf(document.querySelector('#war-rows.empty')!).width) problems.push('No time yet missed the first hover');
  if (!film) moments.push(await lab.screenNow('empty-records'));
  await lab.mouseTo(centre('#war-feature'));
  await play(20);
  const chip = centre('.war-chal[data-c="glass"]');
  await lab.mouseTo(chip);
  await play(9);
  await lab.click(chip);
  await play(15);
  if (warChallenge() !== 'glass' || begin.disabled) problems.push('Could not choose a challenge from the badge');
  if (begin.textContent !== 'Begin the Challenge' || badge.classList.contains('needs-choice'))
    problems.push('Hint remained after choosing');
  await lab.mouseTo(centre('#war-modes'));
  await play(20);
  await lab.click(centre('#opt-biome [data-b="forest"]'));
  await play(26);
  if (G.arena.biome !== 'forest') problems.push('Missed Thornwood');
  await lab.mouseTo(centre('#war-record'));
  await play(32);
  await lab.mouseTo(centre('.wr-icon'));
  await play(45);
  await lab.mouseTo(centre('#war-modes'));
  await play(13);
  await lab.step(1, () => ({ keys: ['escape'] }));
  let returning = 0, early = false;
  while (!viewSettled() && returning < 165) {
    if (carriedParts(hero)) early = true;
    await play(1);
    returning++;
  }
  if (!returning || !viewSettled() || early || carriedParts(hero) !== armed)
    problems.push('Gear must return on the last camera frame');
  lines.push(`Hands clear for ${returning} return frames. Equipped at rest: ${carriedParts(hero)}`);
  await play(Math.max(12, 96 - returning));
  if (cameraStaged() || !hero.obj.visible || hero.idle || villageCardOf())
    problems.push('The table kept the hero or camera');
  if (heroHidden) problems.push('The hero disappeared while planning');
  lines.push(`Carried parts: ${armed} → ${emptyHands} → ${carriedParts(hero)}`);
  if (carriedParts(hero) !== armed) problems.push('Carried gear did not return');
  const drift = G.camera.position.distanceTo(start);
  lines.push(`Return to hero: ${drift.toFixed(3)} m from start`);
  if (drift > 0.16) problems.push('Camera missed its starting position');
  if (!film) {
    // Approach the other three edges. Sweep the lens right past the hero at
    // each end and check every frame, including frames between input samples.
    for (const side of [-1, 1, 0]) {
      await lab.reduceMotion(true);
      // (stood off the table as the game stands him: at a spot typed by its size he was pushed clear of its rim)
      const stood = new Vec3(table.at[0] + side * 1.55, 0, table.at[1] + (side ? 0 : -1.2));
      resolveWorld(stood, HERO_RADIUS);
      const x = stood.x - table.at[0], z = stood.z - table.at[1];
      hero.place(stood, Math.atan2(-x, -z));
      useOf('warTable').use(table);
      await play(3);
      if (!cameraStaged() || carriedParts(hero)) problems.push('Missed table from ' + side);
      zoomTable(10, innerWidth / 2, innerHeight / 2);
      panTable(-side * innerWidth * 6, innerHeight * 2);
      await play(2);
      await lab.reduceMotion(false);
      let gap = Infinity, spin = 0;
      for (let i = 0; i < 46; i++) {
        if (i < 30) orbitTable(-(side || 1) * innerWidth / 60, innerHeight * 0.003);
        await play(1);
        const eye = G.camera.position;
        gap = Math.min(gap, Math.hypot(eye.x - hero.pos.x, eye.z - hero.pos.z, Math.max(0, eye.y - hero.pos.y - 2.06)));
        const dir = G.camera.getWorldDirection(new Vec3());
        spin = Math.max(spin, Math.abs(Math.atan2(dir.x, -dir.z)));
      }
      const moved = Math.hypot(hero.pos.x - stood.x, hero.pos.z - stood.z);
      lines.push(
        `At ${x.toFixed(2)},${z.toFixed(2)}: ${gap.toFixed(3)} m clearance through ` +
        `${((spin * 180) / Math.PI).toFixed(1)}°, the hero ` +
          `${hero.obj.visible ? 'shown' : 'hidden'}, ${moved.toFixed(3)} m from where he was stood`
      );
      if (spin < 1 || gap < 0.32 || !hero.obj.visible || moved > 0.01)
        problems.push('Camera or hero misplaced on side ' + side);
      await lab.reduceMotion(true);
      showVillageCard(null);
      if (carriedParts(hero) !== armed) problems.push('Reduced motion left the hero unarmed');
    }
  }
  return { moments, problems, text: lines.join('\n') };
}
