// An island of the Trials as it runs (#1506): the chamber's or the Guardian's Deep's, laid by `buildIsland`
// (world/houses/trials.ts, where its room is built: a worker's) and made a room here, on the page. The chamber asleep
// or waking, the Waking Stone moving and its lights with it, the crystals' and the lanterns' light, motes in the
// shaft, the zoom held close in the tunnel, and what's seen round the tunnel (`TUNNEL_SPACES`) with the walls cut away
// as the eye looks.
import { type Mesh, type Node, type PointLight, type UnlitMaterial, Vec3, type LitMaterial }
  from '../../engine/api/index.ts';
import { CAMERA } from '../../data/balance';
import { HOUSES } from '../../data/houses';
import { STONE } from '../../data/houses/trials';
import { CHAMBER, RIM_ORDER } from '../../data/sunkenTrials';
import { col, particles } from '../../fx/particles';
import { holdZoom, liftScene, viewSettled } from '../../core/renderer';
import { seeThrough } from '../../core/seeThrough';
import { G } from '../../state';
import { mulberry, rand, TAU } from '../../util';
import type { Updater } from '../propKit';
import type { Laid, Room } from '../rooms';
import {
  chamberSeenFrom, FLOOR_CRYSTAL, GLOW_LIGHT, LOOK, REVEAL, RIM_LIGHT, SHAFT_LIGHT, TUNNEL_HELD, VEIL, type IslandLaid,
} from '../houses/trials';
import { liveCavern, sliceOutside } from './cavern';
import { CHAMBER_WAKE, chamberNow, lookChamber, readyWake } from './chamberWake';
import { liveStone, PEDESTAL, STONE_WAKE } from './stone';
import { ease, MOUTH, TUNNEL } from './shape';
import { PORTAL } from './portal';
import { Fading, FadingGhost } from './cutFade';
import { ARCH_GHOST } from './wallGhost';
import { eyeInTunnel, inTunnel } from './tunnel';
import { liveFall } from './walls';
import { chamberSight } from './chamberSight';

/** the top view's zoom held in the tunnel: never out past the passage filling the view, and in no closer than keeps
 *  the camera over its walls' tops (6 m over his floor). Closer, at the game's closest (3.9 m up), the walls' upper
 *  part was cut with the roof while their caps, shown only to a camera over them, were not, and the walls stood half
 *  their height with the dark over them (from play: "why I only see half the wall in top down.. rest is black") */
export const TUNNEL_ZOOM = { least: 0.34, most: 0.8 } as const;
/** the frame's light while the chamber sleeps and no cutscene plays (`liftScene`: round 22, "darker while dormant") */
const DORMANT_LIGHT = 0.7;
/** how far up the tunnel from its mouth the eye over it must stand to see the portal (m): beside it, its jambs hide
 *  him */
const PORTAL_BEHIND = 2.5;
/** how far before the tunnel's mouth an eye may stand and still see the tunnel from outside (m): over the chamber
 *  further off, the rock round the mouth stands between them */
const BESIDE_MOUTH = 4;
/** how far over the portal's top the eye stands before its arch is drawn as a ghost (m): over the shoulder the eye
 *  is under it, and the arch stands whole */
const ARCH_ABOVE = 1;
/** where the camera stands, read as the tunnel's caps are shown */
const _camera = new Vec3();
const _chest = new Vec3();
const _lowest = new Vec3();

/** Where the top view's camera stands at the game's closest zoom, the lowest it comes, on the bearing `eye` stands
 *  on from `at` (`topEyeAt` in core/renderer.ts): what's on the line from there to him is judged the same at every
 *  zoom, as the rest of the cut is ("the same at every zoom", `lab trialzoom --same`). */
function lowestEye(eye: Vec3, at: Vec3, out: Vec3): Vec3 {
  const across = Math.hypot(eye.x - at.x, eye.z - at.z) || 1;
  const distance = CAMERA.distance * CAMERA.minZoom;
  const flat = Math.cos(CAMERA.closePitch) * distance;
  return out.set(at.x + ((eye.x - at.x) / across) * flat, at.y + Math.sin(CAMERA.closePitch) * distance,
    at.z + ((eye.z - at.z) / across) * flat);
}
/** how far before and behind the portal's stones he stands under it, seen from above (m): his body's half width. Wider
 *  (1.2), the arch went from over the chamber as he stood on the steps just inside it, the view it's asked for in */
