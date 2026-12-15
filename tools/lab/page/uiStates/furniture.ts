// Buy at Odo's counter, collect at the Homestead and use the home editor.
import { drawnAt } from '../../../../src/ui/kit/press';
import { showFurnitureList } from '../../../../src/ui/screens/decor/decor';
import { measureBody, wristAngles } from '../../../../src/entities/models/anatomy';
import { recitalClock, spinetScore } from '../../../../src/game/recital';
import { CLASS_IDS, CLASSES } from '../../../../src/data/classes/index';
import { invitations, visitHome } from '../../../../src/game/home';
import { exhibitsForGuests, readExhibits, type Outfit } from '../../../../src/game/displayGear';
import { basesFor, gearOf, makeItem } from '../../../../src/loot/items';
import { homeDecor, showHomeDecor } from '../../../../src/world/homeDecor';
import { deliveryMark, deliveryWanted } from '../../../../src/ui/houseMarks';
import { spotShot } from '../../../../src/ui/screens/curioSpot/spotShot';
import { deliveryNoticeShown } from '../../../../src/ui/screens/merchant/deliveryNotice';
import { unpacking, UNPACK_SECONDS } from '../../../../src/world/deliveryCases';
import { houseDoor, roomAt } from '../../../../src/data/houses';
import { cameraStaged, orbitBy, stageCamera } from '../../../../src/core/renderer';
import { furnitureLot, categories } from '../../../../src/data/furnitureLot';
import { furnishing, furnitureIds, type FurnitureId } from '../../../../src/data/furniture';
import { DECOR, HOME_LOFT, RESTOCK_EVERY } from '../../../../src/data/decor';
import { offset, problem } from '../../../../src/game/furniture';
import { RUN } from '../../../../src/data/balance';
import { HOME_CHEST } from '../../../../src/data/houses/home';
import { panelsOpen } from '../../../../src/ui/menus';
import { seatSpot } from '../../../../src/world/seats';
import { guildPieces } from '../../../../src/world/joineryGuild';
import { DELIVERY_MS, FINISHES, designs, type Design } from '../../../../src/data/joinery';
import { shopShows, holdShopClock, shopDay, shopNow } from '../../../../src/game/decorShop';
import { ownRecords, writeHome } from '../../../../src/game/rooms';
import { objectNear, villageObject } from '../../../../src/game/village';
import { curioOrdersOf, slotCopies, furnitureOf, keepFurniture, ordersOf } from '../../../../src/loot/decor';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { Mesh, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { DOVE_CYCLE } from '../../../../src/world/joineryDove';
import { furnitureNode } from '../../../../src/world/furniture';
import { inkOf } from '../decorPictures';
import { goInto, goOut, standAt } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';
import { closeDecorState, openDecorState, SCREEN_CANARY, screenShown } from '../uiScreens';

const pictures: Pictured[] = [];
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const action = (key: string) => '#arrange [data-action="' + key + '"]';

async function waitCards(lab: Lab): Promise<void> {
  for (let i = 0; i < 90; i++) {
    const images = [...document.querySelectorAll<HTMLImageElement>('.db-card img')];
    if (images.length > 0 && images.every(image => image.complete && image.naturalWidth)) break;
    await lab.step(2);
    await window.__labClock.realFrame();
  }
  await lab.step(8);
}

// Measure the installed copy, in its frame after scaling. A centred but oversized
// item, the wrong model and an empty display must all fail.
function inside(frame: Node, base: string, glass: boolean) {
  const inverse = frame.matrixWorld.clone().invert(), v = new Vec3();
  let count = 0, reach = 0, span = 0;
  frame.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const toLocal = inverse.clone().multiply(mesh.matrixWorld), p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(toLocal);
      const extent = glass ? Math.max(Math.abs(v.x) / .67, Math.abs(v.y) / .231, Math.abs(v.z - .116) / .101)
        : Math.max(Math.abs(v.x) / .178, Math.abs(v.y - .789) / .574, Math.abs(v.z - .153) / .089);
      if (!(extent < 1)) throw new Error(base + ' outside ' + (glass ? 'glass' : 'rack') + ': ' + v.toArray());
      reach = Math.max(reach, extent);
      span = Math.max(span, glass ? Math.abs(v.x) : Math.abs(v.y - .789));
      count++;
    }
  });
  if (frame.userData.displayBase !== base || count < 100 || reach < .74 || span < .235) {
    throw new Error('Incorrect display for ' + base + ', half span ' + span);
  }
}

// A square 960 capture uses the actual guest snapshot and room updater for every class and school.
async function exhibits(lab: Lab) {
  const x = 1.25, z = 7.25;
  const name = 'Workshop';
  const visit = {
    name, entry: 1, layout: {}, records: ownRecords(), guests: new Set<string>(), pieces: new Map(), turns: new Map(),
    exhibits: { active: 'mage', outfits: [] as Outfit[] }, circlet: false, medallion: false, charge: 0,
  };
  invitations.set(name, visit);
  visitHome(name);
  const crop = { x: 96, y: 96, width: 768, height: 768 };
  async function show(id: 'weaponCase' | 'rack' | 'armour', outfits: Outfit[]) {
    const active = outfits[0].hero;
    visit.layout = { [id]: { x, z, turn: 0 } };
    const sent = exhibitsForGuests(visit.layout, { active, outfits });
    visit.exhibits = readExhibits(JSON.parse(JSON.stringify(sent)))!;
    if (!visit.exhibits) throw new Error('Rejected display for ' + active);
    writeHome();
    const glass = id === 'weaponCase', suit = id === 'armour';
    const look = new Vec3(x, glass ? 1.045 : suit ? 1 : .801, z);
    const pos = look.clone().add(glass ? new Vec3(1.14, 1.29, 3.71) : new Vec3(.95, .88, suit ? 5.12 : 4.29));
    stageCamera({ pos, look, fov: 30 }, true);
    const root = furnitureNode(id);
    await lab.step(1);
    const ready = () => outfits.every(o => root.getObjectByName('Exhibit ' + o.hero));
    for (let n = 0; n < 100 && !ready(); n++) await lab.step(2);
    if (!ready()) throw new Error('Missing ' + active + ' on ' + id);
    stageCamera({ pos, look, fov: 30 }, true);
    await lab.step(3);
    for (const o of outfits) {
      const frame = root.getObjectByName('Exhibit ' + o.hero)!;
      if (!suit) inside(frame, o.gear.weapon!, glass);
      else for (const slot of ['head', 'chest', 'hands']) {
        if (!frame.getObjectByName('Mounted ' + slot)) throw new Error('Missing ' + active + ' ' + slot);
      }
    }
  }
  try {
    const rack: Outfit[] = [];
    for (const hero of CLASS_IDS) {
      const cls = CLASSES[hero];
      const wear = (slot: 'head' | 'chest' | 'hands') => makeItem({ slot, cls, base: basesFor(slot, cls)[0], rarity: 'epic' });
      const suit = { head: wear('head'), chest: wear('chest'), hands: wear('hands') };
      for (const base of basesFor('weapon', cls)) for (const school of cls.schools?.roll ?? [undefined]) {
        const weapon = makeItem({ slot: 'weapon', cls, base, school, rarity: 'rare' });
        const o = { hero, gear: gearOf(cls, { weapon, ...suit }), dye: null };
        if (!rack.some(a => a.hero === hero)) rack.push(o);
        await show('weaponCase', [o]);
        pictures.push(await lab.screenNow('glass-' + base.replaceAll(' ', '-') + (school ? '-' + school : ''), [], crop));
      }
      await show('armour', [{ hero, gear: gearOf(cls, suit), dye: null }]);
      pictures.push(await lab.screenNow('suit-' + hero, [], crop));
    }
    await show('rack', rack);
    pictures.push(await lab.screenNow('rack-all', [], crop));
    visit.exhibits = { active: 'mage', outfits: [] };
    await lab.step(3);
    if (rack.some(o => furnitureNode('rack').getObjectByName('Exhibit ' + o.hero))) throw new Error('Stale rack');

    // Now use the local player's equipped slot. Swapping and removing gear
    // while the display stays in view must update it without reopening the room.
    visitHome('');
    const profile = G.profile, equipped = profile.equipped, cls = CLASSES[profile.classId];
    const key = 'Exhibit ' + profile.classId;
    const root = furnitureNode('weaponCase');
    try {
      writeHome({ weaponCase: { x, z, turn: 1 } });
      for (const base of basesFor('weapon', cls).slice(0, 2)) {
        const weapon = makeItem({ slot: 'weapon', cls, base, rarity: 'legendary' });
        profile.equipped = { ...equipped, weapon };
        await lab.step(2);
        for (let n = 0; n < 100 && !root.getObjectByName(key); n++) await lab.step(2);
        const frame = root.getObjectByName(key);
        if (!frame || profile.equipped.weapon !== weapon) throw new Error('Equipped item not copied');
        inside(frame, base, true);
      }
      profile.equipped = { ...equipped, weapon: undefined };
      await lab.step(2);
      if (root.getObjectByName(key)) throw new Error('Case kept unequipped gear');
    } finally { profile.equipped = equipped; }
  } finally {
    visitHome('');
    invitations.delete(name);
    writeHome();
  }
}

