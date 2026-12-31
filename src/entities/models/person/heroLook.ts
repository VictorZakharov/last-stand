// One look of a hero's grown and drawn on his joints (heroHead.ts): each fineness of it, his hair as what he wears on his
// head leaves it and in the colour picked for it.
import {
  DoubleSide, FrontSide, LitMaterial, Mat4, Mesh, Node, Skeleton, SkinnedMesh, Vec3, type Bone, type Geometry, type Side,
} from '../../../engine/api/index.ts';
import { EYE, HEAD_MM, type HeadPlace, type Worn } from '../head';
import type { HeroBody } from './heroBody';
import { finenesses, grownFace, withLevels, type Fineness, type GrownFace, type GrownPart } from './growing';
import { dye, hairCut, hairOf, undye, type Hair, type Rgb } from './hairShared';
import { tunable } from '../../../core/tuning';
import { poolDraws } from '../heroClusters';
import { THROATS, throatCarried, type Throat } from './throat';
import { skullOf, underHelm } from './underWorn';
import { modelOf, type HeroModel, type HeroWho } from './who';
import type { Expression } from './worn';
import { pointScale } from '../../../core/renderer';
import { perfClock } from '../../../core/perfClock';

/** how large each one's head is beside the ranger's (from chin to crown 13% of the man's height, as people are: the
 *  warrior's body stands 1.99 m and the mage's 1.81), how far back of the eyes and up it's set (m), and how his throat goes
 *  into his collar. `covered`: what covers all his hair is a loose hood, with the hair he has under it, or as close as a
 *  helm, with none and his ears pressed to his head within so far of its middle (m) */
interface Set { size: number; back: number; up: number; throat: Throat; covered: 'hood' | number }
const SET: Readonly<Record<HeroModel, Set>> = {
  warrior: { size: 1.07, back: 0, up: 0, throat: THROATS.warrior, covered: 0.078 },
  mage: { size: 1.06, back: 0, up: 0, throat: THROATS.mage, covered: 'hood' },
  ranger: { size: 1, back: 0, up: 0, throat: THROATS.ranger, covered: 'hood' },
};
/** From how many pixels a metre of him he's shown in each (his head is 24 cm): what he's grown in, whole or with one hair in
 *  so many (grow.worker.ts `FEWER`), so that each is about a pixel wide (`hairLevels`, tools/lab/page/heroHairLevels.ts:
 *  finer than that they sparkle, and one in 3 of the coarsest looks as all of them do, 43,000 triangles for 233,000). One
 *  shown from where a finer one is, is for where that hasn't come. */
export const SHOWN_FROM: Record<Shown, number> = tunable('heroShownFrom', {
  near: 1500, middle: 1500, 'middle 3': 480, far: 480, 'far 3': 240, 'far 8': 140, 'far 22': 65, 'far 60': 0,
});
/** his body's own skin, by its kind: it meets his head's, and is as fine as it */
const BARE = 9;
/** how long one that failed waits to be asked for again (s), and how often it is */
const TRIED_AGAIN = 15, TRIES = 3;

type Shown = Fineness | 'middle 3' | `far ${3 | 8 | 22 | 60}`;
const FINEST_FIRST: readonly Shown[] = ['near', 'middle', 'middle 3', 'far', 'far 3', 'far 8', 'far 22', 'far 60'];
/** what he's grown in, shown so */
const grownIn = (each: Shown): Fineness => each.split(' ')[0] as Fineness;

/** One fineness of him: all of it (his hair apart, and with fewer hairs in its place from afar), and his skin and his scalp's hair by what he wears, each with the piece that casts its
 *  shadow. */
interface Drawn {
  all: Node;
  /** all of him but what he wears, and that: worn from the finest that has come once the engine's pool draws it (`pooled`),
   *  which picks its triangles by his size on the screen. Sewn anew for a crowd, his boots had no buckles */
  him: Node;
  worn: Node;
  pooled: boolean;
  hair: Node;
  fewer: Map<Shown, Node>;
  skin?: { meshes: Mesh[]; bare: Geometry; helm: Geometry };
  hairs: Hair[];
}

/** how long he's to be that near before his nearest is asked for (s): walked past, its skin's 16 MB map held a frame up
 *  for 20 ms and he was behind by the time it had come */
const NEAR_FOR = 0.5;
/** those on their way, each done once it's on its hero or has failed (the lab waits for them) */
export const HEADS_COMING = new Set<Promise<void>>();

/** What draws nothing and casts a shadow, by which sides of it do. Nothing of it is written to the depth either: it's the
 *  coarsest of him, and stands out of the one drawn in places. */
