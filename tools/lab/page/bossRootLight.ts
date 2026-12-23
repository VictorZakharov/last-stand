// The Rootmother as the game shows her (tools/lab `boss`, part `rootLight`; entities/rootLight.ts): from the owner, "we
// are missing light maybe, try with light". Two things hid her carving in play that no studio picture showed: her
// front stood in her own shade, and past 11 m from the camera, where she nearly always is, a boss was drawn from a
// crowd foe's triangles, points up to 4 cm apart welded.
//
// Grown in the Thornwood's middle with the hero 14 m off:
// - one pooled light is held before her at its whole strength once she's up, on the side she faces;
// - it's out while she's under the floor, and before her again once she has risen;
// - it goes out as she falls, its place in the pool given back;
// - and she's drawn from every triangle she has at the camera's own distance, further off than `FAR.out`.
// `--canary` plants a light of no strength and a boss drawn as a crowd's foe: each must be caught.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { pooledLights } from '../../../src/fx/lights';
import { ROOT_LIGHT } from '../../../src/entities/rootLight';
import { burrowTo, riseSpot } from '../../../src/entities/rootBurrow';
import { FAR_FOES } from '../../../src/entities/models/bodyAsOne';
import { FAR } from '../../../src/entities/models/farDetail';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import type { Geometry, LitMaterial } from '../../../src/engine/api/index.ts';
import { fixed, type BossOptions } from './boss';
import { rootmother, standClear } from './bossRootmother';

/** frames for her light to come up or die away, its ease and a little over */
const EASED = Math.ceil(ROOT_LIGHT.ease * 60) + 20;
/** the most frames her burrow takes, down and up again */
const BURROW_FRAMES = 12 * 60;
/** the share of its strength her light must reach once she's up */
const WHOLE = 0.98;

/** The strongest pooled light within its reach of her (none lit: 0), and how far before her it's held (m: under 0,
 *  behind her). */
function lightOn(boss: Enemy): { strength: number; ahead: number } {
  let best = { strength: 0, ahead: 0 };
  for (const light of pooledLights()) {
    if (light.intensity <= best.strength || light.distance !== ROOT_LIGHT.reach) continue;
    const to = new Vec3().copy(light.position).sub(boss.pos);
    best = { strength: light.intensity, ahead: to.x * Math.sin(boss.facing) + to.z * Math.cos(boss.facing) };
  }
  return best;
}

/** The triangles her body is drawn from now, and all it has. */
function triangles(): { drawn: number; own: number } {
  const count = (geometry: Geometry): number =>
    (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
  let drawn = 0, own = 0;
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh.name !== 'rootmother as one' || !(mesh.material as LitMaterial).colorWrite) return;
    drawn += count(mesh.geometry);
    own += count(wholeGeometryOf(mesh));
  });
  return { drawn: Math.round(drawn), own: Math.round(own) };
}

/** One case: what it found wrong, and its line. */
async function play(lab: Lab, options: BossOptions): Promise<{ line: string; problems: string[] }> {
  const problems: string[] = [];
  await standClear(lab, options);
  const boss = await rootmother(lab);
  await lab.step(EASED);
  const up = lightOn(boss), seen = triangles();
  const away = G.camera.position.distanceTo(boss.obj.position);
  if (up.strength < ROOT_LIGHT.strength * WHOLE || !up.strength) problems.push('no light before her as she stands');
  else if (up.ahead < 1) problems.push(`her light is held ${fixed(up.ahead)} m before her`);
  if (away <= FAR.out) problems.push(`the camera is ${fixed(away)} m from her, within ${FAR.out}: nothing measured`);
  if (!seen.own) problems.push('no body of hers was found drawn');
  if (seen.drawn < seen.own) problems.push(`she's drawn from ${seen.drawn} of her ${seen.own} triangles`);

  const spot = riseSpot(boss, G.player);
  if (!spot) throw new Error('lab: no spot for her to rise at');
  burrowTo(boss, spot, G.player);
  let least = Infinity;
  const bury = boss.model.root.userData.bury as { depth: number };
  await lab.until(() => {
    if (boss.buried) least = Math.min(least, lightOn(boss).strength);
    return least < Infinity && !boss.buried && bury.depth === 0;
  }, BURROW_FRAMES, 'she never burrowed and rose');
  await lab.step(EASED);
  const again = lightOn(boss);
  if (least > ROOT_LIGHT.strength * 0.02) problems.push(`her light burns ${fixed(least)} with her under the floor`);
  if (again.strength < ROOT_LIGHT.strength * WHOLE) problems.push('no light before her once she has risen again');

  boss.takeDamage(1e9);
  await lab.step(EASED);
  const after = lightOn(boss).strength;
  if (boss.alive) throw new Error('lab: she took a blow of a billion and stands');
  if (after > 0) problems.push(`her light burns ${fixed(after)} after her death`);
  const line = `her light ${fixed(up.strength)} held ${fixed(up.ahead)} m before her, ${fixed(least)} under the floor, `
    + `${fixed(again.strength)} risen again, ${fixed(after)} after her death; drawn from ${seen.drawn} of her `
    + `${seen.own} triangles, ${fixed(away)} m from the camera`;
  return { line, problems };
}

/** `lab boss --parts rootLight`. */
export async function rootLight(lab: Lab, options: BossOptions, lines: string[], problems: string[]): Promise<void> {
  if (!options.canary) {
    const read = await play(lab, options);
    lines.push(`rootLight: ${read.line}`);
    problems.push(...read.problems.map((problem) => `rootLight: ${problem}`));
    return;
  }
  const strength = ROOT_LIGHT.strength;
  try {
    ROOT_LIGHT.strength = 0;
    FAR_FOES.bosses = 1;
    const { problems: caught } = await play(lab, options);
    const dark = caught.some((problem) => problem.startsWith('no light before her as'));
    const coarse = caught.some((problem) => problem.startsWith("she's drawn from"));
    lines.push(`rootLight canary: no light ${dark ? 'caught' : 'MISSED'}, a crowd foe's triangles `
      + `${coarse ? 'caught' : 'MISSED'}`);
    if (dark && coarse) problems.push('rootLight: the planted faults, caught');
  } finally {
    ROOT_LIGHT.strength = strength;
    FAR_FOES.bosses = 0;
  }
}
