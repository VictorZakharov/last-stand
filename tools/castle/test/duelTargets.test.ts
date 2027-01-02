// Practice has a stand-in for every player, even the one attacking.
// Exercise each skill's real selection code before damage or effects.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('practice skills pass through the attacker and the attacker’s own team', async t => {
  const skills = [
    'bloodrush', 'bullRush', 'crescent', 'dashPreview', 'maelstrom', 'pounce', 'stormcall', 'voidLance', 'wrath',
  ];
  const stubs: Record<string, string> = {
    'combat/bladeMark': 'export function markBlade() {}',
    'combat/burn': 'export const lit = [], igniteEnemy = e => lit.push(e)',
    'combat/damage': 'export const hits = [], hitEnemy = e => hits.push(e), ' +
      'dazeEnemy = () => {}, fellEnemy = dazeEnemy',
    'combat/fling': 'export function swingOn() {} export function swingWay() {}',
    'combat/skills/cleave': 'export const sparks = () => {}',
    'combat/skills/slash': "import { Node } from '../../engine/api/index'; " +
      'export const slashMesh = () => ({mesh:new Node(), mat:{uniforms:{uFade:{}}}})',
    'combat/skills/ranger': 'export const bowShot = {}',
    'combat/skills/readiness': 'export class Readiness { red = 0; show() {} tint() {} }',
    'combat/skills/targetOutline': 'export let shown; export function outlineTargets(list) { shown = list }',
    'core/audio': 'export const sfx = { storm(){}, stormStrike(){}, crescent(){}, crescentArc(){}, ' +
      'cinderBurst(){}, maelstrom(){}, zap(){} }',
    'core/renderer': 'export const addShake = () => {}, viewMode = () => "top"',
    'core/sounds/crossbow': 'export const crossbowSounds = { blast(){} }',
    'core/tuning': 'export const tunable = (_, values) => values',
    'data/village': 'export const YARD = {turn: 0}',
    'entities/evade': 'export const evades = () => false',
    'entities/corpse': 'export const blastCorpses = () => {}, addField = () => blastCorpses',
    'fx/boltFire': 'export const sparks = [], powderSinged = at => sparks.push(at.z), powderBlast = () => {}',
    'fx/brokenFloor': 'export const jet = () => {}',
    'fx/heavedFloor': 'export const dustWall = () => {}',
    'fx/stormReach': 'export const rentSmoulders = () => {}, stormReach = () => ({pass(){}})',
    'fx/stormWave': 'export const stormRent = () => {}, stormWall = () => ({run(){}})',
    'fx/warriorLight': 'export const warBurst = () => {}',
    'fx/cinder': 'export const cinderBlast = () => {}',
    'fx/effects': 'export const bolts = [], lightning = (_, at) => bolts.push(at.z), shockwave = () => {}, ' +
      'groundFlash = shockwave, updates = [], addEffect = fx => updates.push(fx)',
    'fx/firestorm': 'export class Firestorm { group = { position: { y: 0 } }; pointOn(){} burst(){} update(){} }',
    'fx/lights': 'export const flash = () => ({})',
    'fx/mageSeals': 'export const spellSeal = () => {}',
    'fx/marks': 'export const mark = () => {}, scorchMark = mark',
    'fx/particles': 'export const burst = () => {}, col = burst, particles = { glow: { spawn: burst } }',
    'fx/stormArc': 'export const links = [], stormLink = (_, at) => links.push(at.z), stormImpact = () => {}, ' +
      'stormArc = (_, to, p, eyes, land) => land(to)',
    'fx/strikeGround': 'export const laneGround = () => {}, roundGround = laneGround, showGround = laneGround, ' +
      'wedgeGround = laneGround, sweepGround = laneGround',
    'game/yardBounds': 'export const yardBinds = () => false',
    'state': 'export const G = { enemies: [], arena: { radius: 50, obstacles: [] }, time: 1, scene: {add(){}} }',
    'ui/overlay/paint': 'export const OUTLINE = []',
    'world/collision': 'export const resolveWorld = () => {}, propTopAt = () => 0, wallTopAt = propTopAt',
    'world/destructible': 'export const hurtPropsIn = () => {}, PROP_DAMAGE = {}',
    'world/foeGrid': "import { G } from '../state'; " +
      'export function queryFoeRadius(x,z,r,out) {out.splice(0,out.length,...G.enemies)} ' +
      'export function queryFoeRay(x,z,dx,dz,w,out) {queryFoeRadius(x,z,w,out)}',
    'world/ground': 'export const groundHeight = () => 0',
    'world/navigation': 'export const lineClear = () => true',
  };
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'duel-skill-targets',
      transform(code, id) {
        const key = id.split('/src/')[1]?.replace(/\.ts$/, '');
        if (key === 'engine/effects') return 'export const effectShader = () => {}';
        if (!key || key.startsWith('engine/') || key === 'data/balance' || key === 'combat/ram') return;
        if (key === 'util' || key === 'data/powerStrike' || key === 'combat/powerStrike') return;
        if (key === 'combat/skills/arrowRain') return code + '\nexport { struck };';
        if (key === 'combat/skills/cinderburst') return code + '\nexport { burstAt };';
        if (key === 'combat/skills/powderhead') return code + '\nexport { goOff };';
        if (key === 'combat/skills/tempest') return code + '\nexport { strikePassed };';
        if (skills.some(name => key === 'combat/skills/' + name)) return;
        return stubs[key] ?? 'export {}';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
  const skill = (name: string) => load('combat/skills/' + name);
  const { G } = await load('state');
  const { Vec3 } = await load('engine/api/index');
  const outline = await skill('targetOutline');
  const hero = { side: 0, local: true, pos: new Vec3(), radius: 0.4, facing: 0, gear: {}, frenzy: 2 };
  const body = (side: number, z: number) => ({
    pos: new Vec3(0, 0, z), alive: true, standIn: true, height: 2, worldY: 0, radius: 0.4, def: {},
    knock: new Vec3(),
    struckBy: (by: typeof hero) => by.side !== side,
    foeOf: (by: typeof hero) => by.side !== side,
  });
  const self = body(0, 0), ally = body(0, 0.9), enemy = body(1, 1.8);
  G.enemies = [self, ally, enemy];

  await t.test('the hook selects one rival and the slam lists only hostile bodies', async () => {
    const wrath = (await skill('wrath')).default;
    const def = { range: 2, arc: 2, radius: 2 };
    for (const frenzy of [2, 5]) {
      wrath.charging({ ...hero, frenzy }, def, 1, 0.016);
      assert.deepEqual(outline.shown, [enemy]);
    }
  });

  for (const name of ['bullRush', 'bloodrush']) {
    await t.test(name + ' crosses the team on the way to the opponent', async () => {
      const move = (await skill(name)).default;
      const def = { range: 7, ram: { elite: 2 }, push: { most: 6, slow: 0.07, gear: 0.5 } };
      move.aim({ ...hero, stats: { damagePct: 0 } }, def, new Vec3(0, 0, 7), 0.016);
      const { DASHED } = await skill('dashPreview');
      assert.ok(Math.abs(DASHED.at.z - 7) < 0.01, 'rivals take a shove, never a ride');
      assert.deepEqual(outline.shown, [enemy], name);
    });
  }

  await t.test('Steel Tempest counts one actual blade contact per pass', async () => {
    const { strikePassed } = await skill('tempest');
    const spin = { turn: 1, t: 0, heard: 0, struck: new Map() };
    strikePassed(hero, { radius: 3, damage: 10, spin: 12 }, spin, 0.1, 0.2);
    assert.deepEqual([...spin.struck.keys()], [enemy]);
  });

  await t.test('Power Strike promises only targets the cut, upswing, slam or thrust can hit', async () => {
    const { showPower } = await load('combat/powerStrike');
    const reach = () => ({ reach: 2, rises: 2, arc: 2, foe: ally, promised: [self, ally] });
    for (const strike of ['right', 'under', 'overhead', 'poke']) {
      assert.deepEqual(showPower(hero, strike, 1, reach), [enemy], strike);
      assert.deepEqual(outline.shown, [enemy], strike);
    }
  });

  await t.test('a Stormcall tap skips a protected partner and still snaps with friendly fire', async () => {
    const storm = (await skill('stormcall')).default;
    const { hits } = await load('combat/damage');
    const { links } = await load('fx/stormArc');
    const def = { damage: 430, radius: 4.2, edge: 0.4, duration: 1, least: 0.07, range: 20 };
    const partner = body(0, 7), target = body(1, 8);
    G.enemies = [self, partner, target];
    const tap = (side: number, aim: typeof partner) => {
      hits.length = 0;
      storm.cast({ ...hero, side }, def, aim.pos, 0.03);
      return hits;
    };
    assert.deepEqual(tap(0, partner), [target]);
    assert.deepEqual(tap(1, target), [partner]);
    storm.cast(hero, def, target.pos, 1);
    assert.deepEqual(links, []);
    partner.struckBy = () => true;
    assert.deepEqual(tap(0, partner), [partner]);
  });

  await t.test('Cinderburst burns the opponent alone', async () => {
    const { burstAt } = await skill('cinderburst');
    const { lit } = await load('combat/burn');
    G.enemies = [self, ally, enemy];
    const def = { radius: 3, edge: 0.5, damage: 100, blast: { damage: 80 } };
    const burn = { chance: 1, perSecond: 22, seconds: 4 };
    burstAt(hero, { ...def, burn }, ally.pos, null, { x: 0, z: 1 });
    assert.deepEqual(lit, [enemy]);
  });

  await t.test('Powderhead only singes a body it can hurt', async () => {
    const { goOff } = await skill('powderhead');
    const { sparks } = await load('fx/boltFire');
    G.enemies = [self, ally, enemy];
    goOff(hero, { radius: 3, edge: 0.5, blast: { damage: 80 } }, ally.pos);
    assert.deepEqual(sparks, [enemy.pos.z]);
  });

  await t.test('the crescent arcs past a partner to the rival', async () => {
    const wave = (await skill('crescent')).default;
    const { updates, bolts } = await load('fx/effects');
    G.enemies = [self, body(0, 2.5), body(1, 3.5)];
    bolts.length = 0;
    wave.cast({ ...hero, cls: {}, castPoint: new Vec3() }, { range: 9, speed: 9, width: 2, damage: 90 });
    updates.at(-1).update(0.1);
    assert.deepEqual(bolts, [3.5]);
  });

  await t.test('Void Lance passes through a partner without showing a hit', async () => {
    const beam = (await skill('voidLance')).default;
    const { Node } = await load('engine/api/index');
    const shooter = { ...hero, aim: new Vec3(0, 0, 10), palmPoint: new Vec3(0, 1, 0), model: {} };
    const mat = { uniforms: { uTime: {}, uOpen: {}, uFade: {}, uEyes: {}, uYard: {}, uLen: {} } };
    const state = {
      t: 1, tick: 1, reach: 8, firing: true, hand: new Vec3(), strands: [], beam: {}, judged: new Set(),
      portal: new Node(), outer: new Node(), core: new Node(),
      lightA: { light: new Node() }, lightB: { light: new Node() },
      portalMat: mat, strandMat: mat, outerMat: mat, coreMat: mat,
    };
    const far = body(1, 5);
    G.enemies = [self, body(0, 3), far];
    beam.tick(shooter, { damage: 60, length: 8, width: 1 }, 0.1, state);
    assert.deepEqual([...state.judged], [far]);
  });

  await t.test('Maelstrom cannot waste an arc on either teammate', async () => {
    const storm = (await skill('maelstrom')).default;
    const { updates, bolts } = await load('fx/effects');
    G.enemies = [self, ally, enemy];
    bolts.length = 0;
    storm.cast(hero, { damage: 60, speed: 2, duration: 4, radius: 4, pull: 2 }, enemy.pos);
    updates.at(-1).update(0.25);
    assert.deepEqual(bolts, [enemy.pos.z]);
  });

  await t.test('an aimed teammate cannot consume the leap', async () => {
    const pounce = (await skill('pounce')).default;
    const partner = body(0, 7), target = body(1, 8);
    G.enemies = [self, partner, target];
    const player = { ...hero, aimFoe: partner };
    assert.deepEqual(pounce.settle(player, { range: 16 }, partner.pos), target.pos);
    G.enemies.pop();
    assert.equal(pounce.canCast(player, { range: 16 }, partner.pos), false);
    partner.struckBy = () => true;
    assert.equal(pounce.canCast(player, { range: 16 }, partner.pos), false);
  });

  await t.test('Hailfletch passes a teammate but still strikes co-op friendly fire targets', async () => {
    const { struck } = await skill('arrowRain');
    const partner = body(0, 7), target = body(1, 8);
    G.enemies = [self, partner, target];
    const point = new Vec3(0, 1, 7.5);
    assert.equal(struck(point, point, hero), target);
    assert.equal(struck(point, point, { ...hero, side: 1 }), partner);
    G.enemies.pop();
    assert.equal(struck(point, point, hero), null);
    partner.struckBy = () => true;
    assert.equal(struck(point, point, hero), partner);
  });
});
