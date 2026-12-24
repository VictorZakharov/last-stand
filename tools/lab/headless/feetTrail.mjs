// `lab keeperday --trail feet`: the keeper's feet frame by frame up to the first time in each of his steps they stand
// planted near each other: where each is across and along him, planted or not, and what his legs are doing. The watch
// says how near they came; this says which step put them there.

/** the frames kept before they're near, and one in so many said */
const BEFORE = 48, SAID_EVERY = 3;
/** planted ankles this near each other are shown (m: the watch's own limit) */
const NEAR = 0.1;

const cm = (metres) => (metres * 100).toFixed(0).padStart(4);

/** His feet's trail, read once a frame. */
export class FeetTrail {
  frames = [];
  shown = new Set();

  /** @param {{ Vec3: any }} how */
  constructor({ Vec3 }) {
    this.at = new Vec3();
  }

  read(tv) {
    const keeper = tv.keeper(), him = keeper.root, { job, step, foot, speed, asked } = tv.doing();
    const feet = keeper.legs.feet.map((foot) => this.inHim(him, foot));
    const doing = `${job}: ${step}`;
    this.frames.push(`  ${feet.map((one) => `${cm(one.across)}${cm(one.along)} ${one.state.padEnd(6)}`).join('| ')}| `
      + `at ${him.position.x.toFixed(2)} ${him.position.z.toFixed(2)} facing ${him.rotation.y.toFixed(2)}, asked ${asked.toFixed(2)}, `
      + `${speed.toFixed(2)} m/s, ${foot}`);
    const [left, right] = feet, apart = Math.hypot(left.across - right.across, left.along - right.along);
    const planted = feet.every((one) => one.state === 'plant');
    if (planted && apart < NEAR && !this.shown.has(doing)) {
      this.shown.add(doing);
      console.log(`-- ${doing}: his feet, left then right: across him and along him (cm); planted ${cm(apart)} cm apart at the last`);
      this.frames.forEach((line, n) => {
        if ((this.frames.length - 1 - n) % SAID_EVERY === 0) console.log(line);
      });
    }
    if (this.frames.length > BEFORE) this.frames.shift();
  }

  /** Where one of his feet is: across him (his left +) and ahead of him (m). */
  inHim(him, { P, state }) {
    const at = him.parent.worldToLocal(this.at.copy(P)), yaw = him.rotation.y;
    const x = at.x - him.position.x, z = at.z - him.position.z;
    return {
      state,
      across: x * Math.cos(yaw) - z * Math.sin(yaw),
      along: x * Math.sin(yaw) + z * Math.cos(yaw),
    };
  }
}
