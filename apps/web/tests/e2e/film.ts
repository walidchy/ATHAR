import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser } from "@playwright/test";
import { drawSkin, type Pose } from "@/lib/hands/skin";

/** The pictures a second Chromium takes from such a file, whatever it holds. */
const RATE = 30;

/** A film of a drawn hand, for the false camera of a browser. It begins again when it ends; `null` is an empty picture. */
export async function filmOf(browser: Browser, pose: (ms: number) => Pose | null, ms: number): Promise<string> {
  const page = await browser.newPage();
  const poses = Array.from({ length: Math.round((ms * RATE) / 1000) }, (_, i) => pose((i * 1000) / RATE));
  const pictures = await page.evaluate(
    ([code, poses]) => {
      const draw = new Function(`return ${code}`)() as typeof drawSkin;
      const board = Object.assign(document.createElement("canvas"), { width: 640, height: 480 });
      return poses.map((pose) => {
        draw(board.getContext("2d")!, board.width, board.height, pose);
        return board.toDataURL("image/jpeg", 0.92).split(",")[1];
      });
    },
    [drawSkin.toString(), poses] as const,
  );
  await page.close();
  const file = join(mkdtempSync(join(tmpdir(), "athar-film-")), "hand.mjpeg");
  writeFileSync(file, Buffer.concat(pictures.map((picture) => Buffer.from(picture, "base64"))));
  return file;
}

/**
 * What makes Chromium take a film for its camera, and say yes when a page asks for it. The browser that watches the
 * film is started by the test itself: it gets what the others were given, such as a run without a graphics card.
 */
export const filmed = (file: string) => [
  "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream",
  `--use-file-for-fake-video-capture=${file}`,
  ...(process.env.E2E_ARGS?.split(" ") ?? []),
];
