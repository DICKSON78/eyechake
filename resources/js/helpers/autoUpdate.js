/**
 * Loads a new deployment without anyone pressing refresh.
 *
 * Every minute (and whenever the tab comes back into view) it reads the Vite manifest
 * and compares the app's entry file with the one this page was loaded from. When they
 * differ a new version is live, and the page reloads at a safe moment:
 *   - on the next in-app navigation (the new page opens with the new code), or
 *   - when the tab comes back into view, or
 *   - after two minutes without activity, but only if nothing was typed on the current page.
 * A form that is being filled in is therefore never wiped out.
 */
const ENTRY = "resources/js/app.jsx";
const CHECK_EVERY = 60 * 1000;
const IDLE_BEFORE_RELOAD = 2 * 60 * 1000;

const loadedEntry = () => {
  const script = [...document.querySelectorAll('script[type="module"][src]')].find((s) =>
    /\/build\/assets\/app\.[^/]+\.js/.test(s.src)
  );
  return script ? new URL(script.src).pathname.replace(/^.*\/build\//, "") : null;
};

export default function startAutoUpdate() {
  const current = loadedEntry();
  // Development server (no built entry) or an unexpected page: nothing to compare.
  if (!current) return;

  let updateReady = false;
  let lastActivity = Date.now();
  let typedOnThisPage = false;
  let reloading = false;

  const reload = (url) => {
    if (reloading) return;
    reloading = true;
    if (url) window.location.assign(url);
    else window.location.reload();
  };

  const check = async () => {
    if (updateReady) return;
    try {
      const response = await fetch(`/build/manifest.json?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return;
      const manifest = await response.json();
      const latest = manifest?.[ENTRY]?.file;
      if (latest && latest !== current) updateReady = true;
    } catch {
      // Offline or a deployment in progress: try again on the next round.
    }
  };

  // In-app navigation goes through history.pushState: open the new page with the new code.
  const pushState = window.history.pushState.bind(window.history);
  window.history.pushState = (state, title, url) => {
    if (updateReady && url) return reload(new URL(url, window.location.href).href);
    typedOnThisPage = false;
    return pushState(state, title, url);
  };
  window.addEventListener("popstate", () => (typedOnThisPage = false));
  window.addEventListener("input", () => (typedOnThisPage = true), { capture: true });

  ["keydown", "mousedown", "touchstart", "input"].forEach((event) =>
    window.addEventListener(event, () => (lastActivity = Date.now()), { passive: true, capture: true })
  );

  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible") return;
    await check();
    if (updateReady && !typedOnThisPage) reload();
  });

  setInterval(async () => {
    await check();
    if (updateReady && !typedOnThisPage && Date.now() - lastActivity > IDLE_BEFORE_RELOAD) reload();
  }, CHECK_EVERY);
}