const UNDER_ARCH = 0.3;
/** how high over his feet the line to him is aimed, to tell whether the arch stands on it (m: his chest) */
const CHEST = 1.2;

/** Whether the line from `eye` to `at` passes through the portal's box (its stones from the floor to its top,
 *  across its jambs and through its depth): the arch stands between the eye and him there. */
function archOnLine(eye: Vec3, at: Vec3): boolean {
  let from = 0;
  let to = 1;
  const slabs: [number, number, number, number][] = [
    [eye.x, at.x, -PORTAL.out, PORTAL.out],
    [eye.y, at.y, 0, PORTAL.top],
    [eye.z, at.z, PORTAL.z, PORTAL.z + PORTAL.deep],
  ];
  for (const [start, end, least, most] of slabs) {
    const way = end - start;
    if (Math.abs(way) < 1e-6) {
      if (start < least || start > most) return false;
      continue;
    }
    const [enter, leave] = [(least - start) / way, (most - start) / way].sort((p, q) => p - q);
    from = Math.max(from, enter);
    to = Math.min(to, leave);
    if (from > to) return false;
  }
  return true;
}
/** the cavern's slices over the tunnel (`rock n`, its way round): left out while the eye is over the tunnel, the caps
 *  standing for their rock (shown, the tunnel was hidden inside them from over the chamber) */
const OVER_TUNNEL: readonly string[] = ['rock 15', 'rock 0', 'rock 1'];
/** Whether the cavern's slices and the portal's arch are cut away from above by the houses' rule (`rock`, a cover of
 *  core/seeThrough.ts: opened where they hide ground he sees, a ghost of them left), the rule the village's houses
 *  are cut by (from play: "lets make sure the fixes we are doing here and reusable and generic enough to apply in
 *  other scenes"). Off, a harness's canary: cut by the room's own slices, ghosts and fades as before. */
export const ROCK_COVER = { on: true };
/** Whether the rule keeps the portal's arch while he stands under it or it stands between the camera and him (the
 *  rule opening it over the floor he sees). Off, a harness's canary (`lab trialzoom --spots`): taken away whole, as
 *  before the rule, the hole cut in the front's rock for it showing the room's black. */
export const ARCH_UNDER = { keptByRule: true };
/** Whether a slice goes and comes back at once under the rule in a settled view. On, a harness's canary (`lab
 *  trialzoom --spots`): as before, each slice the turning eye passes popping in or out in a frame. */
export const SLICE_CUT_AT_ONCE = { on: false };
/** Whether a cut part's fading twin is a cover of the rule too while the rule cuts the rock (`coverTwins`). Off, a
 *  harness's canary (`lab trialzoom --spots`): a plain blended copy, its rock whole over the screen as it eases. */
export const TWIN_COVER = { on: true };

/** `parts`' meshes drawn in copies of their materials made covers of the houses' rule (`rock`), one copy a
 *  material: the same material elsewhere in the room (the tunnel's walls) stays as it is. Returns a switch between
 *  the copies and their own (`ROCK_COVER`). */
function coverRock(parts: readonly Node[]): (on: boolean) => void {
  const copies = new Map<LitMaterial, LitMaterial>();
  const meshes: [Mesh, LitMaterial, LitMaterial][] = [];
  for (const part of parts) part.traverse((node) => {
    const mesh = node as Mesh;
    const material = mesh.material as LitMaterial | undefined;
    if (!mesh.isMesh || !material || Array.isArray(material) || material.transparent) return;
    let copy = copies.get(material);
    if (!copy) copies.set(material, copy = seeThrough(material.clone(), 'rock'));
    meshes.push([mesh, material, copy]);
  });
  return (on) => {
    for (const [mesh, own, copy] of meshes) mesh.material = on ? copy : own;
  };
}

