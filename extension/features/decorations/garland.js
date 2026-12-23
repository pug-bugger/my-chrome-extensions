// Draws the garlands as SVG. Used by the content script (across the page) and
// by the popup (style previews). Built with DOM calls rather than innerHTML so
// it also works on pages that enforce Trusted Types.
globalThis.Garland = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const RED = "#f0283c";
  const YELLOW = "#ffd92e";
  const GREEN = "#7bd63c";
  const ORANGE = "#ff9f38";
  const BLUE = "#8fd0ea";
  const INK = "#22301f";
  const WIRE = "#1f5a34";
  const FIR = "#4caf6d";
  const TEAL = "#2f8577";
  const DARK_TEAL = "#0f5f54";
  const GOLD = "#ffb61a";
  const SCARLET = "#ff4a1c";
  const CREAM = "#fff3dc";

  /** Multipliers of the drawing's natural size. */
  const SIZES = { small: 0.5, medium: 0.7, large: 1 };

  const GROUPS = {
    lights: "Lights",
    evergreen: "Evergreen",
    hanging: "Stars & vines",
  };

  /** `height` is the tallest the drawing gets, before scaling. */
  const STYLES = {
    bulbs: { group: "lights", label: "Light bulbs", height: 64, draw: drawBulbs },
    loops: { group: "lights", label: "Looped lights", height: 58, draw: drawLoops },
    candles: { group: "lights", label: "Candle lights", height: 62, draw: drawCandles },
    curly: { group: "lights", label: "Curly lights", height: 74, draw: drawCurly },
    bauble: { group: "evergreen", label: "Bauble and fir", height: 68, draw: drawBauble },
    tag: { group: "evergreen", label: "Gift tag and leaves", height: 66, draw: drawTag },
    present: { group: "evergreen", label: "Present and fir", height: 72, draw: drawPresent },
    starryFir: { group: "evergreen", label: "Starry fir", height: 68, draw: drawStarryFir },
    stars: { group: "hanging", label: "Stars", height: 68, draw: drawStars },
    vines: { group: "hanging", label: "Leafy vines", height: 116, draw: drawVines },
    monkey: { group: "hanging", label: "Swinging monkey", height: 116, draw: drawMonkey },
  };

  const CSS = `
    svg { display: block; }
    .off { opacity: 0; }
    .animated .on { animation: garland-on 2.4s ease-in-out infinite; }
    .animated .off { animation: garland-off 2.4s ease-in-out infinite; }
    .animated .sway { animation: garland-sway 4s ease-in-out infinite; }
    .animated .travel { animation: garland-travel infinite; }
    .animated .frame { visibility: hidden; animation: garland-frame linear infinite; }
    @keyframes garland-travel { to { transform: translateX(var(--travel)) } }
    @keyframes garland-frame { 0% { visibility: visible } ${100 / 48}%, 100% { visibility: hidden } }
    @keyframes garland-on { 0%, 100% { opacity: 1 } 50% { opacity: .1 } }
    @keyframes garland-off { 0%, 100% { opacity: 0 } 50% { opacity: .35 } }
    @keyframes garland-sway {
      0%, 100% { transform: rotate(calc(var(--sway) * -1)) }
      50% { transform: rotate(var(--sway)) }
    }`;

  // ---- helpers ------------------------------------------------------------

  function el(parent, tag, attrs = {}) {
    const node = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  }

  const at = (parent, x, y, angle = 0) =>
    el(parent, "g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle})` });

  /** Repeatable pseudo-random numbers, so a redraw does not reshuffle things. */
  function randomizer(seed) {
    return () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }

  /** The cord, with a light edge that keeps it visible on dark pages. */
  function cord(parent, d, width = 1.8) {
    const line = { d, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
    el(parent, "path", { ...line, stroke: "#fff", "stroke-opacity": 0.55, "stroke-width": width + 1.6 });
    el(parent, "path", { ...line, stroke: WIRE, "stroke-width": width });
  }

  function curve(width, y, step = 5) {
    let d = `M0 ${y(0).toFixed(1)}`;
    for (let x = step; x < width; x += step) d += `L${x} ${y(x).toFixed(1)}`;
    return `${d}L${width} ${y(width).toFixed(1)}`;
  }

  /** Swags pinned to the top edge; the span stretches to fit a whole number. */
  function swags(width, idealSpan, depth) {
    const span = width / Math.max(1, Math.round(width / idealSpan));
    const y = (x) => {
      const t = (x % span) / span;
      return 2 + depth * 4 * t * (1 - t);
    };
    return { span, y };
  }

  function glow(svg, parent, color, cy, r) {
    const id = `glow-${color.slice(1)}`;
    if (!svg.querySelector(`#${id}`)) {
      const gradient = el(svg, "radialGradient", { id });
      el(gradient, "stop", { offset: "35%", "stop-color": color, "stop-opacity": 0.6 });
      el(gradient, "stop", { offset: "100%", "stop-color": color, "stop-opacity": 0 });
    }
    return el(parent, "circle", { class: "on", cy, r, fill: `url(#${id})` });
  }

  /** One light: glow, body, and a shade that dims the body while it is "off". */
  function lamp(svg, parent, { color, index, tag, shape, cy, glowRadius }) {
    const delay = `animation-delay:${-(index % 4) * 0.6}s`;
    glow(svg, parent, color, cy, glowRadius).setAttribute("style", delay);
    el(parent, tag, { ...shape, fill: color, stroke: INK, "stroke-width": 1.2, "stroke-linejoin": "round" });
    el(parent, tag, { ...shape, class: "off", fill: "#000", style: delay });
    return delay;
  }

  function star(svg, parent, { color, index, cy = 0, radius }) {
    let d = "";
    for (let p = 0; p < 10; p++) {
      const r = p % 2 ? radius * 0.45 : radius;
      const a = (p * Math.PI) / 5 - Math.PI / 2;
      d += `${p ? "L" : "M"}${(r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    }
    lamp(svg, parent, { color, index, tag: "path", shape: { d: `${d}Z` }, cy, glowRadius: radius * 1.6 });
  }

  function swaying(parent, degrees, delay) {
    return el(parent, "g", { class: "sway", style: `--sway:${degrees}deg;animation-delay:${-delay.toFixed(2)}s` });
  }

  const socket = (parent) =>
    el(parent, "rect", { x: -3, y: -2, width: 6, height: 6, rx: 1.2, fill: INK });

  // ---- styles -------------------------------------------------------------

  function drawBulbs(svg, width) {
    const { span, y } = swags(width, 170, 20);
    cord(svg, curve(width, y));
    const perSwag = 4;
    const count = Math.round(width / span) * perSwag;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * span) / perSwag;
      const color = [RED, YELLOW, RED, YELLOW, YELLOW][i % 5];
      const g = at(svg, x, y(x));
      const delay = lamp(svg, g, {
        color, index: i, tag: "circle", shape: { cy: 13, r: 9 }, cy: 13, glowRadius: 19,
      });
      el(g, "path", { d: "M-3 4L-2 12L0 9L2 12L3 4", fill: "none", stroke: INK, "stroke-width": 1 });
      let rays = "";
      for (let deg = -20; deg <= 200; deg += 27.5) {
        const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
        rays += `M${(cos * 12).toFixed(1)} ${(13 + sin * 12).toFixed(1)}L${(cos * 15.5).toFixed(1)} ${(13 + sin * 15.5).toFixed(1)}`;
      }
      el(g, "path", { class: "on", style: delay, d: rays, stroke: color, "stroke-width": 1.5, "stroke-linecap": "round" });
      socket(g);
    }
  }

  /**
   * A wavy cord with loops on alternating sides. Returns how many loops fit,
   * their spacing, and `y(x)` for the quarter points between them.
   */
  function loopedCord(svg, width, { spacing, wave, loop, thickness }) {
    const step = width / Math.max(1, Math.round(width / spacing));
    const count = Math.round(width / step);
    const side = (i) => (i % 2 ? loop.height : -loop.height);
    let d = `M0 ${wave(0).toFixed(1)}`;
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * step;
      const h = side(i);
      const end = x + step / 2;
      const bendY = (wave(x) - h * 0.4).toFixed(1);
      d += `Q${(x - step / 4).toFixed(1)} ${bendY} ${x.toFixed(1)} ${wave(x).toFixed(1)}`;
      d += `c${loop.width} ${h} ${-loop.width} ${h} 0 0`;
      d += `Q${(x + step / 4).toFixed(1)} ${bendY} ${end.toFixed(1)} ${wave(end).toFixed(1)}`;
    }
    cord(svg, d, thickness);
    return { step, count, y: (x) => wave(x) - side(Math.floor(x / step)) * 0.2 };
  }

  function drawLoops(svg, width) {
    const { step, count, y } = loopedCord(svg, width, {
      spacing: 62, wave: (x) => 28 + 4 * Math.sin(x / 38), loop: { width: 13, height: 19 }, thickness: 1.5,
    });
    const colors = [ORANGE, BLUE, RED, GREEN, YELLOW];
    for (let i = 0; i < count * 2; i++) {
      // Between the loops, on alternating sides of the cord.
      const x = ((i + 0.5) * step) / 2;
      const g = at(svg, x, y(x), (i >> 1) % 2 ? 180 : 0);
      lamp(svg, g, {
        color: colors[i % 5], index: i, tag: "circle", shape: { cy: 9, r: 5.5 }, cy: 9, glowRadius: 14,
      });
      el(g, "rect", { x: -2, y: 0, width: 4, height: 4, rx: 1, fill: INK });
    }
  }

  function drawCandles(svg, width) {
    const y = (x) => 29 + 7 * Math.sin(x / 60);
    cord(svg, curve(width, y));
    const count = Math.max(1, Math.round(width / 34));
    const colors = [RED, BLUE, ORANGE, YELLOW, GREEN];
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * width) / count;
      const g = at(svg, x, y(x), (i % 2 ? 0 : 180) + (i % 4 < 2 ? 14 : -14));
      lamp(svg, g, {
        color: colors[i % 5], index: i, tag: "path",
        shape: { d: "M-3 4C-7 10 -4 16 0 22C4 16 7 10 3 4Z" }, cy: 12, glowRadius: 16,
      });
      socket(g);
    }
  }

  function drawStars(svg, width) {
    const { y } = swags(width, 460, 24);
    cord(svg, curve(width, y));
    const count = Math.max(1, Math.round(width / 38));
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * width) / count;
      const radius = i % 2 ? 9 : 14;
      const cy = radius + 4;
      const g = swaying(at(svg, x, y(x)), 9, (i * 0.7) % 4);
      el(g, "path", { d: "M0 0V6", stroke: WIRE, "stroke-width": 1.4 });
      star(svg, g, { color: YELLOW, index: i, cy, radius });
    }
  }

  function drawVines(svg, width) {
    const y = (x) => 4 + 2 * Math.sin(x / 45);
    const random = randomizer(20);
    const count = Math.max(1, Math.round(width / 36));
    const colors = [RED, GREEN, YELLOW];
    const leaf = { d: "M0 0C3 -6 10 -7 14 -3C11 3 5 4 0 0Z", stroke: INK, "stroke-width": 0.9 };
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * width) / count;
      const g = swaying(at(svg, x, y(x)), 3.5, random() * 4);
      const leaves = 3 + Math.floor(random() * 5);
      const bend = random() * 8 - 4;
      const length = leaves * 12;
      cord(g, `M0 0Q${bend.toFixed(1)} ${length / 2} 0 ${length}`, 1.3);
      for (let k = 0; k <= leaves; k++) {
        const t = k / leaves;
        const spot = at(g, 2 * t * (1 - t) * bend, k * 12, k === leaves ? 78 : k % 2 ? 40 : 140);
        if (k > 0) el(spot, "path", { ...leaf, fill: colors[(i + k) % 3] });
      }
    }
    cord(svg, curve(width, y), 2);
  }

  function drawCurly(svg, width) {
    const { step, count, y } = loopedCord(svg, width, {
      spacing: 160, wave: (x) => 37 + 3 * Math.sin(x / 70), loop: { width: 30, height: 36 }, thickness: 2.8,
    });
    const colors = [GOLD, TEAL, FIR, SCARLET, GOLD];
    let n = 0;
    for (let i = 0; i < count * 4; i++) {
      if (i % 4 === 2) continue; // the loop itself
      const x = Math.max(8, (i * step) / 4);
      const isJoin = i % 4 === 0;
      const g = at(svg, x, isJoin ? 37 + 3 * Math.sin(x / 70) : y(x), (n % 2 ? 0 : 180) + (n % 3) * 9 - 9);
      lamp(svg, g, {
        color: colors[n % 5], index: n, tag: "path",
        shape: { d: "M-4 5C-9 12 -5 19 0 26C5 19 9 12 4 5Z" }, cy: 14, glowRadius: 19,
      });
      el(g, "path", { d: "M-2.5 6L-3 13L0 10L3 13L2.5 6", fill: "none", stroke: INK, "stroke-width": 1 });
      el(g, "rect", { x: -4, y: -1, width: 8, height: 7, rx: 1.5, fill: DARK_TEAL, stroke: INK, "stroke-width": 0.8 });
      n++;
    }
  }

  // Evergreen motifs repeat along the page, stretched to fit a whole number.
  function motifs(width, idealSpan, draw) {
    const count = Math.max(1, Math.round(width / idealSpan));
    const span = width / count;
    for (let i = 0; i < count; i++) draw((i + 0.5) * span, span, i);
  }

  const OUTLINE = { stroke: INK, "stroke-width": 1.2, "stroke-linejoin": "round", "stroke-linecap": "round" };

  /**
   * A fir branch along `spine(t)` (t from 0, its base, to 1, its tip).
   * `reach(t)` is the needle length. Drawn tip first so needles overlap like scales.
   */
  function branch(parent, { spine, reach, needles, spread = 42 }) {
    for (let i = needles; i >= 0; i--) {
      const t = i / needles;
      const [x, y] = spine(t);
      const [x0, y0] = spine(t - 0.02);
      const heading = (Math.atan2(y - y0, x - x0) * 180) / Math.PI;
      const r = reach(t);
      const d = `M0 0C${r * 0.2} ${-r * 0.42} ${r * 0.75} ${-r * 0.38} ${r} 0C${r * 0.75} ${r * 0.3} ${r * 0.2} ${r * 0.34} 0 0Z`;
      const angles = i === needles ? [spread, -spread, 0] : [spread, -spread];
      for (const angle of angles) {
        el(at(parent, x, y, Math.round(heading + angle)), "path", { d, fill: FIR, ...OUTLINE, "stroke-width": 1 });
      }
    }
    let line = "";
    for (let t = 0; t <= 1.001; t += 0.05) {
      const [x, y] = spine(t);
      line += `${line ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    el(parent, "path", { d: line, fill: "none", ...OUTLINE, stroke: DARK_TEAL, "stroke-width": 1.6 });
  }

  /** A round ornament hanging on a thread from (0, 0). */
  function ornament(parent, { thread, radius, detail }) {
    const cy = thread + 5 + radius;
    el(parent, "path", { d: `M0 0V${thread}`, stroke: INK, "stroke-width": 1.1 });
    el(parent, "circle", { cy, r: radius, fill: SCARLET, ...OUTLINE });
    detail(at(parent, 0, cy));
    const w = radius * 0.3;
    el(parent, "rect", { x: -w, y: thread, width: w * 2, height: 6, rx: 1.5, fill: GOLD, ...OUTLINE });
  }

  function drawBauble(svg, width) {
    motifs(width, 300, (cx, span, i) => {
      for (const side of [-1, 1]) {
        const length = span / 2 - 34;
        const spine = (t) => [cx + side * (18 + t * length), 32 - 20 * t + 9 * Math.sin(t * Math.PI)];
        branch(svg, { spine, reach: (t) => 21 - 7 * t, needles: Math.round(length / 9) });
        for (const t of [0.4, 0.78]) {
          const [x, y] = spine(t);
          el(svg, "circle", { cx: x, cy: y, r: 6 - 2 * t, fill: SCARLET, ...OUTLINE });
        }
      }
      const g = swaying(at(svg, cx, 0), 4, (i * 1.3) % 4);
      ornament(g, {
        thread: 7, radius: 25,
        detail: (o) => {
          const wave = { fill: "none", ...OUTLINE };
          el(o, "path", { d: "M-23 -9q6 8 11.5 0q6 8 11.5 0q6 8 11.5 0q6 8 11.5 0", ...wave });
          el(o, "path", { d: "M-24 5q6 8 12 0q6 8 12 0q6 8 12 0q6 8 12 0", ...wave });
        },
      });
      star(svg, at(svg, cx + 33, 11, 12), { color: GOLD, index: i, radius: 7 });
    });
  }

  /** A broad, lobed leaf from (0, 0) pointing right. */
  function broadLeaf(parent, length, halfWidth) {
    const lobes = 5;
    const half = (sign) => {
      const points = [];
      for (let k = 0; k < lobes; k++) {
        const w = halfWidth * Math.sin(Math.PI * (0.24 + (0.68 * k) / (lobes - 1))) * sign;
        const x = (length * (k + 0.1)) / lobes;
        points.push([x, w * 0.75, x + length * 0.17, w * 1.1, x + length * 0.19, w * 0.6]);
      }
      return points;
    };
    const f = (n) => n.toFixed(1);
    let d = "M0 0";
    for (const [cx, cy, x, y, nx, ny] of half(-1)) d += `Q${f(cx)} ${f(cy * 1.4)} ${f(x)} ${f(y)}L${f(nx)} ${f(ny)}`;
    d += `L${length} 0`;
    for (const [cx, cy, x, y, nx, ny] of half(1).reverse()) d += `L${f(nx)} ${f(ny)}L${f(x)} ${f(y)}Q${f(cx)} ${f(cy * 1.4)} ${f(cx - length * 0.02)} ${f(ny * 0.8)}`;
    el(parent, "path", { d: `${d}Z`, fill: FIR, ...OUTLINE });
    let veins = `M-8 1L${length * 0.9} 0`;
    for (let k = 1; k < lobes; k++) {
      const x = (length * (k - 0.2)) / lobes;
      const w = halfWidth * 0.6 * Math.sin(Math.PI * (0.24 + (0.68 * k) / (lobes - 1)));
      veins += `M${f(x)} 0l${f(length * 0.12)} ${f(-w)}M${f(x)} 0l${f(length * 0.12)} ${f(w)}`;
    }
    el(parent, "path", { d: veins, fill: "none", ...OUTLINE, stroke: DARK_TEAL });
  }

  function drawTag(svg, width) {
    motifs(width, 390, (cx, span, i) => {
      const leaf = Math.min(100, span / 2 - 88);
      for (const side of [-1, 1]) {
        const g = at(svg, cx + side * 84, 38, side > 0 ? -9 : 189);
        if (leaf > 20) broadLeaf(g, leaf, 24);
        const b = swaying(at(svg, cx + side * 62, 0), 7, (i + side + 1.5) % 4);
        ornament(b, {
          thread: 12, radius: 15,
          detail: (o) => {
            el(o, "path", { d: "M-14 -4Q0 1 14 -4M-14 5Q0 10 14 5", fill: "none", stroke: CREAM, "stroke-width": 1.6 });
            for (const x of [-8, 0, 8]) el(o, "circle", { cx: x, cy: 3 - Math.abs(x) / 8, r: 1.5, fill: CREAM });
          },
        });
        star(svg, at(svg, cx + side * 84, 11, side * 12), { color: TEAL, index: i + side + 1, radius: 7 });
      }
      const card = swaying(at(svg, cx, 0), 2, i % 4);
      el(card, "path", { d: "M-22 12L0 0L22 12", fill: "none", ...OUTLINE });
      el(card, "rect", { x: -38, y: 12, width: 76, height: 42, rx: 2.5, fill: DARK_TEAL, ...OUTLINE });
      let snow = "";
      for (let k = 0; k < 24; k++) snow += `M${-32 + (k % 8) * 9 + (k >> 3) * 2} ${30 + (k >> 3) * 8}v2`;
      el(card, "path", { d: snow, stroke: FIR, "stroke-width": 1.3, "stroke-linecap": "round" });
      el(card, "path", {
        d: "M-38 24C-26 12 -20 18 -26 24C-32 30 -34 18 -22 20C-10 22 -12 28 -4 22C4 16 8 28 16 21C22 16 28 20 38 19",
        fill: "none", ...OUTLINE, stroke: GOLD, "stroke-width": 1.7,
      });
    });
  }

  function drawPresent(svg, width) {
    motifs(width, 360, (cx, span, i) => {
      for (const side of [-1, 1]) {
        const length = span / 2 - 32;
        const spine = (t) => [cx + side * (14 + t * length), 38 - 22 * t + 8 * Math.sin(t * Math.PI)];
        branch(svg, {
          spine, needles: Math.round(length / 6.5), spread: 48,
          reach: (t) => 17 + 11 * Math.sin(Math.PI * (0.25 + 0.65 * t)),
        });
        [0.25, 0.42, 0.6, 0.8].forEach((t, k) => {
          const [x, y] = spine(t);
          const dy = k % 2 ? 6 : -6;
          star(svg, at(svg, x, y + dy, k * 20), { color: GOLD, index: k + i, radius: k % 2 ? 4 : 5.5 });
          el(svg, "circle", { cx: x + side * 9, cy: y - dy * 0.8, r: 1.6, fill: GOLD });
        });
      }
      const box = swaying(at(svg, cx, 0), 2.5, (i * 1.1) % 4);
      el(box, "path", { d: "M0 0V16", ...OUTLINE });
      el(box, "rect", { x: -25, y: 17, width: 50, height: 47, rx: 5, fill: TEAL, ...OUTLINE });
      el(box, "path", { d: "M-25 33Q0 36 25 33M0 17V64", fill: "none", ...OUTLINE, stroke: GOLD, "stroke-width": 3 });
      el(box, "path", {
        d: "M0 17C-6 4 -22 4 -19 12C-17 18 -6 18 0 17C6 4 22 4 19 12C17 18 6 18 0 17M0 17L-10 25M0 17L10 25",
        fill: "none", ...OUTLINE, stroke: GOLD, "stroke-width": 2.2,
      });
      star(svg, at(svg, cx + 37, 12, 14), { color: GOLD, index: i, radius: 7.5 });
      star(svg, at(svg, cx - 34, 60, -10), { color: GOLD, index: i + 2, radius: 6.5 });
    });
  }

  function drawStarryFir(svg, width) {
    const waves = Math.max(1, Math.round(width / 260));
    const y = (x) => 31 - 11 * Math.cos((x / width) * waves * 2 * Math.PI);
    branch(svg, {
      spine: (t) => [t * (width + 24) - 12, y(t * (width + 24) - 12)],
      reach: (t) => 21 + 3 * Math.sin(t * width), needles: Math.round(width / 8), spread: 46,
    });
    const count = Math.max(2, Math.round(width / 58));
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * width) / count;
      const g = at(svg, x, y(x) + (i % 2 ? 9 : -7), (i % 3) * 12 - 12);
      star(svg, g, { color: GOLD, index: i, radius: i % 2 ? 8 : 11.5 });
    }
  }

  // ---- the swinging monkey ------------------------------------------------
  // Pixel art: everything below is measured in square "cells", and every frame
  // is drawn onto that grid, so the pixels stay upright while the monkey swings.

  const CELL = 15 / 7; // 1.5 CSS pixels at medium size
  const MONKEY_COLORS = {
    K: "#272526", a: "#ee7429", b: "#b5451d", d: "#821f0c",
    e: "#fec484", f: "#ffd49c", g: "#e2a562", h: "#ba6853",
  };
  const MONKEY_HEAD = [
    "...........K..........",
    ".........KKaKK........",
    ".......KKbbbbaK.......",
    "......KbbbbbbbbKK.....",
    ".....KbbabbabbabaK....",
    "....KbbabbabbabbbaK...",
    "...KbbbbKKKdbbKKbbK...",
    "...KbbbKeeeKdKeeKbbK..",
    "..KbbbKeeeeeKeeeeKbK..",
    "..KbbKeeeeeeeeeeeKbK..",
    ".KKKbKeeeeeeeeeeeKbKK.",
    "KeeKbKeeeeKfeeKeeKbKeK",
    "KegKbbKeeeKeeeKeeKbKeK",
    "KeeKbbbKeffeeeffKbbKeK",
    ".KKKbbKeeeehhheeeKbKK.",
    "..KdbKeeeeeeKeeeeKdK..",
    "...KbKgeeKeeKeKeeKK...",
    "....KbKgeeKKKKeegK....",
    ".....KKgggggggggK.....",
    ".......KKKKKKKKK......",
  ];
  const REACH = 28; // between two handholds
  const ARM = 28; // upper arm and forearm together
  const GRIP_Y = 0; // the top edge of the page
  const FRAMES = 24; // per handhold; garland-frame shows each for 1/48 of a cycle
  const HANDHOLD_SECONDS = 0.9;

  /** A sparse grid of colored cells. */
  function pixelGrid() {
    const cells = new Map(); // "x,y" -> color key
    const set = (x, y, color) => cells.set(`${x},${y}`, color);

    /** An outlined limb of the given thickness along `points`. */
    function limb(points, radius, { fill = "b", light = "a", shade = "d" } = {}) {
      const inside = new Set();
      for (let i = 1; i < points.length; i++) {
        const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
        const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1;
        for (let s = 0; s <= steps; s++) {
          const cx = x0 + ((x1 - x0) * s) / steps;
          const cy = y0 + ((y1 - y0) * s) / steps;
          for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
            for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
              if (Math.hypot(x - cx, y - cy) <= radius) inside.add(`${x},${y}`);
            }
          }
        }
      }
      const spots = [...inside].map((key) => key.split(",").map(Number));
      for (const [x, y] of spots) {
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          if (!inside.has(`${nx},${ny}`)) set(nx, ny, "K");
        }
      }
      for (const [x, y] of spots) {
        const isLeft = !inside.has(`${x - 1},${y}`);
        const isRight = !inside.has(`${x + 1},${y}`);
        set(x, y, isRight ? shade : isLeft ? light : fill);
      }
    }

    function sprite(rows, left, top) {
      rows.forEach((row, y) => [...row].forEach((c, x) => c !== "." && set(left + x, top + y, c)));
    }

    /** One path per color, with neighboring cells of a row joined together. */
    function paint(parent, colors) {
      const paths = {};
      const sorted = [...cells].map(([key, color]) => [...key.split(",").map(Number), color]);
      sorted.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      for (let i = 0; i < sorted.length; ) {
        const [x, y, color] = sorted[i];
        let length = 0;
        while (i < sorted.length && sorted[i][0] === x + length && sorted[i][1] === y && sorted[i][2] === color) {
          length++;
          i++;
        }
        paths[color] = `${paths[color] ?? ""}M${x} ${y}h${length}v1h-${length}z`;
      }
      for (const [color, d] of Object.entries(paths)) el(parent, "path", { d, fill: colors[color] });
    }

    return { limb, sprite, paint };
  }

  const smooth = (from, to, t) => {
    const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
    return x * x * (3 - 2 * x);
  };
  const mix = (a, b, amount) => a.map((value, i) => value + (b[i] - value) * amount);
  /** `length` away from a point; angle 0 is straight down, positive is forward. */
  const from = ([x, y], angle, length) => [x + length * Math.sin(angle), y + length * Math.cos(angle)];

  /** The elbow, always bending the way a real one does, and the hand within reach. */
  function bendArm(shoulder, target) {
    const [dx, dy] = [target[0] - shoulder[0], target[1] - shoulder[1]];
    const wanted = Math.hypot(dx, dy) || 1;
    const distance = Math.min(wanted, ARM - 0.1);
    const [ux, uy] = [dx / wanted, dy / wanted];
    const bend = Math.sqrt((ARM / 2) ** 2 - (distance / 2) ** 2);
    return {
      elbow: [shoulder[0] + (ux * distance) / 2 - uy * bend, shoulder[1] + (uy * distance) / 2 + ux * bend],
      hand: [shoulder[0] + ux * distance, shoulder[1] + uy * distance],
    };
  }

  /**
   * The free arm between two handholds: [moment, upper arm, elbow bend] in
   * degrees. The elbow drops behind, the folded forearm passes the chest, and
   * the arm unfolds up to the next handhold.
   */
  const RECOVERY = [
    [0, -155, 20], [0.2, -112, 70], [0.4, -38, 112], [0.6, 36, 112], [0.78, 100, 66], [0.9, 134, 28], [1, 147, 20],
  ];

  /** Where the free hand is, relative to its shoulder. */
  function recoveringHand(t) {
    const last = RECOVERY.length - 1;
    const i = Math.min(last - 1, RECOVERY.findLastIndex(([moment]) => moment <= t));
    const [start, end] = [RECOVERY[i], RECOVERY[i + 1]];
    const u = (t - start[0]) / (end[0] - start[0]);
    // A cubic curve through the poses, so the arm never changes speed abruptly.
    const value = (k) => {
      const slope = (j) => {
        const [a, b] = [RECOVERY[Math.max(0, j - 1)], RECOVERY[Math.min(last, j + 1)]];
        return ((b[k] - a[k]) / (b[0] - a[0])) * (end[0] - start[0]);
      };
      return (2 * u ** 3 - 3 * u ** 2 + 1) * start[k] + (u ** 3 - 2 * u ** 2 + u) * slope(i)
        + (3 * u ** 2 - 2 * u ** 3) * end[k] + (u ** 3 - u ** 2) * slope(i + 1);
    };
    const upper = (value(1) * Math.PI) / 180;
    const fore = upper + (value(2) * Math.PI) / 180;
    return from(from([0, 0], upper, ARM / 2), fore, ARM / 2);
  }

  /**
   * The monkey at moment `t` (0 to 1) of swinging under the handhold at `gripX`.
   * Around t = 0 and 1 both hands hold on; in between, the free one moves ahead.
   * Everything repeats smoothly from one handhold to the next.
   */
  function monkeyFrame(parent, { t, gripX, nearHandHolds }) {
    const grid = pixelGrid();
    const wave = (lag = 0) => Math.cos(2 * Math.PI * (t - lag));

    // The chest dips and speeds up under the handhold, like a pendulum.
    const chest = [
      gripX + REACH * (t - 0.5 - (0.42 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI)),
      GRIP_Y + 23.5 - 3 * wave(),
    ];
    // It also turns: the shoulder of the reaching arm comes forward.
    const turn = 2 * Math.cos(Math.PI * t);
    const gripShoulder = [chest[0] + turn, chest[1]];
    const freeShoulder = [chest[0] - turn, chest[1]];

    const gripArm = bendArm(gripShoulder, [gripX, GRIP_Y]);
    const [rx, ry] = recoveringHand(t);
    let target = [freeShoulder[0] + rx, freeShoulder[1] + ry];
    target = mix(target, [gripX - REACH, GRIP_Y], 1 - smooth(0.07, 0.26, t));
    target = mix(target, [gripX + REACH, GRIP_Y], smooth(0.64, 0.88, t));
    const freeArm = bendArm(freeShoulder, target);
    const freeHolds = t < 0.07 || t > 0.88;

    // The hips follow the chest late, the feet later still, the tail last.
    const lean = 0.34 * wave(0.07);
    const hip = from(chest, lean, 10);

    const drawArm = (shoulder, { elbow, hand }, holds, isNear) => {
      const fur = isNear ? {} : { fill: "d", light: "b" };
      grid.limb([shoulder, elbow, hand], 1.5, fur);
      const along = Math.atan2(hand[0] - elbow[0], hand[1] - elbow[1]);
      const skin = { fill: "e", light: "f", shade: "g" };
      if (holds) grid.limb([[hand[0] - 1, hand[1]], [hand[0] + 1, hand[1]]], 1.5, skin);
      else grid.limb([hand, from(hand, along + 0.25, 2)], 1.2, skin);
    };
    const stride = 0.22 * Math.cos(Math.PI * t) * (nearHandHolds ? 1 : -1);
    const drawLeg = (side, fur) => {
      const thigh = 0.62 + 0.42 * wave(0.12) + side * stride;
      const shin = thigh - 1.15 + 0.3 * wave(0.2);
      const knee = from(hip, thigh, 6);
      const foot = from(knee, shin, 5);
      grid.limb([hip, knee, foot], 1.6, fur);
      grid.limb([foot, from(foot, shin + 1.35, 2.5)], 1.2, { fill: "e", light: "f", shade: "g" });
    };

    const tail = [hip];
    [-1.1, -1.4, -1.9, -2.6, -3.1, -2.7, -1.9, -1.1].forEach((angle, i) => {
      tail.push(from(tail[i], angle + (0.12 + i * 0.03) * wave(0.15 + i * 0.05), i < 6 ? 4 : 3));
    });
    grid.limb(tail, 0.9);

    const arms = [
      [gripShoulder, gripArm, true, nearHandHolds],
      [freeShoulder, freeArm, freeHolds, !nearHandHolds],
    ].sort((a, b) => a[3] - b[3]);
    drawArm(...arms[0]);
    drawLeg(-1, { fill: "d", light: "b" });
    grid.limb([chest, hip], 3.6);
    drawLeg(1);
    drawArm(...arms[1]);
    const nod = from(chest, 0.5 * lean + Math.PI, 18);
    grid.sprite(MONKEY_HEAD, Math.round(nod[0]) - 8, Math.round(nod[1]));
    grid.paint(parent, MONKEY_COLORS);
  }

  let swingFrames; // drawn once, then copied on every redraw

  function drawSwingFrames() {
    return Array.from({ length: 2 * FRAMES }, (_, i) => {
      const frame = document.createElementNS(NS, "g");
      const isSecond = i >= FRAMES;
      monkeyFrame(frame, { t: (i % FRAMES) / FRAMES, gripX: isSecond ? REACH : 0, nearHandHolds: !isSecond });
      return frame;
    });
  }

  function drawMonkey(svg, width) {
    const scene = el(svg, "g", { transform: `scale(${CELL})`, "shape-rendering": "crispEdges" });
    const cells = Math.ceil(width / CELL);

    if (!svg.classList.contains("animated")) {
      monkeyFrame(scene, { t: 0, gripX: Math.round((cells + REACH) / 2), nearHandHolds: true });
      return;
    }
    // Two handholds make a cycle, after which the monkey is moved along by as much.
    const cycles = Math.ceil((cells + 45) / (2 * REACH)); // 45: until the tail is out of sight
    const seconds = 2 * HANDHOLD_SECONDS;
    // Keeps frame changes off the exact moments the screen refreshes; there,
    // rounding could show no frame, or two, for an instant.
    const nudge = 0.0008;
    const monkey = el(scene, "g", {
      class: "travel",
      style: `--travel:${cycles * 2 * REACH}px;animation-duration:${cycles * seconds}s;animation-delay:${-nudge}s;animation-timing-function:steps(${cycles})`,
    });
    swingFrames ??= drawSwingFrames();
    swingFrames.forEach((drawing, i) => {
      const delay = (i / (2 * FRAMES) - 1) * seconds - nudge;
      const frame = el(monkey, "g", {
        class: "frame", style: `animation-duration:${seconds}s;animation-delay:${delay.toFixed(4)}s`,
      });
      frame.append(...drawing.cloneNode(true).childNodes);
    });
  }

  // ---- public API ---------------------------------------------------------

  /** Returns an <svg> that is `width` CSS pixels wide. */
  function render({ style, size = "medium", animated = false, width }) {
    const { height, draw } = STYLES[style] ?? STYLES.bulbs;
    const scale = SIZES[size] ?? 1;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", width);
    svg.setAttribute("height", height * scale);
    svg.setAttribute("viewBox", `0 0 ${width / scale} ${height}`);
    svg.setAttribute("aria-hidden", "true");
    if (animated) svg.setAttribute("class", "animated");
    draw(svg, width / scale);
    return svg;
  }

  return { GROUPS, STYLES, SIZES, CSS, render };
})();