const shadows = new Map<Side, LitMaterial>();
function shadowOf(side: Side): LitMaterial {
  let material = shadows.get(side);
  if (!material) {
    material = Object.assign(new LitMaterial({ colorWrite: false, depthWrite: false, side }), { name: `grown head's shadow ${side}` });
    shadows.set(side, material);
  }
  return material;
}

export class HeroLookDrawn {
  /** First visible detail only. Finer replacements don't hold up the Look page. */
  stage = 1;
  readonly root = Object.assign(new Node(), { name: 'hero grown head' });
  /** what casts his shadow, in the first fineness he comes in, the coarsest: at arm's length the finest is 880k triangles,
   *  and the sun's shadow and each lamp's would draw them all again */
  readonly shadow = Object.assign(new Node(), { name: 'hero grown head\'s shadow' });
  private readonly has = new Map<Fineness, Drawn>();
  private readonly asked = new Set<Fineness>();
  private readonly set: Set;
  private skeleton: Skeleton | null = null;
  private fineness: Shown | null = null;
  private worn: Worn = 'bare';
  private hair: Rgb | null = null;
  private wait = 0;
  private failed = 0;
  private gone = false;
  /** his body in its clothes, where his look comes with one */
  body: HeroBody | null = null;
  readonly told: string | undefined;

  /** `settled`: called once, as there's something of him to draw or he has failed for good. */
  constructor(readonly who: HeroWho, private readonly place: HeadPlace, private readonly joints: { neck: Node; head: Node },
    private readonly face: Expression, private readonly settled: () => void) {
    this.set = SET[modelOf(who)];
    this.told = place.told;
    this.root.visible = this.shadow.visible = false;
    this.root.userData.unposed = this.shadow.userData.unposed = true;
    joints.head.add(this.root, this.shadow);
  }

  /** Whether there's any of him to draw yet, and whether there never will be. */
  get ready(): boolean { return this.has.size > 0; }
  get failedForGood(): boolean { return !this.ready && this.failed >= TRIES; }

  /** His hair, brows and beard in `rgb`, or his own. */
  setHair(rgb: Rgb | null): void {
    this.hair = rgb;
    for (const drawn of this.has.values()) this.dress(drawn);
  }

  /** What of him he wants asked for after `dt` more, seen from `away` metres off, and his body stood as his rig stands. */
  frame(dt: number, away: number): void {
    if (this.root.visible || this.body?.arms.visible) this.body?.frame(dt);
    this.wait -= dt;
    this.nearFor = this.shownAt(away, () => true) === 'near' ? this.nearFor + dt : 0;
    if (this.nearFor <= NEAR_FOR) away = Math.max(away, this.near());
    this.ask(away);
  }

  dispose(): void {
    this.gone = true;
    this.root.removeFromParent();
    this.shadow.removeFromParent();
    this.body?.dispose();
    for (const { hairs } of this.has.values()) hairs.forEach(undye);
  }

  /** The coarsest asked for first, close to the finest; a finer one only once he's seen that large. */
  ask(away: number): void {
    if (this.wait > 0 || this.failed >= TRIES) return;
    const drawn = finenesses(), next = !this.has.size || away === Infinity ? 'far' : grownIn(this.shownAt(away, (each) => drawn.includes(grownIn(each))));
    if (!next || !drawn.includes(next) || this.asked.has(next)) return;
    this.asked.add(next);
    const coming = this.add(next).catch((error: unknown) => {
      this.asked.delete(next);
      this.failed++;
      this.wait = TRIED_AGAIN;
      console.warn(`${this.who}'s ${next} head wasn't put on: ${String(error)}`);
      if (this.failedForGood && !this.gone) this.settled();
    }).finally(() => HEADS_COMING.delete(coming));
    HEADS_COMING.add(coming);
  }
  /** how long he has been as near as his nearest is for (s) */
  private nearFor = 0;
  /** How near he may be and not be seen in his nearest (m). */
  private near(): number { return pointScale() / SHOWN_FROM.near; }
  /** Which of those `has` has he'd be shown in `away` metres off, shown as he is now; Infinity where nobody knows how far (a
   *  picture of him, a menu's or the guide's): the finest there is. As one so far off, his hair was 82 wedges in it. */
  private shownAt(away: number, has: (each: Shown) => boolean): Shown {
    const pixels = pointScale() / away, come = FINEST_FIRST.filter(has), { fineness } = this;
    if (away === Infinity) return come[0];
    // (a tenth larger before he goes back to a finer one, so he never flips on a line)
    const finer = (each: Shown): boolean => !fineness || FINEST_FIRST.indexOf(each) < FINEST_FIRST.indexOf(fineness);
    return come.find((each) => pixels >= SHOWN_FROM[each] * (finer(each) ? 1.1 : 1)) ?? come[come.length - 1];
  }

