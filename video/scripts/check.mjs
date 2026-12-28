/**
 * Looks at the finished films the way a careful person would before sending them: the right length and size, no black or
 * stuck picture, a sound that is loud enough and never cut off at the top, subtitles that can be read in time.
 *
 *   node scripts/check.mjs                   the films in out/, in both languages
 *   node scripts/check.mjs ar                those in Arabic
 */
import { existsSync } from "node:fs";
import { open, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spoken } from "../languages.mjs";
import { phrases } from "./subtitles.mjs";
import { ffmpeg, ffprobe, loudness, run } from "./tools.mjs";

const SECONDS = 76;
const FILMS = [
  { name: "ATHAR-Official-Trailer", width: 1920, height: 1080 },
  { name: "ATHAR-LinkedIn-Trailer", width: 1080, height: 1350 },
  { name: "ATHAR-Trailer-720p", width: 1280, height: 720 },
];
const out = (name) => fileURLToPath(new URL(`../out/${name}`, import.meta.url));

let failed = 0;
function report(what, good, seen) {
  if (!good) failed++;
  console.log(`  ${good ? "ok  " : "FAIL"}  ${what}: ${seen}`);
}
const near = (value, wanted, by) => Math.abs(value - wanted) <= by;

/** The order of the boxes in the file: a film whose index comes first plays while it is still loading. */
async function boxes(path) {
  const file = await open(path);
  const { size } = await file.stat();
  const found = [];
  const head = Buffer.alloc(16);
  for (let at = 0; at < size;) {
    await file.read(head, 0, 16, at);
    const short = head.readUInt32BE(0);
    found.push(head.toString("latin1", 4, 8));
    at += short === 1 ? Number(head.readBigUInt64BE(8)) : short || size;
  }
  await file.close();
  return found;
}

/** Every picture, very small and grey: enough to see one that is black, and a film that stands still. */
async function pictures(path) {
  const [w, h] = [64, 36];
  const grey = ["-vf", `scale=${w}:${h},format=gray`, "-c:v", "rawvideo", "-f", "image2pipe"];
  const args = ["-loglevel", "error", "-i", path, "-an", ...grey, "-"];
  const { answer } = await run(ffmpeg(), args);
  const count = answer.length / (w * h);
  let [black, darkest, still, longest, before] = [[], 255, 0, 0, null];
  for (let i = 0; i < count; i++) {
    const picture = answer.subarray(i * w * h, (i + 1) * w * h);
    const light = picture.reduce((sum, value) => sum + value, 0) / picture.length;
    darkest = Math.min(darkest, light);
    if (light < 20) black.push(i);
    const moved = before && picture.reduce((sum, value, n) => sum + Math.abs(value - before[n]), 0) / picture.length;
    still = before && moved < 0.02 ? still + 1 : 0;
    longest = Math.max(longest, still);
    before = picture;
  }
  return { count, black, darkest, longest };
}

/** The highest sample of the sound, and how many of them in a row sit at the ceiling. */
async function ceiling(path) {
  const args = ["-loglevel", "error", "-i", path, "-vn", "-c:a", "pcm_s16le", "-f", "wav", "-"];
  const { answer } = await run(ffmpeg(), args);
  const start = answer.indexOf("data") + 8;
  const samples = new Int16Array(
    answer.buffer.slice(answer.byteOffset + start, answer.byteOffset + (answer.length & ~1)),
  );
  let [top, row, longest] = [0, 0, 0];
  for (const value of samples) {
    const size = Math.abs(value) / 32767;
    top = Math.max(top, size);
    row = size >= 0.999 ? row + 1 : 0;
    longest = Math.max(longest, row);
  }
  return { top, longest };
}

async function film({ name, width, height }, language) {
  const path = out(`${name}.${language}.mp4`);
  console.log(`${name}.${language}.mp4`);
  if (!existsSync(path)) return report("file", false, "not rendered: npm run render");
  const { answer } = await run(ffprobe(), ["-v", "error", "-show_streams", "-show_format", "-of", "json", path]);
  const { streams, format } = JSON.parse(answer);
  const [picture, sound] = ["video", "audio"].map((kind) => streams.find((stream) => stream.codec_type === kind));
  const [seen, heard, top, order, { size }] = await Promise.all([
    pictures(path),
    loudness(path, { I: -14, TP: -1, LRA: 11 }),
    ceiling(path),
    boxes(path),
    stat(path),
  ]);
  report("length", near(Number(format.duration), SECONDS, 0.1), `${Number(format.duration).toFixed(2)} s`);
  report("size", picture.width === width && picture.height === height, `${picture.width} x ${picture.height}`);
  report(
    "pace",
    picture.r_frame_rate === "30/1" && seen.count === SECONDS * 30,
    `${picture.r_frame_rate}, ${seen.count} pictures`,
  );
  report(
    "coding",
    picture.codec_name === "h264" && picture.pix_fmt === "yuv420p",
    `${picture.codec_name} ${picture.profile}, ${picture.pix_fmt}`,
  );
  report(
    "sound",
    sound?.codec_name === "aac" && sound.sample_rate === "48000",
    `${sound?.codec_name}, ${sound?.sample_rate} Hz, ${sound?.channels} channels`,
  );
  report(
    "both end together",
    near(Number(picture.duration), Number(sound?.duration), 0.1),
    `${picture.duration} and ${sound?.duration}`,
  );
  report(
    "no black picture",
    !seen.black.length,
    seen.black.length ? `at ${seen.black.join(", ")}` : `the darkest is ${seen.darkest.toFixed(0)} of 255`,
  );
  report("never stands still", seen.longest < 45, `${seen.longest} pictures alike in a row at most`);
  report("loudness", near(Number(heard.input_i), -14, 0.6), `${heard.input_i} LUFS, range ${heard.input_lra}`);
  report("highest peak", Number(heard.input_tp) <= -0.8, `${heard.input_tp} dBTP`);
  report("nothing cut off", top.longest < 3, `the highest sample is ${top.top.toFixed(3)}`);
  report("plays while it loads", order.indexOf("moov") < order.indexOf("mdat"), order.join(" "));
  console.log(`        ${(size / 1e6).toFixed(1)} MB, ${(Number(format.bit_rate) / 1e6).toFixed(1)} Mb/s`);
}

async function words(language) {
  console.log(`Subtitles, ${language}`);
  const said = await phrases(language);
  const pace = said.map(({ from, to, words }) => words.map(({ word }) => word).join(" ").length / (to - from));
  report(
    "inside the film",
    said.every(({ from, to }) => from >= 0 && to <= SECONDS),
    `${said.length} phrases`,
  );
  report(
    "one at a time",
    said.every(({ to }, i) => i + 1 === said.length || to <= said[i + 1].from),
    "none over another",
  );
  report(
    "long enough to read",
    said.every(({ from, to }) => to - from >= 1),
    `${Math.min(...said.map(({ from, to }) => to - from)).toFixed(1)} s at least`,
  );
  report("slow enough to read", Math.max(...pace) <= 22, `${Math.max(...pace).toFixed(0)} letters a second at most`);
}

for (const language of spoken(process.argv.slice(2)).languages) {
  for (const one of FILMS) await film(one, language);
  await words(language);
}
process.exitCode = failed ? 1 : 0;
