// A PR's description, held to the root's rules on pictures (AGENTS.md's Workflow): a PR that changes how the game
// looks shows it, and every picture it shows is one GitHub serves.
//
// - Pictures where the look changes (`lookFiles`): a PR whose changes reach what a player sees drawn (the models, the
//   effects, the world's builders, the UI and its styles, the page, the shaders) holds a picture or a clip in its body,
//   or carries the label `no-pictures` (a perf PR that draws the same, a fix of logic inside a look's module). A draft
//   is passed: pictures come once it's ready (#1376, #1355, #1211...: "no screenshots", asked in review).
// - Pictures that show (`linkProblems`): an image or clip linked by a path of the author's machine (`./before.png`: the
//   `--attach` that would upload it never ran), by a placeholder (`UNDER_DESKTOP`), or by a GitHub upload address
//   that isn't one, fails (#1020, #1021, #1023, #1037, #1182, #1209 posted such pictures and posted them again). One
//   hosted on a branch or elsewhere is a warning: the rule's fallback when an upload fails, which a deleted branch
//   takes away (#694's).
import { posix } from 'node:path';

/** the label that says a PR changes how its modules draw nothing a picture would show */
export const NO_PICTURES = 'no-pictures';
/** the folders and files whose changes a player sees drawn */
const LOOKS = [
  'index.html', 'heroes.html', 'pictures.html', 'play.html', 'src/entities/bosses/', 'src/entities/foes/', 'src/entities/models/',
  'src/fx/', 'src/ui/',
  'src/world/',
];
/** a change in a look's folder that draws nothing: its notes, its tests */
const NOT_DRAWN = /(^|\/)(AGENTS|CLAUDE)\.md$|\.test\.[cm]?[jt]s$|(^|\/)test\//;
/** a shader, wherever it is */
const SHADER = /\.(wgsl|glsl)$/;
/** GitHub's own upload: `https://github.com/user-attachments/assets/<uuid>` */
const UPLOAD = /^https:\/\/github\.com\/user-attachments\/assets\//;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** a placeholder an agent left for an address it meant to fill: `UNDER_DESKTOP`, `FINAL_PHONE`, `TODO` */
const PLACEHOLDER = /(^|[^A-Za-z0-9])([A-Z][A-Z0-9]*_[A-Z0-9_]+|TODO|PLACEHOLDER)([^A-Za-z0-9]|$)/;

/** The changed files a player sees drawn. */
export function lookFiles(changed) {
  return changed.filter((file) => !NOT_DRAWN.test(file)
    && (SHADER.test(file) || LOOKS.some((look) => (look.endsWith('/') ? file.startsWith(look) : file === look))));
}

/** Every image and clip a body links: Markdown's `![alt](url)`, HTML's `src`, a bare upload on its own line. */
export function picturesIn(body) {
  const text = body.replace(/<!--[\s\S]*?-->/g, '');
  const found = [];
  for (const match of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) found.push(match[1]);
  for (const match of text.matchAll(/<(?:img|video|source)\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) found.push(match[1]);
  for (const match of text.matchAll(/^\s*(https:\/\/github\.com\/user-attachments\/assets\/\S+)\s*$/gm)) {
    found.push(match[1]);
  }
  return found;
}

/** What's wrong with each picture a body links: `{ url, message, warning }`. */
export function linkProblems(body) {
  const problems = [];
  for (const url of picturesIn(body)) {
    if (PLACEHOLDER.test(url)) {
      problems.push({ url, message: 'is a placeholder, never filled in with the uploaded picture', warning: false });
    } else if (!/^https?:\/\//.test(url)) {
      const message = 'is a path on the author\'s machine: upload it with `gh pr edit --attach` (the root AGENTS.md)';
      problems.push({ url, message, warning: false });
    } else if (UPLOAD.test(url)) {
      const id = posix.basename(new URL(url).pathname);
      const message = 'isn\'t a GitHub upload\'s address (its id is broken)';
      if (!UUID.test(id)) problems.push({ url, message, warning: false });
    } else {
      const message = 'is hosted outside GitHub\'s uploads: a deleted branch or release takes it away; prefer --attach';
      problems.push({ url, message, warning: true });
    }
  }
  return problems;
}

/** Every rule on a PR's description: `{ message, warning }` each. */
export function bodyProblems({ body, changed, labels, draft }) {
  const problems = linkProblems(body ?? '').map((problem) => ({
    message: `${problem.url} ${problem.message}`, warning: problem.warning,
  }));
  const looks = lookFiles(changed);
  const shown = picturesIn(body ?? '').length > 0;
  if (looks.length && !shown && !draft && !labels.includes(NO_PICTURES)) {
    const some = looks.slice(0, 3).join(', ') + (looks.length > 3 ? ` and ${looks.length - 3} more` : '');
    problems.push({
      message: `it changes how the game looks (${some}) and shows no picture or clip: add them with --attach, or the `
        + `label ${NO_PICTURES} if nothing a player sees is drawn differently`,
      warning: false,
    });
  }
  return problems;
}
