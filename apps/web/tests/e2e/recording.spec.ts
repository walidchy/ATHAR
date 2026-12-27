import { expect, test } from "@playwright/test";
import { open, person, tabTo } from "./hand";

const TOLD = `[0:00] D'abord, on trace deux carrés égaux avec la règle et le compas.
[0:07] Ensuite, on tourne le deuxième carré de 45 degrés pour obtenir l'étoile à huit pointes.
[0:14] Enfin, on taille la pièce au marteau. Attention aux éclats, portez toujours des lunettes.`;
/** Twenty seconds of silence, enough for a player to move in. */
const VOICE = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from(Uint32Array.of(36 + 320_000).buffer),
  Buffer.from("WAVEfmt "),
  Buffer.from(Uint32Array.of(16, 0x00010001, 8_000, 16_000, 0x00100002).buffer),
  Buffer.from("data"),
  Buffer.from(Uint32Array.of(320_000).buffer),
  Buffer.alloc(320_000),
]);
/** its own name: a site that already runs may hold the one of an earlier run */
const TITLE = `Tracer une étoile à huit pointes ${Date.now()}`;

test("what an artisan tells is a lesson once a reviewer agrees, and an exercise", async ({ browser, baseURL }) => {
  test.setTimeout(150_000);

  // told in words, each permission given by hand
  const artisan = await person(browser, baseURL!, "artisan");
  await open(artisan, "/studio/new?craft=zellige-tetouan");
  const start = artisan.getByRole("main").locator("form button[type=submit]");
  await start.click();
  await expect(artisan.locator("#file")).toBeFocused();
  await artisan.locator("#words").fill(TOLD);
  await artisan.locator("#language").selectOption("fr");
  await artisan.locator("#title").fill(TITLE);
  await artisan.locator("#creator").fill("Atelier de test");
  for (const box of ["#consent", "#processing", "#publication"]) await artisan.locator(box).check();
  await start.click();
  await artisan.waitForURL(/\/studio\/[0-9a-f-]{36}$/);

  // the server drafts the steps; the author reads the words before anybody else does
  await expect(artisan.locator('input[id^="step-"][id$="-title"]')).toHaveCount(3, { timeout: 60_000 });
  const hand = artisan.getByRole("button", { name: "Send for review" });
  await hand.click();
  await expect(artisan.locator("#send-problem")).not.toBeEmpty();
  await artisan.locator("#words-checked").check();
  const save = artisan.getByRole("button", { name: "Save the words" });
  await save.press("Enter");
  await expect(artisan.locator("#words-title + p")).toContainText("confirmed");
  await expect(save).toBeFocused();
  await hand.press("Enter");
  await expect(artisan.getByRole("main").locator("header .chip").first()).toHaveText(/With a reviewer/);
  // the button that sent it is gone: the sentence that says what comes next has the keyboard
  await expect(artisan.locator("#bench-next")).toBeFocused();

  // a second person answers four questions, then publishes
  const reviewer = await person(browser, baseURL!, "reviewer");
  await open(reviewer, "/review");
  await reviewer.getByRole("link", { name: TITLE, exact: true }).click();
  const publish = reviewer.locator("#decide-publish");
  await publish.click();
  await expect(reviewer.locator("#points-error")).toBeVisible();
  for (const point of ["accuracy", "safety", "sources", "respect"]) await reviewer.locator(`#point-${point}`).check();
  await publish.click();
  const lesson = reviewer.getByRole("main").locator("header a.btn-env");
  await expect(lesson).toBeVisible();
  const course = (await lesson.getAttribute("href"))!;

  // anyone can read it now, and put its gestures back in order with the keyboard alone
  const reader = await person(browser, baseURL!);
  await open(reader, course);
  await expect(reader.getByRole("heading", { level: 1 })).toContainText("Tracer une étoile");
  await open(reader, course.replace("/courses/recording-", "/workshops/bench-"));
  const tray = reader.getByRole("region", { name: /^Steps to place/ });
  const line = reader.getByRole("region", { name: /^Your order/ });
  await tabTo(reader, tray.getByRole("button").first());
  // laid as they come, then moved: the focus follows each step to its place
  for (let i = 0; i < 3; i++) await reader.keyboard.press("Enter");
  await expect(line.getByRole("listitem")).toHaveCount(3);
  for (const step of [/taille la pièce/, /tourne le deuxième/, /trace deux carrés/]) {
    const up = line
      .getByRole("listitem")
      .filter({ hasText: step })
      .getByRole("button", { name: /^Move earlier/ });
    await up.focus();
    for (let i = 0; i < 2; i++) await reader.keyboard.press("Enter");
    await expect(up).toBeFocused();
    await expect(line.getByRole("listitem").first()).toContainText(step);
  }
  await reader.keyboard.press("Control+Enter");
  await expect(reader.getByRole("complementary", { name: "Coach" })).toContainText("This piece passes");
});

test("the line being said is marked while its author listens", async ({ browser, baseURL }) => {
  const artisan = await person(browser, baseURL!, "artisan");
  await open(artisan, "/studio/new?craft=zellige-tetouan");
  await artisan.locator("#file").setInputFiles({ name: "voice.wav", mimeType: "audio/wav", buffer: VOICE });
  await artisan.locator("#words").fill(TOLD);
  await artisan.locator("#language").selectOption("fr");
  await artisan.locator("#title").fill(`${TITLE}, à voix haute`);
  await artisan.locator("#creator").fill("Atelier de test");
  for (const box of ["#consent", "#processing"]) await artisan.locator(box).check();
  await artisan.locator("section[aria-labelledby=part-file] svg.lucide-check").waitFor();
  await artisan.getByRole("main").locator("form button[type=submit]").click();
  await artisan.waitForURL(/\/studio\/[0-9a-f-]{36}$/);
  await expect(artisan.locator('input[id^="step-"][id$="-title"]')).toHaveCount(3, { timeout: 60_000 });

  const words = artisan.getByRole("region", { name: "What is said" });
  const moment = (time: string) => words.getByRole("button", { name: new RegExp(`${time}$`) });
  for (const time of ["0:07", "0:14", "0:00"]) {
    await moment(time).click();
    await expect(moment(time)).toHaveAttribute("aria-current", "true");
    await expect(words.locator('[aria-current="true"]')).toHaveCount(1);
  }
});
