// `lab sit` on a chessboard's high-backed chair (`highBacked` in world/seats.ts), as a player sits there: the board
// opens the moment he's sat and closing it gets him up, so none of the other seats' asks (a step, an attack) reach
// him. What he carries is read on every frame of it: none of it drawn from the frame he begins to go down until he's
// up, his quiver with it, and all of it before and after. His coat is followed once he's up, as his gear comes back.
// On the tavern's stool (`chessstool`) what he carries is drawn on every frame, and he has no chair to draw.
import { G } from '../../../src/state';
import type { Seat } from '../../../src/world/seats';
import { armsInLegs, armsInLegsCanary } from './armsInLegs';
import { cm, follow, skirtsOf } from './coat';
import { InChair } from './inChair';
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { INTO_BODY, satWhole } from './sit';
import { GearSeen, isHighBacked } from './sitHung';

const RATE = 60;
/** how long he may take to be sat, for the board to open, and to be up once it's closed (s): on the stool he takes what
 *  he carries off his belt and his back again first, a sword and a shield in about 5 */
const SAT_BY = 20;
const OPENS_BY = 1;
const UP_BY = { chair: 4, stool: 8 };
/** how long he's read sat with the board open, and on his feet after (s) */
const SITS = 1;
const AFTER = 1;
/** how much a frame may change a point of his clothes' move by once he's up (m): draped round a bow not drawn yet, the
 *  ranger's coat tore out in spikes at his hip */
const CLOTH_JERK = 0.05;
/** the frames his clothes take to settle once he has let go of the chair, and the most a point of them may jerk
 *  meanwhile, his legs straightening under them (m: the mage's robe did 7.3 to 10.7 cm on main; pressed in by a hand
 *  that wasn't there, it sprang out 28) */
const SETTLES = 30;
const SETTLE_JERK = 0.12;

/** What the sit came to, added to the command's report. */
export interface ChairOut {
  text: string[];
  problems: string[];
  moments: Pictured[];
}

const boardOpen = (): boolean => !!document.querySelector('#chess:not(.hidden)');

/** Whether he's down with the chair drawn in, a few frames before he counts as sat: the board opens then, and he's
 *  looked at through his own eyes, his body out of the picture. On a stool, whether he has put by what he carries. */
function drawnIn(lab: Lab, seat: Seat): boolean {
  if (!isHighBacked(seat)) return satWhole(lab.player.sitting.pose);
  const down = (lab.player.sitting.pose?.w ?? 0) > 0.99;
  return down && seat.entry?.slide?.position.z === 0;
}

/** Request for a high-backed chess chair check. */
export interface ChairAsked {
  /** pictured, or only read */
  pictured: boolean;
  /** every frame his clothes jerked once he's up listed (`--frames`) */
  listing: boolean;
}

