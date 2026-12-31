// What `lab tavern` and `lab keeperday` read of the broom and the poker in the keeper's hand: how far either swings,
// and how far it turns about its own stick, from one frame to the next, against him. A broom's head is flat, so turned
// round its stick it goes from edge on to broadside. Carried upright its
// lean is a few degrees at most, and with its roll
// taken from the way it leaned, a lean gone from one side of upright to the other turned the head half round, again and
// again as he walked (#1689, seen in `lab tavern --film sweepOff` alone:
// every measure of where the broom was had passed).
import { Node, Quat, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { Worst } from './keeperKit';
import { depthInto, SOLIDS, STONE, type Solid } from './keeperWatch';

/** the most a tool may turn about its stick in a frame (degrees: a wrist's quick turn, some 900 a second) */
export const TOOL_ROLL_MOST = 15;
/** the most a tool may turn about its stick in all in half a second (degrees), and that half second's frames: a full
 *  circle in 0.7 s was never more than 7 degrees in a frame (seen by a reviewer in the same clip, #1689) */
export const TOOL_SPIN_MOST = 100;
const SPIN_FRAMES = 30;
/** how far a tool put away may stand into what it leans on (m), its stick's radius there (m), and where along it's read
 *  (m from its grip) */
export const TOOL_INTO_MOST = 0.01;
const MET = [...SOLIDS, ...STONE];
const STICK_R = 0.006, STICK_AT = [-0.05, 0.1, 0.25, 0.4, 0.55, 0.7] as const;
/** the most a tool's stick may swing in a frame (degrees) */
export const TOOL_SWING_MOST = 15;
/** the most any of a tool may move in the frame it's taken or let go in (m), and where along it's read (m from its
 *  top): put back, it leapt from his side to its corner, and his empty hand reached after it (seen in the clip of his
 *  poker while its frames were picked for the PR, #1689) */
export const TOOL_LEAP_MOST = 0.06;
const LEAP_AT = [0, 0.4, 0.75] as const;
/** how far either's foot may go into the floor, in his hand or put away (m), and how far that is from its top (m: the
 *  broom's bristles' middle, short of their tips) */
export const TOOL_FLOOR_MOST = 0.02;
const FOOT_AT = { 'broom grip': 1.38, poker: 0.72 } as const;
/** his tools, by the names their holders have in the room */
const TOOLS = { 'broom grip': 'his broom', poker: 'his poker' } as const;
const DEG = 180 / Math.PI;

/** How far `now` is turned from `was` about its own +y, its lean's change left out (degrees, signed). */
export function rollBetween(was: Quat, now: Quat): number {
  const up = new Vec3(0, 1, 0), across = new Vec3(1, 0, 0);
  const leant = new Quat().setFromUnitVectors(up.clone().applyQuaternion(was), up.clone().applyQuaternion(now));
  const kept = across.clone().applyQuaternion(was).applyQuaternion(leant);
  const turned = across.applyQuaternion(now), stick = up.applyQuaternion(now);
  return Math.atan2(kept.clone().cross(turned).dot(stick), kept.dot(turned)) * DEG;
}

/** How far its stick (its +y) is swung from `was` to `now` (degrees). */
export function swingBetween(was: Quat, now: Quat): number {
  const stick = (turn: Quat) => new Vec3(0, 1, 0).applyQuaternion(turn);
  return stick(was).angleTo(stick(now)) * DEG;
}

/** His tools' swings and their turns about their sticks, frame to frame. */
export class ToolRoll {
  private readonly worst = new Worst();
  private readonly swing = new Worst();
  private readonly spin = new Worst();
  private readonly was = new Map<string, Quat>();
  /** each tool's turns of the last half second (degrees) */
  private readonly turns = new Map<string, number[]>();
  /** how far either stands into the furniture or the chimney, put away */
  private readonly away = new Worst();
  /** and either in his hand into the chimney's stone (its coals are his poker's to be in, between the stone) */
  private readonly stone = new Worst();
  /** how far either leapt as it was taken or let go, and where it was, in whose hold */
  private readonly leap = new Worst();
  private readonly lay = new Map<string, { held: boolean; points: Vec3[] }>();
  /** how far either's foot went into the floor */
  private readonly sunk = new Worst();
  frames = 0;

  /** what it last saw forgotten (frames the lab stepped unread) */
  forget(): void {
    this.was.clear();
    this.turns.clear();
    this.lay.clear();
  }

  read(keeper: Keeper, room: Node, doing: string): void {
    const him = keeper.root.getWorldQuaternion(new Quat()).invert();
    for (const [name, said] of Object.entries(TOOLS)) {
      const tool = room.getObjectByName(name);
      const inHand = !!tool && [keeper.joints.handL, keeper.joints.handR].some((hand) => tool.parent === hand);
      if (tool) this.readLeap(name, tool, room, inHand, `${said}, ${doing}`);
      if (tool)
        this.readFoot(
          name as keyof typeof TOOLS,
          tool,
          room,
          `${said} ${inHand ? 'in his hand' : 'put away'}, ${doing}`
        );
      if (!inHand) {
        this.was.delete(name);
        this.turns.delete(name);
        if (tool) this.readInto(this.away, tool, room, said, MET);
        continue;
      }
      this.readInto(this.stone, tool, room, `${said}, ${doing},`, STONE);
      this.frames++;
      const now = him.clone().multiply(tool.getWorldQuaternion(new Quat())), was = this.was.get(name);
      this.was.set(name, now);
      if (!was) continue;
      const swung = swingBetween(was, now), roll = rollBetween(was, now), turned = Math.abs(roll);
      const lately = [...(this.turns.get(name) ?? []), roll].slice(-SPIN_FRAMES);
      this.turns.set(name, lately);
      const spun = Math.abs(lately.reduce((sum, turn) => sum + turn, 0));
      this.spin.see(spun, () => `${said} ${spun.toFixed(0)}°, ${doing}`);
      this.swing.see(swung, () => `${said} ${swung.toFixed(0)}°, ${doing}`);
      this.worst.see(turned, () => `${said} ${turned.toFixed(0)}°, ${doing}`);
    }
  }

  /** How far a tool moved in the frame that a hand took it or let it go. */
  private readLeap(name: string, tool: Node, room: Node, held: boolean, said: string): void {
    // (read on the broom itself, which slides through its holder as his grip on it moves)
    const stick = name === 'broom grip' ? tool.children[0] : tool, was = this.lay.get(name);
    const points = LEAP_AT.map((along) => room.worldToLocal(stick.localToWorld(new Vec3(0, along, 0))));
    this.lay.set(name, { held, points });
    if (!was || (held && was.held)) return;
    const moved = Math.max(...points.map((at, i) => at.distanceTo(was.points[i])));
    this.leap.see(
      moved,
      () => `${said}, ${held ? 'taken' : was.held ? 'let go' : 'put away'}: ${(moved * 100).toFixed(1)} cm`
    );
  }

  /** How far a tool's foot is into the floor. */
  private readFoot(name: keyof typeof TOOLS, tool: Node, room: Node, said: string): void {
    const stick = name === 'broom grip' ? tool.children[0] : tool;
    const foot = room.worldToLocal(stick.localToWorld(new Vec3(0, FOOT_AT[name], 0)));
    const top = room.worldToLocal(stick.localToWorld(new Vec3()));
    this.sunk.see(-foot.y, () => `${said}: ${(-foot.y * 100).toFixed(1)} cm, its top ${top.y.toFixed(2)} m up`);
  }

  /** A tool's stick against what it might stand in (`met`). */
  private readInto(worst: Worst, tool: Node, room: Node, said: string, met: readonly Solid[]): void {
    const at = new Vec3();
    for (const along of STICK_AT) {
      room.worldToLocal(tool.localToWorld(at.set(0, along, 0)));
      for (const solid of met) {
        const into = depthInto(at, STICK_R, solid);
        if (into > 0)
          worst.see(
            into,
            () =>
              `${said} ${(into * 100).toFixed(1)} cm into ${solid.name} at ${at
                .toArray()
                .map(n => n.toFixed(2))
                .join(', ')}`
          );
      }
    }
  }

  problems(): string[] {
    const out: string[] = [];
    if (this.away.value > TOOL_INTO_MOST) out.push(`a tool put away stands in something: ${this.away.at}`);
    if (this.stone.value > TOOL_INTO_MOST) out.push(`a tool in his hand went into the stone: ${this.stone.at}`);
    if (this.sunk.value > TOOL_FLOOR_MOST) out.push(`a tool went into the floor: ${this.sunk.at}`);
    if (this.leap.value > TOOL_LEAP_MOST) {
      out.push(
        `a tool leapt as his hand took it or let it go: ${this.leap.at} in a frame (at most ${TOOL_LEAP_MOST * 100})`
      );
    }
    if (this.worst.value > TOOL_ROLL_MOST) {
      out.push(`a tool turned round its stick in a frame: ${this.worst.at} (at most ${TOOL_ROLL_MOST})`);
    }
    if (this.spin.value > TOOL_SPIN_MOST) {
      out.push(`a tool spun in his hand: ${this.spin.at} in half a second (at most ${TOOL_SPIN_MOST})`);
    }
    if (this.swing.value > TOOL_SWING_MOST) {
      out.push(`a tool's stick swung in a frame: ${this.swing.at} (at most ${TOOL_SWING_MOST})`);
    }
    return out;
  }

  said(): string {
    const most = this.frames ? this.worst.at || 'none' : 'never in his hand';
    return `his tools in his hand (${this.frames} frames): turned round their sticks at most in a frame ${most}, `
      + `in half a second ${this.spin.at || 'none'}, their sticks swung at most ${this.swing.at || 'none'}; `
      + `taken or let go, moved at most ${this.leap.at || 'none'}; its foot into the floor ${this.sunk.at || 'never'}; `
      + `put away ${this.away.at || 'clear of everything'}, in his hand ${this.stone.at || 'clear of the stone'}`;
  }
}
