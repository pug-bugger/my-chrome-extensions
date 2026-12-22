// Loader: Chrome content scripts must be JavaScript, so this file only loads
// the Rust/WebAssembly module (built into ./pkg by build.sh) and switches it
// on or off. The feature's logic lives in crates/sf-link-copier/src/*.rs.
(() => {
  const PKG = "features/sf-link-copier/pkg/";
  let enabled = false;
  let loading = null;
  let retired = false;

  // After an extension update a new copy of this script joins the page. It
  // tells the previous copy, which no longer hears about settings, to stop.
  const TAKEOVER = "my-ext-sf-link-copier-takeover";
  document.dispatchEvent(new Event(TAKEOVER));
  document.addEventListener(
    TAKEOVER,
    async () => {
      retired = true;
      (await loading)?.set_enabled(false);
    },
    { once: true },
  );

  async function loadModule() {
    const wasm = await import(chrome.runtime.getURL(PKG + "sf_link_copier.js"));
    await wasm.default({
      module_or_path: chrome.runtime.getURL(PKG + "sf_link_copier_bg.wasm"),
    });
    wasm.start();
    return wasm;
  }

  MyExtSettings.watch(async (settings) => {
    enabled = settings.sfLinkCopierEnabled;
    if (!enabled && !loading) return; // never switched on in this tab
    try {
      const wasm = await (loading ??= loadModule());
      wasm.set_enabled(enabled && !retired); // the latest value, even if it changed while loading
    } catch (err) {
      loading = null;
      console.error("[SF Link Copier] failed to start:", err);
    }
  });
})();