/** One sit on `seat`, set off for already. */
export async function sitHighBacked(
  lab: Lab, name: string, seat: Seat, out: ChairOut, { pictured, listing }: ChairAsked,
): Promise<void> {
  const { sitting } = lab.player;
  const hasBack = isHighBacked(seat);
  const seen = new GearSeen(lab, hasBack);
  const wrong = (what: string) => out.problems.push(`sit: by the ${name}, ${what}`);
  const clothes = skirtsOf(lab.player.obj);
  let took = 0, isUp = false;
  /** each piece of clothing's largest jerk while he draws the chair on his feet, going down and getting up (m) */
  const drawing = { down: 0, up: 0 };
  /** whether he's putting the chair back, the frames since he let go of it (-1: he hasn't), and the largest jerk of the
   *  first ones */
  const settling = { nears: false, since: -1, most: 0 };
  const pieces = new PiecesSeen(lab);
  const arms = new ArmsSeen(lab);
  const inChair = hasBack ? new InChair(lab.model, seat) : null;
  /** how far the chair was drawn out at most (m) */
  let drawnOut = 0;
  const until = async (what: string, most: number, done: () => boolean): Promise<boolean> => {
    for (took = 0; took < most * RATE && !done(); took++) {
      await lab.step(1);
      seen.observe(`${what} ${(took / RATE).toFixed(2)} s`);
      drawnOut = Math.max(drawnOut, -(seat.entry?.slide?.position.z ?? 0));
      if (sitting.drawingChair) inChair?.observe(`${what} ${(took / RATE).toFixed(2)} s`, sitting.pose?.w ?? 0);
      if (sitting.pose) arms.observe(`${what} ${(took / RATE).toFixed(2)} s`);
      if (isUp) pieces.observe();
      const settled = isUp && settling.since >= SETTLES;
      const jerked = Math.max(0, ...clothes.map((cloth) => follow(cloth, took, settled, listing, lab.model.joints!)));
      const onFeet = sitting.drawingChair && !((sitting.pose?.w ?? 0) > 0);
      if (onFeet && what === 'on his way') drawing.down = Math.max(drawing.down, jerked);
      if (onFeet && what === 'getting up') {
        drawing.up = Math.max(drawing.up, jerked);
        settling.nears = true;
      }
      const letGo = settling.since >= 0 || (settling.nears && !sitting.drawingChair);
      if (letGo && settling.since++ < SETTLES) settling.most = Math.max(settling.most, jerked);
    }
    return done();
  };
  const never = () => false;

  if (!await until('on his way', SAT_BY, () => drawnIn(lab, seat))) return void wrong('he never sat');
  if (pictured) out.moments.push(lab.picture(`${name}: sat`, ['front', 'left', 'back', 'right'], []));
  if (!await until('drawn in', OPENS_BY, () => sitting.sat && sitting.seat === seat)) return void wrong('he never sat');
  const caught = GearSeen.caught(lab, seen);
  const armsCaught = armsInLegsCanary(lab.joints).startsWith('caught');
  const chairCaught = !inChair || inChair.caught();
  if (!await until('sat', OPENS_BY, boardOpen)) return void wrong('the board never opened');
  await until('sat at the board', SITS, never);
  document.querySelector<HTMLElement>('#chess .ch-close')!.click();
  const upBy = hasBack ? UP_BY.chair : UP_BY.stool;
  isUp = await until('getting up', upBy, () => !sitting.under);
  const rose = took / RATE;
  if (!isUp) wrong(`he wasn't up ${upBy} s after the board was closed`);
  await until('up', AFTER, never);
  const piecesCaught = await pieces.caught();

  out.text.push(`  the ${name}: ${seen.summary()}; up ${rose.toFixed(1)} s after the board was closed`);
  for (const each of seen.problems()) wrong(each);
  if (inChair) {
    out.text.push(`    ${inChair.summary()}; its chair drawn out ${cm(drawnOut)} cm`);
    if (listing) out.text.push(...inChair.listed.map((line) => `      ${line}`));
    const chairs = G.arena.seats.filter(isHighBacked);
    out.text.push(`    room behind each of the ${chairs.length} chairs there read, as far as it's drawn out`);
    const crowded = chairs.flatMap((chair) => standsBehind(chair, drawnOut));
    for (const each of [...inChair.problems(), ...crowded]) wrong(each);
  }
  if (!chairCaught) wrong('the canary (his elbow put in the middle of the chair\'s back) was missed');
  out.text.push(`    his clothes moved off their way by ${cm(drawing.down)} cm in a frame at most `
    + `as he drew the chair out, ${cm(drawing.up)} as he put it back, `
    + `${cm(settling.most)} as he stood up straight from it`);
  if (settling.most > SETTLE_JERK) wrong(`his clothes jerked ${cm(settling.most)} cm in a frame as he let go of it`);
  if (hasBack && settling.since < SETTLES) wrong('he was never read letting go of the chair');
  for (const { name: cloth, most, worstAt, listed } of clothes) {
    out.text.push(...listed);
    out.text.push(`    his ${cloth} moved off its way by ${cm(most)} cm in a frame at most, once settled`);
    if (most > CLOTH_JERK) wrong(`his ${cloth} jerked ${cm(most)} cm in a frame once he was up (${worstAt})`);
  }
  if (!caught) wrong('the canary (a piece he carries drawn in the chair) was missed');
  out.text.push(`    his arms in his legs: ${arms.summary()}`);
  if (listing) out.text.push(...arms.listed.map((line) => `      ${line}`));
  if (arms.deepest > INTO_BODY) wrong(`his arms in his legs: ${arms.summary()}`);
  if (!arms.read) wrong('his arms were never read against his legs');
  if (!armsCaught) wrong('the canary (a hand put in the middle of his thigh) was missed');
  out.text.push(`    drawn in pieces on ${pieces.apart} frames as it came back to him`);
  if (!pieces.everWhole) wrong('he was never drawn as one once up: his pieces can\'t be read');
  if (pieces.apart) wrong(`he was drawn in pieces on ${pieces.apart} frames as what he carries came back to him`);
  if (!piecesCaught) wrong('the canary (his body taken apart) was missed');
}

