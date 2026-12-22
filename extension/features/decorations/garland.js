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
  };

  const CSS = `
    svg { display: block; }
    .off { opacity: 0; }
    .animated .on { animation: garland-on 2.4s ease-in-out infinite; }
    .animated .off { animation: garland-off 2.4s ease-in-out infinite; }
    .animated .sway { animation: garland-sway 4s ease-in-out infinite; }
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
