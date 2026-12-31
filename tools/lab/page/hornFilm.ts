// `lab hornfilm`: the film of Odo's memory (src/game/hornFilm.ts), each shot held at moments of it and pictured:
// - those the shot is about are in the frame, whole heads in it, with nothing solid between them and the camera;
// - the camera stands inside nothing (a ray the other way through what's round it: the near plane's clear);
// - its set has ten lights, two casting, and no pipeline is asked for late as it plays;
// - played (`play`), every line is said, it ends back in the attic with the hero shown and let go, and E skips it.
// Its canary hides those a shot is about: every shot that is about someone must be caught.
import { G } from '../../../src/state';
import { LATE_PIPELINES, PIPELINES } from '../../../src/engine/pipelinesAside';
import { HORN_FILM, HORN_SHOTS, SHOT_STARTS, type HornShot } from '../../../src/data/hornFilm';
import { holdHornFilm, hornFilmPlaying, hornFilmShot, playHornFilm } from '../../../src/game/hornFilm';
import { intoRoomNow, readyEveryRoom } from '../../../src/game/rooms';
import { frameDarkened } from '../../../src/core/renderer';
import { ATTIC } from '../../../src/game/atticQuest';
import { captionSaid } from '../../../src/ui/sceneCaption';
import type { MemoryStage } from '../../../src/world/memory/stage';
import type { Actor } from '../../../src/world/memory/cast';
import { memoryStage } from '../../../src/world/roomLives/oldWall';
import type { Lab, Pictured, Report } from './lab';
import { inTheWay } from './inTheWay';
import { stonesInAir } from './hornStones';
import { PointLight, Vec3, type Node } from './sceneApi.ts';
import { toVillage } from './village';

/** What `lab hornfilm` is asked. */
export interface HornFilmOptions {
  shots: string[]; at: number[]; close: boolean; play: boolean; film: boolean; canary: boolean;
}

/** the nearest anything solid may stand to the camera (m), and a film's frames a second */
const CLEAR = 0.16, FILM_EVERY = 4;

/** Whom each shot is about, and from what share of it they're in it. */
interface About { who: string; node: Node; from: number; or?: Node[] }
const ABOUT: Record<HornShot['id'], (cast: MemoryStage['cast']) => About[]> = {
  father: (c) => [one('the father', c.father), one('the boy', c.boy)],
  torches: (c) => [one('the father', c.father, 0, 0.6), one('the boy', c.boy, 0, 0.6)],
  breach: (c) => [one('a Tollman', c.tollmen[4], 0.4)],
  cart: (c) => [one('the boy', c.boy)],
  mud: (c) => [{ who: 'the horn', node: c.muddy, from: 0 }, one('the captain', c.captain, 0.3)],
  blows: (c) => [one('the boy', c.boy)],
  windows: (c) => [one('the boy', c.boy, 0, 0.6)],
  line: (c) => [one('the farmer passed', c.farmers[2], 0.3, 0.6)],
  charge: (c) => [some('a farmer', c.farmers, 0.3, 0.7), some('a Tollman', c.tollmen, 0.3, 0.7)],
  dawn: (c) => [one('the boy', c.boy)],
};
const until = new WeakMap<object, number>();
function one(who: string, actor: Actor, from = 0, to = 1): About {
  const about = { who, node: actor.body.j.head, from };
  until.set(about, to);
  return about;
}
/** Any one of a crowd: in a melee this one or that is behind another. */
function some(who: string, [first, ...rest]: Actor[], from = 0, to = 1): About {
  const about: About = one(who, first, from, to);
  about.or = rest.map((a) => a.body.j.head);
  return about;
}

/** What's solid in the way from the camera to `to`, by name, or null. */
const hides = (to: Vec3, short: number): string | null =>
  inTheWay(G.camera.getWorldPosition(new Vec3()), to, 0.01, short);