// A square screen asks for the full set of portraits. Use the same real room, lighting and
// finish as placement. Keep the camera on the front joinery and the editor outside the crop.
// Read the actual skinned pad in the key's hinged frame, independently of
// the wrist solver. A moving key and a hovering player used to pass together.
function checkStrike(root: Node, seen: Set<string>, misses: string[]) {
  const { hands, joints } = G.player.model;
  const t = recitalClock.elapsed;
  for (const left of [true, false]) {
    const h = left ? hands!.L : hands!.R;
    const mesh = h.bareSkin?.visible ? h.bareSkin : h.skin;
    const skin = mesh.geometry.attributes.skinIndex;
    for (const [at, key, , finger, other] of left ? spinetScore.bass : spinetScore.treble) {
      if (t < at || t > at + .052) continue;
      for (const digit of [finger, other]) {
        if (digit === undefined) continue;
        const id = key + (left ? -1 : 1) * (digit - finger);
        const label = at + '/' + id;
        if (seen.has(label)) continue;
        seen.add(label);
        const cap = root.getObjectByName('Ivory ' + id)!;
        const pad = new Vec3(0, Infinity, 0), q = new Vec3();
        for (let k = 0; k < skin.count; k++) {
          if (skin.getX(k) !== 3 + digit * 3) continue;
          cap.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(k, q)));
          if (q.y < pad.y) pad.copy(q);
        }
        if (cap.rotation.x < .055 || Math.abs(pad.x) > .01 || Math.abs(pad.y - .041) > .003
          || pad.z < .14 || pad.z > .222) {
          misses.push(label + ' x/gap/z mm ' + [pad.x, pad.y - .041, pad.z].map(v => Math.round(v * 1000)));
        }
      }
    }
  }
  if (t > 0 && t < 25) {
    for (const left of [true, false]) {
      const joint = left ? joints!.handL : joints!.handR;
      const { radial, pronation } = wristAngles(joint.quaternion, left);
      if ((radial < -31 || radial > 21 || Math.abs(pronation) > 91) && misses.length < 8) {
        misses.push((left ? 'L' : 'R') + ' wrist ' + [radial, pronation].map(Math.round) + ' at ' + t.toFixed(2));
      }
    }
    if (G.player.model.carried?.some(n => n.visible)) throw new Error('Gear at the keyboard');
  }
  const thumbs = [hands!.L, hands!.R].map(h => h.thumb.j[2].localToWorld(new Vec3(0, -.017, 0)));
  if (t > 0 && t < 25 && thumbs[0].distanceTo(thumbs[1]) < .027 && misses.length < 8) {
    misses.push('Thumb clearance at ' + t.toFixed(2) + ' = ' + Math.round(1000 * thumbs[0].distanceTo(thumbs[1])) + ' mm');
  }
  const head = joints!.head, face = head.localToWorld(new Vec3(0, 0, 1)).sub(head.getWorldPosition(new Vec3()));
  if (t > 0 && t < 25 && face.y > -.28) throw new Error('Pianist looking above the keys ' + t + ' ' + face.y);
}

async function recital(lab: Lab) {
  const x = 1.25, z = 7.25, p = G.player;
  await lab.press('Escape');
  await lab.step(5);
  p.sits = true;
  recitalClock.simulated = true;
  const film = innerWidth === 640, close = innerWidth === 672;
  const seen = new Set<string>(), misses: string[] = [];
  const place = { x, z, turn: 0 };
  const layout = { war: { x: 3.3, z: 4.5, turn: 0 }, red: { x: 0, z: 0, turn: 0, stored: true } };
  writeHome({ ...layout, spinet: place });
  await standAt(lab, x, z + 1.49, Math.PI);
  const seat = G.arena.seats.find(s => s.piano);
  const root = furnitureNode('spinet');
  const hands = { pos: new Vec3(x + .846, 1.92, z + 1.418), look: new Vec3(x + .05, .802, z + .34), fov: 33 };
  const aim = new Vec3(x, .78, z + .32);
  await lab.step(12, () => ({ aim }));
  if (!seat || !p.sitting.pianoHint || !p.sitting.pointed) throw new Error('Missing piano prompt');
  await lab.step(1, () => ({ aim, keys: ['e'] }));
  const crop = { x: 0, y: 0, width: innerWidth, height: innerHeight };
  let played = 0, down = 0, reach = 0;
  const stride = close ? 2 : film ? 4 : 3;
  let orbit: Vec3 | undefined;
  let captured = 0;
  for (let frame = 0; frame < (film || close ? 2040 : 1728); frame += stride) {
    if (frame === 144 && !film && !close) {
      orbit = G.camera.position.clone();
      orbitBy(170);
    }
    if (frame === 195 && orbit) {
      if (cameraStaged() || G.camera.position.distanceTo(orbit) < .24) throw new Error('Camera locked at spinet');
      orbitBy(-170);
    }
    if (film) {
      if (frame === 216) stageCamera({ ...hands, ease: 1.12 });
      if (frame === 588) stageCamera({ pos: new Vec3(x - 2.34, 1.35, z + .48), look: new Vec3(x, .89, z + .46), fov: 43 }, true);
      if (frame === 928) stageCamera({ ...hands, pos: new Vec3(x - .88, 1.89, z + 1.41), fov: 36, ease: 1.46 });
      if (frame === 1420) stageCamera({ pos: new Vec3(x + 2.73, 1.67, z + 1.65), look: new Vec3(x, .832, z + .47), fov: 39 }, true);
    } else {
      if (frame === 240) stageCamera({ pos: new Vec3(x + 1.38, 1.31, z + .195), look: new Vec3(x, 1.07, z + .64), fov: 41 }, true);
      if (frame === 450) stageCamera({ pos: new Vec3(x + .328, 1.54, z + .417), look: new Vec3(x + .085, .806, z + .354), fov: 42 }, true);
      if (frame === 1410) stageCamera({ pos: new Vec3(x + .093, 1.495, z + .446), look: new Vec3(x + .02, .8, z + .37), fov: 41 }, true);
      if (frame === 1170) stageCamera({ pos: new Vec3(x - .49, 1.184, z + .59), look: new Vec3(x + .049, .814, z + .356), fov: 40 }, true);
    }
    await lab.step(stride);
    if (!film && !close && p.sitting.performing) checkStrike(root, seen, misses);
    if (p.sitting.performing) {
      played++;
      const r = p.model.joints!.handR.getWorldPosition(new Vec3());
      reach = Math.max(reach, Math.abs(r.x - x));
      if (root.children.length && root.getObjectByName('Ivory 15')?.rotation.x) down++;
    }
    if (film && played === 1 && p.sitting.performing) pictures.push(await lab.screenNow('down-' + frame, [], crop));
    if (close && recitalClock.elapsed >= 11.5 && recitalClock.elapsed < 25.1) {
      if (!captured) pictures.push(await lab.screenNow('cue-' + Math.round(recitalClock.elapsed * 1000), [], crop));
      pictures.push(await lab.screenNow('hands-' + String(captured++).padStart(3, '0'), [], crop));
    }
    if (film || (!close && [195, 306, 456, 651, 849, 1080, 1305, 1356, 1545].includes(frame))) {
      pictures.push(await lab.screenNow('recital-' + String(frame / stride).padStart(3, '0'), [], crop));
    }
  }
  if (!played || !down || reach < .105) throw new Error('No performance ' + [played, down, reach, p.pos.x, p.pos.z, recitalClock.elapsed]);
  if (!film && !close) {
    const strikes = [...spinetScore.bass, ...spinetScore.treble].reduce((n, v) => n + (v[4] === undefined ? 1 : 2), 0);
    if (seen.size !== strikes || misses.length) throw new Error('Spinet contacts ' + seen.size + '/' + strikes + ' ' + misses.join(' | '));
  }
  if ((film || close) && p.sitting.under) throw new Error('Did not stand after the final chord');
  if (!film && !close) await lab.step(5, () => ({ keys: ['w'] }));
  await lab.step(100);
  if (p.sitting.under || root.getObjectByName('Ivory 15')?.rotation.x) throw new Error('Piano did not release');
  p.sits = false;
  recitalClock.simulated = false;
  stageCamera(null, true);
}

