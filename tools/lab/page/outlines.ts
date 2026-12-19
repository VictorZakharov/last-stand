// `lab outlines`: every kind of thing the game outlines, the outline held to its shape (`outlineShape.ts`): the hero
// in focus in hero selection (a hero frozen on his plinth, skinned), the hero in the village (skinned, moving), a foe
// in a fight (drawn as one: Quarry Mark's and a ping's outline go round one), a seat by the campfire (one instance of
// an instanced mesh), a card half cut out by its map's alpha, as a hero's hair cards are (outlined whole, its cut-out
// half stood inside the line: the engine's mask took no alpha), the foes of a crowd past the live rigs (drawn by their
// kind's one draw, outlined as its instances: no rig of their own, their silhouette the kind's draw hidden), a
// training dummy in the yard with the hero beside it (a held skill's target: none of its outline round him), a duel's
// rival (a stand-in no camera draws: the outline goes round his hero), and every seat in the village. The tavern's
// mug is a plain mesh, the simplest of them, and isn't stood at.
// Canaries: his outline read against the whole scene hidden (every pixel of it inside what changed: an edge inside
// the thing; his head alone can't be outlined, his body drawn as one on his root), and the outline round him read
// against his head alone (a shape far from the thing, as his glove was when the engine skinned the mask from the
// inverse of where he was bound), and the training dummy outlined with the hero beside it (the hero outlined with
// every target in style 0, as the engine read its lamps' flag as its outline's). His neighbour on the dais outlined
// with him went unseen: off the screen, the engine drew no line.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { CanvasTexture, DoubleSide, LitMaterial, Mesh, Vec3, shapes } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import { CAMPFIRE, YARD_DUMMIES } from '../../../src/data/village';
import type { Pictured } from './lab';
import { standAt } from './draws';
import { foeKind } from './death';
import { MAX_LIVE_RIGS, swarmWarmMeshes } from '../../../src/entities/models/swarmBank';
import { closeHeroSelect, openHeroSelect } from '../../../src/ui/heroSelect';
import { hallFocus, hallHeroes } from '../../../src/game/hall';
import { outline, type OutlineTarget } from '../../../src/ui/overlay/outline';
import { FAR_MOST, INSIDE_MOST, outlineShape, type OutlineShape } from './outlineShape';
import { percent } from './rustPlain';
import { lateCompiles } from '../../../src/core/shaders';
import { foeOutline } from '../../../src/combat/skills/targetOutline';
import { Rival } from '../../../src/entities/rival';

/** the hour the village is lit for (the late afternoon of the owner's pictures) */
const HOUR = 16;
/** the frames hero selection is given to show its hall, and a stand to settle */
const SELECT_FRAMES = 240;
const SETTLE_FRAMES = 60;
/** how far before him a foe rises (m), and the frames it's given to rise */
const FOE_AWAY = 4.5;
const RISE_FRAMES = 240;

/** A thing outlined: what's outlined, what's hidden for its silhouette, and what takes it away after. */
interface Outlined {
  targets: OutlineTarget[];
  roots: Node[];
  leave?: () => void;
}

/** A case of the command: its name, and how the thing is stood and named. */
interface Case {
  name: string;
  stand: (lab: Lab) => Promise<Outlined>;
}

/** The hero in focus in hero selection, as the mouse over him outlines him. */
async function hallHero(lab: Lab): Promise<Outlined> {
  await standAt(lab, { biome: G.arena.biome, view: 'top', village: true, hour: HOUR });
  openHeroSelect(G.player.cls.id);
  await lab.step(SELECT_FRAMES);
  const root = hallHeroes()[hallFocus()].player.obj;
  return { targets: [{ root }], roots: [root] };
}

/** The hero in the village, seen over his shoulder. */
async function villageHero(lab: Lab): Promise<Outlined> {
  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: HOUR });
  await lab.step(SETTLE_FRAMES);
  return { targets: [{ root: G.player.obj }], roots: [G.player.obj] };
}

/** A foe risen before him in the crypt, from above (Quarry Mark's and a ping's outline go round a foe). */
async function cryptFoe(lab: Lab): Promise<Outlined> {
  await standAt(lab, { biome: 'crypt', view: 'top', village: false });
  const ahead = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing)).multiplyScalar(FOE_AWAY);
  const foe = lab.spawnFoe(foeKind(), G.player.pos.clone().add(ahead));
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, 'outlines: the foe never rose');
  foe.dazed = 999;
  await lab.step(SETTLE_FRAMES);
  return { targets: [{ root: foe.obj }], roots: [foe.obj] };
}

