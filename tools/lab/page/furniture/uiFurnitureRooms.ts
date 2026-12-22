// The Homestead's room round its furniture (`uiStates/furniture*.ts`): each finish of the room pictured from one
// sight line, the stairs' rails filmed in motion, the three aviaries' birds moving on their perches, and the stash
// chest moved and still opening.
import { roomAt } from '../../../../src/data/houses';
import { HOME_CHEST } from '../../../../src/data/houses/home';
import { FINISHES } from '../../../../src/furniture/data/joinery';
import { RUN } from '../../../../src/data/balance';
import { stageCamera } from '../../../../src/core/renderer';
import { offset, problem } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { objectNear, villageObject } from '../../../../src/game/village';
import { keepFurniture } from '../../../../src/loot/decor';
import { basesFor, makeItem } from '../../../../src/loot/items';
import { saveProfile } from '../../../../src/loot/profile';
import { G } from '../../../../src/state';
import { panelsOpen } from '../../../../src/ui/menus';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { restartAnimation } from '../../../../src/furniture/world/joinery/joinery';
import { Mesh, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { goInto, standAt } from '../decorStand';
import type { Lab } from '../lab';
import { everyFrame, pictures, squareCrop, stepPosed, type PartCanary } from './uiFurnitureKit';
import { builtRoom } from '../roomFrame';

/** the finishes in the order they're pictured */
const FINISH_KEYS = ['stairs', 'floor', 'walls', 'colour', 'light'] as const;
/** the room's finishes as pictured: the war table and a sofa placed, the red rug stored */
const SET = { war: { x: 3.3, z: 4.5, turn: 0 }, red: { x: 0, z: 0, turn: 0, stored: true } };
/** the frames the stairs' rails are filmed over, a style at a time */
const RAIL_FRAMES = 42;

/** The camera on finish `key`, `u` of the way along the stairs' moving shot. */
function finishShot(key: typeof FINISH_KEYS[number], u: number): { pos: Vec3; look: Vec3; fov: number } {
  const shift = roomAt('home');
  const room = (x: number, y: number, z: number) => new Vec3(x, y, z + shift);
  if (key === 'stairs') {
    const pos = room(1.9 + u, 3.45 + .42 * u, 3.67 - u * .57);
    return { pos, look: room(-1.63, .77 + .41 * u, .91 - .4 * u), fov: 55 };
  }
  if (key === 'walls') return { pos: room(1.05, 1.65, 1.41), look: room(-4.1, 1.86, .55), fov: 43 };
  if (key === 'floor') return { pos: new Vec3(1.21, 3.55, 9.91), look: new Vec3(.16, 0, 7.76), fov: 43 };
  return { pos: new Vec3(2.64, 1.57, 10.44), look: new Vec3(1.24, .675, 7.25), fov: 48 };
}

/**
 * Every finish of the room pictured from one sight line a set, so a change of paint or light is judged on the same
 * wall; `moving` films the stairs alone along a moving shot, each rail style checked shown alone.
 */
export async function finishes(lab: Lab, moving = false): Promise<void> {
  const crop = squareCrop();
  for (const key of FINISH_KEYS) {
    if (moving && key !== 'stairs') continue;
    for (let i = 0; i < FINISHES[key].length; i++) {
      writeHome({ palette: { light: 1, [key]: i }, ...SET, sofa: { x: 1.25, z: 7.25, turn: 0 } });
      const shots = moving ? RAIL_FRAMES : 1;
      for (let frame = 0; frame < shots; frame++) {
        const u = shots > 1 ? .5 - .5 * Math.cos(Math.PI * frame / (shots - 1)) : .5;
        stageCamera(finishShot(key, u), true);
        await lab.step(frame ? 3 : 8);
        if (moving && !frame) railsShown(i);
        const name = moving ? `rail-${i}-${String(frame).padStart(2, '0')}` : `finish-${key}-${i}`;
        pictures.push(await lab.screenNow(name, [], crop));
      }
    }
  }
  stageCamera(null, true);
}

/** The room's rails seen as `stairs` chooses: its style's three panels shown, every other style's hidden. */
export function railsShown(stairs: number): void {
  let panels = 0;
  builtRoom('home').group.traverse((node) => {
    if (node.userData.railStyle === undefined) return;
    if (node.visible !== (node.userData.railStyle === stairs)) throw new Error('Stale railing');
    if (node.visible) panels++;
  });
  if (panels !== 3) throw new Error(`Lost spindles ${panels}`);
}

/** A canary for the rails: every style's rail shown every frame, put back as it was found. */
export const RAILS_ALL: PartCanary = {
  name: 'Stale railing',
  what: 'every style of the stairs\' rails shown',
  plant(lab) {
    const found = new Map<Node, boolean>();
    const takeOut = everyFrame(lab, () => {
      builtRoom('home').group.traverse((node) => {
        if (node.userData.railStyle === undefined) return;
        if (!found.has(node)) found.set(node, node.visible);
        node.visible = true;
      });
    });
    return () => {
      takeOut();
      for (const [node, visible] of found) node.visible = visible;
    };
  },
};

/** the aviaries, each a bird of its own (a film of all three is too many pictures for one state) */
export const PERCHES = ['macaw', 'blueTit', 'barnOwl'] as const;
/** an aviary's bird */
export type Perch = typeof PERCHES[number];
/** each bird's camera: its distance close to, the height of its middle, and its house's height */
const BIRD_SHOTS = {
  macaw: { distance: 1.39, centre: 1.233, height: 1.91 },
  blueTit: { distance: .836, centre: 1.063, height: 1.63 },
  barnOwl: { distance: 1.17, centre: 1.272, height: 1.99 },
};
/** the frames each aviary is watched over */
const BIRD_FRAMES = 156;
/** the frames pictured when not filmed */
const BIRD_SHOWN = [0, 36, 55, 84, 121, 132];

/** The camera through the open door onto bird `id` at `frame`, easing in from afar and following the blue tit. */
function birdShot(id: typeof PERCHES[number], frame: number, feet: Node): void {
  const { distance, centre, height } = BIRD_SHOTS[id];
  const at = { x: 1.25, z: 7.25 };
  const approach = Math.min(1, Math.max(0, (frame - 4) / 30));
  const u = .5 - .5 * Math.cos(Math.PI * approach);
  const far = height * 2.77;
  const reach = far + (distance - far) * u;
  const yaw = .45 * (1 - u) + u * (.068 * Math.cos(frame * .024));
  const follow = id === 'blueTit' ? feet.position.x * .45 : 0;
  const look = new Vec3(at.x + u * follow, height * .52 + (centre - height * .52) * u, at.z);
  const away = new Vec3(reach * Math.sin(yaw), reach * (.151 - u * .081), reach * Math.cos(yaw));
  stageCamera({ pos: look.clone().add(away), look, fov: 30 }, true);
}

/**
 * The three aviaries' birds, each house placed alone: its wing raised now and then, its bill opened, its head
 * turned and the blue tit hopping, read off the merged joints (the lower bill too). `film` pictures every frame.
 */
export async function aviaries(lab: Lab, film: boolean, birds: readonly Perch[] = PERCHES): Promise<void> {
  const crop = squareCrop();
  for (const id of birds) {
    writeHome({ palette: { light: 0 }, ...SET, [id]: { x: 1.25, z: 7.25, turn: 0 } });
    const root = furnitureNode(id);
    restartAnimation(root);
    const head = root.getObjectByName('Bird head');
    const feet = root.getObjectByName('Perched feet');
    const wing = root.getObjectByName('Near wing');
    const bill = root.getObjectByName('Lower bill');
    if (!root.visible || !head || !feet || !wing || !bill) throw new Error(`Lost moving joints on ${id}`);
    let raised = 0;
    let gape = 0;
    let travel = 0;
    let glance = 0;
    const rest = wing.rotation.z;
    const standing = feet.position.y;
    for (let frame = 0; frame < BIRD_FRAMES; frame++) {
      birdShot(id, frame, feet);
      await stepPosed(lab, 3);
      if (Math.abs(wing.rotation.z - rest) > .22) raised++;
      travel = Math.max(travel, feet.position.y - standing);
      glance = Math.max(glance, Math.abs(head.rotation.y));
      gape = Math.max(gape, Math.abs(bill.rotation.x), Math.abs(bill.rotation.z));
      if (film || BIRD_SHOWN.includes(frame)) {
        pictures.push(await lab.screenNow(`${id}-${String(frame).padStart(3, '0')}`, [], crop));
      }
    }
    if (!raised || raised > 35 || gape < .18 || glance < .55 || (id === 'blueTit' && travel < .05)) {
      const paused = G.paused ? ' (the game paused)' : '';
      throw new Error(`${id} missing perch action ${[raised, gape, glance, travel]}${paused}`);
    }
  }
  stageCamera(null, true);
}

/** Every mesh under `node`. */
function meshesOf(node: Node): Mesh[] {
  const parts: Mesh[] = [];
  node.traverse((child) => {
    if (child instanceof Mesh) parts.push(child);
  });
  return parts;
}

/**
 * The stash chest moved across the room: its stand and model go with it, and its lid and gold, apart from the
 * box, open as he nears the new place, not the old (reading the hinge alone would miss wood merged into the box),
 * E there opens the stash, and it settles shut and reopens empty.
 */
export async function movedStash(lab: Lab): Promise<void> {
  const profile = G.profile;
  const { furniture, stash } = profile;
  const at = { x: 2.25, z: 5.25, turn: 1 };
  const draft = { chest: at };
  if (problem(draft)) throw new Error(`Stash placement: ${problem(draft)}`);
  const cls = G.player.cls;
  try {
    keepFurniture(profile, draft);
    await goInto(lab, 'home');
    const chest = villageObject('chest')!;
    const stand = offset(at, 0, .95);
    const body = furnitureNode('chest').getObjectByName('stash chest')!;
    const lid = body.getObjectByName('chest-lid')!;
    const pile = body.getObjectByName('chest-hoard')!;
    const where = body.getWorldPosition(new Vec3());
    const off = Math.hypot(where.x - at.x, where.z - at.z, chest.at[0] - at.x, chest.at[1] - at.z,
      chest.stand[0] - stand[0], chest.stand[1] - stand[1]);
    if (off > .001) throw new Error('Stash stand or model stayed behind');
    const bySize = (a: Mesh, b: Mesh) => (b.geometry.index?.count ?? 0) - (a.geometry.index?.count ?? 0);
    const coins = meshesOf(pile).sort(bySize)[0];
    if (meshesOf(lid).length < 4 || !coins) throw new Error('The moving parts were merged into the cabinet');
    const shot = async (name: string) => {
      const pos = body.localToWorld(new Vec3(-1.56, 2.26, 2.76));
      stageCamera({ pos, look: where.clone().setY(.609), fov: 36 }, true);
      await lab.step(4);
      pictures.push(await lab.screen(`stash-${name}`, [], squareCrop()));
      stageCamera(null, true);
    };
    const helm = () => makeItem({ cls, slot: 'head', base: basesFor('head', cls)[0], rarity: 'rare' });
    profile.stash = Array.from({ length: RUN.stores.stash }, helm);
    await standAt(lab, ...HOME_CHEST.stand, 0);
    await lab.step(60);
    if (lid.rotation.x || coins.geometry.drawRange.count) throw new Error('Stash opened at its old site');
    await shot('shut');
    const approach = offset(at, .91, .97);
    await standAt(lab, ...approach, Math.PI);
    await lab.step(60);
    if (lid.rotation.x > -1.39 || pile.scale.y < .99 || coins.geometry.drawRange.count < 10000) {
      throw new Error('Moved stash stayed shut or failed to raise its gold');
    }
    await shot('open');
    await standAt(lab, ...stand, -Math.PI * .75);
    // (the pointer on the stash, as a player's: left at the lab's own aim, it lay on a seat across the room, and a seat
    // pointed at has E)
    const onStash = where.clone().setY(.6);
    await lab.step(6, () => ({ aim: onStash }));
    await lab.press('KeyE');
    await lab.step(5, () => ({ aim: onStash }));
    if (panelsOpen() !== 'chest') {
      throw new Error(`E at the new stand failed to open the stash: ${objectNear()?.id ?? 'no object'} near, `
        + `a seat ${lab.player.sitting.takesKey ? 'takes' : 'leaves'} E`);
    }
    await lab.press('Escape');
    await lab.step(6);
    await standAt(lab, ...HOME_CHEST.stand, 0);
    await lab.step(60);
    if (lid.rotation.x || coins.geometry.drawRange.count || pile.scale.y >= .99) {
      throw new Error('Stash did not settle closed');
    }
    await shot('closed-again');
    profile.stash = [];
    await lab.step(2);
    await standAt(lab, ...approach, Math.PI);
    await lab.step(60);
    if (lid.rotation.x > -1.39 || pile.scale.x > .01 || coins.geometry.drawRange.count) {
      throw new Error('Moved stash failed to reopen empty');
    }
    await shot('empty');
  } finally {
    stageCamera(null, true);
    Object.assign(profile, { stash, furniture });
    saveProfile(profile);
    writeHome();
  }
}
