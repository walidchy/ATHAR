/**
 * Makes the finished films, into out/. Each file says its language before its last dot, `ar` or `en`:
 *
 *   ATHAR-Official-Trailer.ar.mp4     1920 x 1080, for a page or a screen
 *   ATHAR-LinkedIn-Trailer.ar.mp4     1080 x 1350, the shape that fills most of a phone in a feed
 *   ATHAR-Trailer-720p.ar.mp4         a small copy, the one the repository shows
 *   ATHAR-Thumbnail.ar.png            the picture shown before the film plays
 *   ATHAR-Subtitles.ar_AE.srt         the narration, for players that show their own subtitles
 *
 *   node scripts/render.mjs                  everything, in both languages
 *   node scripts/render.mjs ar               everything in Arabic
 *   node scripts/render.mjs ar trailer       only these: trailer, linkedin, thumbnail, subtitles
 *   node scripts/render.mjs ar --sound       the sound was changed: the pictures of the last run are used again
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as shots from "../capture/shots.mjs";
import { spoken } from "../languages.mjs";
import { subtitles } from "./subtitles.mjs";
import { ffmpeg, loudness, run } from "./tools.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const video = here("..");
const [out, work] = [here("../out"), here("../.work/render")];

/** Loud enough beside the other films of a feed, with room under the ceiling for what a player makes of it. */
const LOUD = { I: -14, TP: -1, LRA: 11 };

const TITLES = { ar: "أثر، الفيلم التعريفي", en: "ATHAR, official trailer" };
/** LinkedIn reads the language of the subtitles in their name, and knows these. */
const PLACES = { ar: "ar_AE", en: "en_US" };

const remotion = (...args) =>
  new Promise((resolve, reject) => {
    const cli = here("../node_modules/@remotion/cli/remotion-cli.js");
    spawn(process.execPath, [cli, ...args], { cwd: video, stdio: "inherit" }).on("exit", (code) =>
      code ? reject(new Error(`remotion ${args[0]} ${args[1]} stopped with ${code}`)) : resolve(),
    );
  });

/** The pictures and the untouched sound of a composition, as they leave Remotion. */
async function filmed(composition) {
  const [pictures, sound] = [`${work}/${composition}.mkv`, `${work}/${composition}.wav`];
  if (!soundOnly || !existsSync(pictures))
    await remotion("render", composition, pictures, "--codec=h264-mkv", "--audio-codec=pcm-16", "--crf=16");
  if (!soundOnly) return { pictures, sound: pictures };
  await remotion("render", composition, sound, "--codec=wav");
  return { pictures, sound };
}

/** Brings the sound to its level in one move for the whole film, and closes the file so that it plays while it loads. */
async function finished(composition, name, language) {
  const { pictures, sound } = await filmed(`${composition}-${language}`);
  const heard = await loudness(sound, LOUD);
  const level = [
    ...Object.entries(LOUD).map(([key, value]) => `${key}=${value}`),
    `measured_I=${heard.input_i}`,
    `measured_TP=${heard.input_tp}`,
    `measured_LRA=${heard.input_lra}`,
    `measured_thresh=${heard.input_thresh}`,
    `offset=${heard.target_offset}`,
    "linear=true",
  ].join(":");
  await run(ffmpeg(), [
    ...["-y", "-loglevel", "error", "-i", pictures, "-i", sound, "-map", "0:v", "-map", "1:a"],
    ...["-c:v", "copy", "-af", `loudnorm=${level}`, "-ar", "48000", "-c:a", "aac", "-b:a", "256k"],
    ...["-movflags", "+faststart", "-metadata", `title=${TITLES[language]}`, "-metadata", "artist=Walid Chyboub"],
    `${out}/${name}.${language}.mp4`,
  ]);
}

async function small(language) {
  await run(ffmpeg(), [
    ...[
      "-y",
      "-loglevel",
      "error",
      "-i",
      `${out}/ATHAR-Official-Trailer.${language}.mp4`,
      "-vf",
      "scale=1280:720:flags=lanczos",
    ],
    ...["-c:v", "libx264", "-preset", "slower", "-crf", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k"],
    ...["-movflags", "+faststart", `${out}/ATHAR-Trailer-720p.${language}.mp4`],
  ]);
}

const parts = {
  trailer: (language) => finished("Trailer", "ATHAR-Official-Trailer", language).then(() => small(language)),
  linkedin: (language) => finished("LinkedIn", "ATHAR-LinkedIn-Trailer", language),
  thumbnail: (language) => remotion("still", `Thumbnail-${language}`, `${out}/ATHAR-Thumbnail.${language}.png`),
  subtitles: async (language) => writeFile(`${out}/ATHAR-Subtitles.${PLACES[language]}.srt`, await subtitles(language)),
};

const { languages, rest: given } = spoken(process.argv.slice(2));
const soundOnly = given.includes("--sound");
const wanted = given.filter((word) => word !== "--sound");
const unknown = wanted.filter((word) => !parts[word]);
if (unknown.length) throw new Error(`no such part: ${unknown.join(", ")}. There are ${Object.keys(parts).join(", ")}.`);

const missing = languages
  .flatMap((language) => Object.keys(shots).map((shot) => `${language}/${shot}`))
  .filter((shot) => !existsSync(here(`../public/footage/${shot}.mp4`)));
if (missing.length) {
  console.error(`The recordings of the application are not on this computer: ${missing.join(", ")}.`);
  console.error("They are too heavy for the repository. README.md says how to film them: npm run film");
  process.exit(1);
}
await mkdir(out, { recursive: true });
await mkdir(work, { recursive: true });
for (const language of languages)
  for (const [name, make] of Object.entries(parts)) {
    if (wanted.length && !wanted.includes(name)) continue;
    const start = Date.now();
    await make(language);
    console.log(`${name}, ${language}: done in ${Math.round((Date.now() - start) / 1000)} s`);
  }
