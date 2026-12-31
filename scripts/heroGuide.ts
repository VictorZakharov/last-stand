// Build the Heroes guide from the same notes and definitions as the game, without booting it on the page.
import { CLASSES } from '../src/data/classes/index.ts';
import { CLASS_NOTES } from '../src/data/heroNotes.ts';
import type { SkillDef } from '../src/types.ts';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const equipment = {
  oneHanded: 'One weapon, free off hand', dual: 'Two weapons', twoHanded: 'Two-handed weapon',
  shield: 'Shield', bare: 'Empty hands', fist: 'Unarmed main hand', weapon: 'Weapon', armed: 'Weapon or shield',
  bow: 'Bow', crossbow: 'Crossbow',
};

/** The base figures shown before equipment or upgrades change them. */
function figures(skill: SkillDef): string {
  const item = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const gear = skill.holds ?? skill.needs;
  return [
    item('Energy', skill.cost ? skill.cost + (skill.channel ? ' / sec' : '') : 'Free'),
    item('Cooldown', skill.cooldown ? skill.cooldown + ' s' : 'None'),
    skill.radius && item('Radius', skill.radius + ' m'),
    skill.draw && item('Full draw', skill.draw + ' s'),
    skill.lasts && item('Max duration', skill.lasts + ' s'),
    gear && item('Requires', equipment[gear]),
  ].filter(Boolean).join('');
}

/** Links select a card by class and implementation id, including after a reload or a browser Back. */
export function heroGuide(html: string, skillsOf: (hero: string) => SkillDef[], icon: (id: string) => string, size: string) {
  const tabs: string[] = [];
  const pages = Object.values(CLASSES).map(({ id, name, hall, tagline }) => {
    const skills = skillsOf(id);
    const notes = CLASS_NOTES[id];
    const image = `<img src="/docs/screenshots/hero-${id}.webp" width="768" height="768" alt="">`;
    tabs.push(`<a href="#${id}/${skills[0].impl}" data-tab="${id}">
      <span class="medallion">${image}</span><span class="tab-label">${name}<small>${skills.length} skills</small></span>
    </a>`);
    const traits = hall.traits.map(({ label, value }) =>
      `<div><dt>${label}</dt><dd aria-label="${value} out of 5">${[1,2,3,4,5].map(n =>
        `<i class="${n <= value ? 'lit' : ''}"></i>`).join('')}</dd></div>`).join('');
    const tiles = skills.map(({ impl, name }) =>
      `<a href="#${id}/${impl}" data-pick="${impl}" aria-label="${escape(name)}" title="${escape(name)}">${icon(impl)}<span>${escape(name)}</span></a>`);
    const cards = skills.map(skill => {
      const { impl, name, desc, tags } = skill;
      const tip = notes.skills[impl];
      const advice = (Array.isArray(tip) ? tip : tip ? [tip] : []).map(line => `<p>${escape(line)}</p>`);
      const combos = notes.combos.filter(combo => combo.steps.includes(impl)).map(combo => {
        const steps = combo.steps.map(key => skills.find(s => s.impl === key));
        if (steps.some(step => !step)) return '';
        const links = steps.map(step => `<a href="#${id}/${step!.impl}">${icon(step!.impl)}${escape(step!.name)}</a>`);
        return `<div class="combo"><h4>${escape(combo.name)}</h4>
          <div class="steps">${links.join('<span aria-hidden="true">›</span>')}</div><p>${escape(combo.how)}</p></div>`;
      }).join('');
      return `<article data-skill="${impl}" hidden>
        <div class="skill-title">${icon(impl)}<div><small>${escape(tags.join(' · '))}</small><h3>${escape(name)}</h3></div></div>
        <p>${escape(desc)}</p><dl class="figures">${figures(skill)}</dl>
        ${advice.length ? '<h4>In combat</h4>' + advice.join('') : ''}
        ${combos ? '<h4 class="divider">Combos</h4>' + combos : ''}
      </article>`;
    });
    return `<section data-hero="${id}" style="${size}" hidden>
      <div class="hero-bio">
        <div class="painting" aria-hidden="true">${image}
          <video src="/docs/screenshots/hero-${id}.mp4" preload="none" muted playsinline loop></video>
        </div>
        <div class="hero-title"><h1>${name}</h1><small>${escape(hall.role)}</small></div>
        <p class="tagline">${escape(tagline)}</p><dl class="traits">${traits}</dl>
        <details><summary>How to play</summary>
          <div class="advice"><p>${escape(notes.overview)}</p>
            <ul>${notes.tips.map(tip => '<li>' + escape(tip) + '</li>').join('')}</ul>
          </div>
        </details>
        <button class="read-advice" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14M5 9l4 .5m-4 3 4 .5m6-3.5 4-.5m-4 4 4-.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
          How to play
        </button>
        <dialog class="play-advice" closedby="any" aria-labelledby="tips-${id}">
          <h2 id="tips-${id}">${image} How to play the ${name}</h2>
          <form method="dialog"><button class="close" aria-label="Close">×</button></form>
        </dialog>
      </div>
      <div class="skill-book"><h2>Skills</h2>
        <div class="skill-list" style="--columns:${Math.ceil(skills.length / 2)}; --grid:${Math.ceil(Math.sqrt(skills.length))}">${tiles.join('')}</div>
      </div>
      <div class="skill-detail" aria-live="polite">${cards.join('')}</div>
    </section>`;
  });
  return html.replace('<!-- hero tabs -->', tabs.join('')).replace('<!-- hero guide -->', pages.join(''));
}