// Use the same sight line within each set so a change of paint or light
// can be judged on the same wall. The moving stair shots are for review.
async function finishes(lab: Lab, moving = false) {
  const shift = roomAt('home');
  const room = (x: number, y: number, z: number) => new Vec3(x, y, z + shift);
  const size = Math.floor(innerWidth * .8), edge = (innerWidth - size) / 2;
  const crop = { x: edge, y: edge, width: size, height: size };
  for (const key of ['stairs', 'floor', 'walls', 'colour', 'light'] as const) {
    if (moving && key !== 'stairs') continue;
    for (let i = 0; i < FINISHES[key].length; i++) {
      const layout = { palette: { light: 1, [key]: i }, war: { x: 3.3, z: 4.5, turn: 0 },
        red: { x: 0, z: 0, turn: 0, stored: true }, sofa: { x: 1.25, z: 7.25, turn: 0 } };
      writeHome(layout);
      const shots = moving ? 42 : 1;
      for (let frame = 0; frame < shots; frame++) {
        const u = shots > 1 ? .5 - .5 * Math.cos(Math.PI * frame / (shots - 1)) : .5;
        const shot = key === 'stairs' ? { pos: room(1.9 + u, 3.45 + .42 * u, 3.67 - u * .57),
          look: room(-1.63, .77 + .41 * u, .91 - .4 * u), fov: 55 }
          : key === 'walls' ? { pos: room(1.05, 1.65, 1.41), look: room(-4.1, 1.86, .55), fov: 43 }
          : key === 'floor' ? { pos: new Vec3(1.21, 3.55, 9.91), look: new Vec3(.16, 0, 7.76), fov: 43 }
          : { pos: new Vec3(2.64, 1.57, 10.44), look: new Vec3(1.24, .675, 7.25), fov: 48 };
        stageCamera(shot, true);
        await lab.step(frame ? 3 : 8);
        const name = moving ? 'rail-' + i + '-' + String(frame).padStart(2, '0') : 'finish-' + key + '-' + i;
        pictures.push(await lab.screenNow(name, [], crop));
      }
    }
  }
  stageCamera(null, true);
}

const perches = ['macaw', 'blueTit', 'barnOwl'] as const;

// 860 checks the three occupants, 930/940/950 record the same motion one house at a time.
// The camera moves through the open door. Sample the actual merged joints, including the lower bill.
async function aviaries(lab: Lab, x: number, z: number, crop: { x: number; y: number; width: number; height: number }) {
  const film = innerWidth !== 860;
  for (const [i, id] of perches.entries()) {
    if (film && innerWidth !== 930 + i * 10) continue;
    writeHome({ palette: { light: 0 }, war: { x: 3.3, z: 4.5, turn: 0 },
      red: { x: 0, z: 0, turn: 0, stored: true }, [id]: { x, z, turn: 0 } });
    const root = furnitureNode(id);
    const head = root.getObjectByName('Bird head'), feet = root.getObjectByName('Perched feet');
    const wing = root.getObjectByName('Near wing'), bill = root.getObjectByName('Lower bill');
    if (!root.visible || !head || !feet || !wing || !bill) throw new Error('Lost moving joints on ' + id);
    const distance = [1.39, .836, 1.17][i], centre = [1.233, 1.063, 1.272][i];
    const h = [1.91, 1.63, 1.99][i];
    let raised = 0, gape = 0, travel = 0, glance = 0;
    const rest = wing.rotation.z, standing = feet.position.y;
    for (let frame = 0; frame < 156; frame++) {
      const approach = Math.min(1, Math.max(0, (frame - 4) / 30));
      const u = .5 - .5 * Math.cos(Math.PI * approach);
      const d = h * 2.77 + (distance - h * 2.77) * u;
      const yaw = .45 * (1 - u) + u * (.068 * Math.cos(frame * .024));
      const follow = id === 'blueTit' ? feet.position.x * .45 : 0;
      const look = new Vec3(x + u * follow, h * .52 + (centre - h * .52) * u, z);
      stageCamera({ pos: look.clone().add(new Vec3(d * Math.sin(yaw), d * (.151 - u * .081), d * Math.cos(yaw))),
        look, fov: 30 }, true);
      await lab.step(3);
      if (Math.abs(wing.rotation.z - rest) > .22) raised++;
      travel = Math.max(travel, feet.position.y - standing);
      glance = Math.max(glance, Math.abs(head.rotation.y));
      gape = Math.max(gape, Math.abs(bill.rotation.x), Math.abs(bill.rotation.z));
      if (film || [0, 36, 55, 84, 121, 132].includes(frame)) {
        pictures.push(await lab.screenNow(id + '-' + String(frame).padStart(3, '0'), [], crop));
      }
    }
    if (!raised || raised > 35 || gape < .18 || glance < .55 || (id === 'blueTit' && travel < .05))
      throw new Error(id + ' missing perch action ' + [raised, gape, glance, travel]);
  }
  stageCamera(null, true);
}

// The lid and the pile must move with the room object, then animate independently.
// Reading only the hinge angle would miss wood merged into the fixed box.
async function movedStash(lab: Lab) {
  const p = G.profile, { furniture, stash } = p;
  const at = { x: 2.25, z: 5.25, turn: 1 };
  const draft = { chest: at };
  if (problem(draft)) throw new Error('Stash placement: ' + problem(draft));
  const cls = G.player.cls;
  try {
    keepFurniture(p, draft);
    await goInto(lab, 'home');
    const chest = villageObject('chest')!, stand = offset(at, 0, .95);
    const body = furnitureNode('chest').getObjectByName('stash chest')!;
    const lid = body.getObjectByName('chest-lid')!, pile = body.getObjectByName('chest-hoard')!;
    const where = body.getWorldPosition(new Vec3());
    if (Math.hypot(where.x - at.x, where.z - at.z, chest.at[0] - at.x, chest.at[1] - at.z,
      chest.stand[0] - stand[0], chest.stand[1] - stand[1]) > .001) throw new Error('Stash stand or model stayed behind');
    const meshes = (node: Node) => {
      const parts: Mesh[] = [];
      node.traverse(child => { if (child instanceof Mesh) parts.push(child); });
      return parts;
    };
    const coins = meshes(pile).sort((a,b) => (b.geometry.index?.count ?? 0) - (a.geometry.index?.count ?? 0))[0];
    const lidParts = meshes(lid);
    if (lidParts.length < 4 || !coins) throw new Error('The moving parts were merged into the cabinet');
    const shot = async (name: string) => {
      const pos = body.localToWorld(new Vec3(-1.56, 2.26, 2.76));
      stageCamera({ pos, look: where.clone().setY(.609), fov: 36 }, true);
      await lab.step(4);
      pictures.push(await lab.screen('stash-' + name, [], { x: 98, y: 98, width: 784, height: 784 }));
      stageCamera(null, true);
    };
    p.stash = Array.from({ length: RUN.stores.stash }, () => makeItem({
      cls, slot: 'head', base: basesFor('head', cls)[0], rarity: 'rare',
    }));
    await standAt(lab, ...HOME_CHEST.stand, 0);
    await lab.step(60);
    if (lid.rotation.x || coins.geometry.drawRange.count) throw new Error('Stash opened at its old site');
    await shot('shut');
    const approach = offset(at, .91, .97);
    await standAt(lab, ...approach, Math.PI);
    await lab.step(60);
    if (lid.rotation.x > -1.39 || pile.scale.y < .99 || coins.geometry.drawRange.count < 10000)
      throw new Error('Moved stash stayed shut or failed to raise its gold');
    await shot('open');
    await standAt(lab, ...stand, -Math.PI * .75);
    await lab.press('KeyE');
    await lab.step(5);
    if (panelsOpen() !== 'chest') throw new Error('E at the new stand failed to open the stash');
    await lab.press('Escape');
    await lab.step(6);
    await standAt(lab, ...HOME_CHEST.stand, 0);
    await lab.step(60);
    if (lid.rotation.x || coins.geometry.drawRange.count || pile.scale.y >= .99) throw new Error('Stash did not settle closed');
    await shot('closed-again');
    p.stash = [];
    await lab.step(2);
    await standAt(lab, ...approach, Math.PI);
    await lab.step(60);
    if (lid.rotation.x > -1.39 || pile.scale.x > .01 || coins.geometry.drawRange.count)
      throw new Error('Moved stash failed to reopen empty');
    await shot('empty');
  } finally {
    stageCamera(null, true);
    Object.assign(p, { stash, furniture });
    saveProfile(p);
    writeHome();
  }
}

