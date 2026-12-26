// A preview that was taken down says so: the part of the service worker (scripts/pwa.ts) that only a preview's host
// runs. A merged or closed PR's preview answers 404 for everything, which the worker took for a network that failed: a
// browser that had played it went on showing the build it had saved, with nothing said (#1724's, most likely, was
// judged so after its merge: a new head on an old coat, right in the game).
// Offline, a timeout and a server's error (5xx) still show the saved page, there as in production.

/** the previews' hosts (`.dokci/project.yaml`: `hostTemplate`, a PR's, and `commitHostTemplate`, a commit's) */
export const PREVIEW_HOST = /^(?:pr-\d+|c-[0-9a-f]{12})\.ls\.wellscoped\.dev$/;

/** what the game makes and keeps between visits (`src/core/kept.ts`, `src/world/villageCache.ts`,
 *  `src/ui/guide/portraitStore.ts`): some 90 MB a preview, none of it the player's (`lab pwa` fails on one left out) */
export const MADE_STORES = ['last-stand-kept', 'last-stand-village', 'last-stand-guide'];

/** The page shown in the game's place, `@WHY@` filled in by the worker. Each push replaces the preview's container, and
 *  its host answers 404 for the seconds between the two: the page looks again for 2 minutes and opens the new build. */
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Preview gone - Last Stand</title>
<style>
  :root { color-scheme: dark; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    background: #050303;
    color: #d8d4c8;
    font: 16px/1.5 system-ui, sans-serif;
  }
  main { max-width: 34rem; padding: 2rem 1rem; text-align: center; }
  h1 { margin: 0 0 .5rem; font-size: 1.5rem; }
  a { color: #e8c372; }
</style>
</head>
<body>
<main id="preview-gone">
  <h1>This preview is gone</h1>
  <p>@WHY@</p>
  <p><a href="https://last-stand.cc/play">Play Last Stand</a></p>
</main>
<script>
  (() => {
    const until = Date.now() + 120000;
    const look = async () => {
      const answer = await fetch(location.href, { method: 'HEAD', cache: 'no-store' }).catch(() => null);
      if (answer && answer.ok) location.reload();
      else if (Date.now() < until) setTimeout(look, 5000);
    };
    setTimeout(look, 5000);
  })();
</script>
</body>
</html>
`;

/** The worker's source for it: `previewGone(answer)`, whether the page's answer says the preview is gone, and
 *  `gonePage(answer)`, the page that says so, what the browser saved of the preview let go. */
export const PREVIEW_GONE_SOURCE = `
// a preview taken down (scripts/previewGone.ts): 404 or 410 for the page, on a preview's own host alone
const PREVIEW_HOST = ${PREVIEW_HOST};
const GONE = [404, 410];
const GONE_PAGE = ${JSON.stringify(PAGE)};

async function previewGone(answer) {
  if (!PREVIEW_HOST.test(location.hostname) || !GONE.includes(answer.status)) return false;
  // (a preview still up answers 404 too, for a path it never had: its root says which)
  const root = await soon(fetch(SCOPE, { cache: 'no-store' }));
  return !!root && GONE.includes(root.status);
}

function gonePage(answer) {
  const pr = /^pr-(\\d+)/.exec(location.hostname);
  const why = pr ? 'PR #' + pr[1] + ' was merged or closed, so its preview was taken down. '
      + 'If it was only just updated, the new build opens here once it is up.'
    : 'It was a build of one commit, kept for a while and then taken down.';
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
  return new Response(GONE_PAGE.replace('@WHY@', why), { status: answer.status, headers });
}

// The host is this preview's alone, so every cache on it goes, and the worker after them. The player's saves stay (a PR
// opened again is served at the same host).
async function forgetPreview() {
  for (const name of await caches.keys()) await caches.delete(name);
  const stores = ${JSON.stringify(MADE_STORES)}.map((name) => new Promise((done) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = request.onerror = done;
  }));
  // (a store still open in a page of the saved build goes once that closes: the page this one takes the place of, soon;
  // another tab's isn't waited for)
  await Promise.race([Promise.all(stores), new Promise((res) => setTimeout(res, 10000))]);
  await self.registration.unregister();
}
`;
