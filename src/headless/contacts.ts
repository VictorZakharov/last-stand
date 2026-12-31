// The fight reads combat points in the foe's local space. The build samples them once
// at impact. Walking, looking around, reacting to hits, etc. never move a hitbox.
import { Node } from '../engine/api/index.ts';
import type { Reach } from '../entities/models/hulls';
import type { LimbHeights } from '../entities/models/limbHeights';
import type { Model } from '../types';

export type Point = [number, number, number];
export interface Contacts {
  height: number;
  scale: number;
  /** its hips' and shoulders' heights, where it has two arms and two legs (models/limbHeights.ts) */
  limbs?: LimbHeights;
  stakes?: number;
  head?: Point;
  tip?: Point;
  release?: Point;
  throwHand?: Point;
  stone?: Point;
  stamp?: Point[];
  strike?: Point[];
  kick?: Point[];
  gore?: Point[][];
  tines?: Point;
}

declare const __REACHES__: Record<string, Contacts & Reach>;
// Vite substitutes this literal at every read. Place it once, where the room's
// table packer can see it. The measurement pass itself has no measurements yet.
const bodies = typeof __REACHES__ === 'undefined' ? undefined : __REACHES__;

export function measuredBody(id: string): Contacts & Reach {
  const body = bodies?.[id];
  if (!body) throw Error('Missing combat contacts for ' + id);
  return body;
}

function noAnimation(): never { throw Error('Enemy animation in a fight worker'); }

/** Leave the reference builders alone while the build is measuring them. */
export function combatBody(id: string, model: Model): Model {
  if (!bodies) return model;
  const points = measuredBody(id);
  const { root } = model, data = root.userData;
  function at(p: Point): Node {
    const point = new Node();
    point.position.set(...p);
    root.add(point);
    return point;
  }
  model.animate = noAnimation;
  data.limbs = points.limbs ?? null;
  if (points.head) model.head = at(points.head);
  if (points.tip) model.tip = at(points.tip);
  if (points.release) data.release = at(points.release);
  if (points.throwHand) data.throwHand = at(points.throwHand);
  if (points.stone) data.stone = at(points.stone);
  if (points.stamp) data.foreHooves = points.stamp.map(at);
  if (points.strike) data.strikeHooves = points.strike.map(at);
  if (points.kick) data.hindHooves = points.kick.map(at);
  if (points.gore) data.gore = points.gore.map(slice => slice.map(at));
  if (points.tines) data.tines = at(points.tines);
  return model;
}