/** how many husks stand in the crowd (more than the live rigs, so some are drawn by the crowd alone), on a ring how
 *  far from him towards the arena's middle (m: in the top view's frame, clear of the wall) and how wide (m) */
const CROWD = MAX_LIVE_RIGS + 8;
const CROWD_AWAY = 4;
const CROWD_RING = 2.5;

/** A crowd of husks risen before him in the crypt, from above: those past the live rigs, drawn by their kind's one
 *  draw, outlined as Strawman and Snarebloom Arrow outline them (their ids, `crowd`); their silhouette is the
 *  crowd's draws hidden (the rigged husks are drawn apart). */
async function crowdFoes(lab: Lab): Promise<Outlined> {
  await standAt(lab, { biome: 'crypt', view: 'top', village: false });
  const inwards = new Vec3(-G.player.pos.x, 0, -G.player.pos.z).normalize().multiplyScalar(CROWD_AWAY);
  const middle = G.player.pos.clone().add(inwards);
  const foes = Array.from({ length: CROWD }, (_, index) => {
    const turn = (index / CROWD) * Math.PI * 2;
    const spot = middle.clone().add(new Vec3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(CROWD_RING));
    return lab.spawnFoe('husk', spot);
  });
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_FRAMES, 'outlines: the crowd never rose');
  for (const foe of foes) foe.dazed = 999;
  await lab.step(SETTLE_FRAMES);
  const crowd = foes.filter((foe) => !foe.hasRig);
  if (!crowd.length) throw new Error('outlines: every husk of the crowd was given a rig');
  const [mesh, farMesh] = swarmWarmMeshes('husk');
  return { targets: crowd.map((foe) => ({ root: foe.obj, crowd: foe.id })), roots: [mesh, farMesh] };
}

/** A seat by the campfire outlined as the cursor on it outlines it: one instance of its logs. */
async function campfireSeat(lab: Lab): Promise<Outlined> {
  const by: [number, number] = [CAMPFIRE[0] + 1.4, CAMPFIRE[1] - 3.4];
  await standAt(lab, { biome: G.arena.biome, view: 'top', village: true, hour: HOUR, at: by });
  const seat = G.arena.seats.find((each) => each.outline.some((target) => target.instance !== undefined));
  if (!seat) throw new Error('outlines: no seat outlined by an instance in the village');
  await lab.step(SETTLE_FRAMES);
  return { targets: seat.outline, roots: seat.outline.map((target) => target.root) };
}

/** how far from the training dummy he stands (m), towards the yard's near side */
const DUMMY_AWAY = 3;

/** A training dummy in the village's yard, the hero stood beside it, from above: a held skill's preview outlines
 *  the dummy (as the ranger's drawn shot does), and none of the outline may go round him. */
async function yardDummy(lab: Lab): Promise<Outlined> {
  const [x, z] = YARD_DUMMIES[2];
  await standAt(lab, { biome: G.arena.biome, view: 'top', village: true, hour: HOUR, at: [x, z - DUMMY_AWAY] });
  await lab.step(SETTLE_FRAMES);
  const dummy = G.enemies.find((foe) => foe.meter && Math.hypot(foe.pos.x - x, foe.pos.z - z) < 0.3);
  if (!dummy) throw new Error('outlines: no training dummy in the yard');
  return { targets: [{ root: dummy.obj }], roots: [dummy.obj] };
}

/** A duel's rival as a held skill outlines him (`foeOutline`, as Quarry Mark, a ping and a preview name a foe): a
 *  stand-in for the hall's hero in focus, whose own column is never drawn, so the outline must go round the hero. */
async function duelRival(lab: Lab): Promise<Outlined> {
  const hero = await hallHero(lab);
  const shown = hallHeroes()[hallFocus()].player;
  const hooks = { stands: () => true, open: () => false, friend: () => false, dealt: () => {} };
  const rival = new Rival(shown, 'Rival', hooks);
  const named = foeOutline(rival);
  const target = 'isNode' in named ? { root: named } : named;
  return { targets: [target], roots: hero.roots, leave: () => rival.dispose() };
}

/** the card's side (m), how far before him it lies, and how high over the floor */
const CARD_SIDE = 2;
const CARD_AWAY = 3;
const CARD_HIGH = 0.05;
/** the card's map's side (px) and the alpha it cuts below, a hair card's */
const CARD_MAP = 64;
const CARD_CUT = 0.35;

