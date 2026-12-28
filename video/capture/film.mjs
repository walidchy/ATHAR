/**
 * Films the shots of the trailer, into public/footage/ar and public/footage/en.
 *
 *   node capture/film.mjs                          every shot, in both languages
 *   node capture/film.mjs ar                       the application in Arabic
 *   node capture/film.mjs ar wheel wall            only these shots
 *   node capture/film.mjs en --preview 12 wheel    one photograph in twelve, to try what happens
 *
 * It starts its own ATHAR on a new database, in front of the site as it was last built (`npm run build` in apps/web):
 * ports 3010 and 8010 must be free. With ATHAR_SITE it films an ATHAR that already runs, as its demonstration accounts.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spoken } from "../languages.mjs";
import { openCamera, shoot } from "./camera.mjs";
import * as shots from "./shots.mjs";
import { signIn } from "./stage.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

/** Two cameras at once is what a laptop holds. In a reel, a shot may need what the one before it left. */
const REELS = [
  ["wheel", "recording", "review", "graph"],
  ["joinery", "home", "atlas", "mentor", "wall"],
];

const words = process.argv.slice(2);
const at = words.indexOf("--preview");
const preview = at < 0 ? 0 : Number(words.splice(at, 2)[1]);
const { languages, rest: given } = spoken(words);
const unknown = given.filter((name) => !shots[name]);
if (unknown.length) throw new Error(`no such shot: ${unknown.join(", ")}. There are ${Object.keys(shots).join(", ")}.`);
const wanted = (name) => !given.length || given.includes(name) || given.some((one) => shots[one].after === name);

/** Waits for an address to answer, unless the program behind it has stopped. */
async function answers(url, child) {
  for (let tries = 0; tries < 240; tries++) {
    if (child.exitCode !== null) throw new Error(`${url} did not start`);
    if (
      await fetch(url).then(
        (answer) => answer.ok,
        () => false,
      )
    )
      return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} does not answer`);
}

/** The size of the speech model that writes a recording down without mistakes. The smaller one stumbles over Arabic. */
const HEARING = { ar: "small", en: "base" };

async function startAthar(language) {
  const [site, api] = ["http://127.0.0.1:3010", "http://127.0.0.1:8010"];
  for (const url of [site, `${api}/api/v1/health`])
    if (
      await fetch(url).then(
        () => true,
        () => false,
      )
    )
      throw new Error(`${url} is in use: stop ATHAR, then try again`);
  if (!existsSync(here("../../apps/web/.next/BUILD_ID")))
    throw new Error("the site is not built: run `npm run build` in apps/web first");
  const python = ["Scripts/python.exe", "bin/python"].map((path) => here(`../../.venv/${path}`)).find(existsSync);
  // a database of its own for every run: the film never starts from what an earlier one left
  const work = here(`../.work/athar-${Date.now()}`).replaceAll("\\", "/");
  await mkdir(work, { recursive: true });

  const run = (program, args, cwd, env) =>
    spawn(program, args, { cwd: here(cwd), env: { ...process.env, ...env }, stdio: ["ignore", "ignore", "inherit"] });
  const server = run(
    process.env.ATHAR_PYTHON ?? python ?? "python",
    ["-m", "app.cli", "serve", "--port", "8010", "--log-level", "warning"],
    "../../apps/api",
    {
      APP_ENV: "development",
      DATABASE_URL: `sqlite:///${work}/athar.db`,
      STORAGE_ROOT: `${work}/storage`,
      SEED_DEMO_ACCOUNTS: "true",
      FRONTEND_URL: site,
      CORS_ORIGINS: site,
      AI_EMBEDDING_PROVIDER: "local",
      AI_LLM_PROVIDER: "local",
      AI_STT_PROVIDER: "faster_whisper",
      STT_MODEL: HEARING[language],
      STT_MODEL_DIR: process.env.STT_MODEL_DIR ?? here("../../apps/api/storage/models"),
      SMTP_HOST: "",
      YOUTUBE_API_KEY: "",
    },
  );
  const next = here("../../apps/web/node_modules/next/dist/bin/next");
  const pages = run(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", "3010"], "../../apps/web", {
    ATHAR_API_URL: api,
    ATHAR_SITE_URL: site,
  });
  const stop = () => [server, pages].forEach((child) => child.kill());
  try {
    await Promise.all([answers(`${api}/api/v1/health`, server), answers(site, pages)]);
  } catch (error) {
    stop();
    throw error;
  }
  return { site, stop };
}

/** Films the reels with the application in one language. */
async function film(language) {
  const athar = process.env.ATHAR_SITE ? { site: process.env.ATHAR_SITE, stop() {} } : await startAthar(language);
  const [cameras, sessions] = [{}, new Map()];
  try {
    await Promise.all(
      REELS.map(async (reel) => {
        for (const name of reel.filter(wanted)) {
          const shot = shots[name];
          const camera = (cameras[name] = await openCamera(athar.site, { theme: shot.theme, language }));
          if (shot.as) await signIn(camera, sessions, shot.as);
          await shot.before?.(camera, cameras);
          // a shot that is only needed by another one has done its part before the camera turns
          if (given.length && !given.includes(name)) continue;
          const path = typeof shot.path === "function" ? shot.path(camera) : shot.path;
          await shoot(camera, name, path, shot.play, { preview });
        }
      }),
    );
    if (!preview) {
      const footage = here(`../public/footage/${language}`);
      const names = Object.keys(shots).filter((name) => existsSync(`${footage}/${name}.json`));
      const lengths = names.map(async (name) => {
        const { frames } = JSON.parse(await readFile(`${footage}/${name}.json`, "utf8"));
        return frames;
      });
      const total = (await Promise.all(lengths)).reduce((sum, frames) => sum + frames, 0);
      console.log(`${language}: ${names.length} shots of ${Object.keys(shots).length}, ${total} frames`);
    }
  } finally {
    await Promise.all(Object.values(cameras).map((camera) => camera.browser.close().catch(() => {})));
    athar.stop();
  }
}

for (const language of languages) await film(language);
