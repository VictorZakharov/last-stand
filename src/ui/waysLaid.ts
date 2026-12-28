// Where a place's ways out stand on its minimap (`placeWays.ts` draws them): each at its own spot while that's in the
// round, and else held whole inside the rim, the way it lies. Of those out of the round only the nearest of each kind is
// held, a little smaller and with a tip towards it, and whichever a partner went by: with no tip, the keep's door held at
// the rim was a market stall's. One he stands at stands beside his arrow, which hid it: zoomed
// out as he arrived, the way home was a blue rim round an arrowhead.
import type { MapSpot, MapWay } from '../world/placeMap';

/** The round as it's drawn now, its sizes in px of its panel. */
export interface RoundView {
  half: number;
  /** a badge's reach, and how far his arrow reaches round him */
  badge: number;
  arrow: number;
  /** px a metre, and the way it's turned */
  s: number;
  cos: number;
  sin: number;
  middle: MapSpot;
  hero: MapSpot | null;
  /** the place's own middle: a way he stands right on is put aside away from it */
  heart: MapSpot;
}
/** A way as it's marked: where (px from the round's middle), its badge's reach, how much of it shows, and of one held at the
 *  rim how far its tip is out (px) and which way it points (radians, clockwise from the right). */
export interface WayLaid { way: MapWay; x: number; y: number; r: number; shown: number; held: boolean; tip: number; toward: number }

/** what's left free inside the rim, and more of it by the compass's north mark (shares of the round's half) */
const RIM_ROOM = 0.03;
const NORTH_ROOM = 0.14;
/** how near north's way that is kept, and from how near it starts to be (radians) */
const NORTH_WIDE = [0.17, 0.42] as const;
/** how much smaller one held at the rim is, and over how many badges' reach past the rim it comes to that */
const SMALLER = 0.2;
const OVER = 2;
/** how far the tip of one held is out of it (a share of its reach), and over how much of its reach one not held goes as it
 *  leaves the round: slower, it stood half there wherever he stopped */
const TIP = 0.68;
const GOES = 0.35;
/** where on its way out one makes room for its tip, from about where it's over the rim: the tip comes whole once there's room
 *  for it (half grown, it was a speck of dirt) */
const TIPPED = [0.42, 0.55] as const;
/** the ways round him one is tried where he hides it */
const SIDES = 24;

type Px = [x: number, y: number];
const clamped = (share: number): number => Math.min(1, Math.max(0, share));

/** The nearest of each kind to `from`. */
function nearestOfEach(ways: readonly MapWay[], [fromX, fromZ]: MapSpot): Set<MapWay> {
  const far = ({ at: [x, z] }: MapWay): number => Math.hypot(x - fromX, z - fromZ);
  const nearest = new Map<MapWay['kind'], MapWay>();
  for (const way of ways) {
    const other = nearest.get(way.kind);
    if (!other || far(way) < far(other)) nearest.set(way.kind, way);
  }
  return new Set(nearest.values());
}

/** `at` kept so a badge of reach `r` is whole inside the rim and clear of the mark at north. */
function inside([x, y]: Px, r: number, { half, cos, sin }: RoundView): Px {
  const far = Math.hypot(x, y);
  if (far < 1e-6) return [x, y];
  const off = Math.acos(Math.min(1, Math.max(-1, (x * sin - y * cos) / far)));
  const near = 1 - clamped((off - NORTH_WIDE[0]) / (NORTH_WIDE[1] - NORTH_WIDE[0]));
  const most = half * (1 - RIM_ROOM - NORTH_ROOM * near) - r;
  return far > most ? [(x / far) * most, (y / far) * most] : [x, y];
}

/** `at` whole inside the rim, `tip` px of it more, and off his arrow at `hero`: along the way it lies from him, or `out` where
 *  he stands right on it, and swung round him to the nearest side with room for it where the rim leaves none there. */
function besideHim([x, y]: Px, [heroX, heroY]: Px, [outX, outY]: Px, r: number, tip: number, view: RoundView): Px {
  const clear = r + view.arrow, spot = inside([x, y], r + tip, view);
  const isClear = ([atX, atY]: Px): boolean => Math.hypot(atX - heroX, atY - heroY) >= clear - 0.01;
  if (isClear(spot)) return spot;
  const way = Math.atan2(y - heroY + outY * clear * 0.2, x - heroX + outX * clear * 0.2);
  for (let nth = 0; nth <= SIDES; nth++) {
    const angle = way + (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * ((Math.PI * 2) / SIDES);
    const beside = inside([heroX + Math.cos(angle) * clear, heroY + Math.sin(angle) * clear], r + tip, view);
    if (isClear(beside)) return beside;
  }
  return spot;
}

/** Those held at the rim moved along it till none lies on another. */
function spread(laid: WayLaid[], view: RoundView): void {
  for (let pass = 0; pass < 3; pass++) for (const one of laid) for (const other of laid) {
    if (one === other || !one.held || one.shown < 0.5 || other.shown < 0.5) continue;
    const near = one.r + other.r - Math.hypot(one.x - other.x, one.y - other.y);
    if (near <= 0) continue;
    // (round the rim, away from the other; of two held, each goes half the way)
    const side = one.x * other.y - one.y * other.x > 0 ? -1 : 1;
    const turn = (side * near * (other.held ? 0.55 : 1.1)) / Math.max(1, Math.hypot(one.x, one.y));
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    [one.x, one.y] = inside([one.x * cos - one.y * sin, one.x * sin + one.y * cos], one.r + one.tip, view);
  }
}

/** Every way of `ways` that's marked; `kept` are held at the rim whatever is nearer. */
export function layWays(ways: readonly MapWay[], kept: ReadonlySet<MapWay>, view: RoundView): WayLaid[] {
  const { half, badge, s, cos, sin, middle, heart } = view;
  const turned = ([x, z]: MapSpot, [fromX, fromZ]: MapSpot): Px => {
    const [left, down] = [(x - fromX) * s, (z - fromZ) * s];
    return [left * cos - down * sin, left * sin + down * cos];
  };
  const hero = view.hero && turned(view.hero, middle);
  const nearest = nearestOfEach(ways, view.hero ?? middle);
  const laid: WayLaid[] = [];
  for (const way of ways) {
    const spot = turned(way.at, middle);
    const far = Math.hypot(...spot), rim = half * (1 - RIM_ROOM);
    const past = clamped((far - (rim - badge)) / (badge * OVER));
    const isKept = kept.has(way) || nearest.has(way), shown = isKept ? 1 : clamped((rim - far) / (badge * GOES));
    if (shown <= 0) continue;
    const r = badge * (1 - SMALLER * past), share = isKept ? clamped((past - TIPPED[0]) / (TIPPED[1] - TIPPED[0])) : 0, room = r * TIP * share;
    const [outX, outY] = turned(way.at, heart), out = Math.hypot(outX, outY) || 1;
    const [x, y] = hero ? besideHim(spot, hero, [outX / out, outY / out], r, room, view) : inside(spot, r + room, view);
    laid.push({ way, x, y, r, shown, held: past > 0, tip: share === 1 ? room : 0, toward: 0 });
  }
  spread(laid, view);
  for (const one of laid) {
    const [x, y] = turned(one.way.at, middle);
    one.toward = Math.atan2(y - one.y, x - one.x);
  }
  return laid;
}
