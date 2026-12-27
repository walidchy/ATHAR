/** The programs the film needs that npm brings with it: nothing has to be installed by hand. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);

/** Remotion ships its own ffmpeg, one package for each system. */
const PACKAGES = {
  "win32-x64": "compositor-win32-x64-msvc",
  "darwin-x64": "compositor-darwin-x64",
  "darwin-arm64": "compositor-darwin-arm64",
  "linux-x64": "compositor-linux-x64-gnu",
  "linux-arm64": "compositor-linux-arm64-gnu",
};

function bundled(program) {
  const name = PACKAGES[`${process.platform}-${process.arch}`];
  if (!name) throw new Error(`Remotion has no ffmpeg for ${process.platform} on ${process.arch}`);
  const folder = dirname(require.resolve(`@remotion/${name}/package.json`));
  return join(folder, process.platform === "win32" ? `${program}.exe` : program);
}

export const ffmpeg = () => bundled("ffmpeg");
export const ffprobe = () => bundled("ffprobe");

/** Runs a program to its end. Gives back what it wrote: its answer as bytes, its notes as text. */
export function run(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ["ignore", "pipe", "pipe"] });
    const [answer, notes] = [[], []];
    child.stdout.on("data", (part) => answer.push(part));
    child.stderr.on("data", (part) => notes.push(part));
    child.on("error", reject);
    child.on("close", (code) => {
      const said = Buffer.concat(notes).toString("utf8");
      if (code) reject(new Error(`${args.at(-1)}: ${said.trim().split("\n").slice(-6).join("\n")}`));
      else resolve({ answer: Buffer.concat(answer), notes: said });
    });
  });
}

/** How loud a film is, as broadcasters measure it, and what it takes to bring it to `target`. */
export async function loudness(file, target) {
  const wanted = Object.entries(target)
    .map(([key, value]) => `${key}=${value}`)
    .join(":");
  const args = [
    "-hide_banner",
    "-nostats",
    "-i",
    file,
    "-vn",
    "-af",
    `loudnorm=${wanted}:print_format=json`,
    "-f",
    "null",
    "-",
  ];
  const { notes } = await run(ffmpeg(), args);
  return JSON.parse(notes.slice(notes.lastIndexOf("{"), notes.lastIndexOf("}") + 1));
}