/** The fading twins of the parts the rule cuts (`coverRock`) drawn as covers of it too (`rock`: a copy of each
 *  twin's material as the rock's own copies are made, its opacity the fade's), so a slice easing out or back is
 *  opened round him as the slice is. A plain blended twin, which the rule never opens, drew its rock whole over the
 *  screen as the view turned round him (from play: "briefly geometry blocks after cam rotate"), and cut at once
 *  instead, each slice the eye passed popped in or out (from play, beside the arch: "if you rotate camera here, you
 *  will see flicker in this area"). Returns a switch between the copies and the twins' own (`TWIN_COVER`). */
function coverTwins(twins: readonly Node[]): (on: boolean) => void {
  const copies = new Map<LitMaterial, LitMaterial>();
  const meshes: [Mesh, LitMaterial, LitMaterial][] = [];
  for (const twin of twins) twin.traverse((node) => {
    const mesh = node as Mesh;
    const material = mesh.material as LitMaterial | undefined;
    if (!mesh.isMesh || !material || Array.isArray(material)) return;
    let copy = copies.get(material);
    if (!copy) copies.set(material, copy = twinCover(material));
    meshes.push([mesh, material, copy]);
  });
  return (on) => {
    for (const [mesh, own, copy] of meshes) mesh.material = on ? copy : own;
  };
}

/** A twin's blended material made a cover of the rule, its opacity at full its fade's base. It keeps the twin's own
 *  blending (no depth written): written as the rock's covers write it, the light in the air past it read the twin's
 *  depth out over the drop, and glowed there in the fog of what he can't see (`lab trialtunnel --glides`, 0.005 of
 *  white). But it is blended whole, not in layers (`inLayers`): drawn by its nearest layer alone, the engine's way
 *  for a cover of the rule speckled it pixel by pixel, the more the nearer it was to whole, so a slice coming back
 *  flickered in the frames before it stood solid (from play, the rock's foot left of the arch: "it flickers ... right
 *  before it becomes solid"; `lab trialzoom --spots`' sweep back, the foot's blinks a frame 36 to 176 over its last
 *  frames, 5 to 12 with the twins blended whole). A slice is one sheet, eased out in under half a second: its folds
 *  laid over one another meanwhile cost less than the speckle. */
function twinCover(material: LitMaterial): LitMaterial {
  const copy = seeThrough(material.clone(), 'rock');
  copy.userData.inLayers = false;
  copy.depthWrite = false;
  copy.userData.fadeBase = 1;
  copy.opacity = 1;
  return copy;
}

/** The dark round the tunnel's canary (`lab trialtunnel --canary shroud`): `anyView` lets it fall over his
 *  shoulder and through the eyes too, as it did, wherever the eye stood a moment outside the passage, and the
 *  cavern's slices cut there from an eye in the passage. */
export const TUNNEL_DARK = { anyView: false };

/** The material named `name` drawn by a mesh under `group`. */
function materialNamed<M>(group: Node, name: string): M {
  let found: M | null = null;
  group.traverse((part) => {
    const material = (part as Mesh).material as { name?: string } | undefined;
    if ((part as Mesh).isMesh && material?.name === name) found = material as M;
  });
  if (!found) throw new Error(`the island has no material "${name}"`);
  return found;
}

