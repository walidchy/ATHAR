import { rmSync } from "node:fs";
import { dirname } from "node:path";
import { chromium, expect, test, type Page } from "@playwright/test";
import { filmed, filmOf } from "./film";
import { open, person } from "./hand";

const coach = (page: Page) => page.getByRole("complementary", { name: "Coach" });
/** Slow at both ends, as a hand is. */
const eased = (part: number) => (1 - Math.cos(Math.PI * part)) / 2;
/** There and back in `ms`, from 0 to 1. */
const pass = (at: number, ms: number) => {
  const part = (at % ms) / (ms / 2);
  return eased(part < 1 ? part : 2 - part);
};

test("a gesture is read in front of the camera, and only its path leaves the page", async ({ browser, baseURL }) => {
  // without a graphics card the hand is read a few times a second: the passes are slow enough for that
  test.setTimeout(180_000);
  const film = await filmOf(browser, (ms) => ({ x: 0.25 + 0.5 * pass(ms, 3000), y: 0.55 }), 3000);
  const watched = await chromium.launch({ channel: process.env.E2E_CHANNEL, args: filmed(film) });
  try {
    const page = await person(watched, baseURL!, "learner");
    const went: { url: string; body: string | null }[] = [];
    page.on("request", (one) => went.push({ url: one.url(), body: one.postData() }));
    await open(page, "/workshops");
    await page.getByRole("link", { name: "From edge to edge" }).click();
    await expect(page.locator("video")).toHaveJSProperty("srcObject", null); // nothing is on before it is asked for

    await page.getByRole("button", { name: "Use the camera" }).click();
    await expect(page.getByText("Camera on")).toBeVisible();
    await expect(page.getByText("Your hand is seen.")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: /^(Begin|Once more)$/ }).click();
    await expect(page.getByText(/^[1-9]\d? of 16$/)).toBeVisible({ timeout: 20_000 });
    // the sixteenth pass is the end of it: nobody goes back to the keyboard to ask for the check
    await expect(coach(page)).toContainText("This gesture passes", { timeout: 60_000 });
    await expect(page.getByRole("img", { name: "16 of 16" })).toBeVisible();

    const site = new URL(baseURL!).origin;
    expect(went.filter(({ url }) => !url.startsWith(site) && !url.startsWith("blob:"))).toEqual([]);
    const sent = went.flatMap(({ url, body }) => (body && url.includes("/workshops/") ? [JSON.parse(body)] : []));
    expect(sent.length).toBeGreaterThan(0);
    for (const { state } of sent) {
      expect(Object.keys(state)).toEqual(["trace"]);
      for (const point of state.trace)
        expect(point.map((value: unknown) => typeof value)).toEqual(Array(4).fill("number"));
    }

    await page.getByRole("button", { name: "Turn the camera off" }).click();
    await expect(page.getByText("Camera on")).toBeHidden();
    await expect(page.locator("video")).toHaveJSProperty("srcObject", null);
    await open(page, "/workshops");
    await expect(page.getByRole("link", { name: /From edge to edge.*Passed/ })).toBeVisible();
  } finally {
    await watched.close();
    rmSync(dirname(film), { recursive: true });
  }
});

test("a browser whose graphics are off is told so before anything is asked for or fetched", async ({ page }) => {
  await page.addInitScript(() => {
    const real = OffscreenCanvas.prototype.getContext;
    OffscreenCanvas.prototype.getContext = function (this: OffscreenCanvas, kind: string, ...more: unknown[]) {
      return kind === "webgl2" ? null : Reflect.apply(real, this, [kind, ...more]);
    } as typeof real;
    navigator.mediaDevices.getUserMedia = () => {
      document.title = "the camera was asked for";
      return Promise.reject(new DOMException("", "NotAllowedError"));
    };
  });
  const fetched: string[] = [];
  page.on("request", (one) => fetched.push(one.url()));
  await open(page, "/workshops/zellige?challenge=even-blow");
  const before = fetched.length;
  await page.getByRole("button", { name: "Use the camera" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The reader needs the browser's graphics" })).toBeVisible();
  expect(await page.title()).not.toBe("the camera was asked for");
  expect(fetched.slice(before).filter((url) => /\.(task|wasm)(\?|$)/.test(url))).toEqual([]);
  // the same exercise is still there for a mouse
  await expect(page.getByRole("button", { name: "Use a mouse, a finger or a pen" })).toBeVisible();
});

test("without a camera the same gesture is made with the mouse", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotAllowedError"));
    // a slow device draws a picture well after the moment it is dated from. Here every picture is 20 ms late:
    // the first one of a gesture is then dated before it began, and the gesture used to be refused for it
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (each) => frame((at) => each(at - 20));
  });
  await open(page, "/workshops/zellige?challenge=even-blow");
  await page.getByRole("button", { name: "Use the camera" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The camera was refused for this page." })).toBeVisible();

  await page.getByRole("button", { name: "Use a mouse, a finger or a pen" }).click();
  await page.getByRole("button", { name: "Begin", exact: true }).click();
  const { x, y, width, height } = (await page.getByRole("img", { name: /^The path the exercise/ }).boundingBox())!;
  const began = Date.now();
  while (!(await coach(page).getByText("This gesture passes").isVisible()) && Date.now() - began < 30_000)
    await page.mouse.move(x + width / 2, y + height * (0.35 + 0.35 * pass(Date.now() - began, 800)));
  await expect(coach(page)).toContainText("This gesture passes");
});
