// The Bell-Warden's ghost (models/bellWarden.ts): a pale spirit circling the haunted bell it holds up in the air,
// drifting round it and swooping low under its lip (one, a guard's lesser bell's; built as a set, `MOST`). Each is a
// friendly sheet of pale mist sculpted whole (sculpts/bosses/bellghost/), a peaked hood, big dark eyes and a singing
// mouth, its mittens held out before it and its wisps trailing behind, with a tail of fading motes along the way it
// came. They rush into the bell as a toll's warning builds (a second warning beside the bell's swing) and burst out of
// it as it tolls; they scatter and fade as the bell falls. A look alone: they touch nothing, and arrows and the aim
// pass through them (added light is no solid).
//
// Their meshes are the model's own, not its crowd's (models/crowd.ts draws solid kit materials alone): see-through
// added light, as an effect's, in `additive` materials (nearGlow: the shockwave's program, and its instanced twin for
// the motes, compiled with the boss's warm-up), their own per body, made with the model and let go with it. A ghost
// is one draw and every ghost's motes one: a mesh a mote was 30 draws for three ghosts. A shroud, a halo, a face and a
// heart of a plain cone's shape each, drawn through one another, were four, and read as a white dart.
import {
  Color, FrontSide, InstancedMesh, Mat4, Mesh, Node, NormalBlending, Quat, type UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { additive } from '../../core/materials';
import { pieceOf } from './form/lay';

/** what the ghosts are told each frame: how far a toll's rush into the bell has gone (0..1) and its burst out after
 *  (0..1), how scattered they are (0..1: the bell's fall), and where the bell's middle is (the model's space) */
export interface GhostCue {
  rush: number;
  burst: number;
  scatter: number;
  bell: Vec3;
}

/** how many ghosts there are, and the motes of a tail */
const MOST = 1;
const MOTES = 7;
/** frames of each ghost's way kept, and how many apart its tail's motes are taken */
const MOTE_EVERY = 4;
const KEPT = MOTES * MOTE_EVERY + 1;
/** the ring they circle in (m: its radius and how far it swells and shrinks), the heights they drift between, how
 *  fast they go round (rad/s) and swoop (rad/s) */
const RING = 3.6, RING_SWAY = 0.9, HIGH = 5.4, LOW = 1.9, TURN = 0.75, SWOOP = 0.9;
/** the ghosts' light: their pale colour, how strong it is and how much of it shows (seen through: drawn near-solid, a
 *  ghost read as a white dart), and their tails' motes' */
const PALE = 0xe2eeff, BODY = 1.45, BODY_SEE = 0.6, MOTE = 0.9, MOTE_SEE = 0.5;
/** how far a ghost leans into the way it flies (rad), and how large it is */
const LEAN = 0.4, SIZE = 1.25;

/** A ghost's own mist in `colour`, `see` of it showing: its near side alone, lit by its sculpt's colours. */
export function mist(colour: number, light: number, see: number): UnlitMaterial {
  const material = additive(colour, light, see);
  // (laid over what's behind it, not added to it: added, its eyes were no darker than the bell)
  material.blending = NormalBlending;
  material.vertexColors = true;
  material.side = FrontSide;
  material.depthWrite = true;
  return material;
}

/** What the game asks of a Bell-Warden's ghosts (entities/bellWarden.ts: a ghost seizes a hero who comes too near),
 *  kept on its model's root as `userData.ghosts`. */
export interface GhostsSeen {
  /** how many ghosts there can be */
  readonly most: number;
  /** ghost `i`'s place in the world into `out`, or null where it isn't free to seize anyone (not shown, rushing into
   *  the bell or bursting out of it, scattered) */
  freeAt(i: number, out: Vec3): Vec3 | null;
  /** ghost `i` held at a place in the world (carrying a hero over his head), or let go (null) */
  hold(i: number, at: Vec3 | null): void;
}

/** A ghost: its body, and its way so far (the model's space, newest first). */
interface Ghost {
  body: Node;
  way: Vec3[];
  /** where something holds it (the world), or null */
  held: Vec3 | null;
}

/** The ghosts of one Bell-Warden, hung on `root`: posed each frame by `update`, let go by `dispose`. */
export function bellGhosts(root: Node) {
  const moteGeo = shapes.sphere(0.09, 10, 8);
  const bodyMat = mist(PALE, BODY, BODY_SEE);
  // (its eyes and its mouth, solid over its mist)
  const gazeMat = mist(0xffffff, 1, 1);
  const moteMat = additive(PALE, MOTE, MOTE_SEE);
  // (every ghost's motes one instanced mesh, each mote fading along its tail by its colour: added light, so a darker
  // colour is a fainter mote)
  const motes = new InstancedMesh(moteGeo, moteMat, MOST * MOTES);
  motes.name = 'bell ghosts\' tails';
  motes.frustumCulled = false;
  const _c = new Color();
  for (let i = 0; i < MOST * MOTES; i++) motes.setColorAt(i, _c.setScalar(0));
  root.add(motes);
  const ghosts: Ghost[] = [];
  for (let i = 0; i < MOST; i++) {
    const body = new Node();
    body.name = 'bell ghost';
    body.add(new Mesh(pieceOf('bellghost', 'ghost'), bodyMat), new Mesh(pieceOf('bellghost', 'gaze'), gazeMat));
    root.add(body);
    ghosts.push({ body, way: [], held: null });
  }

  const _at = new Vec3(), _dir = new Vec3(), _m = new Mat4(), _s = new Vec3();
  const _q = new Quat();
  /** the last frame's cue: whether a ghost is free to seize (no toll's rush or burst, not scattered) */
  let free = true;

  /** Where ghost `i` drifts at time `t` with no toll or scatter: round the ring, swooping between its heights. */
  function drifting(i: number, t: number, out: Vec3): Vec3 {
    const a = t * TURN * (i % 2 ? -1 : 1) + (i * Math.PI * 2) / MOST;
    const r = RING + Math.sin(t * 0.55 + i * 1.7) * RING_SWAY;
    const k = 0.5 + 0.5 * Math.sin(t * SWOOP + i * 2.3);
    return out.set(Math.sin(a) * r, LOW + (HIGH - LOW) * k * k, Math.cos(a) * r);
  }

  /** Ghost `g`'s tail: its motes along the way it came, each smaller and fainter, at instance `from` on. */
  function tail(g: Ghost, from: number, size: number, light: number, t: number): void {
    for (let j = 0; j < MOTES; j++) {
      // (none before its way is long enough: at its start they lay in a heap at its middle, a white ball)
      const at = g.way[(j + 1) * MOTE_EVERY];
      const s = at ? Math.max(1e-3, size * (1 - j / (MOTES + 1)) * (0.85 + 0.25 * Math.sin(t * 3 + j))) : 1e-3;
      motes.setMatrixAt(from + j, _m.compose(at ?? g.body.position, _q, _s.setScalar(s)));
      motes.setColorAt(from + j, _c.setScalar(light * (1 - j / MOTES) ** 1.6));
    }
  }

  /** The ghosts posed for the frame: drifting, rushing into the bell or bursting out, scattered, shown or faded. */
  function update(t: number, cue: GhostCue): void {
    // (the whole light: brighter as they rush in and flare out, once a toll; faded as they scatter)
    const flare = 1 + cue.rush * 0.8 + cue.burst * (1 - cue.burst) * 2.4;
    const fade = 1 - cue.scatter;
    bodyMat.opacity = Math.min(1, BODY_SEE * flare) * fade;
    gazeMat.opacity = fade;
    free = cue.rush === 0 && cue.burst === 0 && cue.scatter < 0.05;
    ghosts.forEach((g, i) => {
      drifting(i, t, _at);
      // (scattered: flung out wide and high; rushing: drawn into the bell's mouth; bursting: thrown out past the ring)
      _at.multiplyScalar(1 + cue.scatter * 1.6).add(_dir.set(0, cue.scatter * 2.5, 0));
      _at.lerp(cue.bell, cue.rush * cue.rush);
      if (cue.burst > 0) _at.addScaledVector(_dir.copy(_at).sub(cue.bell).setY(0).normalize(), cue.burst * (1 - cue.burst) * 3);
      // (held: where its hold has it, carrying a hero, in the model's space)
      if (g.held) root.worldToLocal(_at.copy(g.held));
      const last = g.way[0];
      g.way.unshift((g.way.length >= KEPT ? g.way.pop()! : new Vec3()).copy(_at));
      // (upright, turned to the way it goes and leaning into it, nosing down as it swoops down, rocking a little)
      if (last && last.distanceToSquared(_at) > 1e-8) {
        _dir.copy(_at).sub(last);
        const pitch = LEAN - Math.atan2(_dir.y, Math.hypot(_dir.x, _dir.z)) * 0.5;
        g.body.rotation.set(pitch, Math.atan2(_dir.x, _dir.z), Math.sin(t * 1.6 + i) * 0.12, 'YXZ');
      }
      g.body.position.copy(_at);
      const size = 1 - cue.rush * 0.55;
      g.body.scale.setScalar(Math.max(1e-3, size * SIZE));
      g.body.visible = size > 0.02;
      tail(g, i * MOTES, g.body.visible ? size : 0, fade * flare, t);
    });
    motes.instanceMatrix.needsUpdate = true;
    motes.instanceColor!.needsUpdate = true;
  }

  /** Their ways forgotten (a model reset: they'd draw a tail across the arena), and every hold let go. */
  function reset(): void { for (const g of ghosts) { g.way.length = 0; g.held = null; } }

  const seen: GhostsSeen = {
    most: MOST,
    freeAt(i, out) {
      const g = ghosts[i];
      if (!free || !g || g.held || !g.body.visible) return null;
      return g.body.getWorldPosition(out);
    },
    hold(i, at) {
      const g = ghosts[i];
      if (g) g.held = at ? (g.held ?? new Vec3()).copy(at) : null;
    },
  };

  function dispose(): void {
    // (the ghost's own sculpt is every ghost's: form/lay.ts `pieceOf`)
    moteGeo.dispose();
    bodyMat.dispose();
    gazeMat.dispose();
    moteMat.dispose();
    motes.dispose();
  }

  return { update, reset, dispose, seen };
}
