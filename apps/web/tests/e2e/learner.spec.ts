import { expect, test } from "@playwright/test";
import { open } from "./hand";

test("someone new learns: a lesson, a question, a cloth, and the wall that keeps them", async ({ page }) => {
  // the door, with something missing first
  await open(page, "/register");
  const join = page.getByRole("button", { name: "Create my account" });
  await join.click();
  await expect(page.locator("#name")).toBeFocused();
  await expect(page.locator("#name-error")).toBeVisible();
  await page.locator("#name").fill("Nour");
  await page.locator("#email").fill(`nour-${Date.now()}@tests.example`);
  await page.locator("#password").fill("a-long-passphrase-42");
  await join.click();
  await page.waitForURL((url) => url.pathname !== "/register");

  // a lesson, and its quiz marked by the server
  await open(page, "/courses/geometry-of-a-wall");
  await page.getByRole("main").getByRole("button", { name: "Start the course" }).click();
  await page.waitForURL("**/learn/geometry-of-a-wall/two-squares");
  const quiz = page.locator("#quiz");
  await quiz.locator('input[inputmode="decimal"]').fill("45");
  await quiz.getByLabel("90°", { exact: true }).check();
  await quiz.getByLabel("True", { exact: true }).check();
  await quiz.getByRole("button", { name: "Have it marked" }).click();
  await expect(quiz.getByRole("status")).toContainText("Passed: 100%");

  // the mentor answers from what it has read, and shows it
  const mentor = page.locator("#lesson-pane-mentor");
  await mentor.getByRole("textbox").fill("Why is the second square turned by 45 degrees?");
  await mentor.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(mentor.locator("[data-answer]").first()).toContainText("No language model wrote this answer");
  await expect(mentor.locator("[data-answer]").first().locator("ol li").first()).toBeVisible();

  // a note taken, then deleted: the row goes, and the keyboard stays where the list was
  await page.getByRole("tab", { name: "Notes" }).click();
  const notes = page.locator("#lesson-pane-notes");
  await notes.getByLabel("New note").fill("Half of a quarter turn.");
  await notes.getByRole("button", { name: "Keep this note" }).click();
  const remove = notes.getByRole("button", { name: /^Delete: Half of a quarter/ });
  await remove.press("Enter");
  await expect(notes.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
  await remove.press("Enter");
  await notes.getByRole("button", { name: "Delete", exact: true }).press("Enter");
  await expect(notes.getByText("No note on this lesson yet.")).toBeFocused();

  // a cloth at the loom
  await open(page, "/workshops/loom?challenge=plain-weave");
  await page.getByRole("button", { name: /^Treadle 1/ }).focus();
  for (const key of "12121212") await page.keyboard.press(key);
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("complementary", { name: "Coach" })).toContainText("This piece passes");

  // both are on the wall, and still there on another visit
  await page.goto("/dashboard");
  const main = page.getByRole("main");
  await expect(main).toContainText("Stars laid so far: 2 of");
  for (const star of ["One square, turned once", "One over, one under"])
    await expect(main.getByRole("link", { name: new RegExp(`^${star}.*(Laid on|Passed with)`) })).toBeAttached();
});

test("the page one goes back to knows what was learned in between", async ({ page }) => {
  await page.goto("/about");
  const joined = await page.request.post("/api/v1/auth/register", {
    data: { full_name: "Sami", email: `sami-${Date.now()}@tests.example`, password: "a-long-passphrase-42" },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(joined.ok()).toBe(true);

  // from page to page by their links, as the router keeps them
  await open(page, "/dashboard");
  const main = page.getByRole("main");
  await expect(main).toContainText("Nothing is laid yet");
  await page.getByRole("banner").getByRole("link", { name: "Studios", exact: true }).click();
  await page.waitForURL("**/workshops");
  const loom = main.getByRole("listitem").filter({ hasText: "One over, one under" });
  await expect(loom.last()).not.toContainText("Passed");
  await main.locator('a[href^="/workshops/loom"]').first().click();
  await page.getByRole("button", { name: /^Treadle 1/ }).focus();
  for (const key of "12121212") await page.keyboard.press(key);
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("complementary", { name: "Coach" })).toContainText("This piece passes");

  await page.getByRole("banner").getByRole("link", { name: "Films", exact: true }).click();
  await page.waitForURL("**/films");
  await page.goBack();
  const exercises = page.getByRole("navigation", { name: "Exercises" });
  await expect(exercises.getByRole("button", { name: /One over, one under/ })).toContainText("Already passed");
  await expect(page.getByText("8 picks woven")).toBeVisible();
  await page.goBack();
  await page.waitForURL("**/workshops");
  await expect(loom.last()).toContainText("Passed");
  await page.goBack();
  await page.waitForURL("**/dashboard");
  await expect(main).toContainText("Stars laid so far: 1 of");

  // a lesson finished, then left for the next one
  await open(page, "/courses/geometry-of-a-wall");
  await main.getByRole("button", { name: "Start the course" }).click();
  await page.waitForURL("**/two-squares");
  await page.locator('#quiz input[inputmode="decimal"]').fill("45");
  await page.locator("#quiz").getByLabel("90°", { exact: true }).check();
  await page.locator("#quiz").getByLabel("True", { exact: true }).check();
  await page.locator("#quiz").getByRole("button", { name: "Have it marked" }).click();
  await expect(page.locator("#quiz").getByRole("status")).toContainText("Passed: 100%");
  await main.getByRole("navigation", { name: "The lessons of this course" }).getByRole("link").nth(1).click();
  await page.waitForURL((url) => url.pathname.startsWith("/learn/") && !url.pathname.endsWith("/two-squares"));
  await page.goBack();
  await expect(main.getByText("Lesson finished", { exact: true }).first()).toBeVisible();

  // a name changed, then left for the atlas
  await open(page, "/profile");
  await page.locator("#name").fill("Sami of Fez");
  await main.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Account" })).toContainText("Sami");
  await page.getByRole("banner").getByRole("link", { name: "Atlas", exact: true }).click();
  await page.waitForURL("**/crafts");
  await page.goBack();
  await expect(page.locator("#name")).toHaveValue("Sami of Fez");
});