/** Why a head isn't seen in the frame now, or null: it is. */
function unseen(node: Node): string | null {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return "isn't shown";
  const p = node.getWorldPosition(new Vec3()), [x, y] = p.clone().project(G.camera).toArray();
  if (Math.abs(x) > 0.95 || Math.abs(y) > 0.95) return `is out of the frame (${x.toFixed(2)}, ${y.toFixed(2)})`;
  const by = hides(p, 0.32);
  return by && `is hidden by ${by}`;
}

/** What's wrong with the shot as it's held now. */
function faultsOf(shot: HornShot, share: number, stage: MemoryStage): string[] {
  const faults: string[] = [], eye = G.camera.getWorldPosition(new Vec3()), p = new Vec3();
  for (const about of ABOUT[shot.id](stage.cast)) {
    if (share < about.from || share > (until.get(about) ?? 1)) continue;
    const wrong = [about.node, ...about.or ?? []].map(unseen);
    if (wrong.every((w) => w !== null)) faults.push(`${about.who} ${wrong[0]}`);
  }
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const near = hides(p.set(eye.x + dx * CLEAR, eye.y + dy * CLEAR, eye.z + dz * CLEAR), 0);
    if (near) {
      faults.push(`the camera is in ${near}`);
      break;
    }
  }
  return faults;
}

async function begun(lab: Lab): Promise<MemoryStage> {
  await toVillage(lab);
  G.profile.questAttic = ATTIC.done;
  await readyEveryRoom(['attic', 'oldWall']);
  intoRoomNow('attic');
  // (long enough for the last motes off the hidden mage's palm to go out)
  await lab.step(60);
  playHornFilm(() => undefined);
  if (!hornFilmPlaying()) throw new Error('lab hornfilm: the film never began');
  return memoryStage()!;
}

/** Each shot held at each share of it. */
async function held(lab: Lab, options: HornFilmOptions): Promise<Report> {
  const stage = await begun(lab), moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const lamps: PointLight[] = [];
  G.scene.traverse((n) => { if (n instanceof PointLight && n.name.startsWith('memory light')) lamps.push(n); });
  const casting = lamps.filter((l) => l.castShadow).length;
  if (lamps.length !== 10 || casting !== 2) problems.push(`the set has ${lamps.length} lights, ${casting} casting`);
  for (const [k, shot] of HORN_SHOTS.entries()) {
    if (options.shots.length && !options.shots.includes(shot.id)) continue;
    let caught = false;
    for (const share of options.at) {
      holdHornFilm(SHOT_STARTS[k] + share * shot.for);
      await lab.step(4);
      // (the film's clock never ran, and every picture was its first black frame)
      if (hornFilmShot() !== shot.id || frameDarkened() > 0) {
        problems.push(`${shot.id} at ${share}: the film isn't at it, or is dark`);
      }
      const about = ABOUT[shot.id](stage.cast).flatMap(({ node, or = [] }) => [node, ...or]);
      if (options.canary) for (const node of about) node.visible = false;
      const faults = faultsOf(shot, share, stage).map((f) => `${shot.id} at ${share}: ${f}`);
      if (options.canary) {
        caught ||= faults.some((f) => f.includes("isn't shown"));
        for (const node of about) node.visible = true;
      } else problems.push(...faults);
      moments.push(await lab.screen(`${shot.id} ${share}`, faults));
    }
    lines.push(`${shot.id}: ${shot.for} s, held at ${options.at.join(', ')}`);
    if (shot.id === 'windows') {
      const { stones, faults } = stonesInAir(options.canary);
      lines.push(`${stones} fallen stones, ${faults.length} in the air`);
      if (!options.canary) problems.push(...faults);
      else if (!faults.length) problems.push('canary: a stone lifted 2 m went unseen');
      if (!stones) problems.push('no fallen stone was found');
    }
    if (options.canary && !caught) problems.push(`canary: ${shot.id}: those it's about were hidden and not missed`);
  }
  return { text: lines.join('\n'), problems, moments };
}

