// The station constrains the feet. Exercise the actual guard joints and
// conversation registry at each station's authored orientation.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('fixed watchmen turn at the shoulders, decline a rear greeting and release on duty', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'post-talk',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev:0}, TRAMPLES_FROM = Infinity';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (path: string) => vite.ssrLoadModule('/src/' + path + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { postTalk } = await load('world/castle/postTalk');
  const { neighbours, advanceSocial } = await load('game/social');
  const { G } = await load('state');
  const mat = new LitMaterial(), visitor = new Node();
  G.player = { obj: visitor, pos: visitor.position };
  const dt = 1 / 30;
  const stations = [
    ['bridge', 8.91, 30.95, -1.07],
    ['hall', -1.91, 10.832, 2.06],
    ['receiving', -21.837, -31.118, Math.PI / 2],
  ] as const;
  for (const [post, x, z, yaw] of stations) {
    const look = outfit('guard');
    const j = buildHumanoid({ skin: mat }, proportions(look), true);
    j.root.scale.setScalar(look.tall);
    const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
    const body = bodyOf(j, null, hands, true, 0);
    const root = body.root;
    root.rotation.y = yaw;
    root.position.set(x, 0, z);
    const room = post === 'hall' ? 'castleKeep' : 'castle';
    const id = room + ':guard:' + post;
    G.arena = { room };
    const chat = postTalk(body, post);
    const right = post === 'bridge' ? new Vec3(-0.31, 0.96, 0.07) : null;
    const doing = { speed: 0, goal: null, left: null, right, lean: 0, turn: 0, look: null };
    let now = 0;
    function frame(ready = true) {
      now += dt;
      advanceSocial(dt);
      chat.step(dt, ready);
      chat.pose(dt, now, doing, post === 'bridge');
      assert.equal(doing.turn, 0, 'shoulder turn leaked into the working pose');
    }
    function approach(angle: number) {
      visitor.position.set(x + 1.6 * Math.sin(yaw + angle), 0, z + 1.6 * Math.cos(yaw + angle));
      frame();
      return visitor.position.clone().setY(1.56);
    }
    approach(Math.PI);
    assert.ok(!neighbours.has(id), post + ' offered a talk through his back');
    for (const side of [-1, 1]) {
      const eye = approach(side * 1.31);
      const actor = neighbours.get(id);
      assert.ok(actor, post + ' missing from the side');
      actor.cue = { active: true, prompted: true, speaking: true, open: 0, round: 0, elapsed: 0, look: eye };
      for (let k = 0; k < 55; k++) frame();
      const ahead = j.head.getWorldPosition(new Vec3());
      const gaze = new Vec3(0, 0, 1).transformDirection(j.head.matrixWorld);
      const error = gaze.angleTo(eye.clone().sub(ahead));
      t.diagnostic(post + ' off by ' + (error * 180 / Math.PI).toFixed(1) + ' degrees');
      assert.ok(error < 0.2);
      assert.ok(side * j.spine.rotation.y > 0.12);
      assert.ok(Math.abs(root.rotation.y - yaw) < 0.001);
      assert.ok(root.position.distanceTo(new Vec3(x, 0, z)) < 0.001);
      if (side < 0) {
        eye.set(x - Math.sin(yaw), 1.56, z - Math.cos(yaw));
        frame();
      } else frame(false);
      assert.equal(actor.cue, null);
      assert.ok(!neighbours.has(id));
      for (let k = 0; k < 30; k++) frame(false);
      assert.ok(Math.abs(j.spine.rotation.y) < 0.04);
    }
  }
});
