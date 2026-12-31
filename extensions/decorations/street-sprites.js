// Pixel art for the street along the bottom of the page. Every sprite is built
// on a grid of square cells, outlined, and kept as a small canvas. Position
// (0, 0) is the middle of the sprite at ground level; up is negative.
globalThis.StreetSprites = (() => {
  const INK = "#272526";

  /** `length` is rump to chest, `radius` half the body's height, `leg` the legs. */
  const DOGS = {
    shiba: {
      length: 9, radius: 3.2, leg: 5, tail: "curl", front: 9,
      colors: { a: "#e8873a", d: "#b85c1e", w: "#fff0d8", c: "#d8323c" },
      head: [
        ".a...a...",
        ".aa.aa...",
        ".aaaaaa..",
        ".aaaaKaa.",
        ".aaaaawKK",
        ".aawwwww.",
        "..awwww..",
      ],
    },
    pug: {
      length: 7, radius: 3.4, leg: 3, tail: "curl", front: 8,
      colors: { a: "#e3bd86", d: "#b98d56", w: "#f3dab0", k: "#4a3b38", c: "#2f8fd0" },
      head: [
        "..aaaaa..",
        ".kkaaaaa.",
        ".kkaaKaKk",
        ".kkaakkkk",
        "..aaakkkk",
        "..aaaakk.",
      ],
    },
    dalmatian: {
      length: 10, radius: 3, leg: 6, tail: "straight", front: 9, spots: true,
      colors: { a: "#f7f5ef", d: "#c9c6bf", w: "#ffffff", k: "#3b3839", c: "#e0a21c" },
      head: [
        "..aaaaa...",
        ".kkaaaaa..",
        ".kkaaKaaa.",
        ".kkaaaaaKK",
        ".kkaaaaaa.",
        "...aaaa...",
      ],
    },
    dachshund: {
      length: 13, radius: 2.5, leg: 2, tail: "straight", front: 10,
      colors: { a: "#8a4b2a", d: "#5d2e18", w: "#d08a4a", c: "#4cae5c" },
      head: [
        "..aaaa....",
        ".ddaaaa...",
        ".ddaaKaaa.",
        ".ddaaaaaKK",
        ".dd.awwww.",
        "..aaaa....",
      ],
    },
  };

  const CAT_HEAD = [
    ".a...a.",
    ".aa.aa.",
    ".aaaaaa",
    ".aaeaae",
    ".aaaawp",
    "..aaww.",
  ];
  const cat = (colors) => ({
    length: 7, radius: 2.3, leg: 4, tail: "cat", front: 7, head: CAT_HEAD,
    colors: { e: "#9be04a", p: "#f08a94", ...colors },
  });
  const CATS = {
    ginger: cat({ a: "#f0a04a", d: "#c46f22", w: "#fff0d8" }),
    gray: cat({ a: "#8f9aa6", d: "#5f6974", w: "#e6ebef" }),
    black: cat({ a: "#4c4954", d: "#302e36", w: "#6a6674", e: "#ffd92e" }),
  };

  /** `roof` is how high a cat sits on it, `roofX` where. */
  const CARS = {
    hatchback: { length: 36, roof: 14, roofX: -1 },
    taxi: { length: 36, roof: 14, roofX: -7 },
    van: { length: 40, roof: 18, roofX: -4 },
    pickup: { length: 42, roof: 14, roofX: 5 },
  };
  /**
   * What the cars look like. Every theme has four `paints` (body, light, dark).
   * `sign` sits on the taxi, `panel` on the van's side, `cargo` in the pickup;
   * `roofs` tells how high a cat sits if a car carries something on its roof.
   */
  const CAR_THEMES = {
    everyday: {
      label: "Everyday",
      paints: [
        { b: "#e2483d", l: "#ff8272", d: "#a32a26" },
        { b: "#3f86d6", l: "#7db8f5", d: "#275a9c" },
        { b: "#45a86b", l: "#82d69d", d: "#2a7147" },
        { b: "#8d62c4", l: "#bb97e8", d: "#5f3d8d" },
      ],
      panel: [
        "wwwwwwwwwwwwwwwwww",
        "wccpccwwwwwwwwwwww",
        "wccpccwwsssssssssw",
        "wccccccwwwwwwwwwww",
        "wccccwwwwsssssswww",
      ],
      cargo: [
        "......ccpcc.......",
        "......ccpcc.......",
        ".ccpccccccc.sssss.",
        ".ccpccccpcc.sGGGs.",
        ".cccccccpcc.sssss.",
      ],
    },
    christmas: {
      label: "Christmas",
      paints: [
        { b: "#d8323c", l: "#ff7a72", d: "#98202c" },
        { b: "#2f8d57", l: "#6cc48c", d: "#1f6a40" },
        { b: "#3f86d6", l: "#7db8f5", d: "#275a9c" },
        { b: "#efe6d6", l: "#ffffff", d: "#bfb29c" },
      ],
      sign: ["...rrr..", "..rrrrw.", ".rrrrr..", ".wwwwww."],
      panel: [
        "rrrrrrrryyrrrrrrrr",
        "rrrrrrrryyrrrrrrrr",
        "yyyyyyyyyyyyyyyyyy",
        "rrrrrrrryyrrrrrrrr",
        "rrrrrrrryyrrrrrrrr",
      ],
    },
    summer: {
      label: "Summer",
      paints: [
        { b: "#3fc1b8", l: "#8fe6dd", d: "#238880" },
        { b: "#ff8a6b", l: "#ffbda6", d: "#cf5b3f" },
        { b: "#f58fb5", l: "#ffc4da", d: "#c75f88" },
        { b: "#6cb8f0", l: "#aadbff", d: "#3f86bd" },
      ],
      roofs: { hatchback: 16 },
      sign: ["..ccc...", "..ccc...", "..rrr...", "ccccccc."],
      panel: [ // the ice cream counter
        "rrwwrrwwrrwwrrwwrr",
        "rrwwrrwwrrwwrrwwrr",
        "GGGGGGGGGGGGGGGGGG",
        "GGuGGGwGGGuGGGyGGG",
        "GGcGGGcGGGcGGGcGGG",
      ],
      cargo: [
        "..rww.............",
        ".rrwwii..hrrrrrrrh",
        ".rrwwii..hrKrrKrrh",
        ".yyiirr...hrrKrrh.",
        "..yirr.....hhhhh..",
      ],
    },
  };
  const TAXI_PAINT = { b: "#ffc527", l: "#ffe27a", d: "#c98d0c" };
  const CAR_COLORS = {
    g: "#bfe6f5", G: "#8fc6de", s: "#cfd5db", K: INK, t: "#3a383b", R: "#a3262a", F: "#ff5a4a",
    y: "#fff0a0", o: "#ffa02e", w: "#ffffff", n: "#e3bd86", k: "#4a3b38", f: "#2f8d57", h: "#1f6a40", r: "#f0283c",
    c: "#dcab6a", p: "#a8743a", u: "#ff9cc4", i: "#46b9e0",
  };

  const ICONS = {
    heart: ["#e8344a", "XX.XX", "XXXXX", "XXXXX", ".XXX.", "..X.."],
    bang: ["#e8542a", "..X..", "..X..", "..X..", ".....", "..X.."],
    question: ["#3f86d6", ".XXX.", "...X.", "..X..", ".....", "..X.."],
    sleep: ["#6b78b8", "XXXX.", "..X..", ".X...", "XXXX.", "....."],
    angry: ["#d0302a", "X.X.X", ".XXX.", "XX.XX", ".XXX.", "X.X.X"],
    note: ["#45a86b", "..XXX", "..X.X", "..X.X", "XXX.X", "XX.XX"],
    star: ["#eba010", "..X..", "XXXXX", ".XXX.", ".XXX.", "XX.XX"],
    crown: ["#eba010", "X.X.X", "X.X.X", "XXXXX", "XXXXX", "....."],
    sweat: ["#3f9fdc", "..X..", "..X..", ".XXX.", ".XXX.", "..X.."],
    honk: ["#e8542a", "X.X.X", "X.X.X", "X.X.X", ".....", "X.X.X"],
    three: ["#272526", ".XXX.", "...X.", ".XXX.", "...X.", ".XXX."],
    two: ["#272526", ".XXX.", "...X.", ".XXX.", ".X...", ".XXX."],
    one: ["#272526", "..X..", ".XX..", "..X..", "..X..", ".XXX."],
  };

  // ---- drawing on the grid --------------------------------------------------

  function grid() {
    const cells = new Map(); // "x,y" -> color key
    const set = (x, y, color) => cells.set(`${Math.round(x)},${Math.round(y)}`, color);

    function rows(lines, left, top) {
      lines.forEach((line, y) => [...line].forEach((c, x) => c !== "." && set(left + x, top + y, c)));
    }

    function rect(left, top, width, height, color) {
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) set(left + x, top + y, color);
    }

    /** A line with round ends; `belly` recolors its lowest cells. */
    function limb([x0, y0], [x1, y1], radius, color, belly) {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1;
      const lowest = new Map();
      for (let s = 0; s <= steps; s++) {
        const cx = x0 + ((x1 - x0) * s) / steps;
        const cy = y0 + ((y1 - y0) * s) / steps;
        for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
          for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
            if (Math.hypot(x - cx, y - cy) > radius) continue;
            set(x, y, color);
            lowest.set(x, Math.max(lowest.get(x) ?? y, y));
          }
        }
      }
      if (belly) for (const [x, y] of lowest) set(x, y, belly);
    }

    function path(points, radius, color) {
      for (let i = 1; i < points.length; i++) limb(points[i - 1], points[i], radius, color);
    }

    function outline() {
      for (const key of [...cells.keys()]) {
        const [x, y] = key.split(",").map(Number);
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          if (ny < 0 && !cells.has(`${nx},${ny}`)) set(nx, ny, "K");
        }
      }
    }

    /** { image, left, top }: where to draw it, relative to the sprite's origin. */
    function bake(colors, flip) {
      const spots = [...cells].map(([key, color]) => {
        const [x, y] = key.split(",").map(Number);
        return [flip ? -x : x, y, color];
      });
      const left = Math.min(...spots.map(([x]) => x));
      const top = Math.min(...spots.map(([, y]) => y));
      const image = document.createElement("canvas");
      image.width = Math.max(...spots.map(([x]) => x)) - left + 1;
      image.height = Math.max(...spots.map(([, y]) => y)) - top + 1;
      const context = image.getContext("2d");
      for (const [x, y, color] of spots) {
        context.fillStyle = colors[color] ?? INK;
        context.fillRect(x - left, y - top, 1, 1);
      }
      return { image, left, top };
    }

    return { set, rows, rect, limb, path, outline, bake };
  }

  // ---- animals ----------------------------------------------------------------

  const FRAMES = 8; // in every looping pose

  function drawAnimal(g, { length, radius, leg, tail, head, front, spots, colors }, pose, frame) {
    const phase = (frame / FRAMES) * 2 * Math.PI;
    const wave = Math.sin(phase);
    const half = length / 2;
    const isCat = tail === "cat";
    const standing = -leg - radius;
    let rump = [-half, standing];
    let chest = [half, standing];
    let headAt = [0, 0]; // moved from its usual place above the chest
    let feet = null; // [near hind, near front, far hind, far front], relative to the hips
    let blink = false;

    if (pose === "walk" || pose === "run") {
      const gallop = pose === "run";
      const reach = gallop ? Math.min(5, leg + 1.5) : Math.min(2.4, leg * 0.6);
      const offsets = gallop ? [0, Math.PI, 0.7, Math.PI + 0.7] : [0, Math.PI, Math.PI, 0];
      feet = offsets.map((offset) => [
        Math.sin(phase + offset) * reach,
        -Math.max(0, Math.cos(phase + offset)) * (gallop ? 2 : 1.4),
      ]);
      if (gallop) {
        rump[1] += wave;
        chest[1] -= wave;
        headAt = [1, 1];
      } else headAt = [0, wave > 0 ? 0 : 1];
    } else if (pose === "sit" || pose === "groom") {
      rump = [-half + 2, -radius - 0.5];
      chest = [half - 2, standing - 2];
      headAt = pose === "groom" ? [-1, 3 + Math.round(wave)] : [-1, 0];
      blink = pose === "groom";
    } else if (pose === "nap") {
      const breath = wave > 0 ? 0.6 : 0;
      rump = [-half, -radius - breath];
      chest = [half, -radius];
      headAt = [1, 3];
      blink = true;
    } else if (pose === "sniff") headAt = [2, leg + (wave > 0 ? 0 : 1)];
    else if (pose === "bow") {
      chest = [half, -radius];
      headAt = [1, 1];
    } else if (pose === "bark") headAt = [frame % 4 < 2 ? 1 : 0, frame % 4 < 2 ? -1 : 0];
    else if (pose === "arch") headAt = [0, 1];

    // tail
    const root = [rump[0] - radius + 0.8, rump[1] - radius * 0.4];
    const wag = Math.sin(phase * 2);
    if (pose === "arch") g.path([root, [root[0] - 1, root[1] - 5], [root[0] - 1 + wag, root[1] - 9]], 1, "a");
    else if (pose === "nap") g.path([root, [root[0] - 2, -1], [root[0] + 3, -1]], 0.8, "d");
    else if (isCat) {
      const tip = pose === "run" ? [root[0] - 7, root[1] - 1 + wave] : [root[0] - 3 + wave, root[1] - 7];
      g.path([root, [root[0] - 3, root[1] - (pose === "run" ? 1 : 2)], tip], 0.7, "a");
    } else if (tail === "curl") {
      g.path([root, [root[0] - 1, root[1] - 2], [root[0] + 1 + wag * 0.6, root[1] - 3]], 0.9, "a");
    } else g.path([root, [root[0] - 3, root[1] - 3 + wag * 1.5]], 0.6, "a");

    // legs on the far side, body, legs on the near side
    const hips = [[rump[0], rump[1] + radius - 1], [chest[0], chest[1] + radius - 1]];
    const drawLeg = ([x, y], [dx, dy], color) => g.limb([x, y], [x + dx, -1 + dy], 0.8, color);
    const lying = pose === "nap";
    const sitting = pose === "sit" || pose === "groom";
    feet ??= [[0, 0], [0, 0], [2, 0], [-2, 0]];
    if (!lying && !sitting) {
      drawLeg([hips[0][0] + 1, hips[0][1]], feet[2], "d");
      drawLeg([hips[1][0] - 1, hips[1][1]], feet[3], "d");
    }
    if (pose === "arch") {
      g.limb(rump, [0, standing - 3], radius, "a");
      g.limb([0, standing - 3], chest, radius, "a");
    } else g.limb(rump, chest, radius, "a", "w");
    if (spots) {
      for (const [x, y] of [[-0.8, -1], [-0.2, 1], [0.3, -1], [0.8, 0]]) {
        g.rect(Math.round(x * half), Math.round((rump[1] + chest[1]) / 2 + y), 2, 1, "k");
      }
    }
    if (sitting) {
      g.limb(rump, rump, radius + 0.3, "a");
      g.limb([rump[0], -1], [rump[0] + 4, -1], 0.8, "a");
      g.limb([chest[0] + 1, chest[1] + 1], [chest[0] + 1, -1], 0.9, "a");
    } else if (lying || pose === "bow") {
      g.limb([chest[0], -1], [chest[0] + 5, -1], 0.8, "a");
      if (!lying) drawLeg(hips[0], feet[0], "a");
    } else {
      drawLeg(hips[0], feet[0], "a");
      drawLeg(hips[1], feet[1], "a");
    }

    // head, with a collar on dogs
    const headLeft = Math.round(chest[0] + headAt[0] - 1);
    const headTop = Math.min(Math.round(chest[1] - radius + headAt[1] - 4), -head.length);
    if (!isCat && !lying) {
      g.limb([chest[0], chest[1]], [headLeft + 3, headTop + head.length], 1.6, "a");
      g.rect(headLeft + 2, headTop + head.length, 4, 1, "c");
    }
    g.rows(blink ? head.map((line) => line.replace(/K(?=a)/g, "d").replaceAll("e", "d")) : head, headLeft, headTop);
    const barking = (pose === "bark" && frame % 4 < 2) || (pose === "arch" && wave > 0);
    if (barking) g.rect(headLeft + front - 3, headTop + head.length - 1, 2, 1, "m");
    if (pose === "run" && !isCat) g.rect(headLeft + front - 3, headTop + head.length - 1, 1, 2, "m");
    colors.m = "#f0596b";
  }

  // ---- cars -------------------------------------------------------------------

  function drawCar(g, model, themeName, { turn, braking, blinking }) {
    const theme = CAR_THEMES[themeName];
    const { length } = CARS[model];
    const left = -length / 2;
    const right = left + length - 1;
    const driver = (x, y) => g.rows([".nnn.", "knnnn", "knKnk", "knnkk"], x, y); // a pug
    if (model === "van") {
      g.rect(left + 1, -18, length - 7, 1, "l");
      g.rect(left, -17, length - 5, 5, "b");
      g.rect(left, -12, length, 8, "b");
      g.rows(["g", "gg", "ggg", "gggg", "ggggg"], right - 5, -17);
      g.rect(right - 14, -16, 9, 5, "g");
      driver(right - 12, -15);
      g.rows(theme.panel, left + 3, -16);
      if (themeName === "summer") g.rows([".uuu.", "uuuuu", "uuwuu", ".ccc.", "..c.."], left + 2, -23); // ice cream
    } else if (model === "pickup") {
      const cab = right - 22;
      g.rect(cab, -14, 12, 1, "l");
      g.rect(cab, -13, 13, 5, "b");
      g.rect(cab + 2, -13, 10, 4, "g");
      driver(cab + 5, -13);
      g.rect(left, -9, length, 6, "b");
      g.rect(left, -9, 19, 1, "l");
      g.rect(right - 9, -9, 9, 1, "l");
      if (theme.cargo) g.rows(theme.cargo, left + 1, -9 - theme.cargo.length);
      else { // the Christmas tree it brings home, lying in the back
        for (let i = 0; i < 17; i++) {
          const tall = 1 + Math.ceil(((17 - i) % 6) / 1.6 + (17 - i) / 7);
          g.rect(left + 1 + i, -9 - tall, 1, tall, i % 3 ? "f" : "h");
        }
        for (const [x, y, c] of [[3, -12, "r"], [6, -11, "y"], [9, -11, "o"], [13, -10, "r"]]) g.set(left + x, y, c);
      }
    } else {
      g.rect(left + 9, -14, 14, 1, "l");
      for (let i = 0; i < 4; i++) {
        g.rect(left + 8 - i, -13 + i, 16 + i * 2, 1, "b");
        g.rect(left + 9 - i, -13 + i, 14 + i * 2, 1, "g");
      }
      g.rect(left + 15, -13, 1, 4, "b");
      driver(left + 17, -13);
      g.rect(left + 1, -9, length - 2, 1, "l");
      g.rect(left, -8, length, 5, "b");
      if (model === "taxi") {
        g.rect(left + 13, -17, 6, 3, "w");
        g.rect(left + 14, -16, 4, 1, "K");
        for (let x = 2; x < length - 2; x++) if (x % 4 < 2) g.set(left + x, -6, "K");
        if (theme.sign) g.rows(theme.sign, left + 12, -17 - theme.sign.length);
      } else if (themeName === "christmas") { // a reindeer: antlers, and the nose below
        for (const x of [17, 21]) g.rows(["c.c", "ccc", ".c.", ".c."], left + x, -18);
      } else if (themeName === "summer") { // a surfboard on the rack
        for (const x of [10, 21]) g.set(left + x, -15, "K");
        g.rows([".wwwwwryrwwwwwwww."], left + 6, -16);
      }
    }
    g.rect(left, -4, length, 1, "d");
    g.rect(left - 1, -4, 3, 1, "s");
    g.rect(right - 1, -4, 3, 1, "s");
    g.rect(left, -7, 2, 2, blinking ? "o" : braking ? "F" : "R");
    g.rect(right - 1, -7, 2, 2, blinking ? "o" : "y");
    if (model === "hatchback" && themeName === "christmas") g.rect(right - 1, -8, 3, 3, "r");
    for (const x of [left + 7, right - 7]) {
      g.limb([x, -4], [x, -4], 3.7, "K");
      g.limb([x, -4], [x, -4], 2.3, "t");
      g.set(x, -4, "s");
      const [dx, dy] = [[1, 0], [1, 1], [0, 1], [-1, 1]][turn];
      g.set(x + dx, -4 + dy, "s");
      g.set(x - dx, -4 - dy, "s");
    }
  }

  // ---- public API ---------------------------------------------------------------

  const cache = new Map();
  function cached(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  }

  const animal = (kind, breed, pose, frame, flip) =>
    cached([kind, breed, pose, frame, flip].join(), () => {
      const looks = (kind === "cat" ? CATS : DOGS)[breed];
      const g = grid();
      drawAnimal(g, looks, pose, frame);
      g.outline();
      return g.bake(looks.colors, flip);
    });

  const car = (theme, model, paint, state, flip) =>
    cached(["car", theme, model, paint, state.turn, state.braking, state.blinking, flip].join(), () => {
      const g = grid();
      drawCar(g, model, theme, state);
      g.outline();
      return g.bake({ ...CAR_COLORS, ...(model === "taxi" ? TAXI_PAINT : CAR_THEMES[theme].paints[paint]) }, flip);
    });

  /** A speech bubble whose tip is at the origin. */
  const bubble = (icon) =>
    cached(`bubble,${icon}`, () => {
      const [color, ...lines] = ICONS[icon];
      const g = grid();
      g.rect(-4, -10, 9, 7, "w");
      g.set(0, -3, "w");
      g.set(0, -2, "w");
      g.rows(lines, -2, -9);
      g.outline();
      return g.bake({ w: "#ffffff", X: color }, false);
    });

  const ball = (frame) =>
    cached(`ball,${frame}`, () => {
      const g = grid();
      g.limb([0, -3], [0, -3], 2.3, "r");
      const [dx, dy] = [[1, 0], [1, 1], [0, 1], [-1, 1]][frame];
      for (const i of [-1, 0, 1]) g.set(dx * i, -3 + dy * i, "w");
      g.outline();
      return g.bake({ r: "#f0283c", w: "#fff3dc" }, false);
    });

  const flag = () =>
    cached("flag", () => {
      const g = grid();
      g.rect(0, -20, 1, 20, "s");
      for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) g.set(1 + x, -20 + y, ((x >> 1) + (y >> 1)) % 2 ? "K" : "w");
      g.outline();
      return g.bake({ s: "#cfd5db", w: "#ffffff" }, false);
    });

  return { DOGS, CATS, CARS, CAR_THEMES, FRAMES, animal, car, bubble, ball, flag };
})();
