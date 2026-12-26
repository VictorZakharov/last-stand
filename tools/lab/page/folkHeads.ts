// `lab folkheads`: Bertram behind his bar and Odo in his shop, each in the head grown for him
// (src/entities/models/person/): pictured close from each side in every fineness and whole, his neck read in his collar as he holds his head up, down and to either side, his skin read for holes, his
// head against his shoulders, Odo's hat on it, and what he weighs. (Brother Hollis's, at his table and with his scenes, is
// `lab scholar --grown`.)
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import type { Who } from '../../../src/entities/models/person/who';
import type { Worn } from '../../../src/entities/models/person/worn';
import { cutNeck, FOOT, inCollar, type Collared } from './inCollar';
import { hatSeat } from './hatSeat';
import { headDrawn } from './headDrawn';
import { holesSaid, tear } from './skinHoles';
import { Levels } from './headLevels';
import { builtRoom } from './roomFrame';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { headsAcross, takeWhole, type Whole } from './wholeFolk';
import { wearGrown } from './wearGrown';

export interface FolkHeadsOptions {
  canary: boolean; cost: boolean; chess: boolean; bodies: boolean; work: boolean; slow: 'late' | 'refused' | null; who: Who | null; sizes: number[];
}

/** One of them, stood in his room. */
interface Folk extends Collared { said: string; joint: Node; worn: Worn; shoulders: [Node, Node]; walled?: boolean }

/** how each holds his head for its neck to be read: how far down (rad, up less than none) and to his left */
const HELD: Record<string, [number, number]> = {
  'looking ahead': [0, 0], 'looking down': [0.5, 0], 'looking up': [-0.3, 0], 'to his left': [0.1, 0.6], 'to his right': [0.1, -0.6],
};
/** what the canary raises his neck by (m) */
const RAISED = 0.09;
const MEGABYTE = 1024 * 1024;
/** Odo's hat: its brim, its crown and its band; how many points its brim's inner edge is (its surface's first row), its
 *  crown's profile and a row of its band; how high over his eyes it may be worn, the most air there may be round it,
 *  what the canary raises and pulls it down by, and how much of his skin may come out over its brim (m) */
const HAT = {
  pieces: ['odo hat brim', 'odo hat crown', 'odo pleated hat silk'], edge: 57, rings: 6, turn: 49,
  overEyes: [0.03, 0.06], air: 0.016, raised: 0.035, through: 0.001,
};
/** how many of his head's heights his shoulders may be apart, from joint to joint (some 1.8 in life; 2.5 on their first
 *  heads, which read as too small in play, and 2.2 on the Bertram the owner chose), and what the canary's head is of his */
const ACROSS = { least: 1.7, most: 2.3, small: 0.75 };

const millimetres = (metres: number): string => `${(metres * 1000).toFixed(0)} mm`;

const clothsOf = (root: Node, names: string[]): Mesh[] => names.map((name) => root.getObjectByName(name) as Mesh);

function bertram(): Folk {
  const him = builtRoom('tavern').keeper!()!;
  const { root, joints: { neck, head, shoulderL, shoulderR }, worn } = him;
  const shoulders: [Node, Node] = [shoulderL, shoulderR];
  return { who: 'bertram', said: 'Bertram', walled: true, root, neck, joint: head, worn, shoulders, cloths: clothsOf(root, ['keeper shirt collar', 'keeper neckerchief']) };
}

function odo(): Folk {
  const him = builtRoom('merchant').odo!()!;
  const { root, joints: { neck, head, shoulderL, shoulderR }, worn } = him;
  const shoulders: [Node, Node] = [shoulderL, shoulderR];
  return { who: 'odo', said: 'Odo', root, neck, joint: head, worn, shoulders, cloths: clothsOf(root, ['odo neckcloth']) };
}

