/**
 * Films ATHAR one frame at a time.
 *
 * A shot opens a page, then says what happens: the pointer glides, presses, drags, the page scrolls. Each call to
 * `frame()` moves the page on by one thirtieth of a second and takes a photograph of it. Nothing on the page is
 * drawn for the film: what is photographed is the application answering.
 *
 * Besides the picture a shot leaves a track (`<name>.json`): where the pointer was in every frame, and marks for the
 * moments the sound follows. The film draws the pointer itself, so that it stays sharp however close the camera goes.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { ffmpeg } from "../scripts/tools.mjs";
import { NAMES } from "./names.mjs";

export const FPS = 30;
export const VIEW = { width: 1280, height: 720 };
/** 3200 × 1800: a camera can come 1.6 times closer than the whole page before a pixel is stretched. */
const DENSITY = 2.5;
const FOOTAGE = fileURLToPath(new URL("../public/footage/", import.meta.url));
/** The photographs of a trial, in a folder of their own for each run. */
const TRIAL = fileURLToPath(
  new URL(`../.work/trials/${new Date().toISOString().slice(0, 19).replace(/\D/g, "")}/`, import.meta.url),
);

/** What a browser of each country tells a site. */
const PLACES = { ar: "ar-MA", en: "en-GB" };

/** Starts and ends at rest, like a hand: position, speed and acceleration are all smooth. */
const settle = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export async function openCamera(site, { theme = "light", language = "en" } = {}) {
  const browser = await chromium.launch({
    // Edge is on every Windows machine; Playwright's own browser serves elsewhere
    ...(process.platform === "win32" ? { channel: "msedge" } : {}),
    args: ["--enable-gpu", "--use-angle=d3d11", "--force-color-profile=srgb", "--font-render-hinting=none"],
  });
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DENSITY, locale: PLACES[language] });
  await context.addCookies([
    { name: "athar_locale", value: language, url: site },
    { name: "athar_theme", value: theme, url: site },
  ]);
  await context.addInitScript(await readFile(new URL("./clock.js", import.meta.url), "utf8"));
  return { browser, context, site, language, names: NAMES[language] };
}