async function gallery(lab: Lab): Promise<void> {
  const size = Math.floor(innerHeight * .8), edge = (innerHeight - size) / 2;
  const x = 1.25, z = 7.25;
  const heights: Record<FurnitureId, number> = {
    bed: 1.1, blanket: .63, bedside: .62, runner: .018, press: 1.91, wash: 1,
    war: 1.04, chess: 1.07, round: .88, reading: 1.08, writing: 1.07, chest: .85,
    drawers: 1.02, stool: .52, clerk: .52, blue: .018, red: .018,
    trestle: 1.36, wing: 1.47, atlas: 2.04, lodge: .87, beacon: 1.64, marble: .95,
    sofa: 1.23, footstool: .43, bench: .97, clock: 2.37, apothecary: 1.45, bureau: 1.35, tideGlobe: 1.34,
    telescope: 1.72, harp: 1.75, citrus: 1.84, fern: 1.49, aviary: 1.78, screen: 1.84, mirror: 1.69,
    vanity: 1.75, cart: 1.12, cellar: 1.46, hutch: 1.94, fountain: 1.1, music: 1.43, mosaic: .8,
    rack: 1.58, weaponCase: 1.34, armour: 1.97, spinet: 1.51, loom: 1.73,
    wheel: 1.29, voyager: 1.69, chart: 1.66, orrery: 1.65, kettle: 1.4,
    briarBed: 1.24, willowBed: 1.1, moonBed: 1.23, posyTable: .61, pearlTable: .62, starTable: .64,
    lancet: 1.55, hart: 1.28, thorn: 1.69, coral: 1.01, vesperBed: 1.81,
    feast: .81, octagon: .78, braid: .49, fold: .64, lily: .69,
    wardens: 2.05, coffer: .74, roseLight: 1.86, vigil: 1.56, bower: 2.05,
    macaw: 1.91, blueTit: 1.63, barnOwl: 1.99,
    garnetWeave: .018, reedWeave: .018, nightWeave: .018,
    oven: 1.21, pantry: 1.68, rose: 1.93, lantern: 1.72, chaise: 1.09,
  };
  await standAt(lab, 3.8, -1.6, 0);
  if ([860, 930, 940, 950].includes(innerWidth)) return aviaries(lab, x, z, { x: edge, y: edge, width: size, height: size });
  if (innerWidth === 800) return finishes(lab, true);
  if (innerWidth === 960) return exhibits(lab);
  if (innerWidth === 640 || innerWidth === 672 || innerWidth === 840) return recital(lab);
  const details = innerWidth === 880;
  if (details) {
    const shift = roomAt('home');
    showHomeDecor(new Map([['mantel-3', 'pearls']]));
    const necklace = homeDecor().find(p => p.shown && p.spot === 'mantel-3');
    if (!necklace?.piece.visible) throw new Error('Missing mantel necklace');
    const gem = necklace.piece.getWorldPosition(new Vec3());
    gem.y += .116;
    const close = { pos: gem.clone().add(new Vec3(-.612, .488, .028)), look: gem, fov: 29 };
    stageCamera(close, true);
    let flames = 0;
    G.arena.rooms.home!.group.traverse(node => {
      if (!node.userData.fireFlames) return;
      flames++;
      const u = node.userData.flames;
      if (u.uBox.value.y + u.uCentre.value.y > 1.001) throw new Error('Flames above the hearth opening');
    });
    if (!flames) throw new Error('No live hearth');
    for (const tick of [1, 2, 3]) {
      await lab.step(28);
      pictures.push(await lab.screenNow('shelf-' + tick, [], { x: edge, y: edge, width: size, height: size }));
    }
    stageCamera({ pos: gem.clone().add(new Vec3(-3.41, .324, .9)), look: gem.clone().add(new Vec3(0, -.651, .19)), fov: 39 }, true);
    await lab.step(4);
    pictures.push(await lab.screenNow('hearth', [], { x: edge, y: edge, width: size, height: size }));
    for (const stairs of [0, 1, 2]) {
      writeHome({ palette: { light: 1, stairs, floor: [0, 4, 5][stairs], walls: [0, 6, 9][stairs] } });
      stageCamera({ pos: new Vec3(2.35, 3.73, shift + 3.5), look: new Vec3(-1.63, .88, shift + .74), fov: 54 }, true);
      await lab.step(5);
      let panels = 0;
      G.arena.rooms.home!.group.traverse(o => {
        if (o.userData.railStyle === undefined) return;
        if (o.visible !== (o.userData.railStyle === stairs)) throw new Error('Stale railing');
        if (o.visible) panels++;
      });
      if (panels !== 3) throw new Error('Lost spindles ' + panels);
      pictures.push(await lab.screenNow('stairs-' + stairs, [], { x: edge, y: edge, width: size, height: size }));
    }
  }
  if (innerWidth === 920) {
    const { x0, x1, z0, z1 } = HOME_LOFT.bed;
    const at = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, loft: true, turn: 0 };
    for (const [i, id] of (['briarBed', 'willowBed', 'moonBed'] as const).entries()) {
      const tab = ['posyTable', 'pearlTable', 'starTable'][i];
      const layout = { bed: { ...at, stored: true }, [id]: at, [tab]: { x: 1.1, z: -2.9, turn: 0, loft: true },
        runner: { ...at, stored: true }, reedWeave: { x: 3.3, z: -2.16, turn: 0, loft: true } };
      const blocked = problem(layout);
      if (blocked) throw new Error(id + ' loft ' + blocked);
    }
    await finishes(lab);
  }
  const portrait = innerWidth === 720;
  const originals = innerWidth === 980;
  const catalogue = innerWidth === 1000 || originals;
  for (const id of catalogue ? furnitureIds : designs) {
    if (originals && furnishing(id).ordered) continue;
    if (innerWidth === 1080 && !(id in guildPieces)) continue;
    if (innerWidth === 920 && !id.endsWith('Bed') && !id.endsWith('Table') && !id.endsWith('Weave')) continue;
    if (details && id !== 'chart' && id !== 'aviary') continue;
    if (portrait && id !== 'aviary') continue;
    const h = heights[id], piece = furnishing(id);
    const yaw = ['reading', 'writing', 'drawers'].includes(id) ? 2 : 0;
    const w = yaw ? piece.d : piece.w, d = yaw ? piece.w : piece.d;
    const bed = id.endsWith('Bed') || id === 'bed';
    const turn = piece.rug ? 0 : id === 'vesperBed' ? -.85 : bed ? -.49 : id === 'screen' || id === 'harp' || id === 'rack' ? .15 : .45;
    const pitch = piece.rug ? 1.32 : id === 'vesperBed' ? .325 : bed ? .57 : h > 1.4 ? .185 : h < .9 || id === 'war' || id === 'chess' ? .53 : .325;
    const distance = Math.max(w * .91 + d * .48, h * Math.cos(pitch) + d * Math.sin(pitch)) * 2.85;
    const look = new Vec3(x, h * .52, z);
    const pos = look.clone().add(new Vec3(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch),
      Math.cos(turn) * Math.cos(pitch)).multiplyScalar(distance));
    writeHome({ palette: { light: 1 }, war: { x: 3.3, z: 4.5, turn: 0 },
      red: { x: 0, z: 0, turn: 0, stored: true }, [id]: { x, z, turn: yaw, ...(id === 'trestle' && { top: 2 }) } });
    stageCamera({ pos, look, fov: 30 }, true);
    await lab.step(5);
    if (!furnitureNode(id).visible) throw new Error('Missing delivery: ' + id);
    if (id === 'wing' || id === 'hart' || id === 'lancet' || id === 'thorn') {
      const seat = G.arena.seats.find(s => s.outline.some(o => o.root === furnitureNode(id)));
      if (!seat || !seatSpot(seat, x, z + 1, .28)) throw new Error('Cannot sit on ' + id);
    }
    if (id === 'weaponCase' || id === 'rack' || id === 'armour') {
      for (let n = 0; n < 45 && !furnitureNode(id).getObjectByName('Exhibit ' + G.profile.classId); n++) await lab.step(2);
    }
    const tops = furnitureNode(id).children.filter(child => child.userData.tabletop && child.visible);
    if (tops.length !== (id === 'trestle' ? 1 : 0)) throw new Error('Overlapping tabletop displays on ' + id);
    const crop = { x: edge, y: edge, width: size, height: size };
    pictures.push(await lab.screen('piece-' + id, [], crop));
    if (catalogue) continue;
    if (id !== 'aviary' && id !== 'fountain') continue;
    const wing = id === 'aviary';
    const moving = furnitureNode(id).getObjectByName(wing ? 'Dove wing' : 'Lily ripple');
    if (!moving) throw new Error('Room merge lost moving parts on ' + id);
    // A square 900 viewport records a close-up. Sample one full perch cycle,
    // even on a still run, so a constantly beating wing fails too.
    const record = lab.captureScreens && (portrait || innerWidth === 900);
    if (wing) {
      const target = new Vec3(x, 1.15, z);
      stageCamera({ pos: target.clone().add(new Vec3(.085, .079, 1.41)), look: target, fov: 30 }, true);
      await lab.step(3);
      pictures.push(await lab.screenNow('perched', [], crop));
      if (details) continue;
    } else if (record) {
      const target = new Vec3(x, .534, z);
      stageCamera({ pos: target.clone().add(new Vec3(.627, 1.47, 2.887)), look: target, fov: 30 }, true);
    }
    const feet = furnitureNode(id).getObjectByName('Dove feet'), head = furnitureNode(id).getObjectByName('Dove head');
    let hop = 0, preen = 0, peck = 0;
    let low = Infinity, high = -Infinity, raised = 0;
    const duration = wing ? Math.round(60 * DOVE_CYCLE) : 150;
    for (let time = 0; time < duration;) {
      const film = record && time < (wing ? 548 : 150);
      const step = Math.min(duration - time, film ? (wing ? 3 : 2) : 6);
      await lab.step(step);
      const value = wing ? moving.rotation.z : moving.scale.x;
      low = Math.min(low, value);
      high = Math.max(high, value);
      if (value > .01) raised += step;
      if (feet && head) {
        hop = Math.max(hop, feet.position.y);
        preen = Math.max(preen, head.rotation.y);
        peck = Math.max(peck, head.rotation.z);
      }
      if (film) pictures.push(await lab.screenNow(id + '-motion-' + String(time / (wing ? 3 : 2)).padStart(3, '0'), [], crop));
      time += step;
    }
    if (high - low < (wing ? .94 : .75)) throw new Error('No full motion on ' + id + ': ' + (high - low));
    if (wing && (hop < .064 || preen < 1.45 || peck < .4)) throw new Error('Missing dove hop, preen or peck');
    if (wing && raised / duration > .1) throw new Error('Dove no longer rests between stretches');
  }
}

