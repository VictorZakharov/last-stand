// The same live models players meet, photographed one at a time without advancing the game between views.
import { G } from '../../../src/state';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { WORKERS, HOMES, STREETS } from '../../../src/data/households';
import { aboard, ARRIVES, fromTower, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { day, householdStudy } from '../../../src/world/neighbourDay';
import { groundHeight } from '../../../src/world/ground';
import { finishNow, queued } from '../../../src/game/behind';
import { heldHour, holdHour } from '../../../src/game/clock';
import { farmGuestBody, farmStudy } from '../../../src/game/farmRounds';
import { watchmanNow, watchmenPosted, WATCHMEN } from '../../../src/game/watchtowers';
import type { Mesh } from '../../../src/engine/api/index.ts';
import { Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { goInto, placeAt } from './roomsEntered';
import { toVillage } from './village';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

/** Frame the villagers at face and full outfit distance. */
export async function portraits(lab: Lab): Promise<Report> {
  const moments: Pictured[] = [], lines: string[] = [], hour = heldHour(), old = { ...householdStudy };
  const previous = farmStudy.seconds, clock = window.__labClock;
  await toVillage(lab);
  holdHour(12);
  householdStudy.hour = 12;
  const settle = async (id: string, ready: () => boolean) => {
    const start = clock.realNow();
    while (!ready()) {
      if (clock.realNow() - start > 18000) throw new Error('Missing ' + id);
      await lab.step(5);
      await clock.realFrame();
      for (const key of [...WATCHMEN.map((_, i) => 'watchman ' + i), ...WORKERS]) if (queued(key)) finishNow(key);
    }
    await lab.step(16);
  };
  // Give the standing figures a common spot on the square. Leave Hollis at his desk.
  const shoot = (id: string, root: Node, seated = false) => {
    const camera = G.camera, pos = camera.position.clone(), q = camera.quaternion.clone(), fov = camera.fov;
    const parent = root.parent!, original = root.position.clone(), turn = root.quaternion.clone(),
      visible = root.visible;
    const hero = G.player.obj, heroShown = hero.visible;
    try {
      hero.visible = false;
      showPanels(false);
      showOverlays(false);
      if (!seated) {
        G.scene.add(root);
        root.position.set(4, groundHeight(4, 5), 5);
        root.rotation.set(0, id.endsWith('Watch') ? -watchmanNow()!.model.root.rotation.y : 0, 0);
        root.visible = true;
      }
      root.updateWorldMatrix(true, true);
      for (const view of seated ? ['outfit', 'face'] : ['outfit', 'face', 'back', 'front', 'profile']) {
        const close = view === 'face', label = id + '-' + view;
        const angle = view === 'front' ? 0 : view === 'profile' ? Math.PI / 2 : close ? -0.2 : view === 'back' ? 2.7
          : 0.32;
        const yaw = angle - (id.endsWith('Watch') ? root.rotation.y : 0);
        const at = root.localToWorld(new Vec3(0, seated ? (close ? 1.15 : 0.55) : close ? 1.655 : 0.99, seated ? 0.13
          : 0));
        const range = close ? (seated ? 1.24 : 1.08) : 3.18;
        camera.fov = 40;
        camera.updateProjectionMatrix();
        camera.position.copy(root.localToWorld(new Vec3(range * Math.sin(yaw),
          seated ? (close ? 1.22 : 1.58) : close ? (id.endsWith('Watch') ? 1.45 : 1.68) : 1.24,
            range * Math.cos(yaw))));
        camera.lookAt(at);
        camera.updateMatrixWorld(true);
        countedFrame(lab);
        const frame = countedFrame(lab);
        moments.push({ label, tiles: [tileOf(label, frame.canvas)], notes: [] });
      }
      // Count each vertex or index buffer once per rig, including its stowed props.
      // These are runtime bytes, distinct from network transfer and texture memory.
      const buffers = new Set<ArrayBufferLike>();
      root.traverse(node => {
        const mesh = node as Mesh;
        if (!mesh.isMesh) return;
        const { attributes, index } = mesh.geometry;
        for (const a of Object.values(attributes)) buffers.add(a.array.buffer);
        if (index) buffers.add(index.array.buffer);
      });
      const bytes = [...buffers].reduce((total, b) => total + b.byteLength, 0);
      lines.push(id + ' ' + root.scale.x.toFixed(2) + ' geometry ' + (bytes / 1000).toFixed(1) + ' kB');
    } finally {
      if (root.parent !== parent) parent.add(root);
      root.position.copy(original);
      root.quaternion.copy(turn);
      root.visible = visible;
      root.updateWorldMatrix(true, true);
      camera.position.copy(pos);
      camera.quaternion.copy(q);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      hero.visible = heroShown;
      showPanels(true);
      showOverlays(true);
    }
  };
  try {
    placeAt([5, 3], 0);
    await lab.step(6);
    for (const home of STREETS) for (const [member, id] of HOMES[home].entries()) {
      let at = 0;
      while (at < 1360 && day(home, member, at, null)?.task !== 'read') at++;
      if (at >= 1360) throw new Error('No board visit for ' + id);
      householdStudy.at = at + 2;
      await lab.step(6);
      const find = () => G.arena.shownGroup().children.find(n => n.visible && n.name === 'resident ' + id);
      await settle(id, () => !!find());
      shoot(id, find()!);
    }
    farmStudy.seconds = 0;
    await lab.step(8);
    await settle('farm', () => WORKERS.every(id => !!farmGuestBody(id)?.root.visible));
    for (const id of WORKERS) shoot(id, farmGuestBody(id)!.root);
    await settle('watch', () => watchmenPosted() === WATCHMEN.length);
    for (const tower of TOWERS) {
      const [x, z] = fromTower(tower, ARRIVES);
      G.player.place(new Vec3(x, TOWER.top, z), tower.turn);
      aboard.tower = tower.id;
      await lab.step(42);
      if (!watchmanNow() || aboard.tower !== tower.id) throw new Error('Missing ' + tower.archer);
      shoot(tower.id, watchmanNow()!.obj);
      aboard.tower = null;
      placeAt([5, 3], 0);
      await lab.step(2);
    }
    for (const room of ['tavern', 'merchant', 'library'] as const) {
      await goInto(lab, room);
      const host = () => {
        const r = G.arena.rooms[room];
        return r?.keeper?.() ?? r?.odo?.() ?? r?.folk?.();
      };
      await settle(room, () => !!host()?.root.visible);
      const root = host()!.root;
      // Use their regular conversation poses, away from the middle of a wipe or a page turn.
      const keeper = G.arena.rooms[room]!.keeper?.(), scholar = G.arena.rooms[room]!.folk?.();
      const odo = G.arena.rooms[room]!.odo?.();
      const listener = root.localToWorld(new Vec3(0, scholar ? -0.39 : 0, 2));
      if (keeper) keeper.tuckRag(true);
      for (let i = 0; i < 90; i++) {
        keeper?.pose(1 / 60, { speed: 0, bend: 0, crouch: 0, look: null, left: null, right: null });
        scholar?.update(1 / 60, listener, true);
        odo?.update(1 / 60, { customers: [listener], trading: true, listener });
      }
      if (room !== 'library') {
        await goInto(lab, undefined);
        placeAt([5, 3], 0);
        await lab.step(10);
      }
      shoot(room, root, room === 'library');
    }
    return { text: lines.join('\n'), problems: [], moments };
  } finally {
    aboard.tower = null;
    holdHour(hour);
    Object.assign(householdStudy, old);
    farmStudy.seconds = previous;
  }
}
