/** What happens in each shot of the film. Everything here is done to the application by a pointer and a keyboard. */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { FPS } from "./camera.mjs";
import { ask, learn, leave, sendRecording, sendToReview, solved } from "./stage.mjs";

/** The bench alone: the menu of the site and the list of exercises are put away. */
async function clearBench({ page, names }) {
  await page.getByRole("button", { name: names.fullScreen }).click();
  await page.locator(`nav[aria-label="${names.exercises}"] button[aria-expanded=true]`).click();
}

/* -------------------------------------------------------------- the opening */

/** The middle of the star of each craft on the wall, found as a visitor finds it: where the pointer brings its name. */
async function starsOf(camera, slugs) {
  const page = await camera.context.newPage();
  await page.goto(camera.site, { waitUntil: "networkidle" });
  const found = await page.locator("main canvas").evaluate(async (wall, wanted) => {
    const [step, seen] = [16, Object.fromEntries(wanted.map((slug) => [slug, []]))];
    const { left, top, right, bottom } = wall.getBoundingClientRect();
    for (let y = top + step; y < bottom; y += step)
      for (let x = left + step; x < right; x += step) {
        wall.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse" }));
        await new Promise((done) => setTimeout(done));
        const name = wall.nextElementSibling?.getAttribute("href")?.split("/").pop();
        seen[name]?.push([x, y]);
      }
    return seen;
  }, slugs);
  await page.close();
  return slugs.map((slug) => {
    if (!found[slug].length) throw new Error(`the star of ${slug} is not on the wall`);
    return [0, 1].map((n) => found[slug].reduce((sum, at) => sum + at[n], 0) / found[slug].length);
  });
}

export const home = {
  path: "/about",
  theme: "dark",
  async before(camera) {
    camera.stars = await starsOf(camera, ["zellige-fes", "cedar-woodwork"]);
  },
  async play(film) {
    const { page } = film;
    // the wall is seen from its first moment: the page that carries it is opened while the clock is held
    await page.getByRole("banner").locator("a[href='/']").click();
    await page.locator("main canvas").waitFor();
    film.mark("wall");
    await film.hold(76);
    const [zellige, cedar] = film.stars;
    await film.glide(...zellige, 46);
    film.mark("zellige");
    await film.hold(34);
    await film.glide(...cedar, 40);
    film.mark("cedar");
    await film.hold(40);
  },
};

export const atlas = {
  path: "/crafts",
  theme: "dark",
  async play(film) {
    const { page, names } = film;
    const place = (name) => film.middle(page.getByRole("button", { name }));
    await film.hold(12);
    await film.scrollTo(230, 40);
    await film.glide(...(await place(names.places.fez)), 26);
    film.mark("fez");
    await film.hold(26);
    await film.glide(...(await place(names.places.hoceima)), 18);
    await film.hold(18);
    await film.glide(...(await place(names.places.marrakesh)), 24);
    await film.hold(30);
  },
};

/* ----------------------------------------------------------------- zellige */

