// Settings shared by the popup and the content script.
// Stored in chrome.storage.sync, so changes reach open tabs immediately.
// Assigned with `=`: after an update this must replace the previous version.
globalThis.MyExtSettings = (() => {
  const DEFAULTS = Object.freeze({
    decorationsEnabled: true,
    decorationStyle: "bulbs", // a key of Garland.STYLES
    decorationAnimated: true,
    decorationSize: "medium", // a key of Garland.SIZES
    streetDogs: true, // who is out along the bottom of the page
    streetCats: true,
    streetCars: true,
    carTheme: "christmas", // a key of StreetSprites.CAR_THEMES
  });

  const load = () => chrome.storage.sync.get(DEFAULTS);

  /** Calls `listener(settings)` now and again after every change. */
  async function watch(listener) {
    chrome.storage.onChanged.addListener(async (_changes, area) => {
      if (area === "sync") listener(await load());
    });
    listener(await load());
  }

  return { load, watch, save: (patch) => chrome.storage.sync.set(patch) };
})();
