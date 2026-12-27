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