export const wheel = {
  path: "/workshops/zellige?challenge=swirl",
  theme: "dark",
  as: "learner",
  async before(camera) {
    const { tiles } = solved("zellige", "swirl");
    await leave(camera, "zellige", "swirl", { tiles: tiles.filter((tile) => tile.shape === "saft") });
  },
  async play(film) {
    const { page, names } = film;
    await clearBench(film);
    await page.getByRole("radio", { name: names.green }).check({ force: true });
    const almonds = solved("zellige", "swirl").tiles.filter((tile) => tile.shape === "louza");
    // from the numbers of the bench to a point of the screen
    const spot = (x, y) =>
      page.evaluate(
        ([wx, wy]) => {
          const svg = document.querySelector("svg[role=group]");
          const p = new DOMPoint(wx, -wy).matrixTransform(svg.getScreenCTM());
          return [p.x, p.y];
        },
        [x, y],
      );
    const tray = await film.middle('[data-shape="louza"]');

    async function lay({ x, y, r }, pace) {
      // set down beside the wheel first, turned there, then pushed home
      const beside = await spot(x < 0 ? -5.6 : 5.6, Math.max(-2.6, Math.min(2.2, y)));
      await film.glide(...tray, pace.fetch);
      await film.down();
      await film.hold(pace.rest);
      await film.glide(...beside, pace.carry);
      await film.up();
      film.mark("down");
      await film.hold(pace.rest);
      const back = (4 - (r % 4)) % 4;
      const turns = Math.min(back, r % 4);
      for (let i = 0; i < turns; i++) {
        await page.keyboard.press(back <= r % 4 ? "r" : "Shift+R");
        film.mark("turn");
        await film.hold(pace.turn);
      }
      await film.down();
      await film.glide(...(await spot(x, y)), pace.home, 0);
      await film.up();
      film.mark("laid");
      await film.hold(pace.rest);
    }

    await film.hold(24);
    // this one needs two turns, enough to see that turning is the learner's work; then round the wheel
    const [first, ...others] = [6, 7, 0, 1, 2, 3, 4, 5].map((k) => almonds[k]);
    await lay(first, { fetch: 22, carry: 26, rest: 5, turn: 11, home: 16 });
    film.mark("others");
    for (const one of others) await lay(one, { fetch: 5, carry: 6, rest: 1, turn: 2, home: 5 });
    film.mark("closed");
    await film.hold(6);
    await film.click(page.getByRole("button", { name: names.check }), 18);
    film.mark("check");
    await film.until(page.getByText(names.passes));
    await film.hold(70);
    film.mark("reveal");
    await film.click(page.getByRole("button", { name: names.turnOver }), 18);
    await film.until(page.locator("canvas"));
    const board = await page.locator("canvas").boundingBox();
    const at = (u, v) => [board.x + board.width * u, board.y + board.height * v];
    await film.glide(...at(0.78, 0.7), 24);
    await film.hold(34);
    film.mark("turned");
    await film.glide(...at(0.62, 0.3), 40);
    await film.glide(...at(0.34, 0.42), 45);
    await film.hold(10);
  },
};

/* ------------------------------------------------------------------- stool */

const { stool } = JSON.parse(
  readFileSync(new URL("../../content/simulations/woodworking.json", import.meta.url), "utf8"),
);

/**
 * Where to point to reach one place of the stool with a part in hand, seen from where the bench puts its camera (see
 * WoodScene.tsx). Places hide one another: of all the points of the screen that mean this one, the deepest inside.
 */
function placeOnScreen(box, id, bench, filled) {
  const [gap, slab] = [540, 450];
  const aim = new THREE.Vector3(gap / 2, 150, 0);
  const camera = new THREE.PerspectiveCamera(30, box.width / box.height, 20, 16000);
  const half = Math.tan((30 * Math.PI) / 360);
  const across = ((gap + slab) * 0.93 + slab * 0.37) / 2;
  const distance = Math.max(across / (half * (box.width / box.height)), 430 / half) * 1.1;
  camera.position.copy(aim).addScaledVector(new THREE.Vector3(0.34, 0.4, 0.85).normalize(), distance);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  const solid = (slot, on) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...stool.parts[slot.part].size));
    mesh.position.set(slot.at[0] + (on === "B" ? gap : 0), slot.at[1], slot.at[2]);
    if (slot.axis === "z") mesh.rotation.y = Math.PI / 2;
    mesh.updateMatrixWorld();
    mesh.name = slot.id;
    return mesh;
  };
  const solids = stool.slots.map((slot) => solid(slot, filled[slot.id] ?? bench));
  const made = Object.fromEntries(stool.slots.map((slot) => [slot.id, slot.part]));
  const meant = (hits) => {
    const wall = hits.findIndex((hit) => hit.object.name in filled);
    const places = (wall < 0 ? hits : hits.slice(0, wall)).map((hit) => hit.object.name);
    return places.find((place) => made[place] === made[id]) ?? places[0];
  };
  const ray = new THREE.Raycaster();
  const step = 3;
  const [cols, rows] = [Math.floor(box.width / step), Math.floor(box.height / step)];
  const reached = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      ray.setFromCamera(new THREE.Vector2(((c * step) / box.width) * 2 - 1, 1 - ((r * step) / box.height) * 2), camera);
      return meant(ray.intersectObjects(solids)) === id;
    }),
  );
  let best = { room: 0 };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let room = 0;
      while ([-1, 0, 1].every((y) => [-1, 0, 1].every((x) => reached[r + y * room]?.[c + x * room])) && room < 30)
        room++;
      if (room > best.room) best = { room, at: [box.x + c * step, box.y + r * step] };
    }
  if (!best.at) throw new Error(`no way to point at ${id}`);
  return best.at;
}