/** Him looking straight ahead, for his pictures: at work he bows and turns. */
function level(him: Folk): void {
  him.neck.rotation.set(0, 0, 0);
  him.joint.rotation.set(0, 0, 0);
  him.root.updateWorldMatrix(true, true);
  him.worn?.real?.body?.frame(0);
}

/** how squarely he's turned to the hero before he's pictured whole (the cosine), and how long he's waited for (frames) */
const TURNED = { to: 0.7, waited: 1500 };

/** Till his work has him turned to the hero, the room behind the camera: bent to his shelf, he had it in the wall. */
async function turnedToHero(lab: Lab, { root }: Folk): Promise<void> {
  const { player } = G, ahead = new Vec3(), towards = new Vec3();
  const turned = (): boolean => {
    ahead.set(0, 0, 1).transformDirection(root.matrixWorld);
    towards.copy(player.obj.position).sub(root.getWorldPosition(new Vec3())).setY(0).normalize();
    return ahead.dot(towards) > TURNED.to;
  };
  await lab.until(turned, TURNED.waited, 'he never turned to the hero');
}

/** His shoulders' joints as he's drawn now: his own body's, where he has one. */
function shouldersOf({ worn, shoulders }: Folk): [Node, Node] {
  const bones = worn.real?.body?.skeleton.bones;
  if (!bones) return shoulders;
  const of = (side: string): Node => bones.find(({ name }) => name === `dressed arm.${side}`)!;
  return [of('L'), of('R')];
}

/** What his head's pieces hang on, as it's drawn now. */
const headOf = ({ joint, worn }: Folk): Node => headDrawn(joint, worn);

/** His neck in his collar in each way he holds his head; one canary lifts his neck out of it, another cuts it away. One
 *  who has a body of his own has his neck and collar made together with it, bent as one skin: there's no foot to show. */
function neckSaid(him: Folk, problems: string[], canary?: 'raised' | 'cut'): string {
  if (him.worn.dressed) return `${him.said}'s neck is his own body's, no foot of it in a collar to read`;
  const { neck, joint } = him, was = [neck.rotation.clone(), joint.rotation.clone()];
  const bone = him.root.getObjectByName(`${him.who} grown neck`)!;
  const said = Object.entries(HELD).map(([what, [down, round]]) => {
    neck.rotation.set(down * 0.35, round * 0.3, 0);
    joint.rotation.set(down * 0.65, round * 0.7, 0);
    if (canary === 'raised') bone.position.y += RAISED;
    const mend = canary === 'cut' ? cutNeck(him) : null;
    const { under, out, at, bare } = inCollar(him);
    mend?.();
    if (canary === 'raised') bone.position.y -= RAISED;
    if (bare > FOOT.bare) problems.push(`${him.said}: his neck ends over his collar for ${bare}° of the way round, ${what}`);
    if (under < FOOT.under) problems.push(`${him.said}: the foot of his neck shows in his collar, ${what}`);
    if (out > FOOT.out) problems.push(`${him.said}: his skin comes ${(out * 1000).toFixed(1)} mm out through his collar, ${what}, `
      + `${at.round.toFixed(0)}° round from the front and ${millimetres(at.below)} under its edge`);
    const past = Number.isFinite(out) ? `${(out * 1000).toFixed(1)} mm` : 'none just under it';
    return `${what} ${(under * 1000).toFixed(0)} mm, ${past}${bare ? `, no neck in it for ${bare}°` : ''}`;
  });
  neck.rotation.copy(was[0]);
  joint.rotation.copy(was[1]);
  return `${him.said}'s neck's foot under his collar's edge, and his skin out past it: ${said.join('; ')}`;
}

/** His meshes in his grown head, as it's drawn now, whose names are `what`. */
function grownOf({ worn }: Folk, what: RegExp): Mesh[] {
  const found: Mesh[] = [];
  worn.real!.root.traverseVisible((piece) => {
    if (piece instanceof Mesh && what.test(piece.name)) found.push(piece);
  });
  return found;
}

