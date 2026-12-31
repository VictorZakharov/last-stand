// `lab keeperday --trail feet`: the keeper's feet frame by frame up to the first time in each step of each part they
// stand planted near each other, a planted one slides or swings round, or
// his hips sink as he walks: where each is across
// and along him, how far it and its place are turned off him, planted or not, his hips' height, and what his legs are
// doing. The watch says how far each went; this says which step did it.

/** the frames kept before they're near, and one in so many said */
const BEFORE = 48, SAID_EVERY = 3;
/** planted ankles this near each other are shown (m: the watch's own limit) */
const NEAR = 0.1;
/** a planted foot gone this far in a frame has slid (m) */
const SLID = 0.08;
/** and one turned this far in a frame has swung round (rad: the watch's own limit, 15 degrees) */
const SWUNG = 0.26;
/** his hips lower than this over the floor have sunk (m: the watch's own least) */
const HIPS_LOW = 0.86;

const cm = (metres) => (metres * 100).toFixed(0).padStart(4);
const degrees = (turn) => `${((turn * 180) / Math.PI).toFixed(0)}°`.padStart(5);
/** An angle within half a turn either way (rad). */
const wrapped = (turn) => Math.atan2(Math.sin(turn), Math.cos(turn));

/** His feet's trail, read once a frame. */
export class FeetTrail {
  frames = [];
  shown = new Set();
  /** where each foot was planted a frame ago (his room), or null */
  planted = [null, null];

  /** @param {{ Vec3: any }} how */
  constructor({ Vec3 }) {
    this.at = new Vec3();
  }

  /** A part of his day begins: each step's first time is shown again. */
  begin() {
    this.shown.clear();
  }

  /** (`unread`: he's put somewhere at once, or a frame is late: kept for
   * what follows, marked, and nothing said of it) */
  read(tv, unread = false) {
    const keeper = tv.keeper(), him = keeper.root, { job, step, foot, speed, asked } = tv.doing();
    const feet = keeper.legs.feet.map((foot) => this.inHim(him, foot));
    const doing = `${job}: ${step}`;
    const hips = him.parent.worldToLocal(keeper.joints.hips.getWorldPosition(this.at)).y;
    const footSaid = ({ across, along, turned, place, state }) =>
      `${cm(across)}${cm(along)}${degrees(turned)} to${degrees(place)} ${state.padEnd(6)}`;
    this.frames.push(
      `${unread ? '* ' : '  '}${feet.map(footSaid).join('| ')}| hips${cm(hips)}, ` +
        `at ${him.position.x.toFixed(2)} ${him.position.z.toFixed(2)} facing ${him.rotation.y.toFixed(2)}, asked ` +
        `${asked.toFixed(2)}, ` +
        `${speed.toFixed(2)} m/s, ${foot}`
    );
    const [left, right] = feet,
      apart = Math.hypot(left.across - right.across, left.along - right.along);
    const planted = feet.every(one => one.state === 'plant'),
      { slid, swung } = this.moved(feet);
    if (this.frames.length > BEFORE) this.frames.shift();
    if (unread) return;
    if (planted && apart < NEAR) this.show(doing, `planted ${cm(apart)} cm apart at the last`, SAID_EVERY);
    if (slid > SLID) this.show(`${doing}, slid`, `a planted one ${cm(slid)} cm on in the last frame`, 1);
    if (swung > SWUNG) this.show(`${doing}, swung`, `a planted one ${degrees(swung)} round in the last frame`, 1);
    if (step === 'walk' && hips < HIPS_LOW) this.show(`${doing}, sunk`, `his hips ${cm(hips)} cm up at the last`, 1);
  }

  /** The frames kept, once for each `doing`: one in `every`, the last always. */
  show(doing, what, every) {
    if (this.shown.has(doing)) return;
    this.shown.add(doing);
    console.log(`-- ${doing}: his feet, left then right: across him and along him (cm); ${what}`);
    this.frames.forEach((line, n) => {
      if ((this.frames.length - 1 - n) % every === 0) console.log(line);
    });
  }

  /** The furthest a foot planted now and a frame ago has gone since (m), and turned (rad). */
  moved(feet) {
    let slid = 0, swung = 0;
    feet.forEach(({ state, x, z, yaw }, i) => {
      const was = this.planted[i];
      this.planted[i] = state === 'plant' ? { x, z, yaw } : null;
      if (!was || !this.planted[i]) return;
      slid = Math.max(slid, Math.hypot(x - was.x, z - was.z));
      swung = Math.max(swung, Math.abs(wrapped(yaw - was.yaw)));
    });
    return { slid, swung };
  }

  /** Where one of his feet is: across him (his left +) and ahead of him, and in his room (m), and how far it and its
   *  place are turned off the way he faces (rad). */
  inHim(him, { P, state, yaw: footYaw, syaw }) {
    const at = him.parent.worldToLocal(this.at.copy(P)), yaw = him.rotation.y;
    const x = at.x - him.position.x, z = at.z - him.position.z;
    const room = him.parent.matrixWorld.elements, roomYaw = Math.atan2(room[8], room[10]);
    return {
      state,
      x: at.x,
      z: at.z,
      yaw: footYaw,
      turned: wrapped(footYaw - roomYaw - yaw),
      place: wrapped(syaw),
      across: x * Math.cos(yaw) - z * Math.sin(yaw),
      along: x * Math.sin(yaw) + z * Math.cos(yaw),
    };
  }
}
