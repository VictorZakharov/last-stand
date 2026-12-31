// Grey wolves use the ordinary pack flanking and melee hit checks.
import { foeAI, foeModelSteps } from '../foeKit';
import { AI, seek } from '../enemyAI';
import { roadWolfSteps } from '../models/roadWolf';
import { defendDen } from '../../data/wolfTerritory';
import { weather } from '../../game/weatherState';

foeModelSteps({ roadWolf: roadWolfSteps });

declare module '../../types' { interface EnemyAIKinds { den: true } }

// Watch from the den until approached or struck. Give up a chase before
// it can drag a wolf through the gate or into the next roadside ambush.
foeAI({
  den(e, dt) {
    const b = e.brain, { dist } = e.toPlayer();
    if (b.denX === undefined || e.action || defendDen(b, e.pos, e.target!.pos, e.hitT > 0, dt)) {
      AI.melee(e, dt);
      return;
    }
    // Scent the last clear strip of the spoor, then turn back to the
    // den. Brake on arrival. Never reverse the trot before turning.
    b.scent = ((b.scent ?? 0) + dt) % 12;
    // During a squall return along the same clear scent path. Never interrupt a hunt or a bite.
    const sniff = !weather.shelter && dist > 7 && b.scent > 3 && b.scent < 8;
    const x = sniff ? b.noseX : b.denX, z = sniff ? b.noseZ : b.denZ;
    const dx = x - e.pos.x, dz = z - e.pos.z, away = Math.hypot(dx, dz);
    if (away > 0.24) {
      e.faceTo(x, z);
      const along = (Math.sin(e.facing) * dx + Math.cos(e.facing) * dz) / away;
      if (along > 0.4) seek(e, dx, dz, away, Math.min(away * 0.48, away > 3 ? 0.66 : 0.32) * along, away);
    } else if (dist < 11) e.faceTo(e.target!.pos.x, e.target!.pos.z);
  },
});