/** His hat on his grown head, where he wears one; `raised` (m) holds it up over him, or pulls it down on him. */
function hatSaid(him: Folk, problems: string[], raised = 0, seen?: (point: Vec3) => void): string | null {
  const { said } = him, joint = headOf(him), scale = joint.getWorldScale(new Vec3()).y;
  const pieces = HAT.pieces.map((name) => joint.getObjectByName(name) as Mesh | undefined);
  const [brim, crown, band] = pieces;
  if (!brim || !crown || !band) return null;
  const grown = { skin: grownOf(him, / skin$/), hair: grownOf(him, / hair$/), eyes: grownOf(him, / eye$/) };
  const raise = (by: number): void => { for (const piece of [brim, crown, band]) piece.position.y += by; };
  raise(raised);
  // (read in his head's own frame, whose size is his)
  const seat = hatSeat({ joint, brim, edge: HAT.edge, crown, rings: HAT.rings, band, turn: HAT.turn, ...grown });
  const [overEyes, through, air, room] = [seat.overEyes, seat.through, seat.air, seat.room].map((metres) => metres * scale);
  raise(-raised);
  if (seat.point && through > HAT.through) seen?.(joint.localToWorld(seat.point.clone()));
  const [low, high] = HAT.overEyes;
  if (overEyes < low || overEyes > high) problems.push(`${said}'s hat is ${millimetres(overEyes)} over his eyes`);
  if (air > HAT.air) problems.push(`${said}'s hat floats: ${millimetres(air)} of air between its brim and him`);
  if (through > HAT.through) problems.push(`${said}'s brow or skull comes ${millimetres(through)} out over his hat's brim, ${seat.at}° round`);
  if (room < 0) problems.push(`the top of ${said}'s head comes ${millimetres(-room)} through his hat's crown`);
  return `${said}'s hat: its brim ${millimetres(overEyes)} over his eyes, at most ${millimetres(air)} of air between it and him, `
    + `his skin ${through ? `${millimetres(through)} out over it, ${seat.at}° round` : 'all under it'}, ${millimetres(room)} over the top of his head`;
}

/** Whether his head suits his body, his shoulders `heads` of its heights apart. */
function sizeJudged({ said }: Folk, heads: number, problems: string[]): void {
  const { least, most } = ACROSS;
  if (heads > most) problems.push(`${said}'s head is too small for his body: his shoulders are ${heads.toFixed(2)} of its heights apart`);
  if (heads < least) problems.push(`${said}'s head is too large for his body: his shoulders are ${heads.toFixed(2)} of its heights apart`);
}

/** Him whole, his head against his shoulders, and in each of `sizes` times it, for choosing one. */
function wholeSaid(lab: Lab, him: Folk, sizes: number[], moments: Pictured[], problems: string[]): string {
  const { root } = him, shoulders = shouldersOf(him), joint = headOf(him), was = joint.scale.x;
  const whole: Whole = { root, joint, shoulders, skin: grownOf(him, / skin$/)[0], eyes: grownOf(him, / eye$/) };
  const said = [1, ...sizes].map((size) => {
    joint.scale.setScalar(was * size);
    takeWhole(lab, him, `x${size}`, moments);
    const { heads, head, across } = headsAcross(whole);
    if (size === 1) sizeJudged(him, heads, problems);
    return `${size === 1 ? 'as he is' : `x${size}`} ${heads.toFixed(2)} (${(across * 100).toFixed(0)} cm by ${(head * 100).toFixed(1)})`;
  });
  joint.scale.setScalar(was);
  return `${him.said}'s shoulders in his head's heights: ${said.join(', ')}`;
}

/** His neck lifted out of his collar and cut away over it, his skin torn, his head made small and his hat held up: each
 *  must be found. */
