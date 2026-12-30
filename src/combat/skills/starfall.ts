// Starfall: arcane crystal meteors plunge from the heavens onto the target area.
// Only the faceted crystals descend. Light and fragments stay at the impact.
// Held, the area its first crystal strikes is shown on the floor where it would fall (red while letting go would cast
// nothing, its cooldown counting down in it), and it's called down as the key is let go.
import { spellSeal, warmSeal } from '../../fx/mageSeals';
import {
  Color, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import { additive } from '../../core/materials';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { evades, type Threat } from '../../entities/evade';
import type { Enemy } from '../../entities/enemy';
import { blastCorpses } from '../../entities/corpse';
import { addEffect, shockwave, glyphMarker, crackDecal, crystalBurst } from '../../fx/effects';
import { frostMark, scorchMark } from '../../fx/marks';
import { burst, particles, col, smokePuff, debris } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { addShake } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { groundHeight } from '../../world/arena';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { floorPatch, lay } from '../../fx/floorPatch';
import { Readiness } from './readiness';
import { yardAimBlocked, yardBinds } from '../../game/yardBounds';
import { yardClamp } from '../../data/village';
import type { InstantSkill, Needs } from './types';
import type { Player } from '../../entities/player';

type Def = Needs<'damage' | 'shards' | 'radius' | 'edge' | 'scatter' | 'chill' | 'falls'>;
import { rand } from '../../util';
import { queryFoeRadius } from '../../world/foeGrid';

const COLOR = 0x5dffa8, ICE = 0x9fe6ff;
// A long point, a twisted girdle and a broken crown. Shade the individual
// planes in the mesh so the crystal still turns visibly in the dark.
function skyShard(): Geometry {
  const positions: number[] = [], colors: number[] = [];
  const tip = [0, -0.99, 0], crown = [0.09, 0.81, -0.06];
  function facet(a: number[], b: number[], c: number[], light: number) {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(light * light, light, 0.44 + 0.55 * light);
  }
  const ring = (i: number, high: boolean) => {
    const a = (i + (high ? 0.5 : 0)) * Math.PI / 3, r = high ? 0.25 : 0.36;
    return [Math.sin(a) * r, (high ? 0.52 : 0.07) + 0.09 * Math.sin(a * 2), Math.cos(a) * r];
  };
  for (let i = 0; i < 6; i++) {
    const a = ring(i, false), b = ring(i + 1, false), c = ring(i, true), d = ring(i + 1, true);
    const bright = i % 2 === 0;
    facet(tip, b, a, bright ? 1.3 : 0.27);
    facet(a, b, c, bright ? 0.53 : 1.48);
    facet(c, b, d, bright ? 0.94 : 0.29);
    facet(c, d, crown, bright ? 1.16 : 0.45);
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(positions, 3));
  geo.setAttribute('color', floats(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
const meteorGeo = import.meta.env?.FIGHT_SERVER ? undefined : skyShard();
let meteorMat: LitMaterial | null = null;
const _up = new Vec3(0, 1, 0);

const getMeteorMat = () => meteorMat ??= new LitMaterial({ color: 0x41eac0, vertexColors: true, emissive: new Color(COLOR), emissiveIntensity: 1.4, roughness: 0.2, flatShading: true });

/** A cast's crystals together: the bodies they've thrown already (each thrown once a cast), and the foes that have seen
 *  the cast coming (each judged once: entities/evade.ts) and where it's coming down, the whole of it. */
interface Fall { blasted: Set<object>; judged: Set<Enemy>; area: Threat }

function dropMeteor(player: Player, def: Def, landing: Vec3, delay: number, fall: Fall): void {
  const view = import.meta.env?.FIGHT_SERVER ? undefined : fallingCrystal(landing, def, delay);
  let t = -delay, landed = false;
  addEffect({
    update(dt) {
      t += dt;
      if (t < 0) return true;
      if (landed) return false;
      const k = Math.min(1, t / def.falls);
      view?.draw(k, dt);
      if (k >= 1) { landed = true; impact(player, def, landing, fall); }
      return true;
    },
    dispose: view?.dispose,
  });
}

function fallingCrystal(landing: Vec3, def: Def, delay: number) {
  const meteor = new Mesh(meteorGeo, getMeteorMat());
  meteor.name = 'Starfall: crystal';
  const group = new Node();
  group.add(meteor);
  group.visible = false;
  G.scene.add(group);

  const start = new Vec3(landing.x - 6, 22, landing.z - 4);
  const dir = new Vec3().subVectors(landing, start).normalize();
  // Keep the long point aimed at the landing while the facets spin.
  group.quaternion.setFromUnitVectors(_up, dir.clone().negate());
  const marker = glyphMarker(landing, { radius: def.radius * 0.55, color: COLOR, intensity: 0.9, life: delay + def.falls });

  return {
    draw(k: number, dt: number) {
      group.visible = true;
      group.position.lerpVectors(start, landing, k * k);
      meteor.rotation.y += dt * 14;
      if (k >= 1) marker.cancel();
    },
    dispose() { G.scene.remove(group); },
  };
}

function showImpact(p: Vec3, def: Def): void {
  spellSeal('star', p, ICE, def.radius * 0.9);
  const at = new Vec3(p.x, p.y + 0.3, p.z);
  shockwave(p, { color: COLOR, intensity: 1.3, from: 0.4, to: def.radius * 1.25, life: 0.35, y: p.y + 0.06 });
  crackDecal(p, { size: def.radius * 0.95, color: COLOR, intensity: 2.2, life: 3.5 });
  scorchMark(p, { size: def.radius * 1.6, life: 7 });
  frostMark(p, { size: def.radius * 2, life: 4, opacity: 0.35 });
  crystalBurst(p, {
    count: 7, radius: def.radius * 0.55, color: COLOR, life: 1.0, scale: 1.1,
    onShatter: (c) => burst(c, { count: 8, color: COLOR, colorEnd: 0x1040ff, speed: 3, up: 3, life: 0.5, size: 0.2, gravity: 10 }),
  });
  burst(at, { count: 30, color: COLOR, colorEnd: 0x1040ff, speed: 8, up: 5, life: 0.6, size: 0.26, gravity: 14 });
  burst(at, { count: 14, color: ICE, speed: 5, up: 7, life: 0.8, size: 0.15, gravity: 18 });
  debris(p, { count: 12, speed: 5, size: 0.14 });
  // low dust ring rolling outwards
  const dust = col(0x1c2226);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    particles.smoke.spawn({ x: p.x, y: p.y + 0.2, z: p.z, vx: Math.cos(a) * 4, vy: 0.3, vz: Math.sin(a) * 4, life: 1.2, size: 0.9, sizeEnd: 2.6, color: dust, alpha: 0.45, drag: 2.5 });
  }
  smokePuff(p, { count: 4, color: 0x20303a, alpha: 0.3, size: 1, sizeEnd: 2.5 });
  // lights the impact, not the whole area (several land at once)
  flash({ color: COLOR, intensity: 14, distance: 5, life: 0.3, pos: { x: p.x, y: p.y + 1.5, z: p.z } });
  addShake(0.16);
  sfx.starfallImpact();
}

/** A crystal's impact at `p`, one of its cast's (`fall`). */
function impact(player: Player, def: Def, p: Vec3, fall: Fall): void {
  if (!import.meta.env?.FIGHT_SERVER) showImpact(p, def);
  const { blasted, judged } = fall;
  hurtPropsIn(player, p.x, p.z, def.radius * 0.8, PROP_DAMAGE.blast);
  const foes: Enemy[] = [];
  queryFoeRadius(p.x, p.z, def.radius, foes);
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    if (!e.alive) continue;
    const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.radius * 0.5;
    if (d < def.radius) {
      if (!judged.has(e) && judged.add(e) && evades(e, player, fall.area)) continue;
      // a direct hit takes full damage, easing down to the edge's share (smoothstep: no kinks)
      const x = Math.max(0, d) / def.radius, k = 1 - (1 - def.edge) * x * x * (3 - 2 * x);
      // (struck from above: what it kills is thrown out and high)
      hitEnemy(e, def.damage * k, { by: player, skill: def, tags: def.tags, type: 'arcane', chill: def.chill, knock: 4 * k, from: p, blow: { lift: 0.7 } });
      if (e.corpse) blasted.add(e.corpse);
    }
  }
  // (the bodies lying round thrown up, each once a cast: its crystals land one after another, and thrown by each, a
  // body flew 17 m)
  blastCorpses(p, def.radius * 1.2, 6, { lift: 0.9, once: blasted });
}

/** The point `p` kept inside the arena as far as its crystals may land (`R` in from its edge), in `out`. */
function inArena(p: { x: number; z: number }, out: Vec3): Vec3 {
  const R = G.arena.radius - 1, len = Math.hypot(p.x, p.z);
  out.set(p.x, 0, p.z);
  if (len > R) out.multiplyScalar(R / len);
  return out;
}

/** the preview's glow: a ring round what its first crystal strikes, landing on the aim (`radius` round it: the others
 *  land up to `scatter` from it and may strike further, but shown round all they may strike, `scatter` + `radius`, the
 *  ring took in foes no crystal struck), and a faint disc in it; and how high over the floor its cooldown counts down (m) */
const ringGeo = () => floorPatch(0.95, 1, 1, 72);
const discGeo = () => floorPatch(0, 1, 1, 72);
const COUNT_Y = 1.1;

/** The preview's meshes, its glows each with its brightness, and its readiness. */
interface Preview {
  ring: Mesh; ringG: Geometry; disc: Mesh; discG: Geometry;
  glows: [UnlitMaterial, number][]; ready: Readiness;
}
let preview: Preview | null = null;
const _colour = new Color(COLOR), _at = new Vec3();

function previewFor(): Preview {
  if (preview) return preview;
  const ringG = ringGeo(), discG = discGeo();
  const ringMat = additive(COLOR, 1.5, 0.8), discMat = additive(COLOR, 1, 0.12);
  const ring = new Mesh(ringG, ringMat), disc = new Mesh(discG, discMat);
  ring.frustumCulled = disc.frustumCulled = false;
  ring.name = 'starfall-preview'; disc.name = 'starfall-preview-disc';
  G.scene.add(ring, disc);
  preview = { ring, ringG, disc, discG, glows: [[ringMat, 1.5], [discMat, 1]], ready: new Readiness('starfall') };
  return preview;
}

/** Shows the area its crystals would strike for `target` (null: nothing shown). */
function showArea(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) {
    if (!preview) return;
    preview.ring.visible = preview.disc.visible = false;
    preview.ready.hide(dt);
    return;
  }
  const p = previewFor(), at = inArena(target, _at), r = def.radius;
  p.ring.visible = p.disc.visible = true;
  p.ready.show(player, def, { x: at.x, y: groundHeight(at.x, at.z) + COUNT_Y, z: at.z }, dt, yardAimBlocked(target.x, target.z));
  for (const [glow, bright] of p.glows) p.ready.tint(glow.color, _colour, bright);
  for (const [mesh, g] of [[p.ring, p.ringG], [p.disc, p.discG]] as const) {
    mesh.position.set(at.x, 0, at.z);
    mesh.scale.set(r, 1, r);
    lay(g, at.x, at.z, 0.05, r);
  }
}

const skill: InstantSkill = {
  anim: 'summon',
  hits(rawDef) {
    const def = rawDef as Def;
    const edge = `${Math.round(def.edge * 100)}%`;
    return [{ per: 'crystal', base: def.damage, least: def.edge, type: 'arcane', note: `${def.shards} crystals, each full on the foe it lands on, ${edge} at its edge` }];
  },
  warm: () => [warmSeal('star'), new Mesh(meteorGeo, getMeteorMat()), new Mesh(ringGeo(), additive(COLOR, 1.5, 0.8))],
  aim: (player, def, target, dt) => showArea(player, def as Def, target, dt),
  // (the yard's fence holds what falls: aimed outside it, nothing casts, red as any invalid aim)
  canCast: (player, _def, target) => !yardAimBlocked(target.x, target.z),
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    sfx.starfallCall();
    const area: Threat = { kind: 'area', x: target.x, z: target.z, half: def.scatter + def.radius };
    const fall: Fall = { blasted: new Set(), judged: new Set(), area };
    for (let i = 0; i < def.shards; i++) {
      const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : rand(0.6, def.scatter);
      const land = inArena({ x: target.x + Math.cos(a) * r, z: target.z + Math.sin(a) * r }, new Vec3());
      // (the yard's fence holds what falls: a crystal aimed out with the scatter lands inside it instead)
      if (yardBinds()) {
        const [cx, cz] = yardClamp(land.x, land.z, 0);
        land.x = cx; land.z = cz;
      }
      land.y = groundHeight(land.x, land.z);
      dropMeteor(player, def, land, i * 0.14, fall);
    }
  },
};

export default skill;
