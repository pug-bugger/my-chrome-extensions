// Hangs the chosen garland from the top edge of the page and runs the street
// along the bottom. Both live in shadow roots, ignore the mouse, and never move
// the page's own content.
(() => {
  if (!(document.documentElement instanceof HTMLElement)) return; // SVG/XML documents

  const HOST_CSS = `
    :host {
      all: initial !important;
      position: fixed !important;
      z-index: 2147483646 !important;
      pointer-events: none !important;
      overflow: hidden !important;
    }
    @media print { :host { display: none !important; } }`;
  const AT_TOP = ":host { inset: 0 0 auto 0 !important; }";
  const AT_BOTTOM = ":host { inset: auto 0 0 0 !important; }";

  // Left behind by the previous version of the extension, after an update.
  document.querySelectorAll("[data-my-ext-decoration]").forEach((old) => old.remove());

  /** A strip across the page. Calls `onWidth(width)` whenever its width changes. */
  function addStrip(css, onWidth) {
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.dataset.myExtDecoration = "";
    const root = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet(); // not subject to the page's CSP
    sheet.replaceSync(HOST_CSS + css);
    root.adoptedStyleSheets = [sheet];
    document.documentElement.append(host);
    let width = host.clientWidth;
    const observer = new ResizeObserver(() => {
      if (host.clientWidth === width) return;
      width = host.clientWidth;
      if (width) onWidth(width);
    });
    observer.observe(host);
    return {
      root,
      get width() { return width; },
      remove() {
        observer.disconnect();
        host.remove();
      },
    };
  }

  let settings = null;

  // ---- garland --------------------------------------------------------------

  let garland = null;

  function drawGarland(width) {
    if (!width) return;
    garland.root.replaceChildren(
      Garland.render({
        style: settings.decorationStyle,
        size: settings.decorationSize,
        animated: settings.decorationAnimated,
        width,
      }),
    );
  }

  function updateGarland() {
    if (!settings.decorationsEnabled) {
      garland?.remove();
      garland = null;
      return;
    }
    garland ??= addStrip(AT_TOP + Garland.CSS, drawGarland);
    drawGarland(garland.width);
  }

  // ---- street ---------------------------------------------------------------

  let street = null; // { strip, scene, look }

  function updateStreet() {
    const options = {
      scale: Garland.SIZES[settings.decorationSize] ?? 1,
      animated: settings.decorationAnimated,
      dogs: settings.streetDogs,
      cats: settings.streetCats,
      cars: settings.streetCars,
      carTheme: settings.carTheme,
    };
    const wanted = settings.decorationsEnabled && (options.dogs || options.cats || options.cars);
    const look = wanted ? JSON.stringify(options) : null;
    if (look === (street?.look ?? null)) return; // another garland does not restart the street
    street?.scene.stop();
    street?.strip.remove();
    street = null;
    if (!wanted) return;
    const strip = addStrip(AT_BOTTOM, (width) => street.scene.resize(width));
    street = { strip, look, scene: Street.start(strip.root, { ...options, width: strip.width }) };
  }

  MyExtSettings.watch((next) => {
    settings = next;
    updateGarland();
    updateStreet();
  });
})();
