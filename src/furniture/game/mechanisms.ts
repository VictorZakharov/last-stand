// A short performance on the placed piece. Only the lead accepts a winding, and a visitor
// arriving partway through sees the same pose without replaying the opening sound.
import { clockwork } from '../../core/sounds/clockwork';
import { sameScene } from '../../data/houses';
import { villageUse } from '../../game/villageUses';
import { placeLife } from '../../net/placeLife';
import { G } from '../../state';
import { mechanisms, type Mechanism } from '../data/joinery';
import { furnitureNode } from '../world/furniture';
import { perform, tellTime, DURATION } from './performance';
import { prepareNextLayer } from './filigree';

declare module '../../data/village' {
  interface VillageUses { wind: true }
}

const key = 'mechanisms';
const active = new Map<Mechanism, ReturnType<typeof wind>>();
const valid = (id: unknown): id is Mechanism => typeof id === 'string' && Object.hasOwn(mechanisms, id);

function wind(id: Mechanism, age: number, audible: boolean) {
  const owner = furnitureNode(id), start = owner.position.clone(), yaw = owner.rotation.y;
  const model = owner.children[0];
  const show = perform(id, owner);
  const silence = audible ? clockwork[id]() : undefined;
  return {
    get age() { return age; },
    gone: () => owner.userData.stored || owner.children[0] !== model || !start.equals(owner.position) || owner.rotation.y !== yaw,
    step(dt: number, draw: boolean) {
      const last = age;
      age += dt;
      if (draw && age < DURATION) show.pose(age, last);
    },
    stop() {
      show.restore();
      silence?.();
      active.delete(id);
    },
  };
}

function begin(id: unknown, age = 0, audible = false) {
  if (!valid(id) || active.has(id) || !Number.isFinite(age) || age < 0 || age >= DURATION) return;
  const owner = furnitureNode(id);
  if (!owner.userData.stored && owner.children.length) active.set(id, wind(id, age, audible));
}

function clear() {
  for (const action of active.values()) action.stop();
}

function advance(dt: number, draw: boolean) {
  for (const action of active.values()) {
    const gone = action.gone();
    action.step(dt, draw && !gone);
    if (action.age >= DURATION || gone) {
      action.stop();
      if (!active.size && !placeLife.catchingUp) placeLife.beat(key);
    }
  }
}

placeLife.lives('home', key, {
  arrive: clear,
  whole: () => [...active].map(([id, action]) => [id, action.age]),
  take(whole) {
    clear();
    for (const [id, age] of whole as [Mechanism, number][]) begin(id, age);
  },
  live: dt => advance(dt, false),
  cue: id => begin(id, 0, !placeLife.catchingUp),
  said(_, id) {
    if (!valid(id) || active.has(id)) return;
    begin(id, 0, true);
    if (active.has(id)) placeLife.cue(key, id);
  },
});

villageUse('wind', {
  use(object) {
    if (!object.away?.() && sameScene(G.arena.room, 'home')) placeLife.tell(key, object.id);
  },
  shows: () => false,
});

export function updateMechanisms() {
  if (G.mode !== 'menu' || !sameScene(G.arena.room, 'home')) {
    if (active.size) clear();
    return;
  }
  prepareNextLayer();
  if (active.size) advance(placeLife.livedBy(key), true);
  if (!active.has('clock')) tellTime(furnitureNode('clock'));
}
