import type { Locator, Page } from "@playwright/test";
import { boxOf } from "@/lib/hands/grasp";
import { drawSkin, type Pose } from "@/lib/hands/skin";

type Place = readonly [x: number, y: number];
/** The size of the picture the page is given. */
const RATIO = 640 / 480;

declare global {
  interface Window {
    /** The camera of the page: the drawn hand goes from where it is to a pose, in milliseconds. */
    handTo: (pose: Partial<Pose>, ms: number) => Promise<void>;
    /** It leaves the picture, or comes back into it. */
    handShows: (there: boolean) => void;
    handIsFilmed: () => boolean;
  }
}

/** What stands in for the camera. It runs in the page before anything of the page does. */
function camera(draw: typeof drawSkin) {
  const board = Object.assign(document.createElement("canvas"), { width: 640, height: 480 });
  const g = board.getContext("2d")!;
  let pose = { x: 0.5, y: 0.6, tilt: 0, pinch: 0 };
  let there = true;
  let film: MediaStream | null = null;
  navigator.mediaDevices.getUserMedia = async () => {
    film = board.captureStream(30);
    requestAnimationFrame(function each() {
      draw(g, board.width, board.height, there ? pose : null);
      requestAnimationFrame(each);
    });
    return film;
  };
  window.handIsFilmed = () => Boolean(film?.getTracks().some((track) => track.readyState === "live"));
  window.handShows = (yes) => {
    there = yes;
  };
  window.handTo = (goal, ms) =>
    new Promise((there) => {
      const [from, to, began] = [pose, { ...pose, ...goal }, performance.now()];
      requestAnimationFrame(function step(at) {
        const part = Math.min(1, Math.max(0, (at - began) / ms));
        const eased = (1 - Math.cos(Math.PI * part)) / 2;
        const now = (key: keyof typeof pose) => from[key] + (to[key] - from[key]) * eased;
        pose = { x: now("x"), y: now("y"), tilt: now("tilt"), pinch: now("pinch") };
        if (part < 1) requestAnimationFrame(step);
        else there();
      });
    });
}

/**
 * A drawn hand before the camera of a page, which reads it as it reads a real one. To be called before the page is
 * opened. It works as a person does: it looks where the page shows it, corrects, and goes at the pace of the page.
 */