function canaries(him: Folk, problems: string[]): string {
  const { root, said } = him, shoulders = shouldersOf(him), joint = headOf(him), was = joint.scale.x;
  const faults: Record<string, (found: string[]) => void> = {
    ...(him.worn.dressed ? {} : {
      'neck raised out of his collar': (found: string[]) => { neckSaid(him, found, 'raised'); },
      'neck cut away over his collar': (found: string[]) => { neckSaid(him, found, 'cut'); },
    }),
    'skin torn at the nape': (found) => {
      const mend = tear(him.worn.real!.root);
      holesSaid(said, him.worn.real!.root, found);
      mend();
    },
    'head made small': (found) => {
      joint.scale.setScalar(was * ACROSS.small);
      sizeJudged(him, headsAcross({ root, joint, shoulders, skin: grownOf(him, / skin$/)[0], eyes: grownOf(him, / eye$/) }).heads, found);
      joint.scale.setScalar(was);
    },
    ...(joint.getObjectByName(HAT.pieces[0]) ? {
      'hat held up': (found: string[]) => { hatSaid(him, found, HAT.raised); },
      'hat pulled down over his brow': (found: string[]) => {
        const all: string[] = [];
        hatSaid(him, all, -HAT.raised);
        found.push(...all.filter((problem) => problem.includes('out over his hat')));
      },
    } : {}),
  };
  return Object.entries(faults).map(([what, make]) => {
    const found: string[] = [];
    make(found);
    if (!found.length) problems.push(`the canary: ${said}'s ${what} went unseen`);
    return `the canary, ${said}'s ${what}: ${found.length ? `caught (${found[0]})` : 'went unseen'}`;
  }).join('\n');
}

/** What his grown head's geometry weighs, all he's grown in. */
function weightSaid({ worn, said }: Folk): string {
  let bytes = 0;
  worn.real!.root.traverse((piece) => {
    if (!(piece instanceof Mesh)) return;
    const { attributes, index } = piece.geometry;
    for (const { array } of [...Object.values(attributes), ...(index ? [index] : [])]) bytes += array.byteLength;
  });
  return `${said}'s head's geometry, all he's grown in: ${(bytes / MEGABYTE).toFixed(1)} MB`;
}

const FOLK = { bertram: { room: 'tavern', him: bertram }, odo: { room: 'merchant', him: odo } } as const;

/** Each of them, or one. */
export async function folkHeads(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  for (const [who, { room, him: found }] of Object.entries(FOLK)) {
    if (options.who && options.who !== who) continue;
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 600, `${room} never opened`);
    await lab.step(30);
    const him = found(), levels = new Levels();
    level(him);
    const own: Pictured[] = [];
    lines.push(await wearGrown(lab, who as Who, him.worn, problems) ?? 'no head is grown here');
    // (an A/B's older commit grows none: him as he's built there, pictured alone)
    if (!him.worn?.real) {
      levels.take(lab, him, 'built');
      takeWhole(lab, him, 'built', own);
      lines.push(levels.tell(own));
      moments.push(...own.map((moment) => ({ ...moment, label: `${who}-${moment.label}` })));
      continue;
    }
    if (options.canary) {
      lines.push(canaries(him, problems));
      continue;
    }
    level(him);
    for (const fineness of ['far', 'middle', 'near'] as const) {
      if (him.worn.real.has(fineness)) levels.take(lab, him, fineness);
    }
    lines.push(levels.tell(own), neckSaid(him, problems), holesSaid(him.said, him.worn.real.root, problems), weightSaid(him));
    await turnedToHero(lab, him);
    level(him);
    lines.push(wholeSaid(lab, him, options.sizes, own, problems));
    const hat = hatSaid(him, problems, 0, (point) => own.push(lab.picture('hat-worst', ['back', 'left', 'right', 'front'],
      ['where his skin comes out over his brim'], { at: point, distance: 0.45 })));
    if (hat) lines.push(hat);
    moments.push(...own.map((moment) => ({ ...moment, label: `${who}-${moment.label}` })));
  }
  return { text: lines.join('\n'), problems, moments };
}