/** how far the wall may push a chair drawn out to it (m): more, and it stands in the wall */
const IN_WALL = 0.01;

const placeOf = ({ x, z }: { x: number; z: number }): string => `${x.toFixed(2)}, ${z.toFixed(2)}`;

/** What stands where `seat`'s chair is drawn out to, `out` m from its place: a prop on its floor (the home's washstand
 *  stands on the loft over its chair), another chair or the wall. */
function standsBehind(seat: Seat, out: number): string[] {
  const [own] = seat.circles;
  const drawn = new Vec3(own.x - seat.faces!.x * out, 0, own.z - seat.faces!.z * out);
  const found: string[] = [];
  for (const prop of G.arena.obstacles) {
    const elsewhere = prop.aloft !== undefined && prop.aloft !== !!own.aloft;
    if (seat.circles.includes(prop) || elsewhere) continue;
    const into = prop.r + own.r - Math.hypot(prop.x - drawn.x, prop.z - drawn.z);
    if (into <= 0) continue;
    found.push(`the chair at ${placeOf(own)} is drawn out ${cm(into)} cm into what stands at ${placeOf(prop)}`);
  }
  const kept = drawn.clone();
  G.arena.wall.keepIn(kept, own.r);
  const inWall = kept.distanceTo(drawn);
  if (inWall > IN_WALL) found.push(`the chair at ${placeOf(own)} is drawn out ${cm(inWall)} cm into the wall`);
  return found;
}

/** His forearms and hands against his thighs and shins on every frame of the sit: what he carries isn't drawn in the
 *  chair and his arms go from its sides to his lap, where nothing read them (the Warrior's right hand went through his
 *  thigh as he sat). */
class ArmsSeen {
  deepest = 0;
  read = 0;
  /** every frame past `INTO_BODY`, in words */
  readonly listed: string[] = [];
  private worst = '';

  constructor(private readonly lab: Lab) {}

  observe(at: string): void {
    this.read++;
    const down = ((this.lab.player.sitting.pose?.w ?? 0) * 100).toFixed(0);
    for (const { side, limb, leg, depth } of armsInLegs(this.lab.joints)) {
      const arm = `${side === 'L' ? 'left' : 'right'} ${limb}`;
      const said = `his ${arm} ${cm(depth)} cm into his ${leg} (${at}, ${down}% down)`;
      if (depth > INTO_BODY) this.listed.push(said);
      if (depth <= this.deepest) continue;
      this.deepest = depth;
      this.worst = said;
    }
  }

  summary(): string {
    return `${this.worst || 'clear of them'}, past ${cm(INTO_BODY)} cm on ${this.listed.length} of ${this.read} frames`;
  }
}

/** The frames his merged body (`models/heroAsOne.ts`) is taken apart on once he's up: every piece of him drawn on its
 *  own, where what he carries alone should come back. */
class PiecesSeen {
  apart = 0;
  everWhole = false;

  constructor(private readonly lab: Lab) {}

  observe(): void {
    if (this.lab.player.heroAsOne.drawnAsOne) this.everWhole = true;
    else if (this.everWhole) this.apart++;
  }

  /** Whether a body taken apart is seen: the canary, once the rest is read. */
  async caught(): Promise<boolean> {
    const read = this.apart;
    this.lab.player.heroAsOne.pause();
    await this.lab.step(1);
    this.observe();
    this.lab.player.heroAsOne.resume();
    const caught = this.apart > read;
    this.apart = read;
    return caught;
  }
}