/** The island `made` as laid (`buildIsland`), made a room: what it does as it runs. */
export function liveIsland(made: Laid<IslandLaid>): Room {
  const { id, group, life: island } = made;
  const updaters: Updater[] = [];
  // (the walls' fall, the cavern's glass and its glints, in the order the cavern's build pushed them)
  liveFall(group, updaters);
  liveCavern(group, updaters);
  // (the chamber asleep or waking, round 21: stepped and drawn before the stone's own updater reads it, so the beam
  // strikes in the frame its time comes, never the frame after; the Deep's stone is awake as built)
  const sleeps = island.sleeps;
  if (sleeps) {
    readyWake(group);
    updaters.push((dt) => {
      CHAMBER_WAKE.tick?.(dt);
      lookChamber(chamberNow());
      // (asleep, the chamber stands in a deeper dark: the frame's light let down, lifted as it wakes; round 22)
      if (!CHAMBER_WAKE.look && !CHAMBER_WAKE.isAwake()) liftScene(DORMANT_LIGHT);
    });
  }
  const stone = liveStone(island.stone, updaters, sleeps);
  const crystal = materialNamed<LitMaterial>(group, FLOOR_CRYSTAL);
  const { shaft, glow, foot, crystals: lights, rim: rimLamps, tunnel: tunnelLamp } = island.lights;
  const tips = island.tips, shimmer = mulberry(1781);
  // --- slowly: the stone's lights with its veins, the crystals out of time with it; motes rise off it, drift down the
  // shaft ---
  let due = 0, glints = 0;
  // (the stone's own lights with its veins, the shaft's with its beam, as the waking has them: round 21)
  updaters.push((dt, t) => {
    const veins = sleeps ? 0.04 + 0.96 * STONE_WAKE.veins : 1, beam = sleeps ? STONE_WAKE.beam : 1;
    const pulse = stone.pulse();
    // The altar lights sit inside the hero's legs during the gift. Let the shaft,
    // palm light and luminous seal light the ceremony instead.
    const occupied = foot && G.player?.inScene && G.arena.room === id &&
      Math.hypot(G.player.pos.x - STONE.x, G.player.pos.z - STONE.z) < PEDESTAL.round;
    glow.intensity = occupied ? 0 : (GLOW_LIGHT.rest + GLOW_LIGHT.swell * pulse) * veins;
    if (foot) foot.intensity = occupied ? 0 : (9 + 10 * pulse) * veins;
    shaft.intensity = SHAFT_LIGHT * beam;
    const slow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse * 0.6 + 2);
    // (the crystals and the rim's lantern lit as the chamber wakes: round 22, in place of the kerb's settle)
    const woken = sleeps ? chamberNow() : null, progress = woken?.crystals ?? 1;
    const lit = ease(0, 0.48, progress);
    crystal.color.setScalar(0.15 + 0.85 * lit);
    crystal.emissiveIntensity = (0.94 + 0.46 * slow) * lit;
    RIM_ORDER.forEach((index, i) => {
      lights[index].intensity = (7 + 4 * (index % 2 ? 1 - slow : slow)) * ease(0, 0.4, progress - i * 0.2);
    });
    if (woken) for (const lamp of rimLamps) lamp.intensity = RIM_LIGHT * woken.lantern;
    // A few grains catching the light above the cuts, from the existing glow pool.
    if (lit > 0.5 && tips.length) {
      glints += dt * 4;
      if (glints >= 1) {
        glints %= 1;
        const tip = tips[Math.floor(shimmer() * tips.length)];
        particles.glow.spawn({
          x: tip.x + shimmer() * 0.34 - 0.17, y: tip.y - 0.1, z: tip.z + shimmer() * 0.34 - 0.17,
          vx: (shimmer() - 0.5) * 0.16, vy: 0.18 + shimmer() * 0.18, vz: (shimmer() - 0.5) * 0.16,
          life: 0.9 + shimmer(), size: 0.032, sizeEnd: 0.004, gravity: 0, drag: 0.2,
          color: col(0xc8ffff, 1.6), colorEnd: col(0x55cedf, 0.04),
        });
      }
    }
    due += dt * 9;
    for (; due >= 1; due--) {
      const inShaft = due % 2 < 1, a = rand(0, TAU), r = inShaft ? rand(0, 1.6) : rand(0.6, 1.6);
      particles.glow.spawn({
        x: STONE.x + Math.sin(a) * r, y: inShaft ? rand(2, 12) : rand(STONE.float - 1.5, STONE.float + 1.5),
        z: STONE.z + Math.cos(a) * r,
        vx: rand(-0.04, 0.04), vy: inShaft ? rand(-0.15, -0.05) : rand(0.12, 0.3), vz: rand(-0.04, 0.04),
        life: rand(3, 5), size: rand(0.02, 0.045), sizeEnd: 0.008,
        color: col(CHAMBER.core, 0.7), colorEnd: col(CHAMBER.vein, 0.05), gravity: 0, drag: 0.1,
      });
    }
  });
  // --- the zoom held close in the tunnel (round 15, 331: zoomed out there, he saw round the outside of it), the
  // chamber's own again past its mouth ---
  // (begun afresh each time the room is shown: its updaters stand still while it's away)
  const tunnel = island.tunnel, portal = island.portal, veil = island.veil;
  let tunnelHeld = false, lastAt = -1;
  if (tunnel) updaters.push((_dt, t) => {
    if (t - lastAt > 0.5) tunnelHeld = false;
    lastAt = t;
    const p = G.player?.pos, held = !!p && G.arena.room === id && inTunnel(p.x, p.z);
    if (held === tunnelHeld) return;
    tunnelHeld = held;
    holdZoom(held ? TUNNEL_ZOOM : HOUSES[id].zoom ?? null);
  });
  // (the camera's own wall, the tunnel's bounds, passed by a cast once he's out of it)
  island.camera?.letPass(TUNNEL_HELD, () => !tunnelHeld);
  const ceilingEye = island.ceilingEye;
  // --- what the cut takes away and gives back, eased over a moment (`cutFade.ts`; from play: "when I move forward,
  // the area opens like fades in over time... but the arch shows/hides instantly... can we make all geometry
  // show/thin like a fade?"): each cut part through a twin of its own, the cut walls' feet, the arch to its ghost ---
  const fadeOf = new Map(island.fades.map(({ part, twin }) => [part, new Fading([part], twin)] as const));
  const fading = (part: Node): Fading => {
    const fade = fadeOf.get(part);
    if (!fade) throw new Error(`the Trials' room has no fade for ${part.name}`);
    return fade;
  };
  const ghostFades = island.slices.map((s) => new FadingGhost(s.ghost));
  // (the slices and the arch cut from above by the houses' rule: the island with a tunnel alone, whose fog it reads)
  // (the arch among them: from above it thins where it hides the passage he sees, as the hall of heroes' walls do,
  // from play "the arch should partially thin too, to show passage")
  const rockCovers = tunnel
    ? coverRock([...island.slices.map((s) => s.group), ...(portal ? [portal.stones] : []), tunnel.upper])
    : null;
  let rockCovered: boolean | null = null;
  // (and the twins they ease through: the arch eases through its ghost, which is the rule's to thin)
  const coveredFades = tunnel ? [...island.slices.map((s) => s.group), tunnel.upper].map(fading) : [];
  const twinCovers = tunnel
    ? coverTwins(island.fades.filter(({ part }) => fadeOf.has(part) && coveredFades.includes(fading(part)))
      .map(({ twin }) => twin))
    : null;
  let twinsCovered: boolean | null = null;
  const archFade = portal ? new Fading([portal.stones, portal.glyphs], portal.ghost) : null;
  const capsFade = tunnel ? fading(tunnel.caps) : null;
  const fades: { step(dt: number): void }[] = [...fadeOf.values(), ...ghostFades, ...(archFade ? [archFade] : [])];
  // (over his shoulder and through the eyes, an eye in the tunnel's passage cuts no slice: the tunnel runs into the
  // front's rock, and as he stepped in the rock round the mouth faded to its twin, "this place gets reshaded")
  let closeView = false;
  const keptWhole = (e: Vec3): boolean => closeView && !TUNNEL_DARK.anyView && !!tunnel && eyeInTunnel(e);
  const sliceCut = (s: (typeof island.slices)[number]) => (e: Vec3): boolean =>
    !keptWhole(e) && sliceOutside(s.cut, e, G.player?.pos);
  // (the tunnel's walls' upper part stands from above while the houses' rule opens it, as the slices do; without the
  // rule it goes with the roof, the caps standing on the walls' foot)
  let wallsByRule = false;
  const sides = [
    ...island.slices.map((s) => ({ group: s.group, name: s.name, outside: sliceCut(s), slice: true })),
    { group: island.ceiling, name: 'ceiling', outside: (e: Vec3) => e.y > ceilingEye },
    ...(tunnel ? [{ group: tunnel.roof, name: 'tunnel roof', outside: (e: Vec3) => e.y > tunnel.top }] : []),
    ...(tunnel
      ? [{ group: tunnel.upper, name: 'tunnel walls high', outside: (e: Vec3) => !wallsByRule && e.y > tunnel.top }]
      : []),
  ].map((side) => ({ slice: false, ...side, fade: fading(side.group) }));
  // (anything on its way to cut or back, the arch's ghost too, for the room's fog: `RoomSight.cut`. What stays cut
  // over his shoulder, a slice before the camera, holds nothing: there the fog's off, from play "fog of war should not
  // apply in 3rd person or 1st, only top down")
  const cutFades = [...sides.map((s) => s.fade), ...(archFade ? [archFade] : [])];
  const anyFading = (): boolean => cutFades.some((f) => Math.abs(f.shown - f.wanted) > 1e-3);
  // --- what's seen round the tunnel (`TUNNEL_SPACES`): while he's in it and the eye stands outside its passage (from
  // above, the camera kept in it otherwise), every part of the room but the tunnel is dark, its walls capped where the
  // roof is cut, and the chamber shown only as he comes down the steps to its mouth, eased in under a veil of the
  // room's black (Kenneth: "just darkness around it, no matter where you look outside the tunnel"; then "You should be
  // able to see things if you are standing in front of them... Figure a system to make it all work, seamlessly").
  // Out of its mouth at a man's height the eye is in the chamber, which shows. ---
  // (the room's parts as they stand as the dark falls: its still parts are merged into it after it's built)
  // (the fades' twins of the parts the room's own are its own too: the cut shows them as it eases)
  const ownParts = new Set<Node | null>([
    tunnel?.group ?? null, tunnel?.roof ?? null, tunnel?.upper ?? null, tunnel?.caps ?? null, veil,
    ...island.fades.map((f) => f.twin),
  ]);
  const outsideParts = (): Node[] =>
    group.children.filter((c) => !ownParts.has(c) && !(c as PointLight).isLight);
  const shownBefore = new Map<Node, boolean>();
  const darkAround = (dark: boolean, chamber: boolean): void => {
    if (!dark) {
      for (const [part, shown] of shownBefore) part.visible = shown;
      shownBefore.clear();
      return;
    }
    if (!shownBefore.size) for (const part of outsideParts()) shownBefore.set(part, part.visible);
    for (const [part, shown] of shownBefore) part.visible = chamber && shown;
  };
  const eyeOutside = (eye: Vec3): boolean =>
    !eyeInTunnel(eye) && !(eye.z < TUNNEL.mouth - 0.4 && eye.y < MOUTH.high + 2);
  // (the chamber's share seen, eased; its lights go with it, as their glow in the air stood as blobs of light in the
  // dark round the tunnel, Kenneth's 363: "remove some myserious lights in the darkness". The tunnel's lantern stays.)
  let seen = 1, seenWanted = 1;
  const chamberLights = group.children.filter((c): c is PointLight => !!(c as PointLight).isLight && c !== tunnelLamp);
  const lightBase = new Map(chamberLights.map((l) => [l, l.intensity] as const));
  return {
    id, group, wall: island.wall, obstacles: island.obstacles, seats: [],
    look: {
      ...LOOK, fog: { ...LOOK.fog!, far: island.fog }, envIntensity: LOOK.envIntensity! * island.lit,
      hemi: { ...LOOK.hemi!, intensity: LOOK.hemi!.intensity * island.lit },
    },
    relief: island.relief,
    camera: island.camera ?? undefined,
    // (the chamber's fog of what he can't see from above, hidden whole: the island with a tunnel alone)
    sight: tunnel ? { ...chamberSight(), cut: anyFading } : undefined,
    update(dt, t) {
      for (const [light, base] of lightBase) light.intensity = base;
      for (const u of updaters) u(dt, t);
      seen += Math.max(-REVEAL.rate * dt, Math.min(REVEAL.rate * dt, seenWanted - seen));
      for (const fade of fades) fade.step(dt);
      for (const light of chamberLights) light.intensity *= seen;
    },
    cutAway(eye, close = false) {
      // (from above alone: over his shoulder and through the eyes the camera wall keeps the eye in the passage, and
      // where it stood a moment outside it, stepping in at the mouth, the chamber went black for a few frames and
      // came back, its lights dimmed with it; from play: "drag shroud briefly covers some field of view, then
      // disappears.... but in 3rd person it should not be active at all", "in 1st person less noticeable")
      closeView = close;
      const dark = tunnelHeld && eyeOutside(eye) && (!close || TUNNEL_DARK.anyView);
      const p = G.player?.pos;
      // (what the hero's place opens onto, wherever the eye over it stands)
      seenWanted = !dark ? 1 : p ? chamberSeenFrom(p.x, p.z) : 0;
      if (!dark) seen = 1;
      const chamber = seen > 0.001;
      darkAround(dark, chamber);
      // (the portal is the tunnel's front: from above beside the mouth its jambs stood between the eye and him in it,
      // so it stands whole only to an eye behind it, up the tunnel, where he stands before it; from before it, it's
      // its ghost: left out, from play, "why the arch disappears when looking from another direction?". Seen from
      // above with him under it, its stones' ghosts lie three deep over him and hid him, so it goes then)
      // (an eye over the tunnel behind its mouth, him out in the chamber, has the slices over the tunnel cut whole:
      // the front's rock either side of its own leans over the floor before the mouth)
      const overMouth = !tunnelHeld && !!tunnel && eye.y > tunnel.top && eye.z > TUNNEL.mouth;
      // (from above, a slice the eye stands outside of still goes whole, its foot left as a ghost, and what still
      // stands is the houses' rule's to open: where it hides ground he sees, a third of it left. With every slice
      // left to the rule, those between the camera and him were a third left too, slabs of rock across the view
      // from high up, from play: "this geometry in my face from high up, is not expected". The ceiling and the
      // tunnel's roof still go whole from over them: a roof over the room he's in, the rule's own exception)
      if (rockCovers && rockCovered !== ROCK_COVER.on) rockCovers(rockCovered = ROCK_COVER.on);
      const twinsByRule = ROCK_COVER.on && TWIN_COVER.on;
      if (twinCovers && twinsCovered !== twinsByRule) {
        twinCovers(twinsCovered = twinsByRule);
        for (const fade of coveredFades) fade.materialsSwapped();
      }
      const byRule = ROCK_COVER.on && !!tunnel && !close;
      wallsByRule = byRule;
      // (under the rule a slice eases out and back through its twin, a cover of the rule too (`coverTwins`): cut at
      // once as the view turned round him, it popped, from play "if you rotate camera here, you will see flicker")
      const atOnce = byRule && viewSettled() && SLICE_CUT_AT_ONCE.on;
      for (const s of sides) {
        const over = OVER_TUNNEL.includes(s.name);
        const cut = s.outside(eye) || (!byRule && overMouth && over);
        const shown = !cut && (!dark || s.group === tunnel?.roof || s.group === tunnel?.upper || (chamber && !over));
        if (s.slice && atOnce) s.fade.now(shown ? 1 : 0);
        else s.fade.want(shown ? 1 : 0);
        s.fade.show();
      }
      // (a slice cut away leaves its foot as a ghost, so the rock that stops him still shows: from play, "I should
      // see obstacles too, otherwise why I cannot move there, they should be semi transparent")
      // (but the rock over the tunnel, from over the tunnel behind its mouth: its foot there is the front's rock
      // round the mouth seen from behind, unlit, black teeth stepped either side of the steps, from play: "still
      // seeing christmas tree"; the tunnel's walls and the arch stand for what stops him there)
      for (const [n, s] of island.slices.entries()) {
        const behindMouth = !!tunnel && eye.y > tunnel.top && eye.z > TUNNEL.mouth && OVER_TUNNEL.includes(s.name);
        ghostFades[n].want(!dark && !behindMouth && fading(s.group).wanted === 0 ? 1 : 0);
        ghostFades[n].show();
      }
      // (with him out in the chamber, an eye over the tunnel's roof with the front's rock over it cut away sees the
      // tunnel with its roof cut, its steps going down, the portal's back alone left out ("also bug"): left out
      // whole, the floor ran to a bare edge and the way out read as a cliff, "I see this, I walk down and end up
      // here". Its walls' caps aren't shown from here: 30 m of the room's black, they lay over the chamber's floor)
      const outsideIt = !tunnelHeld && !!tunnel && eye.y > tunnel.top && eye.z > TUNNEL.mouth - BESIDE_MOUTH
        && sides.some((s) => OVER_TUNNEL.includes(s.name) && s.fade.wanted === 0);
      // (from over its top the arch is a ghost of itself, as the hall of heroes' walls thin from above: solid, its
      // cornice and spandrels hid the floor past and under it, the floor he sees through it from the steps' head,
      // "why didn't you thin part of the arch similar to hall of heroes? one where player can see the ground under it")
      if (archFade && chamber) {
        const behind = (!dark || eye.z > TUNNEL.mouth + PORTAL_BEHIND) && !outsideIt;
        const thinned = eye.y > PORTAL.top + ARCH_ABOVE;
        const p = G.player?.pos;
        const under = thinned && !!p && Math.abs(p.x) < PORTAL.out
          && p.z > PORTAL.z - UNDER_ARCH && p.z < PORTAL.z + PORTAL.deep + UNDER_ARCH;
        // (and from over its top it goes while it stands between the camera and him, read from the lowest the
        // camera comes on its bearing so every zoom shows the same: from over the chamber looking back at him at the
        // steps' head, zoomed in, its stones' ghosts lay over each other and hid him whole)
        const between = thinned && !!p && archOnLine(lowestEye(eye, p, _lowest), _chest.set(p.x, p.y + CHEST, p.z));
        // (by the rule it stands whole and the rule thins it, its ghost the rule's: the room's own ghost laid over
        // the rule's, the passage through it stayed hidden)
        const kept = byRule || (behind && !thinned) ? 1 : ARCH_GHOST.opacity;
        // (but by the rule it stays, under him or between: the rule opens it over the floor he sees whatever stands
        // along the line, one layer as three. Taken away whole, the hole cut in the front's rock for it showed the
        // room's black either side of the steps, jagged wedges from over the chamber with him in the mouth, from
        // play: "still seeing christmas tree")
        archFade.want(!(byRule && ARCH_UNDER.keptByRule) && (under || between) ? 0 : kept);
        archFade.show();
      }
      // (by the camera as it stands, not the eye the room is cut from, the top view's farthest: zoomed in under the
      // walls' tops, their caps stood between it and him, a slab of rock across the foot of the frame)
      // (and none while the rock is cut by the rule: its ghost is what stands round the tunnel then, and the caps,
      // fading to the room's black over 30 m, lay over it as black slabs stepped like the stairs' walls, from play
      // "this christmas tree is an odd way to thin", "and still black walls")
      const over = !!tunnel && dark && !byRule && G.camera.getWorldPosition(_camera).y > tunnel.top;
      if (capsFade) {
        capsFade.want(over ? 1 : 0);
        capsFade.show();
      }
      if (veil) {
        // (only as the chamber comes or goes: hidden whole, it needs none. Over the chamber the eye looks at the
        // tunnel across it, and the veil stood between them: the chamber comes in there at once)
        veil.visible = dark && seen > 0.001 && seen < 0.999 && eye.z > VEIL.front;
        (veil.material as UnlitMaterial).opacity = 1 - seen;
      }
    },
    showAll() {
      // (every part whole, and the fades' twins shown with them, so a warm-up readies their pipelines too)
      for (const fade of [...fadeOf.values(), ...(archFade ? [archFade] : [])]) fade.whole();
      for (const s of sides) s.group.visible = true;
      for (const { twin } of island.fades) twin.visible = true;
      if (portal) for (const part of [portal.stones, portal.glyphs, portal.ghost]) part.visible = true;
      for (const s of island.slices) s.ghost.visible = true;
      if (tunnel) tunnel.group.visible = true;
      darkAround(false, true);
      if (tunnel) tunnel.caps.visible = true;
      if (veil) veil.visible = true;
    },
    cutNow: () => sides.filter((s) => s.fade.wanted === 0).map((s) => s.name),
    // (the cavern is never half shown, and joins no house's scene: its rock is cut away or drawn, nothing a ghost)
    ghostNow: () => [],
    showSide() {},
  };
}
