// The street along the bottom of the page: dogs, cats and cars that notice each
// other. Three layers, from the bottom up:
//
//  1. Physics: a fixed time step moves everybody towards the speed they want.
//     Cars use the Intelligent Driver Model, so they queue, brake and pull away
//     like real traffic, and stop for an animal on the road.
//  2. Scenes: every activity is a generator that runs one step at a time and
//     directs one animal (a nap) or two (a game of tag).
//  3. Choices: an animal without a scene weighs what it could do by its
//     temperament, its energy, what is nearby and what it remembers. It
//     remembers whom it likes (`bonds`) and whom it had better avoid (`fears`),
//     so the same two meet differently every time.
//
// Distances are in cells (one pixel of the pixel art), times in seconds.
globalThis.Street = (() => {
  const { DOGS, CATS, CARS, CAR_THEMES, FRAMES } = StreetSprites;

  const STEP = 1 / 30;
  const HEIGHT = 50;
  const CELL = 15 / 7; // the size of the garland monkey's pixels
  const EDGE = 14; // animals stay this far inside the page
  const ROOF_JUMP = 14; // how near a cat must be to its spot on a roof to jump up

  // Depth: 0 is the front of the pavement; higher is further away.
  const CURB = 2;
  const NEAR_LANE = 4;
  const FAR_LANE = 8;

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const approach = (value, target, step) => value + clamp(target - value, -step, step);

  function createWorld({ width, dogs, cats, cars, carTheme, random = Math.random }) {
    const themeName = carTheme in CAR_THEMES ? carTheme : "christmas";
    const theme = CAR_THEMES[themeName];
    const world = { width, now: 0, animals: [], cars: [], particles: [], ball: null, flag: null };
    const scenes = new Set();
    let nextCar = 1;
    let nextBall = 12;
    let nextId = 1;

    const between = (low, high) => low + random() * (high - low);
    const chance = (probability) => random() < probability;
    const pick = (list) => list[Math.floor(random() * list.length)];
    function weighted(options) {
      let left = random() * options.reduce((sum, [weight]) => sum + weight, 0);
      return (options.find(([weight]) => (left -= weight) < 0) ?? options[0])[1];
    }

    // ---- animals ------------------------------------------------------------

    /** The emptiest of a few random places. */
    function freePlace() {
      const places = Array.from({ length: 8 }, () => between(EDGE, Math.max(EDGE + 1, world.width - EDGE)));
      const room = (x) => Math.min(...world.animals.map((a) => Math.abs(a.x - x)));
      return places.sort((one, other) => room(other) - room(one))[0];
    }

    function addAnimal(kind, breed) {
      world.animals.push({
        id: nextId++, kind, breed,
        x: freePlace(), z: 0, h: 0, // h: height above the ground
        speed: 0, wanted: 0, wantedZ: 0, dir: chance(0.5) ? 1 : -1,
        pose: "stand", stride: 0, leaping: false, perch: null,
        playful: between(0.4, 1), social: between(0.3, 1), brave: between(0.2, 0.9),
        agility: between(0.9, 1.1), energy: between(0.5, 1),
        bonds: new Map(), fears: new Map(), tiredOf: new Map(),
        scene: null, emote: null, emoteUntil: 0, spookedUntil: 0,
      });
    }

    function populate() {
      const wantedCount = (perCells, most) => clamp(Math.round(world.width / perCells), 1, most);
      const counts = { dog: dogs ? wantedCount(260, 4) : 0, cat: cats ? wantedCount(480, 3) : 0 };
      for (const [kind, breeds] of [["dog", DOGS], ["cat", CATS]]) {
        const present = world.animals.filter((a) => a.kind === kind);
        const free = Object.keys(breeds).filter((breed) => !present.some((a) => a.breed === breed));
        for (let i = present.length; i < counts[kind]; i++) {
          addAnimal(kind, free.splice(Math.floor(random() * free.length), 1)[0]);
        }
      }
    }

    const bond = (a, b) => a.bonds.get(b.id) ?? 0;
    const fear = (a, b) => a.fears.get(b.id) ?? 0;
    function likeMore(a, b, amount) {
      for (const [one, other] of [[a, b], [b, a]]) one.bonds.set(other.id, clamp(bond(one, other) + amount, -1, 1));
    }
    const fearMore = (a, b, amount) => a.fears.set(b.id, clamp(fear(a, b) + amount, 0, 1));

    const topSpeed = (a) => (a.kind === "cat" ? 92 : 84) * a.agility * (0.7 + 0.3 * a.energy);
    const walkSpeed = (a) => 17 * a.agility;
    const distance = (a, b) => Math.abs(a.x - b.x);
    const sideOf = (a, b) => (a.x < b.x ? -1 : 1); // where a is, seen from b
    const isInside = (x) => clamp(x, EDGE, Math.max(EDGE, world.width - EDGE));

    function emote(a, icon, seconds = 1.2) {
      a.emote = icon;
      a.emoteUntil = world.now + seconds;
    }
    function stop(a, pose = "stand") {
      a.wanted = 0;
      a.pose = pose;
    }
    function face(a, b) {
      a.wanted = a.speed = 0;
      a.dir = a.x <= b.x ? 1 : -1;
    }
    function head(a, x, speed) {
      const left = x - a.x;
      a.wanted = Math.sign(left) * Math.min(speed, 6 + Math.abs(left) * 4);
    }

    // ---- scenes -------------------------------------------------------------

    /** `idle` scenes may be dropped as soon as something better comes along. */
    function play(members, script, idle = false) {
      for (const a of members) endScene(a);
      const scene = { members, script, idle };
      for (const a of members) a.scene = scene;
      scenes.add(scene);
    }

    function endScene(a) {
      const { scene } = a;
      if (!scene) return;
      scenes.delete(scene);
      for (const member of scene.members) {
        member.scene = null;
        member.wantedZ = 0;
        member.leaping = false;
        if (!member.perch) member.h = 0;
        stop(member);
      }
      scene.script.return(); // runs its `finally`
    }

    function* wait(seconds) {
      for (const end = world.now + seconds; world.now < end; ) yield;
    }

    function* goTo(a, x, speed, limit = 20) {
      const goal = isInside(x);
      for (const end = world.now + limit; Math.abs(goal - a.x) > 2 && world.now < end; ) {
        head(a, goal, speed);
        yield;
      }
      stop(a);
    }

    /** Runs scripts side by side until all are done. */
    function* together(...scripts) {
      for (let active = scripts; ; ) {
        active = active.filter((script) => !script.next().done);
        if (!active.length) return;
        yield;
      }
    }

    /** A jump along an arc, to a place and a height. */
    function* leap(a, x, { height = 0, z = 0, peak = 10, seconds = 0.45 } = {}) {
      const start = { x: a.x, h: a.h, z: a.z };
      const goal = isInside(x);
      if (goal !== a.x) a.dir = Math.sign(goal - a.x);
      a.perch = null;
      a.leaping = true;
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + STEP / seconds);
        a.x = start.x + (goal - start.x) * t;
        a.z = start.z + (z - start.z) * t;
        a.h = start.h + (height - start.h) * t + 4 * peak * t * (1 - t);
        yield;
      }
      a.leaping = false;
      a.speed = 0;
    }

    function* bark(a, times = 2) {
      stop(a, "bark");
      for (let i = 0; i < times; i++) {
        emote(a, "bang", 0.35);
        yield* wait(0.5);
      }
      stop(a);
    }

    // ---- on one's own -------------------------------------------------------

    function* stroll(a) {
      const far = between(50, 200) * (chance(0.7) ? a.dir : -a.dir);
      const goal = isInside(a.x + far) === a.x + far ? a.x + far : a.x - far;
      yield* goTo(a, goal, walkSpeed(a) * between(0.8, 1.6));
    }
    function* sniffAround(a) {
      for (let i = 0; i < 3; i++) {
        stop(a, "sniff");
        yield* wait(between(0.6, 1.4));
        yield* goTo(a, a.x + a.dir * between(5, 12), walkSpeed(a) * 0.7);
      }
    }
    function* rest(a, pose = a.kind === "cat" && chance(0.6) ? "groom" : "sit") {
      stop(a, pose);
      yield* wait(between(2, 5));
    }
    function* nap(a) {
      stop(a, "nap");
      const enough = between(0.8, 1);
      for (const end = world.now + 25; a.energy < enough && world.now < end; ) {
        emote(a, "sleep", 1.4);
        yield* wait(2.6);
      }
    }

    function* sunbatheOn(a, car) {
      if (yield* climb(a, car)) {
        stop(a, a.energy < 0.6 ? "nap" : "groom");
        while (a.perch && car.state === "parked") yield;
      }
      yield* climbDown(a);
    }
    function* climb(a, car) {
      const spot = car.x + car.roofX;
      yield* goTo(a, spot + (a.x < spot ? -1 : 1) * (ROOF_JUMP - 4), topSpeed(a) * 0.8);
      if (Math.abs(spot - a.x) > ROOF_JUMP) return false; // did not get there
      if (car.state !== "parked" || world.animals.some((other) => other.perch === car)) return false;
      yield* leap(a, spot, { height: car.roof, z: car.z, peak: 7 });
      a.perch = car;
      return true;
    }
    function* climbDown(a) {
      if (!a.perch) return;
      emote(a, "bang", 0.6);
      yield* leap(a, a.x + a.dir * 24, { peak: 5 });
    }

    // ---- two dogs, two cats, or one of each ---------------------------------

    /** Sniff, walk round each other, and then: a game, a quarrel, or neither. */
    function* meet(a, b) {
      const gap = 21;
      emote(a, "bang", 0.8);
      stop(b);
      for (const end = world.now + 9; distance(a, b) > gap; ) {
        if (world.now > end) return;
        head(a, b.x, walkSpeed(a) * 2);
        b.dir = -sideOf(b, a);
        yield;
      }
      for (let round = 0; round < 2; round++) {
        face(a, b);
        face(b, a);
        stop(a, "sniff");
        stop(b, "sniff");
        yield* wait(between(0.9, 1.5));
        if (round) break;
        const [ax, bx] = [a.x, b.x];
        b.wantedZ = 1;
        yield* together(goTo(a, bx, 26, 2), goTo(b, ax, 26, 2));
        b.wantedZ = 0;
      }
      yield* spread(a, b, gap);

      const mood = bond(a, b) + (a.social + b.social) / 2 - 0.35 - (fear(a, b) + fear(b, a)) / 3 + between(-0.4, 0.4);
      if (mood < 0) return yield* quarrel(a, b);
      if (mood < 0.25) {
        likeMore(a, b, 0.06);
        const way = roomyWay(a, b);
        return yield* goTo(a, a.x + (way === sideOf(a, b) ? 45 : 75) * way, walkSpeed(a) * 1.5);
      }
      likeMore(a, b, 0.15);
      emote(a, "heart");
      emote(b, "heart");
      yield* wait(1);
      const energy = Math.min(a.energy, b.energy);
      const fun = ((a.playful + b.playful) / 2) * energy;
      yield* weighted([
        [fun * 3, tag],
        [world.width > 260 && !world.flag ? fun * 2 : 0, race],
        [1.2 - energy, cuddle],
        [0.5, walkTogether],
      ])(a, b);
    }

    /** Side by side on the pavement, so that they don't stand in each other. */
    function* spread(a, b, gap) {
      const side = sideOf(a, b);
      const middle = clamp((a.x + b.x) / 2, EDGE + gap / 2, world.width - EDGE - gap / 2);
      yield* together(goTo(a, middle + (side * gap) / 2, 30, 1.5), goTo(b, middle - (side * gap) / 2, 30, 1.5));
      face(a, b);
      face(b, a);
    }

    /** Whoever is caught is "it". Fewest times caught wins. */
    function* tag(a, b) {
      const caught = new Map([[a, 0], [b, 0]]);
      let [it, runner] = a.playful > b.playful ? [a, b] : [b, a];
      face(it, runner);
      face(runner, it);
      stop(it, "bow");
      emote(it, "note");
      yield* wait(0.9);
      const rounds = 3 + Math.floor(random() * 3);
      const end = world.now + 24;
      for (let round = 0; round < rounds; round++) {
        let away = sideOf(runner, it);
        const headStart = world.now + 0.5;
        let nextDodge = 0;
        while (distance(it, runner) > 12 || world.now < headStart) {
          if (world.now > end || Math.min(a.energy, b.energy) < 0.12) return yield* win(a, b, caught);
          const cornered = isInside(runner.x + away * 12) !== runner.x + away * 12;
          const close = distance(it, runner) < 24 && world.now > nextDodge;
          if (world.now > headStart && close && (cornered || chance(0.012))) {
            nextDodge = world.now + 1.5;
            if (chance(0.35 + 0.4 * (runner.agility - 0.9) * 5)) { // over the top
              away = -away;
              yield* together(leap(runner, runner.x + away * 46, { peak: 16, seconds: 0.55 }), goTo(it, runner.x, 40, 0.5));
              continue;
            }
          }
          if (cornered) runner.wanted = 0;
          else runner.wanted = away * topSpeed(runner) * 0.88;
          if (world.now < headStart) face(it, runner);
          else it.wanted = -sideOf(it, runner) * topSpeed(it);
          yield;
        }
        caught.set(runner, caught.get(runner) + 1);
        stop(it);
        stop(runner);
        emote(runner, "bang", 0.6);
        yield* spread(a, b, 21);
        yield* wait(0.2);
        [it, runner] = [runner, it];
      }
      yield* win(a, b, caught);
    }

    function* win(a, b, points) {
      yield* spread(a, b, 23);
      const difference = points.get(a) - points.get(b);
      likeMore(a, b, 0.15);
      if (difference) emote(difference < 0 ? a : b, "crown", 2.5);
      else [a, b].forEach((each) => emote(each, "heart", 2));
      stop(a, "sit");
      stop(b, "sit");
      yield* wait(2.5);
    }

    /** From one end to a flag at the other. Whoever is behind tries harder. */
    function* race(a, b) {
      const length = Math.min(420, world.width - 2 * EDGE - 60);
      const way = (a.x + b.x) / 2 < world.width / 2 ? 1 : -1;
      const start = way > 0 ? EDGE + 6 : world.width - EDGE - 6;
      const finish = start + way * length;
      world.flag = { x: finish };
      try {
        b.wantedZ = 1;
        yield* together(goTo(a, start, 45, 12), goTo(b, start + way * 7, 45, 12));
        for (const each of [a, b]) {
          stop(each);
          each.dir = way;
        }
        for (const count of ["three", "two", "one"]) {
          emote(a, count, 0.6);
          yield* wait(0.7);
        }
        const form = new Map([[a, 1], [b, 1]]);
        let nextForm = 0;
        for (const end = world.now + 14; world.now < end; ) {
          if (world.now > nextForm) {
            nextForm = world.now + 0.6;
            for (const each of [a, b]) form.set(each, between(0.82, 1.08));
          }
          const lead = (a.x - b.x) * way;
          a.wanted = way * topSpeed(a) * form.get(a) * (lead < 0 ? 1.07 : 1);
          b.wanted = way * topSpeed(b) * form.get(b) * (lead > 0 ? 1.07 : 1);
          if (Math.max(a.x * way, b.x * way) >= finish * way) break;
          yield;
        }
        const [winner, loser] = (a.x - b.x) * way > 0 ? [a, b] : [b, a];
        confetti(finish);
        likeMore(a, b, 0.12);
        yield* together(goTo(winner, finish + way * 14, 40, 2), goTo(loser, finish - way * 10, 40, 2));
        emote(winner, "crown", 2.5);
        winner.brave = clamp(winner.brave + 0.05, 0, 1);
        face(winner, loser);
        face(loser, winner);
        stop(winner, "sit");
        yield* wait(2.5);
      } finally {
        world.flag = null;
      }
    }

    function* cuddle(a, b) {
      yield* spread(a, b, 20);
      const sleepy = a.energy + b.energy < 1;
      stop(a, sleepy ? "nap" : "sit");
      stop(b, sleepy ? "nap" : "sit");
      for (let i = 0; i < 3; i++) {
        emote(i % 2 ? a : b, sleepy ? "sleep" : "heart", 1.4);
        yield* wait(1.9);
      }
      likeMore(a, b, 0.1);
    }

    function* walkTogether(a, b) {
      const way = a.x < world.width / 2 ? 1 : -1;
      const [front, back] = (a.x - b.x) * way > 0 ? [a, b] : [b, a];
      const goal = isInside(front.x + way * between(120, 260));
      emote(front, "note");
      yield* together(goTo(front, goal, 22), goTo(back, goal - way * 24, 22));
    }

    /** They bark in turn, edging closer, until the weaker nerve gives way. */
    function* quarrel(a, b) {
      const nerve = (each, other) => each.brave + each.energy * 0.4 - fear(each, other) * 0.5 + between(0, 0.5);
      const [strong, weak] = nerve(a, b) > nerve(b, a) ? [a, b] : [b, a];
      const threat = (each) => (each.kind === "cat" ? "arch" : "bark");
      emote(a, "angry");
      emote(b, "angry");
      for (let i = 0; i < 4; i++) {
        const [loud, quiet] = i % 2 ? [weak, strong] : [strong, weak];
        stop(quiet);
        stop(loud, threat(loud));
        emote(loud, i > 1 ? "angry" : "bang", 0.5);
        yield* wait(between(0.5, 0.8));
      }
      likeMore(a, b, -0.15);
      fearMore(weak, strong, 0.2);
      emote(weak, "sweat", 1.5);
      stop(strong, "stand");
      const away = roomyWay(weak, strong);
      if (away !== sideOf(weak, strong)) yield* leap(weak, weak.x + away * 44, { peak: 14 });
      yield* goTo(weak, weak.x + away * 130, topSpeed(weak), 4);
      emote(strong, "star", 1);
      yield* wait(0.5);
    }

    /** Which way to run from `other`: away from it, unless the page ends there. */
    function roomyWay(a, other) {
      const away = sideOf(a, other);
      return (away < 0 ? a.x : world.width - a.x) > 70 ? away : -away;
    }

    /**
     * The cat makes for the roof of a parked car. Without one it runs until it
     * is caught, and then it turns round and hisses, jumps over the dog, or
     * finds out that the dog only wanted to say hello.
     */
    function* chaseCat(dog, cat) {
      yield* together(bark(dog, 1), wait(0.2));
      if (cat.perch) yield* leap(cat, cat.x + sideOf(cat, dog) * 24);
      emote(cat, "bang", 0.7);
      let away = sideOf(cat, dog);
      let jumps = 0;
      for (const end = world.now + 10; world.now < end && dog.energy > 0.12; ) {
        const refuge = world.cars.find((car) => car.state === "parked" && car.leaveAt > world.now + 4
          && (car.x + car.roofX - cat.x) * away > 0 && distance(car, cat) < 260 && !world.animals.some((a) => a.perch === car));
        if (refuge && Math.abs(refuge.x + refuge.roofX - cat.x) < ROOF_JUMP) {
          stop(dog);
          yield* leap(cat, refuge.x + refuge.roofX, { height: refuge.roof, z: refuge.z, peak: 7 });
          cat.perch = refuge;
          cat.brave = clamp(cat.brave + 0.04, 0, 1);
          yield* goTo(dog, refuge.x + refuge.roofX - away * 16, 50, 3);
          face(dog, cat);
          face(cat, dog);
          stop(cat, "arch");
          yield* bark(dog, 3);
          stop(cat, "groom");
          emote(dog, "question");
          stop(dog, "sit");
          yield* wait(1.6);
          dog.tiredOf.set("cats", world.now + 25);
          yield* goTo(dog, dog.x - away * 80, walkSpeed(dog));
          if (cat.perch) yield* climbDown(cat);
          return;
        }
        const cornered = isInside(cat.x + away * 14) !== cat.x + away * 14;
        cat.wanted = cornered ? 0 : away * topSpeed(cat) * 0.86;
        dog.wanted = -sideOf(dog, cat) * topSpeed(dog);
        if (distance(dog, cat) < 17) {
          if (chance(cat.brave * 0.7)) return yield* hiss(cat, dog);
          if (chance(dog.social * 0.45)) return yield* lick(dog, cat);
          if (++jumps > 2) break;
          away = -away;
          stop(dog);
          yield* leap(cat, cat.x + away * 50, { peak: 17, seconds: 0.55 });
          emote(dog, "question", 0.6);
        }
        yield;
      }
      cat.brave = clamp(cat.brave - 0.03, 0, 1);
      emote(dog, "sweat");
      stop(dog, "sit");
      yield* together(goTo(cat, cat.x + away * 70, topSpeed(cat) * 0.7, 3), wait(1.5));
    }

    function* hiss(cat, dog) {
      face(cat, dog);
      stop(cat, "arch");
      stop(dog);
      emote(cat, "angry", 1.6);
      const back = sideOf(dog, cat);
      yield* leap(dog, dog.x + back * 14, { peak: 5, seconds: 0.3 });
      face(dog, cat);
      emote(dog, "sweat", 1.6);
      yield* wait(0.7);
      const way = roomyWay(dog, cat);
      if (way !== back) yield* leap(dog, dog.x + way * 60, { peak: 18 });
      yield* goTo(dog, dog.x + way * 140, topSpeed(dog), 4);
      fearMore(dog, cat, 0.35);
      likeMore(cat, dog, -0.05);
      cat.brave = clamp(cat.brave + 0.08, 0, 1);
      stop(cat, "groom");
      yield* wait(1);
    }

    function* lick(dog, cat) {
      yield* spread(dog, cat, 19);
      stop(cat, "sit");
      stop(dog, "sniff");
      emote(cat, "question", 0.8);
      yield* wait(1);
      emote(cat, "heart", 1.6);
      emote(dog, "heart", 1.6);
      likeMore(dog, cat, 0.3);
      stop(dog, "sit");
      yield* wait(1.8);
    }

    // ---- dogs and cars --------------------------------------------------------

    function* chaseCar(dog, car) {
      emote(dog, "bang", 0.8);
      const end = world.now + 5;
      while (world.now < end && dog.energy > 0.15 && world.cars.includes(car)) {
        const goal = car.x - car.dir * (car.length / 2 + 4);
        if (isInside(goal) !== goal) break;
        head(dog, goal, topSpeed(dog));
        if (chance(0.03)) emote(dog, "bang", 0.35);
        if (distance(dog, car) < 40 && chance(0.01)) honk(car);
        yield;
      }
      dog.dir = car.dir;
      yield* bark(dog, 2);
      emote(dog, "star", 1.5); // saw it off
      stop(dog, "sit");
      yield* wait(1.5);
    }

    // ---- the ball: whoever holds it longest wins --------------------------------

    function throwBall() {
      const way = chance(0.5) ? 1 : -1;
      world.ball = {
        x: way > 0 ? -6 : world.width + 6, h: 22, z: 0, speed: way * between(70, 150), rise: 30,
        wantedZ: chance(0.35) ? NEAR_LANE : 0, holder: null, held: new Map(), throws: 3, until: world.now + 60,
      };
      for (const a of world.animals) {
        if (a.kind !== "dog" || !a.scene?.idle || a.pose === "nap" || !chance(a.playful)) continue;
        emote(a, "bang", 0.8);
        play([a], fetch(a, world.ball));
      }
    }

    /** Looks both ways: would a car get to `x` within two seconds? */
    const roadIsClear = (x) => !world.cars.some((car) => {
      const ahead = (x - car.x) * car.dir;
      return car.state !== "parked" && car.lane === NEAR_LANE
        && ahead > -car.length / 2 - 14 && ahead < car.length / 2 + 30 + car.speed * 2;
    });

    function* fetch(a, ball) {
      let nextTry = 0;
      for (const end = world.now + 16; world.now < end && world.ball === ball && a.energy > 0.1; ) {
        const { holder } = ball;
        if (holder) {
          a.wantedZ = 0;
          head(a, holder.x, topSpeed(a) * 1.04);
          if (distance(a, holder) < 13 && world.now > nextTry) {
            nextTry = world.now + 1.3;
            if (chance(0.3 + 0.2 * a.playful)) {
              endScene(holder); // drops it
              emote(holder, "question");
              return yield* carry(a, ball);
            }
          }
        } else {
          const onRoad = ball.z > CURB;
          const mayCross = onRoad && world.now > a.spookedUntil && (a.z > CURB || (distance(a, ball) < 12 && roadIsClear(a.x)));
          a.wantedZ = mayCross ? ball.z : 0;
          if (onRoad && !mayCross && distance(a, ball) < 10) stop(a); // waits at the curb
          else head(a, ball.x, topSpeed(a));
          if (distance(a, ball) < 8 && ball.h < 9 && Math.abs(a.z - ball.z) < 1) return yield* carry(a, ball);
        }
        yield;
      }
    }

    function* carry(a, ball) {
      ball.holder = a;
      ball.wantedZ = 0;
      a.wantedZ = 0;
      emote(a, "note");
      try {
        let way = a.dir;
        for (const end = world.now + between(5, 9); world.now < end; ) {
          const thief = world.animals.find((other) => other !== a && other.scene && !other.scene.idle
            && other.scene.members.length === 1 && distance(a, other) < 40);
          if (thief && chance(0.04)) way = sideOf(a, thief);
          if (isInside(a.x + way * 10) !== a.x + way * 10) way = -way;
          a.wanted = way * topSpeed(a) * (thief ? 0.93 : 0.55);
          ball.held.set(a, (ball.held.get(a) ?? 0) + STEP);
          yield;
        }
        stop(a);
        yield* wait(0.3);
        if (--ball.throws > 0) {
          ball.holder = null;
          ball.x = a.x + a.dir * 12;
          ball.speed = a.dir * between(60, 130);
          ball.rise = between(50, 80);
          return yield* wait(0.3);
        }
        const [champion] = [...ball.held].sort((one, other) => other[1] - one[1])[0];
        world.ball = null;
        confetti(champion.x);
        emote(champion, "crown", 3);
        stop(a, "sit");
        yield* wait(2.5);
      } finally {
        if (ball.holder === a) {
          ball.holder = null;
          ball.x = a.x + a.dir * 10;
          ball.h = 6;
          ball.speed = ball.rise = 0;
        }
      }
    }

    /** Cats don't fetch. They hit it and look the other way. */
    function* swat(cat, ball) {
      yield* goTo(cat, ball.x - cat.dir * 10, topSpeed(cat) * 0.8, 3);
      if (world.ball !== ball || ball.holder || ball.z > CURB || distance(cat, ball) > 18) return;
      face(cat, ball);
      ball.speed = cat.dir * between(50, 110);
      ball.rise = between(20, 60);
      stop(cat, "sit");
      emote(cat, "note");
      yield* wait(1.2);
    }

    // ---- choices ----------------------------------------------------------------

    function decide(a) {
      const rested = (name) => (a.tiredOf.get(name) ?? 0) < world.now;
      const options = [];
      const consider = (weight, members, script, { idle = false, name, pause = 0 } = {}) => {
        if (weight <= 0) return;
        options.push([weight, () => {
          for (const each of members) if (name) each.tiredOf.set(name, world.now + pause);
          play(members, script(), idle);
        }]);
      };

      // Nobody settles down on top of somebody else.
      const crowded = world.animals.some((other) => other !== a && !other.perch && distance(a, other) < 22);
      consider(crowded ? 4 : 1.4, [a], () => stroll(a), { idle: true });
      consider(crowded ? 0 : 0.6 + (1 - a.energy), [a], () => rest(a), { idle: true });
      consider(!crowded && a.energy < 0.45 ? 6 * (1 - a.energy) ** 2 : 0, [a], () => nap(a), { idle: true });

      for (const other of world.animals) {
        const available = other !== a && other.scene?.idle && !other.perch && other.pose !== "nap";
        if (!available) continue;
        const near = clamp(1.3 - distance(a, other) / 300, 0, 1);
        const friendly = a.kind === other.kind || bond(a, other) > 0.2;
        if (friendly && rested(`meet ${other.id}`)) {
          const weight = 2.5 * near * a.social * (1 + bond(a, other)) * (1 - fear(a, other) * 0.7);
          consider(weight, [a, other], () => meet(a, other), { name: `meet ${other.id}`, pause: between(15, 35) });
        }
        if (a.kind === "dog" && other.kind === "cat" && rested("cats")) {
          const weight = 2 * near * a.playful * a.energy * (1 - bond(a, other)) * (1 - fear(a, other));
          consider(weight, [a, other], () => chaseCat(a, other), { name: "cats", pause: between(15, 30) });
        }
      }

      const { ball } = world;
      if (a.kind === "dog") {
        consider(crowded ? 0 : 0.9, [a], () => sniffAround(a), { idle: true });
        if (ball) consider(6 * a.playful * a.energy, [a], () => fetch(a, ball));
        const car = world.cars.find((c) => c.state === "driving" && c.speed > 25 && distance(a, c) < 70 && isInside(c.x) === c.x);
        if (car && rested("cars")) {
          consider(2 * a.playful * a.energy, [a], () => chaseCar(a, car), { name: "cars", pause: between(20, 45) });
        }
      } else {
        const roof = world.cars.find((c) => c.state === "parked" && c.leaveAt > world.now + 6);
        if (roof) consider(2, [a], () => sunbatheOn(a, roof));
        if (ball && !ball.holder && distance(a, ball) < 120) consider(2 * a.playful, [a], () => swat(a, ball));
      }
      weighted(options)();
    }

    // ---- physics ------------------------------------------------------------------

    function moveAnimal(a) {
      if (a.perch) {
        a.x = a.perch.x + a.perch.roofX;
        a.h = a.perch.roof;
        a.z = a.perch.z;
      } else if (!a.leaping) {
        a.speed = approach(a.speed, a.wanted, 260 * STEP);
        a.x = isInside(a.x + a.speed * STEP);
        a.z = approach(a.z, a.wantedZ, 16 * STEP);
        if (Math.abs(a.speed) > 3) a.dir = Math.sign(a.speed);
        a.stride += Math.abs(a.speed) * STEP;
        if (Math.abs(a.speed) > 55 && chance(0.12)) dust(a.x - a.dir * 8, a.z);
      }
      const effort = Math.abs(a.speed) > 40 ? -0.022 : a.pose === "nap" ? 0.07 : a.speed ? 0.004 : 0.02;
      a.energy = clamp(a.energy + effort * STEP, 0, 1);
      // Time heals: grudges and frights fade, friendships much slower.
      for (const [id, value] of a.bonds) a.bonds.set(id, value * (1 - (value < 0 ? 0.008 : 0.001) * STEP));
      for (const [id, value] of a.fears) a.fears.set(id, value * (1 - 0.006 * STEP));
    }

    function moveBall() {
      const { ball } = world;
      if (!ball) return;
      if (ball.holder) {
        const { holder } = ball;
        Object.assign(ball, { x: holder.x + holder.dir * 14, h: holder.h + 4, z: holder.z, speed: 0, rise: 0 });
        return;
      }
      ball.x += ball.speed * STEP;
      ball.rise -= 220 * STEP;
      ball.h += ball.rise * STEP;
      ball.z = approach(ball.z, ball.wantedZ, 8 * STEP);
      if (ball.h <= 0) {
        ball.h = 0;
        ball.rise = ball.rise < -25 ? -ball.rise * 0.62 : 0;
        ball.speed = approach(ball.speed, 0, 40 * STEP);
      }
      if (ball.x < EDGE && ball.speed < 0) ball.speed *= -0.7;
      if (ball.x > world.width - EDGE && ball.speed > 0) ball.speed *= -0.7;
      if (world.now > ball.until) world.ball = null;
    }

    function honk(car) {
      if (world.now < car.nextHonk) return;
      car.nextHonk = world.now + 2;
      car.emote = "honk";
      car.emoteUntil = world.now + 0.8;
    }

    function addCar() {
      const lane = chance(0.55) ? NEAR_LANE : FAR_LANE;
      const dir = lane === NEAR_LANE ? 1 : -1;
      const model = pick(Object.keys(CARS));
      const { length } = CARS[model];
      const x = dir > 0 ? -length : world.width + length;
      if (world.cars.some((car) => car.lane === lane && distance(car, { x }) < length + 30)) return;
      const parks = lane === NEAR_LANE && world.width > 200 && chance(0.45) && !world.cars.some((car) => car.parkAt);
      world.cars.push({
        ...CARS[model], roof: theme.roofs?.[model] ?? CARS[model].roof,
        theme: themeName, model, paint: Math.floor(random() * theme.paints.length),
        x, z: lane, h: 0, lane, dir, speed: 45, cruise: between(38, 72), braking: false, turned: 0,
        state: "driving", parkAt: parks ? between(0.25, 0.75) * world.width : null, leaveAt: 0,
        emote: null, emoteUntil: 0, nextHonk: 0,
      });
    }

    function moveCar(car) {
      if (car.state === "parked") {
        if (world.now < car.leaveAt) return;
        const inTheWay = world.cars.some((other) => other !== car && other.lane === car.lane
          && other.x > car.x - 130 && other.x < car.x + car.length + 10);
        if (inTheWay) return;
        car.state = "driving";
        car.parkAt = null;
        for (const a of world.animals) if (a.perch === car) hopOff(a);
      }
      // The nearest thing ahead: a car, an animal on the road, or the parking spot.
      const nose = car.length / 2;
      let gap = Infinity;
      let itsSpeed = 0;
      let animalAhead = null;
      const see = (space, speed, animal = null) => {
        if (space < gap) [gap, itsSpeed, animalAhead] = [space, speed, animal];
      };
      for (const other of world.cars) {
        const ahead = (other.x - car.x) * car.dir;
        const pulledOver = other.lane === NEAR_LANE && other.z < 3;
        if (other !== car && other.lane === car.lane && ahead > 0 && !pulledOver) {
          see(ahead - nose - other.length / 2, other.speed);
        }
      }
      for (const a of world.animals) {
        const ahead = (a.x - car.x) * car.dir;
        if (!a.perch && a.z > CURB && car.lane === NEAR_LANE && ahead > 0) see(ahead - nose - 12, 0, a);
      }
      if (car.parkAt) {
        const left = car.parkAt - car.x;
        see(left + 5, 0);
        if (left < 45) car.z = approach(car.z, CURB, 3 * STEP);
        if (left < 4 && car.speed < 4) {
          Object.assign(car, { state: "parked", speed: 0, braking: false, z: CURB, leaveAt: world.now + between(14, 28) });
          return;
        }
      } else car.z = approach(car.z, car.lane, 4 * STEP);

      const [push, brake] = [38, 60];
      const safe = 5 + Math.max(0, car.speed * 0.7 + (car.speed * (car.speed - itsSpeed)) / (2 * Math.sqrt(push * brake)));
      const pull = push * (1 - (car.speed / car.cruise) ** 4 - (safe / Math.max(gap, 0.5)) ** 2);
      car.braking = pull < -8 || car.speed < 1;
      car.speed = Math.max(0, car.speed + clamp(pull, -260, push) * STEP);
      car.x += car.dir * car.speed * STEP;
      car.turned += car.speed * STEP;
      if (animalAhead && gap < 40) {
        honk(car);
        if (animalAhead.spookedUntil < world.now - 2) {
          animalAhead.spookedUntil = world.now + 1.5;
          emote(animalAhead, "bang", 0.8);
        }
      }
      if (car.speed > 5 && car.speed < 30 && !car.braking && chance(0.1)) dust(car.x - car.dir * nose, car.z, 3);
    }

    function hopOff(a) {
      if (a.scene?.members.length === 1 || !a.scene) play([a], climbDown(a));
      else { // in the middle of a scene with a dog, which carries on by itself
        a.perch = null;
        a.h = 0;
        a.wantedZ = 0;
      }
    }

    // ---- particles ------------------------------------------------------------------

    const particle = (x, y, vx, vy, gravity, color, seconds) =>
      world.particles.push({ x, y, vx, vy, gravity, color, until: world.now + seconds });
    function dust(x, z, h = 1) {
      particle(x, z + h, between(-6, 6), between(4, 12), 0, "#a9a39b", between(0.2, 0.45));
    }
    function confetti(x) {
      for (let i = 0; i < 26; i++) {
        const color = pick(["#f0283c", "#ffd92e", "#7bd63c", "#8fd0ea", "#ff9f38"]);
        particle(x, 14, between(-45, 45), between(20, 85), 130, color, between(0.7, 1.4));
      }
    }

    // ---- one step ---------------------------------------------------------------------

    world.step = () => {
      world.now += STEP;
      if (cars && world.now > nextCar) {
        const most = clamp(Math.round(world.width / 260), 1, 5);
        if (world.cars.length < most) addCar();
        nextCar = world.now + between(2.5, 9);
      }
      if (dogs && !world.ball && world.now > nextBall) {
        throwBall();
        nextBall = world.now + between(45, 80);
      }
      for (const a of world.animals) if (!a.scene) decide(a);
      for (const scene of [...scenes]) {
        // An earlier scene of this step may have ended this one.
        if (scenes.has(scene) && scene.script.next().done && scenes.has(scene)) endScene(scene.members[0]);
      }
      world.cars.forEach(moveCar);
      world.cars = world.cars.filter((car) => car.x > -90 && car.x < world.width + 90);
      // A narrower window can leave a parked car, and the cat on it, off the page.
      for (const a of world.animals) if (a.perch && !world.cars.includes(a.perch)) hopOff(a);
      world.animals.forEach(moveAnimal);
      moveBall();
      for (const p of world.particles) {
        p.vy -= p.gravity * STEP;
        p.x += p.vx * STEP;
        p.y = Math.max(0, p.y + p.vy * STEP);
      }
      world.particles = world.particles.filter((p) => p.until > world.now);
    };

    world.resize = (next) => {
      world.width = next;
      if (world.ball) world.ball.x = clamp(world.ball.x, 0, next);
      for (const car of world.cars) if (car.parkAt && car.parkAt > next - 30) car.parkAt = null;
      populate();
    };

    populate();
    return world;
  }

  // ---- drawing --------------------------------------------------------------------

  function paint(context, world) {
    context.clearRect(0, 0, context.canvas.width, HEIGHT);
    const put = (sprite, x, z, h = 0) =>
      context.drawImage(sprite.image, Math.round(x) + sprite.left, HEIGHT - Math.round(z + h) + sprite.top);
    const shadow = (x, z, size) => {
      context.fillStyle = "#0000002e";
      context.fillRect(Math.round(x - size / 2), HEIGHT - 1 - Math.round(z), Math.round(size), 1);
    };

    const items = [];
    if (world.flag) items.push({ z: 1.5, draw: () => put(StreetSprites.flag(), world.flag.x, 1) });
    for (const car of world.cars) {
      const state = {
        turn: Math.floor(car.turned / 2) % 4,
        braking: car.braking,
        blinking: (car.state === "parked" || car.parkAt !== null) && world.now % 0.8 < 0.4,
      };
      items.push({ z: car.z, draw: () => {
        shadow(car.x, car.z, car.length);
        put(StreetSprites.car(car.theme, car.model, car.paint, state, car.dir < 0), car.x, car.z);
      } });
    }
    for (const a of world.animals) {
      let { pose } = a;
      let frame = Math.floor(world.now * 8 + a.id * 3) % FRAMES;
      if (a.leaping) [pose, frame] = ["run", 2];
      else if (Math.abs(a.speed) > 3) {
        pose = Math.abs(a.speed) > 34 ? "run" : "walk";
        frame = Math.floor(a.stride / (pose === "run" ? 4 : 1.8)) % FRAMES;
      }
      items.push({ z: a.z - 0.1, draw: () => {
        if (!a.perch) shadow(a.x, a.z, 16);
        put(StreetSprites.animal(a.kind, a.breed, pose, frame, a.dir < 0), a.x, a.z, a.h);
      } });
    }
    if (world.ball) {
      const { x, z, h } = world.ball;
      items.push({ z: z - 0.2, draw: () => put(StreetSprites.ball(((Math.floor(x / 3) % 4) + 4) % 4), x, z, h) });
    }
    items.sort((one, other) => other.z - one.z).forEach(({ draw }) => draw());

    for (const { x, y, color } of world.particles) {
      context.fillStyle = color;
      context.fillRect(Math.round(x), HEIGHT - 1 - Math.round(y), 1, 1);
    }
    for (const one of [...world.cars, ...world.animals]) {
      if (one.emoteUntil <= world.now) continue;
      const top = one.model ? one.roof : 16;
      put(StreetSprites.bubble(one.emote), one.x + (one.model ? 0 : one.dir * 5), one.z, one.h + top + 1);
    }
  }

  /** The same street every time, for when it stands still. */
  function seeded(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  }

  /**
   * Starts a street in `parent`, as wide as `width` CSS pixels, and returns
   * { resize, stop }. It pauses by itself while the tab is hidden.
   */
  function start(parent, { scale, animated, dogs, cats, cars, carTheme, width }) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    let world = null;
    let request = 0;

    function resize(next) {
      // Whole screen pixels per cell, so that all cells are equally big.
      const density = devicePixelRatio || 1;
      const cell = Math.max(1, Math.round(CELL * scale * density)) / density;
      const cells = Math.max(1, Math.ceil(next / cell));
      canvas.width = cells;
      canvas.height = HEIGHT;
      canvas.style.cssText = `display:block;width:${cells * cell}px;height:${HEIGHT * cell}px;image-rendering:pixelated`;
      if (animated && world) world.resize(cells);
      else world = createWorld({ width: cells, dogs, cats, cars, carTheme, random: animated ? Math.random : seeded(7) });
      if (!animated) while (world.now < 20) world.step();
      paint(context, world);
    }

    let last = performance.now();
    let behind = 0;
    function tick(now) {
      if (!canvas.isConnected) return; // removed, also by a newer version of the extension
      request = requestAnimationFrame(tick);
      behind = Math.min(behind + (now - last) / 1000, 0.1); // no catching up after a pause
      last = now;
      if (behind < STEP) return;
      for (; behind >= STEP; behind -= STEP) world.step();
      paint(context, world);
    }

    resize(width);
    parent.append(canvas);
    if (animated) request = requestAnimationFrame(tick);
    return {
      resize,
      stop() {
        cancelAnimationFrame(request);
        canvas.remove();
      },
    };
  }

  return { createWorld, start, STEP };
})();
