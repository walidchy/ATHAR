/** The narration as a file of subtitles, at the times the captions of the film are shown. */
import { readFile } from "node:fs/promises";
import { captions } from "../sound/captions.mjs";

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

/** 75.4 as 00:01:15,400 */
function clock(seconds) {
  const ms = Math.round(seconds * 1000);
  const parts = [ms / 3_600_000, (ms / 60_000) % 60, (ms / 1000) % 60].map((n) =>
    String(Math.floor(n)).padStart(2, "0"),
  );
  return `${parts.join(":")},${String(ms % 1000).padStart(3, "0")}`;
}

/** Every phrase of the narration, with the moment it comes and the moment it goes, in seconds. */
export async function phrases(language) {
  const { lines } = await read(`../sound/script.${language}.json`);
  return captions(lines, await read(`../public/sound/words.${language}.json`));
}

export async function subtitles(language) {
  const cues = (await phrases(language)).map(
    ({ from, to, words }, i) =>
      `${i + 1}\n${clock(from)} --> ${clock(to)}\n${words.map(({ word }) => word).join(" ")}\n`,
  );
  return cues.join("\n");
}