async function previewFrame(lab: Lab, previous?: string) {
  const pic = el('.db-pic');
  for (let i = 0; i < 60; i++) {
    await lab.step(2);
    await window.__labClock.realFrame();
    if (pic.dataset.frame && pic.dataset.frame !== previous) return;
  }
  throw new Error('No new showroom picture after ' + previous);
}

async function turnPreview(lab: Lab, frames: number) {
  await previewFrame(lab);
  const target = el('.db-pic'), rect = drawnAt(target)!;
  if (!rect || rect.w < 100) throw new Error('Missing large furniture preview');
  const start = { x: rect.x + .16 * rect.w, y: rect.y + .38 * rect.h };
  const touch = innerWidth === 390 && innerHeight === 844;
  if (touch) await lab.touchDown(start);
  else await lab.mouseDown(start);
  let at = start;
  for (let i = 1; i <= frames; i++) {
    const before = target.dataset.frame;
    const t = i / frames;
    at = { x: start.x + rect.w * .91 * t, y: start.y + rect.h * (.13 * Math.sin(t * Math.PI * 2) - .07 * t) };
    if (touch) await lab.touchMove(at);
    else await lab.mouseTo(at);
    await previewFrame(lab, before);
    if (frames > 1) pictures.push(await lab.screenNow('turn-' + String(i - 1).padStart(2, '0')));
  }
  if (touch) await lab.touchUp();
  else await lab.mouseUp(at);
}

// 1152x660 is the short shop detail check. Include the actual purchase
// preview, then look at the floor display under the shop's own lights.
async function shopDetails(lab: Lab) {
  const now = shopNow();
  try {
    for (let i = 0; i < 10 && !furnitureLot(shopDay()).includes('telescope'); i++) {
      holdShopClock(shopNow() + RESTOCK_EVERY);
    }
    showFurnitureList();
    await lab.step(6);
    await lab.clickOn(el('.db-card img[data-curio=telescope]').closest('button')!);
    await previewFrame(lab);
    await lab.step(6);
    pictures.push(await lab.screen('star-finder'));
    await lab.press('Escape');
    await lab.step(6);
    if (!el('#merchant').classList.contains('hidden')) await lab.press('Escape');
    await lab.step(6);
    const room = G.arena.rooms.merchant.group;
    const suit = room.getObjectByName('armour stand');
    if (!suit) throw new Error('Missing armour display in the shop');
    const look = suit.localToWorld(new Vec3(0, 1.17, 0));
    const pos = suit.localToWorld(new Vec3(.45, 1.44, 1.94));
    stageCamera({ pos, look, fov: 36 }, true);
    await lab.step(8);
    pictures.push(await lab.screen('shop-armour'));
    stageCamera(null, true);
    await goInto(lab, 'home');
    writeHome({ telescope: { x: .05, z: 6.75, turn: 0 } });
    stageCamera({ pos: new Vec3(2.37, 1.78, 9.24), look: new Vec3(.05, .91, 6.75), fov: 35 }, true);
    await lab.step(8);
    pictures.push(await lab.screen('star-finder-home'));
  } finally {
    holdShopClock(now);
    stageCamera(null, true);
  }
}

async function workshop(lab: Lab) {
  await lab.press('Escape');
  await lab.step(6);
  await goInto(lab, 'home');
  const x = .05, z = 6.75, place = { x, z, turn: 0 };
  const view = (dx: number, h: number, dz: number, y: number, fov: number, front = 0) =>
    stageCamera({ pos: new Vec3(x + dx, h, z + dz), look: new Vec3(x, y, z + front), fov }, true);
  writeHome({ oven: place });
  view(.115, 1.72, .91, .922, 38, .054);
  await lab.step(8);
  pictures.push(await lab.screen('bakers-counter'));
  writeHome({ tideGlobe: place });
  view(.21, 1.26, 1.29, .82, 41);
  await lab.step(8);
  pictures.push(await lab.screen('tide-globe'));
  stageCamera(null, true);
  writeHome({ kettle: place });
  const still = villageObject('homeStill')!, tap = furnitureNode('kettle');
  await standAt(lab, ...still.stand, Math.PI);
  const aim = new Vec3(x, 1, z);
  await lab.step(6, () => ({ aim }));
  await lab.step(1, () => ({ aim, keys: ['e'] }));
  view(1.57, 1.87, 1.01, 1.12, 46, .45);
  const valve = tap.getObjectByName('still valve')!, stream = tap.getObjectByName('still stream')!;
  const surface = tap.getObjectByName('still cup')!;
  const vessel = tap.getObjectByName('still vessel')!;
  const hero = G.player, startPos = hero.pos.clone();
  const film = innerWidth === 1152;
  let atLips = 0, walked = 0;
  const walking = () => { hero.walkTo = new Vec3(x + 3, 0, z + .78); };
  const along = () => new Vec3(hero.pos.x + 2, 1, hero.pos.z);
  const hip = () => measureBody(hero.model.joints!)['hipL.flexion'];
  let carrying = 0;
  // Read the rendered cylinders. A frozen mesh still accepts position and scale writes.
  const jet = stream instanceof Mesh ? stream : stream.children[0];
  const tea = surface instanceof Mesh ? surface : surface.children[0];
  if (!(jet instanceof Mesh && tea instanceof Mesh)) throw new Error('Lost the liquid meshes');
  let firstLevel = Infinity, lastLevel = -Infinity;
  const capture = async (start: number, end: number) => {
    for (let i = start; i < end; i++) {
      if (i === 89) {
        if (el('#drink-choice').classList.contains('hidden') || !vessel.visible || !surface.visible)
          throw new Error('No Drink choice with the full cup');
        walking();
      }
      const target = i < 89 ? aim : along();
      if (i === 100) hero.walkTo = null;
      if (i === 121 && !film) await lab.clickOn(el('#drink-choice [data-pick="drink"]'));
      await lab.step(3, () => ({ aim: target, keys: i === 121 && film ? ['f'] : [] }));
      if (i >= 89 && i < 121 && vessel.visible && surface.visible) {
        walked = Math.max(walked, hero.pos.distanceTo(startPos));
        carrying = Math.min(carrying, hip());
      }
      if (i >= 121 && vessel.visible) {
        const lips = hero.model.root.getObjectByName('mouth')!.getWorldPosition(new Vec3());
        if (vessel.localToWorld(new Vec3(0, .087, .049)).distanceTo(lips) < .012) atLips++;
      }
      if (i >= 70) {
        const pan = .5 - .5 * Math.cos(Math.PI * Math.min(1, (i - 70) / 18));
        const u = Math.max(0, Math.min(1, (i - 105) / 18)), close = .5 - .5 * Math.cos(Math.PI * u);
        const look = new Vec3(x, 1.12, z + .45).lerp(new Vec3(hero.pos.x + .13, .96 + .41 * close, hero.pos.z), pan);
        const offset = new Vec3(1.95 - close * 1.24, .61 - close * .35, 2.5 - close * 1.24);
        // Follow the drinking hand in profile regardless of which way the walk ended.
        offset.applyAxisAngle(new Vec3(0, 1, 0), close * (hero.facing - Math.PI / 2));
        const end = look.clone().add(offset);
        stageCamera({ pos: new Vec3(x + 1.57, 1.87, z + 1.01).lerp(end, pan), look, fov: 46 - 4 * pan }, true);
      }
      if (stream.visible) {
        const top = tap.worldToLocal(jet.localToWorld(new Vec3(0, .5, 0)));
        const tip = tap.worldToLocal(jet.localToWorld(new Vec3(0, -.5, 0)));
        const level = tap.worldToLocal(tea.localToWorld(new Vec3()));
        if (top.distanceTo(new Vec3(.008, .958, .209)) > .001 || tip.y < .804 || tip.y > top.y
          || Math.hypot(tip.x - .008, tip.z - .209) > .001 || tip.y < level.y - .001)
          throw new Error('Still pouring outside the cup at frame ' + i + ', height ' + tip.y);
        if (surface.visible && tip.distanceTo(level) < .002) {
          firstLevel = Math.min(firstLevel, level.y);
          lastLevel = Math.max(lastLevel, level.y);
        }
      }
      if (film || [65, 73, 85, 100, 119, 136, 147, 169].includes(i))
        pictures.push(await lab.screenNow('draw-cup-' + String(i).padStart(3, '0'), [],
        { x: 0, y: 0, width: innerWidth, height: innerHeight }));
    }
  };
  await capture(0, 18);
  pictures.push(await lab.screen('still-reach'));
  await capture(18, 33);
  pictures.push(await lab.screen('still-pour'));
  if (!stream.visible || valve.rotation.y < 1) throw new Error('Still failed to pour ' + valve.rotation.y + ' ' + G.arena.room);
  await capture(33, 72);
  if (lastLevel - firstLevel < .05 || lastLevel > .87) throw new Error('Still missed the rising surface');
  if (stream.visible || valve.rotation.y) throw new Error('Valve did not shut off');
  await capture(72, 178);
  if (walked < 1 || atLips < 12 || vessel.visible || surface.visible || !el('#drink-choice').classList.contains('hidden'))
    throw new Error('Cup carry, sip or release failed ' + [walked, atLips, vessel.visible, surface.visible]);
  if (!film) {
    // Repeat the same walk with empty hands to distinguish a gait warning from the carry pose.
    await standAt(lab, ...still.stand, Math.PI);
    await lab.step(6, () => ({ aim }));
    walking();
    let empty = 0;
    for (let i = 89; i < 121; i++) {
      if (i === 100) hero.walkTo = null;
      const target = along();
      await lab.step(3, () => ({ aim: target }));
      empty = Math.min(empty, hip());
    }
    if (hero.pos.distanceTo(startPos) < 1) throw new Error('Empty walk did not happen');
    pictures.push(await lab.screen('hip-carry-' + Math.round(carrying) + '-empty-' + Math.round(empty)));
  }
  writeHome();
  if (!still.away?.()) throw new Error('Stored still is usable');
  stageCamera(null, true);
}