export async function shoot(camera, name, path, play, { settleFor = 1200, preview = 0 } = {}) {
  const page = await camera.context.newPage();
  const troubles = [];
  page.on("pageerror", (error) => troubles.push(String(error)));
  await page.goto(camera.site + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // the browser underlines in red the words of a language that is not its own
  await page.evaluate(() => document.documentElement.setAttribute("spellcheck", "false"));
  await page.waitForTimeout(settleFor);

  const out = `${FOOTAGE}${camera.language}/`;
  await mkdir(out, { recursive: true });
  const client = await camera.context.newCDPSession(page);
  // a session photographs at the density it was told itself, not at the one Playwright told the page
  await client.send("Emulation.setDeviceMetricsOverride", { ...VIEW, deviceScaleFactor: DENSITY, mobile: false });
  const track = [];
  const marks = [];
  const encoder = preview ? null : encode(`${out}${name}.mp4`);
  let pointer = { x: 1400, y: 500, down: false };
  let started = Date.now();

  const film = {
    page,
    names: camera.names,
    /** what the shot looked for before the camera turned */
    stars: camera.stars,
    get at() {
      return track.length;
    },
    /** Lets the page live on until it is at rest, without filming it. */
    async settle(frames = 45) {
      for (let i = 0; i < frames; i++) await page.evaluate((by) => window.__clock.step(by), 1000 / FPS);
    },
    async frame() {
      await page.evaluate((by) => window.__clock.step(by), 1000 / FPS);
      const cursor = await page.evaluate(
        ([x, y]) => {
          const under = document.elementFromPoint(x, y);
          return under ? getComputedStyle(under).cursor : "auto";
        },
        [pointer.x, pointer.y],
      );
      track.push([Math.round(pointer.x * 10) / 10, Math.round(pointer.y * 10) / 10, pointer.down ? 1 : 0, cursor]);
      if (preview && track.length % preview) return;
      const { data } = await client.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 95,
        optimizeForSpeed: true,
      });
      const picture = Buffer.from(data, "base64");
      if (preview) await writeFile(`${TRIAL}${name}-${String(track.length).padStart(4, "0")}.jpg`, picture);
      else await encoder.write(picture);
    },
    async hold(frames) {
      for (let i = 0; i < frames; i++) await film.frame();
    },
    mark(what) {
      marks.push([track.length, what]);
    },
    /** Films until something is on the page. Its clock is held, so waiting alone would never bring it. */
    async until(target, limit = 60) {
      for (let i = 0; i < limit; i++) {
        if (await target.isVisible()) return;
        await film.frame();
      }
      throw new Error(`${name}: waited ${limit} frames for ${target}`);
    },
    /** Moves the pointer on a slightly bent line, the way a wrist does. */
    async glide(x, y, frames, bend = 0.06) {
      const from = { ...pointer };
      const [dx, dy] = [x - from.x, y - from.y];
      for (let i = 1; i <= frames; i++) {
        const t = settle(i / frames);
        const off = Math.sin(Math.PI * t) * bend;
        pointer = { ...pointer, x: from.x + dx * t - dy * off, y: from.y + dy * t + dx * off };
        await page.mouse.move(pointer.x, pointer.y);
        await film.frame();
      }
    },
    async down() {
      pointer = { ...pointer, down: true };
      await page.mouse.down();
    },
    async up() {
      pointer = { ...pointer, down: false };
      await page.mouse.up();
    },
    async press(frames = 3) {
      await film.down();
      await film.hold(frames);
      await film.up();
    },
    async middle(target) {
      const box = await (typeof target === "string" ? page.locator(target).first() : target).boundingBox();
      if (!box) throw new Error(`${name}: nothing to point at for ${target}`);
      return [box.x + box.width / 2, box.y + box.height / 2];
    },
    /** How far down the page must be for the target to stand this many pixels under the top of the window. */
    async top(target, under = 0) {
      const one = typeof target === "string" ? page.locator(target).first() : target;
      return one.evaluate((el, gap) => el.getBoundingClientRect().top + window.scrollY - gap, under);
    },
    async click(target, frames = 16) {
      const [x, y] = await film.middle(target);
      await film.glide(x, y, frames);
      await film.press();
    },
    async scrollTo(y, frames) {
      const from = await page.evaluate(() => window.scrollY);
      for (let i = 1; i <= frames; i++) {
        const top = from + (y - from) * settle(i / frames);
        await page.evaluate((to) => window.scrollTo({ top: to, behavior: "instant" }), top);
        await film.frame();
      }
    },
    /** Types as a person does: one key every other frame, a little longer after a word. */
    async type(text, pace = 2) {
      for (const key of text) {
        await page.keyboard.type(key);
        await film.hold(key === " " ? pace + 1 : pace);
      }
    },
  };

  if (preview) await mkdir(TRIAL, { recursive: true });
  await page.evaluate(() => window.__clock.hold());
  started = Date.now();
  await play(film);
  await encoder?.end();
  await writeFile(`${preview ? TRIAL : out}${name}.json`, JSON.stringify({ frames: track.length, marks, track }));
  await page.close();
  const each = Math.round((Date.now() - started) / Math.max(track.length, 1));
  console.log(
    `${camera.language} ${name}: ${track.length} frames, ${(track.length / FPS).toFixed(1)} s, ${each} ms each`,
  );
  if (troubles.length) throw new Error(`${name}: the page reported ${troubles.join(" | ")}`);
  return { frames: track.length, marks };
}

/**
 * Photographs come in as full-range pictures; a film is written in the colours of a screen (BT.709). Without the
 * careful rounding every colour of the page would come out three steps darker.
 */
const COLOURS = "in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=limited";
function encode(file) {
  const process = spawn(
    ffmpeg(),
    [
      ...["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-"],
      ...["-vf", `scale=${COLOURS}:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p`],
      ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-g", "15"],
      ...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", file],
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = new Promise((resolve, reject) => {
    process.on("error", reject);
    process.on("close", (code) => (code ? reject(new Error(`the encoder stopped with ${code}`)) : resolve()));
  });
  return {
    write: (picture) =>
      new Promise((resolve, reject) => process.stdin.write(picture, (error) => (error ? reject(error) : resolve()))),
    end() {
      process.stdin.end();
      return done;
    },
  };
}