/** A map whose left half is opaque and whose right half is clear: a card cut out down its middle. */
function halfClearMap(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_MAP;
  canvas.height = CARD_MAP;
  const paint = canvas.getContext('2d');
  if (!paint) throw new Error('outlines: no 2D canvas for the map of the card');
  paint.fillStyle = '#c8b89a';
  paint.fillRect(0, 0, CARD_MAP / 2, CARD_MAP);
  return new CanvasTexture(canvas);
}

/** A card lying before him in the crypt, from above, its right half cut out by its map's alpha. */
async function cutOutCard(lab: Lab): Promise<Outlined> {
  await standAt(lab, { biome: 'crypt', view: 'top', village: false });
  const material = new LitMaterial({ map: halfClearMap(), alphaTest: CARD_CUT, side: DoubleSide });
  const card = new Mesh(shapes.plane(CARD_SIDE, CARD_SIDE), material);
  const ahead = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing)).multiplyScalar(CARD_AWAY);
  card.position.copy(G.player.pos).add(ahead);
  card.position.y += CARD_HIGH;
  card.rotation.x = -Math.PI / 2;
  G.scene.add(card);
  await lab.step(SETTLE_FRAMES);
  const leave = (): void => {
    G.scene.remove(card);
    material.dispose();
  };
  return { targets: [{ root: card }], roots: [card], leave };
}

const CASES: Case[] = [
  { name: 'the hero in focus in hero selection', stand: hallHero },
  { name: 'the hero in the village', stand: villageHero },
  { name: 'a foe in the crypt', stand: cryptFoe },
  { name: 'the foes of a crowd', stand: crowdFoes },
  { name: 'a training dummy beside him', stand: yardDummy },
  { name: 'a duel\'s rival', stand: duelRival },
  { name: 'a seat by the campfire', stand: campfireSeat },
  { name: 'a card cut out by its map', stand: cutOutCard },
];

/** the outline's look in the pictures: hero selection's (white, a little soft) */
const PICTURED_COLOUR = 0xffffff;
const PICTURED_STRENGTH = 0.85;

/** The screen pictured with `targets` outlined as the game outlines them, for an A/B's pictures. */
async function outlinedPicture(lab: Lab, name: string, targets: OutlineTarget[]): Promise<Pictured> {
  try {
    for (let frame = 0; frame < 3; frame++) {
      outline(targets, PICTURED_COLOUR, PICTURED_STRENGTH);
      await lab.step(1);
    }
    return await lab.screen(name);
  } finally {
    outline(null);
  }
}

/** The line a shape is said in, and what's wrong with it. */
function judged(name: string, shape: OutlineShape): { line: string; wrong: string[] } {
  const line = `${name}: ${shape.pixels} pixels of outline, ${percent(shape.inside)} deep inside it, `
    + `${percent(shape.far)} far from it`;
  const wrong: string[] = [];
  if (shape.pixels === 0) wrong.push('no outline drawn');
  if (shape.inside > INSIDE_MOST) wrong.push(`${percent(shape.inside)} of the outline inside the thing`);
  if (shape.far > FAR_MOST) wrong.push(`${percent(shape.far)} of the outline far from the thing`);
  return { line, wrong };
}

/** The head of `root`'s hero: his mesh named `face` (`models/head.ts`). */
function headOf(root: Node): Mesh {
  const face = root.getObjectByName('face');
  if (!face) throw new Error('outlines: the hero has no face mesh');
  return face as Mesh;
}

/** The canaries, on the hall's hero: each a fault the shape must find. */
async function canaries(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    const hero = await hallHero(lab);
    const scene = G.scene.children.filter((child) => child.visible);
    const within = await outlineShape(lab, hero.targets, scene);
    lines.push(`canary, his outline read against the whole scene: ${percent(within.inside)} inside it`);
    if (within.inside <= INSIDE_MOST) problems.push('canary: an outline inside the thing went unseen');
    const stray = await outlineShape(lab, hero.targets, [headOf(hero.roots[0])]);
    lines.push(`canary, his outline read against his head alone: ${percent(stray.far)} far from it`);
    if (stray.far <= FAR_MOST) problems.push('canary: an outline far from the thing went unseen');
  } finally {
    closeHeroSelect();
  }
  const dummy = await yardDummy(lab);
  const withHim = await outlineShape(lab, [...dummy.targets, { root: G.player.obj }], dummy.roots);
  lines.push(`canary, the dummy outlined with him beside it: ${percent(withHim.far)} far from it`);
  if (withHim.far <= FAR_MOST) problems.push('canary: the hero outlined with the dummy went unseen');
  return { lines, problems };
}

