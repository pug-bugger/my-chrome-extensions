// Hangs the chosen garland from the top edge of the page. It lives in a shadow
// root, ignores the mouse, and never moves the page's own content.
(() => {
  if (!(document.documentElement instanceof HTMLElement)) return; // SVG/XML documents

  const HOST_CSS = `
    :host {
      all: initial !important;
      position: fixed !important;
      inset: 0 0 auto 0 !important;
      z-index: 2147483646 !important;
      pointer-events: none !important;
      overflow: hidden !important;
    }
    @media print { :host { display: none !important; } }`;

  let host = null;
  let root = null;
  let settings = null;
  let drawnWidth = 0;

  const resizeObserver = new ResizeObserver(() => {
    if (host && host.clientWidth !== drawnWidth) draw();
  });

  function draw() {
    drawnWidth = host.clientWidth;
    if (!drawnWidth) return;
    root.replaceChildren(
      Garland.render({
        style: settings.decorationStyle,
        size: settings.decorationSize,
        animated: settings.decorationAnimated,
        width: drawnWidth,
      }),
    );
  }

  function hang() {
    // Left behind by the previous version of the extension, after an update.
    document.querySelectorAll("[data-my-ext-decoration]").forEach((old) => old.remove());
    host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.dataset.myExtDecoration = "";
    root = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet(); // not subject to the page's CSP
    sheet.replaceSync(HOST_CSS + Garland.CSS);
    root.adoptedStyleSheets = [sheet];
    document.documentElement.append(host);
    resizeObserver.observe(host);
  }

  function takeDown() {
    resizeObserver.disconnect();
    host?.remove();
    host = root = null;
  }

  MyExtSettings.watch((next) => {
    settings = next;
    if (!settings.decorationsEnabled) return takeDown();
    if (!host) hang();
    draw();
  });
})();