// Two real purchases, their deadlines advanced only by the shop's held clock.
async function fragileDelivery(lab: Lab) {
  const start = shopNow(), p = G.profile;
  const click = async (selector: string) => {
    await lab.clickOn(el(selector));
    await lab.step(6);
  };
  const shot = async (name: string) => { pictures.push(await lab.screen('fragile-' + name)); };
  await click('.db-card[data-design=trestle]');
  await previewFrame(lab);
  await click('.db-buy');
  await click('[data-tab="curios"]');
  await waitCards(lab);
  await shot('shop');
  for (const grand of [true, false]) {
    const spot = shopShows().findIndex(id => id && !!DECOR[id].grand === grand);
    const id = shopShows()[spot]!;
    await click('.db-card[data-spot="' + spot + '"]');
    await lab.step(10);
    await shot('order-' + id);
    await click('.db-buy');
    if (el('.db-time').textContent !== '2:00' || shopShows()[spot]) throw new Error('Missing curio receipt');
    await shot('receipt-' + id);
    await click('.db-back');
  }
  await click('.db-list-close');
  const pending = Object.values(curioOrdersOf(peekProfile(p.classId, saveSlot())!));
  if (pending.length !== 2 || pending.some(o => o.at !== start + 120000 || slotCopies(p).has(o.id)))
    throw new Error('Early or missing curio');
  await goOut(lab);
  await goInto(lab, 'records');
  const crates = villageObject('odoDelivery')!;
  const [x, z] = crates.at;
  await standAt(lab, x + .27, z + .72, -2.78);
  const pile = G.arena.rooms.records.group.getObjectByName('Furniture delivery')!;
  holdShopClock(start + 119999);
  await lab.step(4);
  if (pile.visible || !crates.away?.()) throw new Error('Curios ready before two minutes');
  await lab.reduceMotion(false);
  const shotAt = (height: number) => stageCamera({ pos: new Vec3(x + 1.56, height + 1.17, z - .79),
    look: new Vec3(x, height, z), fov: 29 }, true);
  shotAt(.42);
  await lab.step(4);
  holdShopClock(start + 120000);
  const capture = async (first: number, end: number) => {
    for (let i = first; i < end; i++) {
      if (i >= 50) shotAt(.42 - .136 * Math.min(1, (i - 50) / 18));
      await lab.step(3);
      pictures.push(await lab.screenNow('unbox-' + String(i).padStart(3, '0')));
    }
  };
  await capture(0, 35);
  // A staged camera holds the old E target. Let proximity select the new arrival first.
  stageCamera(null, true);
  await lab.step(4);
  shotAt(.42);
  if (objectNear() !== crates) throw new Error('Expected delivery, near ' + objectNear()?.id + ' instead, at ' + crates.at);
  const [large, small] = pile.children;
  if (!large.visible || !small.visible || large.scale.x <= small.scale.x || !deliveryNoticeShown()
    || ![large, small].every(c => c.getObjectByName('Fragile stamp')?.visible)) throw new Error('Missing fragile cases');
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(1);
  if (!unpacking) throw new Error('E did not open fragile crates at ' + G.player.pos.x + ', ' + G.player.pos.z);
  await capture(35, 102);
  if (pile.visible || unpacking || !crates.away?.() || ordersOf(p).trestle !== start + 300000)
    throw new Error('Wrong delivery collected: ' + [pile.visible, unpacking, crates.away?.(), ordersOf(p).trestle, start]);
  for (const { id } of pending) {
    if (slotCopies(p).get(id) !== 1) throw new Error('Wrong copy count for ' + id);
    const item = homeDecor().find(o => o.id === id && o.shown);
    if (!item?.spot) throw new Error('Missing display for ' + id);
    const display = spotShot(item.spot, id, innerWidth / innerHeight, { side: 0, foot: 0 });
    stageCamera({ ...display, fov: 20 }, true);
    await lab.step(6);
    await shot('display-' + id);
  }
  stageCamera(null, true);
  await lab.reduceMotion(true);
  holdShopClock(start + 300000);
  await lab.step(5);
  if (!pile.visible || large.scale.x !== 1 || large.getObjectByName('Fragile stamp')?.visible)
    throw new Error('Furniture inherited fragile wrapping');
}