  /** Him shown as he is `away` metres off, in what has come. */
  showAt(away: number): void {
    if (!this.has.size) return;
    const next = this.shownAt(away, (each) => {
      const drawn = this.has.get(grownIn(each));
      return !!drawn && (each === grownIn(each) || drawn.fewer.has(each));
    });
    if (next === this.fineness) return;
    this.fineness = next;
    const own = grownIn(next), wears = FINEST_FIRST.find((each) => this.has.get(each as Fineness)?.pooled) ?? own;
    for (const [each, { all, him, worn, hair, fewer }] of this.has) {
      all.visible = true;
      him.visible = each === own;
      worn.visible = each === wears;
      hair.visible = each === next;
      for (const [count, node] of fewer) node.visible = count === next;
    }
  }

  wear(worn: Worn): void {
    if (worn === this.worn) return;
    this.worn = worn;
    for (const drawn of this.has.values()) this.dress(drawn);
  }

  private async add(fineness: Fineness): Promise<void> {
    const [real, grown] = await Promise.all([import('./realHead'), grownFace(this.who, fineness, this.told)]);
    if (this.gone) return;
    if (!grown) throw new Error('not grown');
    this.stage = 2;
    const drawn = await this.drawn(real, grown);
    this.stage = 3;
    this.dress(drawn);
    await real.handedOver(drawn.all, grown, this.root);
    if (this.gone) {
      drawn.hairs.forEach(undye);
      return;
    }
    // (he may have changed his hat or his colour meanwhile)
    this.dress(drawn);
    this.has.set(fineness, drawn);
    // (shown again as what has come now has him: nothing of this one is chosen yet)
    this.fineness = null;
    if (this.has.size > 1) return;
    this.shadow.visible = true;
    this.settled();
  }

