// The loading screen as the page was served with it, for the measures that put it back over the game (`lab ui`'s
// `loading`, `lab wind`).

/** The loading screen's markup read again from the page's own address, or null where the page has none. */
export async function servedLoading(): Promise<HTMLElement | null> {
  const page = await fetch(location.href).then((response) => response.text());
  const served = new DOMParser().parseFromString(page, 'text/html').getElementById('loading');
  return served ? document.importNode(served, true) : null;
}