const STATE: Steps = {
  order: 283,
  async open(lab) {
    pictures.length = 0;
    await openDecorState(lab);
    await lab.clickOn(el('[data-tab="furniture"]'));
    await waitCards(lab);
  },
  async check(canary, lab) {
    const found = await screenShown('furniture', {
      named: 'Furniture', root: '#merchant', box: '#decor-buy .db-box',
      controls: '#decor-buy .db-card, #decor-buy .db-list-close', least: 3,
    }, canary, lab);
    if (canary || found.problems.length) return found;
    const profile = G.profile, { furniture, furnitureOrders, inventory, curioOrders, decor, decorShown, odoSold } = profile;
    const click = async (s: string) => { await lab.clickOn(el(s)); await lab.step(4); };
    const fail = (message: string) => found.problems.push(message);
    const saved = () => peekProfile(profile.classId, saveSlot())!;
    const counter = shopNow(), crates = villageObject('odoDelivery')!;
    const stack = () => G.arena.rooms.records.group.getObjectByName('Furniture delivery')!;
    const visible = () => stack().visible;
    const blocked = () => G.arena.rooms.records.obstacles.some(o => Math.hypot(o.x - crates.at[0], o.z - crates.at[1]) < .001);
    const checkDrop = () => {
      const pos = stack().getWorldPosition(new Vec3());
      if (!visible() || !blocked() || crates.away?.() || Math.hypot(pos.x - crates.at[0], pos.z - crates.at[1]) > .001)
        fail('Homestead cases, footprint and pickup did not agree');
    };
    try {
      // A still of every floor piece in the same light, including the starter set.
      if (innerWidth === innerHeight && [980, 1000].includes(innerWidth)) {
        await lab.press('Escape');
        await lab.step(6);
        if (!el('#merchant').classList.contains('hidden')) await lab.press('Escape');
        await goInto(lab, 'home');
        try { await gallery(lab); }
        finally { stageCamera(null, true); writeHome(); }
        if (pictures.length !== furnitureIds.length - (innerWidth === 980 ? designs.length : 0)) fail('Incomplete furniture catalogue');
        if (innerWidth === 980) await movedStash(lab);
        return found;
      }
      if (innerWidth === 1152 && innerHeight === 660) {
        await shopDetails(lab);
        return found;
      }
      if (innerWidth === 1152 && innerHeight === 672) {
        await fragileDelivery(lab);
        return found;
      }
      if ((innerWidth === 1152 && innerHeight === 648) || (innerWidth === 960 && innerHeight === 544)) {
        await workshop(lab);
        return found;
      }
      const compact = !el('.db-prev').classList.contains('hidden');
      const day = shopDay(), lot = furnitureLot(day);
      const full = new Set(Array.from({ length: 11 }, (_, i) => furnitureLot(day + i)).flat());
      if (full.size !== designs.length || new Set(lot).size !== 10) throw new Error('Incomplete stock rotation');
      const verifyPage = async (ids: Design[]) => {
        await waitCards(lab);
        const cards = Array.from(document.querySelectorAll<HTMLImageElement>('.db-card img'));
        if (cards.length !== ids.length || cards.some((img, i) => img.dataset.curio !== ids[i] || !img.naturalWidth)) {
          throw new Error('Missing furniture ' + cards.map(img => img.dataset.curio));
        }
        for (const img of cards) if (await inkOf(img) < .016) fail('Blank furniture portrait for ' + img.dataset.curio);
      };
      if (compact) {
        for (let col = 0; col < categories.length; col++) {
          await verifyPage([lot[col], lot[col + categories.length]]);
          pictures.push(await lab.screen('furniture-range-' + col));
          await click('.db-next');
        }
      } else await verifyPage(lot);
      await click('.db-card[data-design=trestle]');
      holdShopClock(counter + RESTOCK_EVERY);
      await lab.step(6);
      if (!el('.db-one').classList.contains('off')) fail('Stale order across a daily refresh');
      const tomorrow = furnitureLot(day + 1);
      await verifyPage(compact ? [tomorrow[0], tomorrow[categories.length]] : tomorrow);
      pictures.push(await lab.screen('furniture-second'));
      holdShopClock(counter);
      await lab.step(6);
      await waitCards(lab);
      profile.furnitureOrders = { ...profile.furnitureOrders, atlas: 0 };
      await click('.db-card[data-design=trestle]');
      const film = innerWidth === 1152 && innerHeight === 720;
      const arrival = innerWidth === 1152 && innerHeight === 704;
      const directions = (innerWidth === 1152 && innerHeight === 688) || (innerWidth === 390 && innerHeight === 844);
      await previewFrame(lab);
      pictures.push(await lab.screen('furniture-order'));
      await turnPreview(lab, film ? 60 : 1);
      pictures.push(await lab.screen('furniture-turned'));
      const offered = '#decor-buy .db-given [data-id="furniture:atlas"]';
      if (el(offered).classList.contains('picked')) fail('Auto-fill offered furniture');
      await click(offered);
      if (document.querySelectorAll('.db-given .picked').length !== 1) fail('Trade-in charged suggested gear too');
      if (el('.db-buy').textContent !== 'Trade in') fail('No furniture trade-in');
      pictures.push(await lab.screen('furniture-trade-in'));
      await click('.db-buy');
      pictures.push(await lab.screen('furniture-wait'));
      if (el('.db-time').textContent !== '5:00') fail('Missing five-minute receipt');
      for (let sec = 1; sec <= 2; sec++) {
        holdShopClock(counter + sec * 1000);
        await lab.step(4);
        if (el('.db-time').textContent !== '4:' + (60 - sec)) fail('Frozen receipt countdown');
        if (film) pictures.push(await lab.screen('receipt-' + sec));
      }
      if (saved().furnitureOrders?.trestle !== counter + DELIVERY_MS || profile.inventory.length !== inventory.length || ordersOf(saved()).atlas !== undefined) {
        fail('The order did not take only the cabinet and persist its exact due time');
        return found;
      }
      const after = profile.inventory.length;
      await click('.db-back');
      if (!el('.db-card').classList.contains('db-paid') || el('.db-card .db-tag b').textContent !== '4:58') fail('Missing paid card');
      pictures.push(await lab.screen('furniture-paid'));
      await click('.db-card');
      if (!el('.db-buy').classList.contains('hidden') || profile.inventory.length !== after) fail('Offered a duplicate order');
      holdShopClock(counter + 20000);
      await click('.db-back');
      if (compact) { await click('.db-next'); await click('.db-next'); }
      await click('.db-card[data-design=beacon]');
      if (film) {
        await previewFrame(lab);
        pictures.push(await lab.screen('second-order'));
      }
      await click('.db-buy');
      if (saved().furnitureOrders?.beacon !== counter + DELIVERY_MS + 20000) fail('Lost the second order');
      if (film) {
        await click('.db-back');
        pictures.push(await lab.screen('two-orders'));
        await click('.db-list-close');
      } else await click('.db-close');
      await goOut(lab);
      holdShopClock(counter + DELIVERY_MS - 1000);
      await goInto(lab, 'merchant');
      await standAt(lab, ...villageObject('shopCounter')!.stand, Math.PI);
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(6);
      const reply = [...document.querySelectorAll<HTMLElement>('#talk .tk-reply')].find(b => b.textContent?.includes('Furniture'));
      if (!reply) throw new Error('Odo offered no furniture at his counter');
      await lab.clickOn(reply);
      await lab.step(6);
      if (el('.db-card .db-tag b').textContent !== '0:01') fail('Odo did not show one second remaining');
      if (film) pictures.push(await lab.screen('last-second'));
      await click('.db-list-close');
      const shop = G.arena.rooms.merchant.group;
      if (crates.room !== 'records' || shop.getObjectByName('Furniture delivery') || !shop.getObjectByName('Shop packing crates')?.visible)
        fail('Wrong destination or missing ordinary shop stock');
      if (!crates.away?.() || ordersOf(profile).trestle === 0) fail('Early delivery');
      if (directions) {
        const street = async (first: boolean) => {
          const { x, z, facing } = houseDoor('records');
          const approach = (distance: number, height: number) => new Vec3(x + distance * Math.sin(facing), height,
            z + distance * Math.cos(facing));
          const spot = approach(4.2, 0);
          await standAt(lab, spot.x, spot.z, facing + Math.PI);
          const floor = G.player.pos.y;
          stageCamera({ pos: approach(11, floor + 5), look: approach(1.6, floor + 1.6), fov: 43 }, true);
          await lab.step(5);
          holdShopClock(counter + DELIVERY_MS + (first ? 0 : 20000));
          await lab.step(26);
          if (deliveryWanted() !== first || !!deliveryMark() !== first) fail('Wrong first delivery label state');
          if (!deliveryNoticeShown().includes(first ? 'Harvest' : 'Vesper')) fail('Missing delivery notice');
          pictures.push(await lab.screen(first ? 'first-door' : 'later-door'));
          stageCamera(null, true);
        };
        await goOut(lab);
        await street(true);
        await goInto(lab, 'records');
        checkDrop();
        await standAt(lab, 1.18, crates.at[1] + .65, -1.57);
        if (!deliveryMark().includes('crates')) fail('No first directions inside');
        pictures.push(await lab.screen('first-home'));
        await standAt(lab, ...crates.stand, -2.32);
        await lab.step(1, () => ({ keys: ['e'] }));
        await lab.step(6);
        if (deliveryWanted() || deliveryMark() || deliveryNoticeShown() || visible()) fail('First marker not retired');
        await goOut(lab);
        if (innerWidth === 1152) {
          el('#btn-start').click();
          await lab.until(() => G.mode === 'run', 300, 'Failed to start the delivery battle');
          holdShopClock(counter + DELIVERY_MS + 20000);
          await lab.until(() => deliveryNoticeShown().includes('Vesper'), 420, 'No in-battle notice');
          await lab.until(() => !deliveryNoticeShown(), 600, 'The battle notice never cleared');
          await lab.abandonRun();
          await lab.step(24);
          if (!deliveryNoticeShown().includes('Vesper') || deliveryWanted()) fail('Missing reminder or repeated directions');
          pictures.push(await lab.screen('delivery-return'));
        }
        await street(false);
        await goInto(lab, 'records');
        checkDrop();
        await standAt(lab, 1.18, crates.at[1] + .65, -1.57);
        if (deliveryMark() || !visible()) fail('Later delivery marker or missing case');
        pictures.push(await lab.screen('later-home'));
        if (innerWidth === 1152) {
          await standAt(lab, ...crates.stand, -2.32);
          await lab.step(1, () => ({ keys: ['e'] }));
          await lab.step(6);
          if (visible() || deliveryNoticeShown() || saved().furnitureOrders?.beacon !== 0) fail('Reminder after pickup');
          if (blocked()) fail('Invisible obstacle after pickup');
          await goInto(lab, 'merchant');
          const { x, z } = shop.getObjectByName('Shop packing crates')!.getWorldPosition(new Vec3());
          await standAt(lab, 1.1, -.6, -1.57);
          for (const [i, a] of [0, -.86, 1.15].entries()) {
            stageCamera({ pos: new Vec3(x + 2.1 * Math.cos(a), 1.7, z + 2.1 * Math.sin(a)),
              look: new Vec3(x, .4, z), fov: 35 }, true);
            await lab.step(5);
            pictures.push(await lab.screen('packing-' + i));
          }
          stageCamera(null, true);
        }
        return found;
      }
      await goInto(lab, 'records');
      if (visible() || blocked() || !crates.away?.()) fail('Cases before the five-minute deadline');
      await standAt(lab, ...crates.stand, -Math.PI / 2);
      if (arrival) {
        pictures.push(await lab.screen('pickup-wide'));
        await standAt(lab, 1.52, 9.68, -1.8);
        await lab.reduceMotion(false);
        const [cx, cz] = crates.at;
        stageCamera({ pos: new Vec3(cx + 2.5, 1.98, cz - 1.36), look: new Vec3(cx, .92, cz), fov: 43 }, true);
        await lab.step(6);
        pictures.push(await lab.screen('delivery-space'));
        for (let i = 0; i < 60; i++) {
          if (i === 0 || i === 30) holdShopClock(counter + DELIVERY_MS + (i ? 20000 : 0));
          await lab.step(3);
          const crate = stack().getObjectByName('Consignment ' + (i < 30 ? 1 : 2))!;
          const base = i < 30 ? 0 : .65;
          if (i % 30 === 4 && crate.position.y < base + .24) fail('No falling crate');
          if (i % 30 === 26 && Math.abs(crate.position.y - base) > .001) fail('Crate did not settle');
          pictures.push(await lab.screenNow('stack-' + String(i).padStart(2, '0')));
        }
        checkDrop();
        const pile = stack();
        if (pile.children.filter(n => n.visible).length !== 2) fail('Two orders did not stack');
        stageCamera(null, true);
        await standAt(lab, cx + .38, cz + .97, -2.78);
        pictures.push(await lab.screen('delivery-stack'));
        // Follow the open case down the stack, clear of the collector's shoulder.
        const closeUp = (frame: number) => {
          const t = Math.min(1, Math.max(0, (frame / 20 - UNPACK_SECONDS + .42) / .62));
          const height = 1.09 - .43 * t * t * (3 - 2 * t);
          stageCamera({ pos: new Vec3(cx + 1.85, height + 1.69, cz - 1.34),
            look: new Vec3(cx, height, cz), fov: 31 }, true);
        };
        closeUp(0);
        await lab.step(5);
        await lab.step(1, () => ({ keys: ['e'] }));
        await lab.step(1);
        if (!unpacking || !crates.away?.() || ordersOf(profile).beacon !== 0 || ordersOf(profile).trestle !== 0) {
          fail('Collection did not grant both pieces and block repeated pickup');
        }
        for (let i = 0; i < Math.ceil(40 * UNPACK_SECONDS) + 5; i++) {
          closeUp(i);
          await lab.step(3);
          const lid = pile.getObjectByName('Delivery lid ' + (i < 30 ? 2 : 1))!;
          if ((i === 17 || i === 48) && lid.rotation.z < 1.35) fail('A lid stayed closed');
          if (i === 17 && pile.getObjectByName('Delivery lid 1')!.rotation.z > .01) fail('Opened through a crate');
          pictures.push(await lab.screenNow('opening-' + String(i).padStart(2, '0')));
        }
        if (unpacking || visible() || blocked() || deliveryWanted() || deliveryNoticeShown()) fail('Stale collection');
        stageCamera(null, true);
        await lab.reduceMotion(true);
        await lab.step(6);
        pictures.push(await lab.screen('delivery-collected'));
        return found;
      }
      holdShopClock(counter + DELIVERY_MS);
      await lab.step(8);
      checkDrop();
      if (ordersOf(profile).trestle === 0) fail('Missing cases or automatic pickup');
      await lab.step(45);
      pictures.push(await lab.screen('furniture-crates'));
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(5);
      if (saved().furnitureOrders?.trestle !== 0 || visible() || blocked() || !crates.away?.()) {
        fail('E at the delivery failed to put away the crates and grant the order');
        return found;
      }
      if (ordersOf(profile).beacon === 0) fail('The second order was granted early');
      await goOut(lab);
      await goInto(lab, 'merchant');
      holdShopClock(counter + DELIVERY_MS + 20000);
      await lab.step(6);
      if (!crates.away?.() || visible() || blocked() || !shop.getObjectByName('Shop packing crates')?.visible)
        fail('Ready order changed Odo’s stock or offered pickup at the shop');
      await goInto(lab, 'home');
      checkDrop();
      await standAt(lab, ...crates.stand, -Math.PI / 2);
      if (!visible() || crates.away?.()) fail('Second order missing on return');
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(4);
      if (ordersOf(profile).beacon !== 0 || visible()) fail('Second delivery not collected');
      await goOut(lab);
      await goInto(lab, 'home');
      const tour = innerWidth === 1024 && innerHeight === 640;
      const showcase = innerWidth === 1152 && innerHeight === 680 || innerWidth === 390 && innerHeight === 842
        || innerWidth === 844 && innerHeight === 390;
      if (showcase) profile.furnitureOrders = { ...profile.furnitureOrders, tideGlobe: 0, kettle: 0, oven: 0, weaponCase: 0, sofa: 0, pantry: 0 };
      if (tour) profile.furnitureOrders = { ...profile.furnitureOrders, briarBed: 0, willowBed: 0, vesperBed: 0, moonBed: 0 };
      await lab.press('KeyH');
      await lab.step(8);
      await click(action('more'));
      if (!el(action('wing')).classList.contains('hidden')) fail('Offered an unowned chair');
      if (film) pictures.push(await lab.screen('collected-furniture'));
      if (showcase) {
        for (const tab of ['stored', 'placed']) {
          if (tab === 'placed') await click(action(tab));
          const cards = [...document.querySelectorAll('.ar-piece:not(.hidden)')];
          const ready = () => cards.every(card => card.querySelector('img')?.naturalWidth && card.querySelector('.ar-cost')?.textContent);
          for (let i = 0; i < 80 && !ready(); i++) {
            await lab.step(2);
            await window.__labClock.realFrame();
          }
          if ((cards.length !== 4 && cards.length !== 2) || !ready()) fail('Missing ' + tab + ' photos or prices ' + cards.length);
          pictures.push(await lab.screen('shelf-' + tab));
          await click(action('next'));
          if (!cards.every(card => card.classList.contains('hidden'))) fail('Furniture page did not advance');
          await click(action('previous'));
        }
        await click(action('stored'));
      }
      await click(action('trestle'));
      const p = new Vec3(1.25, 0, 7.25).project(G.camera);
      await lab.tap({ x: (1 + p.x) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 });
      await lab.step(4);
      if (film) pictures.push(await lab.screen('placed-furniture'));
      if (!furnitureNode('trestle').visible) {
        fail('Could not place the delivery: ' + el('#arrange [role=status]').textContent);
        return found;
      }
      await click(action('more'));
      await click(action('top'));
      await click(action('top'));
      if (tour) pictures.push(await lab.screen('tour-furnish'));
      await click(action('finish'));
      if (tour) pictures.push(await lab.screen('tour-finishes'));
      for (const key of ['floor', 'walls', 'stairs', 'light', 'colour']) {
        await click(action(key));
        if (innerWidth > innerHeight) pictures.push(await lab.screen('choose-' + key));
      }
      pictures.push(await lab.screen('furniture-finishes'));
      await click(action('more'));
      if (tour) {
        await lab.tap({ x: innerWidth * .5, y: innerHeight * .48 });
        await lab.step(3);
        if (el(action('loft')).textContent !== 'Loft') await lab.tap({ x: innerWidth * .43, y: innerHeight * .4 });
        await lab.step(3);
        await lab.clickOn(el(action('loft')));
        for (let i = 0; i < 18; i++) {
          await lab.step(3);
          pictures.push(await lab.screenNow('loft-tour-' + String(i).padStart(2, '0'), [],
            { x: 0, y: 0, width: innerWidth, height: innerHeight }));
        }
        const bed = new Vec3(3.415, HOME_LOFT.top + .55, -3).project(G.camera);
        await lab.tap({ x: (1 + bed.x) * innerWidth / 2, y: (1 - bed.y) * innerHeight / 2 });
        await lab.step(4);
        for (const id of ['briarBed', 'vesperBed', 'willowBed', 'moonBed'] as const) {
          await click(action('more'));
          if (!el(action(id)).textContent?.startsWith('Swap for')) throw new Error('No bed selected ' + el('.ar-name').textContent);
          pictures.push(await lab.screen('swap-' + id));
          await click(action(id));
          if (!furnitureNode(id).visible || furnitureNode('bed').visible) throw new Error('Bed swap failed');
          pictures.push(await lab.screen('loft-' + id));
        }
        await click(action('undo'));
        if (!furnitureNode('willowBed').visible) fail('Could not undo the bed swap');
        await click(action('more'));
        await click(action('options'));
        await click(action('redo'));
      }
      await click(action('save'));
      const layout = furnitureOf(saved());
      if (tour && (!layout.moonBed?.loft || !layout.bed?.stored)) fail('Lost the replacement bed');
      if (layout.trestle?.top !== 2 || layout.trestle.z !== 7.25 || layout.palette?.floor !== 1
        || layout.palette.stairs !== 1 || layout.palette.light !== 1 || layout.palette.colour !== 1 || layout.palette.walls !== 1) {
        fail('Lost the tabletop, placement or finishes');
      }
      await lab.press('KeyH');
      await lab.step(6);
      pictures.push(await lab.screen('furniture-home'));
      if (innerWidth === innerHeight) await gallery(lab);
      if (innerWidth > innerHeight) {
        stageCamera({ pos: new Vec3(2.8, 2.25, 10.18), look: new Vec3(1.25, .71, 7.25), fov: 30 }, true);
        await lab.step(8);
        pictures.push(await lab.screen('furniture-detail'));
      }
    } finally {
      Object.assign(profile, { furniture, furnitureOrders, inventory, curioOrders, decor, decorShown, odoSold });
    }
    return found;
  },
  async pictures() { return pictures; },
  async close(lab) {
    await closeDecorState(lab);
    saveProfile(G.profile);
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
