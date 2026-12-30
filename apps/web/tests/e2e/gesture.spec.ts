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

test("a gesture shown to the camera is an exercise once a reviewer has let it in", async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  /** its own name: a site that already runs may hold the one of an earlier run */
  const title = `The blow that splits the tile ${Date.now()}`;
  // a blow comes down and goes back up in a little over two seconds: a reader without a graphics card sees each one
  const film = await filmOf(browser, (ms) => ({ x: 0.5, y: 0.4 + 0.3 * pass(ms, 2400) }), 2400);
  const watched = await chromium.launch({ channel: process.env.E2E_CHANNEL, args: filmed(film) });
  try {
    const giver = await person(watched, baseURL!, "artisan");
    const went: { url: string; body: string | null }[] = [];
    giver.on("request", (one) => went.push({ url: one.url(), body: one.postData() }));
    await open(giver, "/contribute?tab=gesture");
    await giver.locator("#give-times").selectOption("10");
    // a gesture is given by a hand: nothing stands in for it here
    await expect(giver.getByRole("button", { name: "Use a mouse, a finger or a pen" })).toHaveCount(0);
    await giver.getByRole("button", { name: "Use the camera" }).click();
    await expect(giver.getByText("Your hand is seen.")).toBeVisible({ timeout: 60_000 });
    await giver.getByRole("button", { name: /^(Begin|Once more)$/ }).click();
    // stopped after a few blows: too few to show how one is repeated, and the page says so
    await expect(giver.getByText(/^[2-5] of 10$/)).toBeVisible({ timeout: 60_000 });
    await giver.getByRole("button", { name: "Stop" }).click();
    const lack = giver.getByText("Too few movements were read");
    await expect(lack).toBeVisible();
    // made again: what was said of the first try goes as the second begins
    await giver.getByRole("button", { name: /^(Begin|Once more)$/ }).click();
    await expect(lack).toHaveCount(0);
    // the tenth blow ends it, and the server says what it read before anything is asked about it
    await expect(giver.getByText("10 movements were read.")).toBeVisible({ timeout: 90_000 });

    await giver.locator("#give-title").fill(title);
    await giver.locator("#give-note").fill("Let the hammer fall by its own weight.");
    const send = giver.getByRole("button", { name: "Send to a reviewer" });
    await send.click();
    await expect(giver.locator("#give-own")).toBeFocused(); // nothing leaves without its maker's word
    await giver.locator("#give-own").check();
    await giver.locator("#give-agreed").check();
    await send.click();
    // the title keeps its own direction inside the sentence, whatever language either is written in
    await expect(giver.getByRole("heading", { name: `Received: \u2068${title}\u2069` })).toBeVisible();
    await expect(giver.locator("video")).toHaveCount(0); // the camera went with the form
    const mine = giver.getByRole("listitem").filter({ hasText: title });
    await expect(mine).toContainText("With a reviewer");

    // what left the page: the path, in numbers, to this site and nowhere else
    const site = new URL(baseURL!).origin;
    expect(went.filter(({ url }) => !url.startsWith(site) && !url.startsWith("blob:"))).toEqual([]);
    const sent = went.flatMap(({ url, body }) =>
      body && /\/gestures(\/read)?$/.test(new URL(url).pathname) ? [JSON.parse(body)] : [],
    );
    expect(sent.length).toBe(3); // two gestures were read, and one was given
    for (const { trace } of sent)
      for (const point of trace) expect(point.map((value: unknown) => typeof value)).toEqual(Array(4).fill("number"));

    // nobody finds it at the bench before a second person has looked at it
    const reviewer = await person(browser, baseURL!, "reviewer");
    await open(reviewer, "/workshops/zellige");
    await expect(reviewer.getByText(title)).toHaveCount(0);
    await open(reviewer, "/review");
    const card = reviewer.getByRole("listitem").filter({ hasText: title });
    await expect(card.getByRole("img", { name: "The line the hand followed" })).toBeVisible();
    await expect(card).toContainText("Movements: 10");
    await expect(card).toContainText("Learners are told it is a sample."); // the account is a demonstration
    await card.getByRole("button", { name: "Let it in" }).click();
    const asked = card.getByRole("group", { name: "Let this gesture in at the bench?" });
    await expect(asked.getByRole("button", { name: "Cancel" })).toBeFocused();
    await asked.getByRole("button", { name: "Let it in" }).click();
    await expect(reviewer.locator("#gestures-title")).toBeFocused();

    // it is an exercise among the others, and says whose it is
    await reviewer.getByRole("link", { name: "Open it at the bench" }).click();
    await expect(reviewer.getByRole("heading", { name: title })).toBeVisible();
    await expect(coach(reviewer)).toContainText("A sample gesture");
    await expect(coach(reviewer)).toContainText("Let the hammer fall by its own weight.");
    await expect(coach(reviewer)).toContainText("No practitioner made it.");
    await expect(coach(reviewer).getByRole("img", { name: "10 of 10" })).toBeVisible();

    // its maker takes it back alone, and it leaves the bench with that
    await open(giver, "/contribute?tab=gesture");
    await expect(mine).toContainText("At the bench");
    await mine.getByRole("button", { name: "Take it back" }).click();
    await mine
      .getByRole("group", { name: "Take this gesture back?" })
      .getByRole("button", { name: "Take it back" })
      .click();
    await expect(mine).toContainText("Taken back");
    await open(reviewer, "/workshops/zellige");
    await expect(reviewer.getByText(title)).toHaveCount(0);
    await mine.getByRole("button", { name: "Delete" }).click();
    await mine.getByRole("group", { name: "Delete this gesture?" }).getByRole("button", { name: "Delete" }).click();
    await expect(mine).toHaveCount(0);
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