export async function heldUp(page: Page) {
  await page.addInitScript({ content: `(${camera})(${drawSkin})` });
  const to = (pose: Partial<Pose>, ms: number) =>
    page.evaluate(([pose, ms]) => window.handTo(pose, ms), [pose, ms] as const);

  let pose = { x: 0.5, y: 0.6 };
  /** How long after a movement the page shows it. Without a graphics card it reads two or three pictures a second. */
  let lag = 0;
  const late = () =>
    page.evaluate(async () => {
      const shown = document.querySelector("canvas[data-hand]")!;
      const x = () => shown.getBoundingClientRect().x;
      const frame = () => new Promise((next) => requestAnimationFrame(next));
      let longest = 0;
      for (const to of [0.6, 0.5, 0.6, 0.5]) {
        // it has to have arrived from the move before: a hand that turns back half way hardly moves
        for (let [at, since] = [x(), performance.now()]; performance.now() - since < 250; await frame())
          if (Math.abs(x() - at) > 1) [at, since] = [x(), performance.now()];
        const [from, began] = [x(), performance.now()];
        await window.handTo({ x: to }, 1);
        while (Math.abs(x() - from) < 20) {
          if (performance.now() - began > 15_000) throw new Error("the hand on the page does not follow the camera's");
          await frame();
        }
        longest = Math.max(longest, performance.now() - began);
      }
      return longest;
    });
  /** Where the page shows the piece in hand, or the fingers themselves, once it has caught up with them. */
  const seen = () =>
    page.evaluate(async (lag): Promise<Place> => {
      const place = (): Place => {
        const shown = document.querySelector("[data-held] polygon:not([opacity]), canvas[data-hand]")!;
        const box = shown.getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      };
      const wait = (ms: number) => new Promise((next) => setTimeout(next, ms));
      await wait(lag);
      let [at, since] = [place(), performance.now()];
      for (const began = since; performance.now() - since < lag && performance.now() - began < 10_000;) {
        await wait(30);
        const now = place();
        if (Math.hypot(now[0] - at[0], now[1] - at[1]) > 2) [at, since] = [now, performance.now()];
      }
      return at;
    }, lag);

  const bring = async (x: number, y: number) => {
    lag ||= await late();
    const bench = (await page.locator("[data-workspace]").boundingBox())!;
    const box = boxOf(RATIO);
    for (let tries = 0; tries < 8; tries++) {
      const [px, py] = await seen();
      if (Math.hypot(x - px, y - py) < 9) return;
      // the picture is a mirror, and only a part of it stands for the bench
      pose = {
        x: pose.x - (((x - px) / bench.width) * box.width) / RATIO,
        y: pose.y + ((y - py) / bench.height) * box.height,
      };
      await to(pose, 400);
    }
    throw new Error(`the hand never came to ${Math.round(x)}, ${Math.round(y)}`);
  };
  /**
   * Closes or opens the fingers, and says whether the page has seen it: it draws the hand as it reads it. Several
   * pictures have to agree before a piece is held, or let go.
   */
  const fingers = async (goal: Partial<Pose>) => {
    await to(goal, 250);
    const seen = await page.evaluate(
      async ([wanted, within]) => {
        const sheet = document.querySelector("canvas[data-hand]")!;
        for (const began = performance.now(); sheet.getAttribute("data-hand") !== wanted;) {
          if (performance.now() - began > within) return false;
          await new Promise((next) => setTimeout(next, 30));
        }
        return true;
      },
      [goal.pinch ? "closed" : "open", 250 + 4 * lag] as const,
    );
    await page.waitForTimeout(lag);
    return seen;
  };
  /**
   * A drawn hand is as still as a picture, and a picture that is misread once is misread for ever. A person's hand is
   * never that still: where the page has not seen what the fingers did, this one moves by a pixel or two as well.
   */
  let stirred = 0;
  const stir = async () => {
    const [dx, dy] = [[2, 1], [-1, 2], [-2, -1], [1, -2]][stirred++ % 4]; // prettier-ignore
    pose = { x: pose.x + dx / 640, y: pose.y + dy / 480 };
    await to(pose, 80);
  };
  const over = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    await bring(box.x + box.width / 2, box.y + box.height / 2);
  };
  /**
   * A person closes their fingers once they see what they point at ringed. If the page has not seen it, they open
   * them and do it again. And where it takes their open hand for a closed one, it has taken what was ringed already.
   */
  const take = async (target: Locator) => {
    await over(target);
    for (let tries = 0; ; tries++) {
      await target.evaluate(async (wanted) => {
        const ringed = () => ((on) => on && (wanted.contains(on) || on.contains(wanted)))(document.querySelector("[data-aimed]")); // prettier-ignore
        const taken = () => document.querySelector("canvas[data-hand]")!.getAttribute("data-hand") === "closed";
        for (let since = performance.now(); !ringed() && !taken(); await new Promise((next) => setTimeout(next, 30)))
          if (performance.now() - since > 5000) throw new Error("the hand never pointed at it");
      });
      await page.waitForTimeout(250);
      if (await fingers({ pinch: 1 })) return;
      if (tries === 3) throw new Error("the page never saw the fingers close");
      await fingers({ pinch: 0 });
      await stir();
    }
  };
  /** A hand comes upright as its fingers open. */
  const open = async () => {
    for (let tries = 0; !(await fingers({ pinch: 0, tilt: 0 })); tries++) {
      if (tries === 3) throw new Error("the page never saw the fingers open");
      await stir();
    }
  };

  /** How the piece in hand lies on the screen, or else the first one on the bench: the angle of its length, in degrees. */
  const slant = () =>
    page.evaluate(() => {
      const piece = document.querySelector<SVGPolygonElement>("[data-held] polygon:not([opacity])");
      const { points, matrix } = ((one) => ({ points: [...one.points], matrix: one.getScreenCTM()! }))(
        piece ?? document.querySelector<SVGPolygonElement>("[data-tile] polygon")!,
      );
      const corners = points.map((point) => point.matrixTransform(matrix));
      let [longest, angle] = [0, 0];
      for (const a of corners)
        for (const b of corners) {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          if (length > longest) [longest, angle] = [length, Math.atan2(b.y - a.y, b.x - a.x)];
        }
      return (Math.round((angle * 180) / Math.PI) + 360) % 180;
    });
  /** Leans, further and further, until the page shows the piece an eighth of a turn on: clockwise, or the other way. */
  const turn = async (clockwise: boolean) => {
    const way = clockwise ? 1 : -1;
    const from = await slant();
    for (let lean = 0.4; lean < 1; lean += 0.05) {
      // the camera's picture is a mirror of what the page shows
      await to({ tilt: -way * lean }, 120);
      await page.waitForTimeout(2 * lag);
      const by = ((await slant()) - from + 180) % 180;
      if (by === (way * 45 + 180) % 180) return;
      if (by) throw new Error(`the piece turned by ${by} degrees`);
    }
    throw new Error("the piece never turned");
  };

  return {
    bring,
    over,
    open,
    take,
    turn,
    slant,
    press: async (target: Locator) => {
      await take(target);
      await open();
    },
    /** Out of the picture, and back into it with its fingers open. */
    hide: async () => {
      await page.evaluate(() => window.handShows(false));
      await to({ pinch: 0, tilt: 0 }, 1);
    },
    show: () => page.evaluate(() => window.handShows(true)),
    isFilmed: () => page.evaluate(() => window.handIsFilmed()),
  };
}
