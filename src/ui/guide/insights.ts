// The guide's words on Insights (#964; data/insights.ts, game/insights.ts): a tip page on how a foe is studied in the
// library and what it gives, its figures read from the table, and a foe's own part on its page: the facts its books
// told, once the hero has studied it, and its Insight's bonus and how much of it is left (or how to learn them).
import { ENEMIES, type EnemyId } from '../../data/enemies';
import { INSIGHTS, INSIGHT_DEFS, insightOf } from '../../data/insights';
import { G } from '../../state';
import { insightLasts, insightUse } from '../../game/insights';
import { head, para, points } from './parts';
import type { Tip } from './tips';

const pct = (share: number): string => `${Math.round(share * 100)}%`;

/** The figures across the table: the least and most of a value. */
function span(of: (d: (typeof INSIGHT_DEFS)[EnemyId] & object) => number): [number, number] {
  const all = Object.values(INSIGHT_DEFS).map((d) => of(d!));
  return [Math.min(...all), Math.max(...all)];
}

/** How much of `id`'s Insight is left, in words: no figure (the scrolls' bar has it, on hover). */
function leftSaid(id: EnemyId): string {
  const { used, budget } = insightUse(id);
  const left = budget > 0 ? 1 - used / budget : 0;
  return left > 0.66 ? 'most of it left' : left > 0.33 ? 'about half left' : 'little left';
}

/** The tip page. */
export const INSIGHT_TIP: Tip = {
  id: 'insights', title: 'Insights: studying foes',
  html: () => {
    const [b0, b1] = span((d) => d.bonus), [r0, r1] = span((d) => d.read);
    return para('In the <b>library</b>, the scrolls on the shelf by the front open one menu: its <b>Study</b> tab lists the foes you can study: any you have met in a run, and a boss once you have beaten it.')
      + points('', [
        'Pick one, then walk to the <b class="gold">outlined book</b> on the library\'s shelves: your hero takes it down and reads it standing, as Brother Hollis does, and puts it back. Each book tells something about the foe; read them all and you have learnt it, which a note at the top of the screen tells you.',
        `Studying takes about ${Math.round(r0)} to ${Math.round(r1)} seconds of reading, longer for the weaker foes, which give the bigger bonus. Studying a foe again later takes ${pct(INSIGHTS.again)} of that.`,
        'Any key, click or touch while you read asks whether you leave your studies: <b>F</b> or a click leaves, and nothing of that study is kept. Wait a moment and you read on.',
        `An <b>Insight</b> gives you ${pct(b0)} to ${pct(b1)} more damage against that one foe, less for the big foes and the bosses. It wears off as you strike that foe: the damage you deal it uses it up, and a bar on the scrolls' menu shows how much is left (hover over it, or tap it, for the figure). Only your own hits use yours.`,
        `At most <b>${INSIGHTS.mostOn}</b> can be on at once. Switch them on and off on the <b>Insights</b> tab of the same scrolls' menu (its other tab, <b>Study</b>, is where a foe is picked); off, an Insight keeps what's left. When it runs out, study the foe again.`,
        'In a party each hero learns for himself, and each is sent to books of his own.',
      ]);
  },
};

/** A foe's part on its guide page: what its books told (studied), or how to learn it. */
export function insightPart(id: EnemyId): string {
  const key = insightOf(id);
  const def = key ? INSIGHT_DEFS[key] : undefined;
  if (!key || !def) return '';
  const k = G.profile?.insights?.known[key];
  const name = ENEMIES[key].pair ?? ENEMIES[key].name;
  const line = `<b>Insight:</b> ${pct(def.bonus)} more damage against ${name}, wearing off as you strike it`;
  if (!k || k.studied <= 0) return head('Insight') + para(`${line}. Study it in the library to learn more about it.`);
  const now = insightLasts(key) ? ` (${k.on ? 'on' : 'off'}, ${leftSaid(key)})` : ' (run out: study it again)';
  return head('Insight') + para(`${line}${now}.`) + points('Learnt in the library', [...def.facts]);
}
