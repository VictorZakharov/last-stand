// Each wingbeat samples the hero anew. Each burst keeps its original world point, even if the hero turns back.
import { ECHO } from '../../data/foes/lunaveil';
import { openWeak } from '../bossKit';
import type { Enemy } from '../enemy';
import { AI, CORE_ATTACKS } from '../enemyAI';
import { foeAI, foeModels } from '../foeKit';
import { buildLunaveil } from '../models/lunaveil';

declare module '../../types' { interface EnemyAIKinds { lunaveil: true } }

function echoes(e: Enemy): void {
  const count = e.bossPhase ? 3 : 2;
  const last = ECHO.warn + (count - 1) * ECHO.delay;
  const duration = last + ECHO.weak;
  const beats: [number, () => void][] = [];
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0;
    const mark = () => {
      ({ x, z } = (e.target ?? e).pos);
      CORE_ATTACKS.slamRing(e, x, z, ECHO.radius, ECHO.warn, ECHO.colour);
    };
    if (i === 0) mark();
    else beats.push([i * ECHO.delay / duration, mark]);
    beats.push([(i * ECHO.delay + ECHO.warn) / duration, () => {
      CORE_ATTACKS.slamAt(e, x, z, ECHO.radius);
      if (i === count - 1) openWeak(e, ECHO.weak);
    }]);
  }
  e.startAction('echoes', duration, beats.sort(([a], [b]) => a - b));
}

foeModels({ lunaveil: buildLunaveil });
foeAI({
  lunaveil(e, dt) {
    e.brain.echo = (e.brain.echo ?? 0) - dt;
    if (!e.action && e.cd <= 0 && e.brain.echo <= 0 && e.target && e.toPlayer().dist <= ECHO.reach) {
      e.faceTo(e.target.pos.x, e.target.pos.z);
      e.brain.echo = ECHO.every;
      echoes(e);
    } else AI.boss(e, dt);
  },
});