  /** All of `grown` on his joints: a part at a time, the page let go between two. */
  private async drawn(real: typeof import('./realHead'), grown: GrownFace): Promise<Drawn> {
    await real.faceCome;
    const { neck, head } = this.joints, { eyes, group } = this.place;
    const { size, back, up } = this.set, scale = real.SMALLER * size, box = [Infinity, -Infinity, -Infinity];
    // (set by his eyes: the middle between them, and their front)
    for (const { kind, meshes: [{ positions }] } of grown.parts) {
      if (kind !== real.KIND.eye) continue;
      for (let at = 0; at < positions.length; at += 3) {
        box[0] = Math.min(box[0], positions[at + 1]);
        box[1] = Math.max(box[1], positions[at + 1]);
        box[2] = Math.max(box[2], positions[at + 2]);
      }
    }
    group.updateMatrix();
    const front = new Vec3(0, eyes[0].position.y + up, eyes[0].position.z + EYE.r * HEAD_MM - back);
    const onGroup = new Mat4().makeScale(scale, scale, scale)
      .setPosition(front.x, front.y - scale * (box[0] + box[1]) / 2, front.z - scale * box[2]);
    // (a dressed one's group is moved to his own head: what it's cut by is where it was built)
    // Some figures wear a uniform fitted to the original rig. Only swap a body on a rig that accepts it.
    const place = grown.body && this.place.body ? onGroup : onGroup.clone().premultiply(group.matrix);
    if (grown.body && this.place.body && !this.body) {
      this.body = new (await import('./heroBody')).HeroBody(grown.body, this.place, head, this.who, onGroup);
      this.body.head.add(this.root, this.shadow);
      this.skeleton = this.body.body.neckSkeleton;
    }
    // (his throat with his neck's joint: his head stands `head.position` up it, straight, as built)
    const onNeck = place.clone().premultiply(new Mat4().makeTranslation(head.position.x, head.position.y, head.position.z));
    this.skeleton ??= new Skeleton([neck, neck, head] as Bone[], [onNeck, onNeck, place]);
    const all = Object.assign(new Node(), { name: `${this.who} ${grown.fineness}` }), onHead = Object.assign(new Node(), { name: 'on his head' });
    const hair = new Node(), fewer = new Map((grown.fewer ?? []).map(({ every }) => [`${grown.fineness} ${every}` as Shown, new Node()]));
    const drawn: Drawn = { all, him: new Node(), worn: new Node(), pooled: false, hair, fewer, hairs: [] };
    all.add(drawn.him, drawn.worn);
    onHead.add(hair, ...fewer.values());
    const casts = !this.has.size, { body } = this;
    if (body) {
      const { parts } = grown.body!, sewn = parts.filter(({ kind }) => kind !== BARE);
      let coming = sewn.length;
      for (const part of sewn) {
        withLevels(part, () => {
          drawn.pooled = --coming === 0 && poolDraws();
          // (chosen again, in what he can wear now)
          if (drawn.pooled) this.fineness = null;
        });
      }
      for (const [at, piece] of body.drawn(grown.body!, this.who).entries()) {
        piece.castShadow = false;
        (parts[at].kind === BARE ? drawn.him : drawn.worn).add(piece);
        if (!casts) continue;
        // (cast from fewer triangles once those have come)
        const casting = this.casting(piece);
        withLevels(parts[at], () => casting.redraw());
        body.armsFrom(piece);
      }
    }
    let eye = 0;
    const hairs = new Map<Node, number>();
    const skull = skullOf(grown.parts.find((part) => part.kind === real.KIND.skin)!.meshes[0].positions, box[1]);
    const heads: [GrownPart, Node][] = grown.parts.map((part) => [part, part.kind === real.KIND.hair ? hair : onHead]);
    for (const { every, parts } of grown.fewer ?? []) for (const part of parts) heads.push([part, fewer.get(`${grown.fineness} ${every}` as Shown)!]);
    // (cast by the fewest)
    const casting = [...fewer.values()].pop() ?? hair;
    let slice = perfClock.now();
    for (const [part, on] of heads) {
      // Batch cheap pieces instead of paying the nested timer delay for each eye and hair strip.
      if (perfClock.now() - slice >= 2) {
        await real.nextTask();
        slice = perfClock.now();
      }
      // (his left eye is the harness's first, as it is his place's)
      const material = real.materialOf(part, grown, this.face, eyes[part.kind === real.KIND.eye ? eye++ : 0]);
      if (part.kind === real.KIND.skin) {
        const { throat, covered, size } = this.set;
        const mesh = Object.assign(real.skinOf(body ? part : throatCarried(part, throat, size), material, this.skeleton), { name: `${this.who} grown skin` });
        const meshes: Mesh[] = [mesh];
        if (casts) {
          const casting = this.casting(mesh);
          meshes.push(casting);
          withLevels(part, () => casting.redraw());
        }
        if (covered !== 'hood') drawn.skin = { meshes, bare: mesh.geometry, helm: underHelm(mesh.geometry, covered) };
        drawn.him.add(mesh);
        continue;
      }
      const scalp = part.kind === real.KIND.hair && !hairs.get(on);
      hairs.set(on, 1);
      for (const shape of part.meshes) {
        if (scalp && !hairCut(shape) && perfClock.now() - slice >= 2) {
          await real.nextTask();
          slice = perfClock.now();
        }
        const mesh = Object.assign(new Mesh(real.geometryOf(shape), material), { name: `${this.who} grown ${part.what}` });
        on.add(mesh);
        if (part.kind !== real.KIND.hair) continue;
        const meshes = casts && on === casting ? [mesh, this.casting(mesh)] : [mesh];
        drawn.hairs.push(hairOf(real, shape, meshes, scalp ? { place, skull } : null));
      }
    }
    // (told as a place, a turn and a size: with its matrix written, every node over it was walked each frame, 360 of them
    // for the two in the hall. A dressed one's needs none, his head's bone is there)
    if (!body) for (const each of casts ? [onHead, this.shadow] : [onHead]) place.decompose(each.position, each.quaternion, each.scale);
    drawn.him.add(onHead);
    // (without it he shines in a room as dark as his own clothes show it)
    all.traverse((node) => {
      node.receiveShadow = true;
      node.userData.ownDetail = true;
    });
    return drawn;
  }

  /** `drawn` as he is now, his hair in its colour and by what he wears: whole, what shows under a hat, or none of his scalp's. */
  private dress({ skin, hairs }: Drawn): void {
    const { worn, set: { covered } } = this, helm = worn === 'covered' && covered !== 'hood';
    if (skin) for (const mesh of skin.meshes) mesh.geometry = helm ? skin.helm : skin.bare;
    for (const hair of hairs) {
      dye(hair, this.hair);
      for (const mesh of hair.meshes) {
        mesh.visible = !(helm && hair.scalp);
        mesh.geometry = hair.worn[worn];
      }
    }
  }

  /** What casts `drawn`'s shadow, in its shape. */
  private casting(drawn: Mesh | SkinnedMesh): Mesh {
    const skinned = drawn instanceof SkinnedMesh, material = shadowOf(skinned ? FrontSide : DoubleSide);
    const piece = skinned ? new SkinnedMesh(drawn.geometry, material) : new Mesh(drawn.geometry, material);
    if (piece instanceof SkinnedMesh) piece.bind((drawn as SkinnedMesh).skeleton, new Mat4());
    piece.name = `${drawn.name}'s shadow`;
    piece.castShadow = true;
    piece.frustumCulled = drawn.frustumCulled;
    piece.userData.drawsAlone = piece.userData.ownDetail = true;
    this.shadow.add(piece);
    return piece;
  }
}