export const joinery = {
  path: "/workshops/woodworking?challenge=stool",
  theme: "light",
  as: "learner",
  async before(camera) {
    await leave(camera, "woodworking", "stool", { ops: solved("woodworking", "stool").ops.slice(0, 3) });
  },
  async play(film) {
    const { page, names } = film;
    const { leg, rail, stretcher } = names.parts;
    await clearBench(film);
    await page.locator("canvas").waitFor();
    await film.settle();
    const box = await page.locator("canvas").boundingBox();
    const filled = { "leg-fl": "A", "rail-f": "A", "str-f": "A" };
    let hand = leg;
    let on = "A";
    const choose = async (name, frames) => {
      if (hand === name) return;
      hand = name;
      await film.click(
        page.locator("label", { has: page.locator("input[name=part]") }).filter({ hasText: name }),
        frames,
      );
    };
    const goTo = async (bench, frames) => {
      on = bench;
      await film.click(
        page.locator("label", { has: page.locator("input[name=bench]") }).filter({ hasText: names.benches[bench] }),
        frames,
      );
    };
    const turn = (frames) => film.click(page.getByRole("button", { name: names.turnLeg }), frames);
    /** The part in hand is brought to its place in the room itself. */
    const put = async (slot, frames, look = 2, after = 3) => {
      await film.glide(...placeOnScreen(box, slot, on, filled), frames);
      await film.hold(look);
      await film.press(2);
      filled[slot] = on;
      film.mark("laid");
      await film.hold(after);
    };

    await film.hold(20);
    // the leg is turned so that its mortises face the rails, and looked at where it goes
    await turn(18);
    film.mark("turn");
    await film.hold(8);
    await put("leg-fr", 26, 14, 18);
    film.mark("others");
    await goTo("B", 9);
    await turn(6);
    await put("leg-br", 9);
    await choose(rail, 9);
    await put("rail-b", 9);
    await choose(stretcher, 9);
    await put("str-b", 9);
    await choose(leg, 9);
    await turn(5);
    await put("leg-bl", 9);
    await goTo("A", 9);
    await choose(rail, 6);
    await put("rail-l", 9);
    await put("rail-r", 7);
    await film.hold(6);
    film.mark("close");
    await film.click(page.getByRole("button", { name: names.join }), 14);
    film.mark("joined");
    await film.hold(40);
    await put("seat", 20, 10, 30);
    film.mark("seat");
    // drawn apart, and round it
    await film.click(page.getByRole("button", { name: names.apart }), 18);
    film.mark("apart");
    await film.hold(20);
    const middle = [box.x + box.width * 0.7, box.y + box.height * 0.78];
    await film.glide(...middle, 20);
    film.mark("round");
    await film.down();
    await film.glide(middle[0] - 215, middle[1] + 8, 120, 0);
    await film.up();
    await film.hold(8);
    await film.click(page.getByRole("button", { name: names.apart }), 18);
    film.mark("together");
    await film.hold(40);
    await film.click(page.getByRole("button", { name: names.cuttingList }), 14);
    film.mark("list");
    await film.hold(70);
    await film.click(page.getByRole("button", { name: names.close, exact: true }), 14);
    await film.hold(6);
    await film.click(page.getByRole("button", { name: names.check }), 16);
    film.mark("check");
    await film.until(page.getByText(names.passes));
    await film.hold(80);
  },
};

/* ------------------------------------------------------- from words to a lesson */

/** The recording, without the controls a browser hides by itself once a film is playing and the pointer is elsewhere. */
const bare = (video) => video.evaluate((el) => (el.controls = false));

const seek = (video, to) =>
  video.evaluate(
    (el, at) =>
      new Promise((done) => {
        el.addEventListener("seeked", done, { once: true });
        el.currentTime = at;
      }),
    to,
  );

/** A film inside the film: the recording is moved on by hand, this many times faster than it was told. */
async function roll(film, video, frames, speed) {
  for (let i = 1; i <= frames; i++) {
    await seek(video, (i * speed) / FPS);
    await film.frame();
  }
}