/** The people and the horn, near. */
async function closeUps(lab: Lab): Promise<Report> {
  const stage = await begun(lab), moments: Pictured[] = [], { cast } = stage;
  const shot = async (
    label: string, at: number, node: Node, off: readonly [number, number, number], fov: number, up = 0,
  ): Promise<void> => {
    holdHornFilm(at);
    await lab.step(4);
    const look = node.getWorldPosition(new Vec3());
    look.y += up;
    const pos = look.clone().add(new Vec3(...off));
    holdHornFilm(at, { pos, look, fov });
    await lab.step(3);
    moments.push(await lab.screen(label));
  };
  const start = (id: HornShot['id'], share: number): number => {
    const k = HORN_SHOTS.findIndex((s) => s.id === id);
    return SHOT_STARTS[k] + share * HORN_SHOTS[k].for;
  };
  await shot('the horn', start('mud', 0.1), cast.muddy, [0.1, 0.55, 0.62], 40);
  await shot('the boy', start('dawn', 0.1), cast.boy.body.j.head, [0.15, 0.1, -0.95], 34, -0.1);
  await shot('the boy whole', start('dawn', 0.1), cast.boy.body.j.head, [1.2, 0.2, -2], 40, -0.45);
  await shot('he blows it', start('blows', 0.8), cast.boy.body.j.head, [-1.1, 0.05, -0.55], 40, -0.05);
  await shot('the father', start('father', 0.8), cast.father.body.j.head, [0.35, 0.05, -1.1], 36, -0.1);
  await shot('the captain', start('mud', 0.9), cast.captain.body.j.head, [-0.5, -0.2, 1.7], 42, -0.35);
  await shot('Tollmen', start('mud', 0.9), cast.tollmen[2].body.j.head, [0.6, -0.1, 2.6], 46, -0.4);
  await shot('farmers', start('line', 0.6), cast.farmers[1].body.j.head, [0.3, 0, -2.4], 48, -0.35);
  return { text: 'close ups', problems: [], moments };
}

/** Played from its top as a player sees it, then once more and skipped. */
async function played(lab: Lab, film: boolean): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], said = new Set<string>();
  await lab.reduceMotion(false);
  await begun(lab);
  const late = PIPELINES.late;
  let frames = 0;
  while (hornFilmPlaying() && frames < (HORN_FILM + 2) * 60) {
    if (film && frames % FILM_EVERY === 0) moments.push(await lab.screenNow(`hornfilm-${frames}`));
    await lab.step(1);
    const line = captionSaid();
    if (line) said.add(line);
    frames++;
  }
  const seconds = frames / 60;
  if (Math.abs(seconds - HORN_FILM) > 0.2) {
    problems.push(`it took ${seconds.toFixed(1)} s, not ${HORN_FILM.toFixed(1)}`);
  }
  const missing = HORN_SHOTS.flatMap((s) => (s.says && !said.has(s.says.text) ? [s.says.text] : []));
  problems.push(...missing.map((m) => `never said: ${m}`));
  if (PIPELINES.late > late) {
    const what = [...new Set(LATE_PIPELINES.slice(late - PIPELINES.late))].join('; ');
    problems.push(`${PIPELINES.late - late} pipelines asked for late: ${what}`);
  }
  const after = (how: string): void => {
    if (G.arena.room !== 'attic') problems.push(`${how}: he ended in ${G.arena.room ?? 'the village'}`);
    if (!G.player.obj.visible || G.player.inScene) problems.push(`${how}: he was not let go`);
  };
  after('played');
  if (!film) {
    playHornFilm(() => undefined);
    await lab.step(30);
    await lab.step(70, () => ({ keys: ['e'] }));
    if (hornFilmPlaying()) problems.push('E held did not skip it');
    after('skipped');
  }
  const text = `played in ${seconds.toFixed(1)} s, ${said.size} lines said, ${PIPELINES.late - late} late pipelines`;
  return { text, problems, moments };
}

/** The film held shot by shot, its people close up, or played through. */
export async function hornFilm(lab: Lab, options: HornFilmOptions): Promise<Report> {
  if (options.close) return closeUps(lab);
  if (options.play || options.film) return played(lab, options.film);
  return held(lab, options);
}