/** how far from a seat towards the village's middle he stands to see it outlined (m) */
const SEAT_AWAY = 3;
/** the name of the pass over every seat in the village */
const EVERY_SEAT = 'every seat in the village';

/** Every seat of the village (a log, a stone, a bench, the floor by a fire: the cursor outlines each white as it
 *  points at it) outlined from beside it: a seat is parts of the village, not a root, and a part merged into the
 *  village's still draws is outlined by the engine only if its own draw is kept under it. Each must be drawn and none
 *  of it far from the seat; what lies inside is said, not judged: the fire's ring is outlined stone by stone round
 *  flames that blend (no outline's, rightly, but hidden with the seat), and a bench's and a table's gaps are
 *  narrower than a line deep inside is read by. */
async function everySeat(lab: Lab): Promise<{ lines: string[]; problems: string[]; moments: Pictured[] }> {
  await standAt(lab, { biome: G.arena.biome, view: 'top', village: true, hour: HOUR });
  const seats = G.arena.seats.filter((seat) => seat.outline.length > 0);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let held = 0;
  for (const [index, seat] of seats.entries()) {
    const middle = new Vec3((seat.ax + seat.bx) / 2, 0, (seat.az + seat.bz) / 2);
    const inwards = new Vec3(-middle.x, 0, -middle.z).normalize().multiplyScalar(SEAT_AWAY);
    const by: [number, number] = [middle.x + inwards.x, middle.z + inwards.z];
    await standAt(lab, { biome: G.arena.biome, view: 'top', village: true, hour: HOUR, at: by });
    await lab.step(SETTLE_FRAMES);
    const shown = G.arena.seats.find((each) => each.ax === seat.ax && each.az === seat.az) ?? seat;
    const roots = shown.outline.map((target) => target.root);
    const name = `seat ${index + 1} at ${middle.x.toFixed(1)}, ${middle.z.toFixed(1)}`;
    const { line, wrong: judgedWrong } = judged(name, await outlineShape(lab, shown.outline, roots));
    const wrong = judgedWrong.filter((one) => !one.includes('inside the thing'));
    if (judgedWrong.length !== wrong.length) lines.push(line);
    if (wrong.length) {
      lines.push(`${line}: ${wrong.join(', ')}`);
      problems.push(...wrong.map((one) => `${name}: ${one}`));
      moments.push(await outlinedPicture(lab, name, shown.outline));
    } else {
      held++;
    }
  }
  lines.unshift(`${EVERY_SEAT}: ${held} of ${seats.length} outlined round their shape`);
  return { lines, problems, moments };
}

/** The pipelines first asked for in play since `before` (the outline's own, for a material or a crowd's instances
 *  outlined first now: each made ahead of its first outline, or it compiles at a draw), each a problem. */
function askedLate(before: number): string[] {
  return lateCompiles.slice(before).map((late) => `a pipeline first asked for as it was outlined: ${late}`);
}

/** Every case whose name holds `only`, each outline's shape read; or the canaries. */
export async function outlines(lab: Lab, only: string, canary: boolean): Promise<{ lines: string[];
  problems: string[]; moments: Pictured[] }> {
  if (canary) return { ...await canaries(lab), moments: [] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const each of CASES.filter((one) => one.name.includes(only))) {
    let thing: Outlined | null = null;
    try {
      thing = await each.stand(lab);
      const lateBefore = lateCompiles.length;
      const { line, wrong } = judged(each.name, await outlineShape(lab, thing.targets, thing.roots));
      wrong.push(...askedLate(lateBefore));
      moments.push(await outlinedPicture(lab, each.name, thing.targets));
      lines.push(wrong.length ? `${line}: ${wrong.join(', ')}` : line);
      problems.push(...wrong.map((one) => `${each.name}: ${one}`));
    } finally {
      thing?.leave?.();
      closeHeroSelect();
    }
  }
  if (EVERY_SEAT.includes(only)) {
    const seats = await everySeat(lab);
    lines.push(...seats.lines);
    problems.push(...seats.problems);
    moments.push(...seats.moments);
  }
  return { lines, problems, moments };
}