export const recording = {
  path: (camera) => `/studio/${camera.recording}`,
  theme: "light",
  as: "artisan",
  async before(camera) {
    camera.recording = await sendRecording(camera);
  },
  async play(film) {
    const { page } = film;
    const video = page.locator("video");
    await bare(video);
    await page.evaluate(() => window.scrollTo({ top: 330, behavior: "instant" }));
    await film.settle(4);
    await roll(film, video, 120, 4);
    film.mark("steps");
    await film.scrollTo(await film.top("[aria-labelledby=steps-title]", 80), 46);
    await film.hold(24);
    await film.scrollTo(await film.top("[aria-labelledby=questions-title]", 90), 50);
    film.mark("questions");
    await film.hold(50);
  },
};

export const review = {
  path: (camera) => `/review/${camera.lesson}`,
  theme: "light",
  as: "reviewer",
  after: "recording",
  async before(camera, others) {
    await sendToReview(others.recording, others.recording.recording);
    camera.lesson = (await ask(camera, "GET", "/review/queue")).courses[0].id;
  },
  async play(film) {
    const { page, names } = film;
    const video = page.locator("video");
    await bare(video);
    await seek(video, 24);
    await page.evaluate(() => window.scrollTo({ top: 440, behavior: "instant" }));
    await film.settle(4);
    film.mark("lesson");
    await film.hold(56);
    await film.scrollTo(await film.top(page.getByRole("heading", { name: names.questions }), 110), 56);
    film.mark("questions");
    await film.hold(50);
    await film.scrollTo(await film.top(page.getByRole("heading", { name: names.decision }), 110), 56);
    film.mark("decision");
    const points = page.getByRole("checkbox");
    for (let i = 0; i < (await points.count()); i++) {
      await film.click(points.nth(i), i ? 9 : 22);
      film.mark("tick");
      await film.hold(3);
    }
    const publish = page.getByRole("button", { name: names.publish });
    await film.scrollTo(await film.top(publish, 470), 26);
    await film.click(publish, 18);
    film.mark("publish");
    await film.until(page.getByRole("link", { name: names.openLesson }));
    film.mark("published");
    await film.hold(60);
  },
};

/* ------------------------------------------------------- what leads to what */

export const graph = {
  path: "/crafts/zellige-fes",
  theme: "light",
  as: "learner",
  async play(film) {
    const { page, names } = film;
    const node = (name) => film.middle(page.locator("[data-node]").filter({ hasText: name }));
    const top = await film.top(page.getByRole("heading", { name: names.world }), 96);
    await page.evaluate((to) => window.scrollTo({ top: to, behavior: "instant" }), top);
    await film.settle(10);
    await film.hold(16);
    for (const [n, frames, rest] of [
      [0, 22, 16],
      [1, 14, 14],
      [2, 26, 24],
      [3, 26, 30],
    ]) {
      await film.glide(...(await node(names.nodes[n])), frames);
      film.mark("tied");
      await film.hold(rest);
    }
  },
};

/* --------------------------------------------------------------- the mentor */

export const mentor = {
  path: "/tutor",
  theme: "light",
  as: "learner",
  async play(film) {
    const { page, names } = film;
    await film.hold(10);
    await film.click(page.locator("form textarea"), 22);
    film.mark("type");
    await film.type(names.question);
    await film.hold(8);
    await film.click(page.getByRole("button", { name: names.ask, exact: true }), 18);
    film.mark("ask");
    const answer = page.locator("[data-answer]").first();
    await film.until(answer);
    film.mark("answer");
    await film.hold(22);
    await film.scrollTo(await film.top(answer, 120), 44);
    await film.hold(50);
    film.mark("sources");
    await film.glide(...(await film.middle(answer.getByRole("link", { name: names.openPassage }).first())), 26);
    await film.hold(50);
  },
};

/* ------------------------------------------------------------ what was learned */

export const wall = {
  path: "/dashboard",
  theme: "light",
  as: "learner",
  before: learn,
  async play(film) {
    const { page } = film;
    const stars = page.locator("a.wall-star");
    await film.hold(14);
    await film.scrollTo(150, 34);
    for (const [index, frames, rest] of [
      [1, 24, 22],
      [9, 18, 18],
      [20, 22, 40],
    ]) {
      await film.glide(...(await film.middle(stars.nth(index))), frames);
      film.mark("star");
      await film.hold(rest);
    }
  },
};
