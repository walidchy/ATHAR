import { expect, test, type Page } from "@playwright/test";
import { open, person, tabTo } from "./hand";

const coach = (page: Page) => page.getByRole("complementary", { name: "Coach" });

/** What its practitioner says a learner does there. */
const TEACHES =
  "You cut glazed tiles with the menqach from the first week: squares, then almonds, then the eight-pointed star. " +
  "At the end you set a small panel face down and turn it to the light.";
/** How each of the two is reached: told to the other with a yes, and to nobody before. */
const CONTACT = "0600 000 000";
const REACH = "0700 000 000";

/**
 * A few letters no earlier run has used: a site that already runs may hold the names of one. Letters, because a row
 * of figures in what everybody reads of a place is taken for a telephone number.
 */
const once = () => Array.from(String(Date.now()), (figure) => "abcdefghij"[Number(figure)]).join("");

/** Fills the form that opens a place: all of it but the two statements. */
async function written(page: Page, maker: string) {
  await page.locator("#place-maker").fill(maker);
  await page.locator("#place-city").fill("Fez");
  await page.locator("#place-language-ary").check();
  await page.locator("#place-language-fr").check();
  await page.locator("#place-teaches").fill(TEACHES);
  await page.locator("#place-rhythm").fill("Two afternoons a week, for three months");
  await page.locator("#place-pay-stipend").check();
  await page.locator("#place-contact").fill(CONTACT);
}

/** A reviewer lets the place of `maker` in. Gives back the address of its page. */
async function letIn(reviewer: Page, maker: string) {
  await open(reviewer, "/review");
  const card = reviewer.getByRole("listitem").filter({ hasText: maker });
  await card.getByRole("button", { name: "Let it in" }).click();
  const asked = card.getByRole("group", { name: "Put this place on the list?" });
  await expect(asked.getByRole("button", { name: "Cancel" })).toBeFocused();
  await asked.getByRole("button", { name: "Let it in" }).click();
  await expect(reviewer.locator("#places-title")).toBeFocused();
  return (await reviewer.getByRole("link", { name: "Open its page" }).getAttribute("href"))!;
}

test("a place is opened, let in, asked for, and followed in a notebook to its end", async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  const maker = `Workshop of the blue door ${once()}`;
  const cloth = `A zigzag twill ${Date.now()}`;

  const teacher = await person(browser, baseURL!, "artisan");
  await open(teacher, "/apprenticeships/open?craft=zellige-fes");
  // the page of a craft sends its practitioners here with the craft chosen, and the account lends its name
  await expect(teacher.locator("#place-craft")).toHaveValue("zellige-fes");
  await expect(teacher.locator("#place-maker")).toHaveValue("Demo contributor");
  const send = teacher.getByRole("button", { name: "Send to a reviewer" });
  await send.click();
  await expect(teacher.locator("#place-city")).toBeFocused(); // what is missing first takes the keyboard
  await written(teacher, maker);
  // a telephone number is refused wherever everybody would read it
  await teacher.locator("#place-rhythm").fill(`Two afternoons a week, call ${CONTACT}`);
  await teacher.locator("#place-own").check();
  await teacher.locator("#place-agreed").check();
  await send.click();
  await expect(teacher.locator("#place-rhythm")).toBeFocused();
  await expect(teacher.locator("#place-rhythm-error")).toContainText("belongs in the field for it");
  await teacher.locator("#place-rhythm").fill("Two afternoons a week, for three months");
  await send.click();
  await expect(teacher.getByRole("heading", { name: "Your place waits for a reviewer" })).toBeVisible();
  await teacher.getByRole("link", { name: "See its page" }).click();
  await expect(teacher.getByText("Only you and the reviewers see this page for now.")).toBeVisible();
  const address = new URL(teacher.url()).pathname;

  // nobody else finds it before a second person has read it
  const visitor = await person(browser, baseURL!);
  await open(visitor, "/apprenticeships");
  await expect(visitor.getByText(maker)).toHaveCount(0);
  expect((await visitor.goto(address))!.status()).toBe(404);

  const reviewer = await person(browser, baseURL!, "reviewer");
  await open(reviewer, "/review");
  // the queue is five lists long: its first line says that a place waits, and leads to it
  await reviewer
    .getByRole("navigation", { name: "What waits" })
    .getByRole("link", { name: /^Places [1-9]/ })
    .click();
  await expect(reviewer.locator("#places-title")).toBeFocused();
  const waiting = reviewer.getByRole("listitem").filter({ hasText: maker });
  await expect(waiting).toContainText(CONTACT); // a reviewer reads how the practitioner is reached
  await expect(waiting).toContainText("Learners are told it is a sample."); // the account is a demonstration
  expect(await letIn(reviewer, maker)).toBe(address);

  // on the list it says what it is, and how to reach its practitioner is nowhere in the page
  await open(visitor, "/apprenticeships");
  const row = visitor.getByRole("listitem").filter({ hasText: maker });
  await expect(row).toContainText("1 place left of 1");
  await expect(row).toContainText("nobody teaches there");
  await row.getByRole("link", { name: maker }).click();
  await expect(visitor.getByRole("heading", { name: maker, level: 1 })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Sign in to ask" })).toBeVisible();
  expect(await visitor.content()).not.toContain(CONTACT);

  // a learner weaves a cloth of their own at the open loom and keeps it, to have a piece to show:
  // an exercise that is passed leaves a star, a piece that is kept is a free one, or a model
  const learner = await person(browser, baseURL!, "learner");
  await open(learner, "/workshops/loom?challenge=free");
  await tabTo(learner, learner.getByRole("button", { name: /^Treadle 1/ }));
  for (const key of "123432123432") await learner.keyboard.press(key);
  await learner.keyboard.press("Control+Enter");
  await expect(coach(learner)).toContainText("This piece passes");
  await learner.getByLabel("Name of the piece").fill(cloth);
  await learner.getByRole("button", { name: "Keep this piece" }).click();
  await expect(coach(learner)).toContainText("Kept in your portfolio.");

  // they ask: who they are, how to reach them, and that they are of age
  await open(learner, address);
  expect(await learner.content()).not.toContain(CONTACT);
  const ask = learner.getByRole("button", { name: "Send the request" });
  await ask.click();
  await expect(learner.locator("#ask-message")).toBeFocused();
  await learner
    .locator("#ask-message")
    .fill("I wove for two winters with my aunt, and I have cut zellige at the bench of ATHAR for a month.");
  await learner.locator("#ask-reach").fill(REACH);
  await ask.click();
  await expect(learner.locator("#ask-adult")).toBeFocused(); // nothing leaves without it
  await learner.locator("#ask-adult").check();
  await ask.click();
  await expect(learner.getByRole("heading", { name: "Your request waits for an answer" })).toBeVisible();

  // the practitioner reads the request, not yet how to reach its learner, and says yes
  await open(teacher, address);
  const request = teacher.getByRole("listitem").filter({ hasText: "Demo learner" });
  await expect(request).toContainText("I wove for two winters with my aunt");
  expect(await teacher.content()).not.toContain(REACH);
  await request.getByRole("button", { name: "Say yes" }).click();
  const yes = request.getByRole("group", { name: /^Say yes to .Demo learner.\?$/ });
  await yes.getByLabel("A word with your answer").fill("Come on Tuesday at three, with an apron.");
  await yes.getByRole("button", { name: "Say yes" }).click();
  await expect(request.getByRole("heading", { name: "Demo learner" })).toBeFocused();
  await expect(request).toContainText(REACH);
  await expect(teacher.getByText("Every place is taken")).toBeVisible(); // the head of the page counts again

  // the learner reads the answer and how to reach the practitioner, in the notebook the two now share
  await open(learner, address);
  await expect(learner.getByRole("heading", { name: "The answer is yes" })).toBeVisible();
  await expect(learner.getByText("Come on Tuesday at three, with an apron.")).toBeVisible();
  await learner.getByRole("link", { name: "Open the notebook" }).click();
  await expect(learner.getByRole("heading", { name: "Notebook", level: 1 })).toBeVisible();
  const reaching = learner.getByRole("region", { name: "Reaching each other" });
  await expect(reaching).toContainText(CONTACT);
  await expect(reaching).toContainText(REACH);
  const notebook = new URL(learner.url()).pathname;
  // nobody else opens it, signed in or not
  expect((await reviewer.goto(notebook))!.status()).toBe(404);
  await visitor.goto(notebook);
  await expect(visitor).toHaveURL(/\/login/);

  // a note, then the cloth, shown without being made public
  const lines = learner.getByRole("region", { name: "What was written" });
  const write = learner.getByRole("button", { name: "Write it down" });
  await write.click();
  await expect(learner.locator("#write-text")).toBeFocused();
  await learner.locator("#write-text").fill("First afternoon: I cut twelve squares, four of them true.");
  await write.click();
  await expect(lines).toContainText("I cut twelve squares");
  await learner.locator("#write-kind-piece").check();
  await learner.locator("#write-piece").selectOption({ label: cloth });
  await learner.locator("#write-text").fill("The cloth I told you about.");
  await write.click();
  const shown = lines.getByRole("listitem").filter({ hasText: cloth });
  await expect(shown.getByRole("img", { name: `The piece “${cloth}”` })).toBeVisible();

  // the practitioner writes under the piece, and writes down what was paid
  await open(teacher, notebook);
  const seen = teacher
    .getByRole("region", { name: "What was written" })
    .getByRole("listitem")
    .filter({ hasText: cloth });
  await expect(seen.getByRole("img", { name: `The piece “${cloth}”` })).toBeVisible();
  await seen.getByRole("button", { name: "Write under this piece" }).click();
  await seen.getByLabel("Your remark").fill("The selvedge is even. Beat a little harder.");
  await seen.getByRole("button", { name: "Add it" }).click();
  await expect(seen).toContainText("Beat a little harder.");
  await expect(teacher.locator("#write-kind-piece")).toHaveCount(0); // a piece is the learner's to show
  await teacher.locator("#write-kind-payment").check();
  await expect(teacher.locator("#write-payer-practitioner")).toBeChecked(); // a stipend is paid by the practitioner
  const down = teacher.getByRole("button", { name: "Write it down" });
  await teacher.locator("#write-amount").fill("12,345");
  await down.click();
  await expect(teacher.locator("#write-amount")).toBeFocused(); // a sum has two decimals at most
  await teacher.locator("#write-amount").fill("1 200,50");
  await down.click();
  const paid = teacher.getByRole("listitem").filter({ hasText: "the practitioner paid" });
  await expect(paid).toContainText("1,200.50");
  await expect(paid).toContainText("Not confirmed yet");
  await expect(paid.getByRole("button", { name: "Yes, this was paid" })).toHaveCount(0); // one does not confirm oneself
  await expect(teacher.getByRole("region", { name: "What was paid" })).toContainText("said by one only");

  // the learner confirms it, and only then does it count as agreed
  await open(learner, notebook);
  const due = learner.getByRole("listitem").filter({ hasText: "the practitioner paid" });
  await due.getByRole("button", { name: "Yes, this was paid" }).click();
  await expect(due).toContainText("Confirmed by both");
  await expect(learner.getByRole("region", { name: "What was paid" })).toContainText("agreed by both");
  // what the other has answered, or both have agreed, stays
  await expect(due.getByRole("button", { name: "Take this line out" })).toHaveCount(0);
  await expect(
    learner.getByRole("listitem").filter({ hasText: cloth }).getByRole("button", { name: "Take this line out" }),
  ).toHaveCount(0);

  // either of the two ends it: the notebook stays to be read, and the place is free again
  await learner.getByRole("button", { name: "End the apprenticeship" }).click();
  await learner
    .getByRole("group", { name: "End this apprenticeship?" })
    .getByRole("button", { name: "End it" })
    .click();
  await expect(learner.getByText("This apprenticeship ended on")).toBeVisible();
  await expect(learner.getByRole("button", { name: "Write it down" })).toHaveCount(0);
  await expect(learner.getByRole("region", { name: "What was written" })).toContainText("I cut twelve squares");
  await open(visitor, address);
  await expect(visitor.getByText("1 place left of 1")).toBeVisible();

  // a place where somebody has learned is closed, not deleted: the notebook is the learner's too
  await open(teacher, address);
  const keeper = teacher.getByRole("region", { name: "This place", exact: true });
  await expect(keeper).toContainText("This place can be closed, not deleted.");
  await expect(keeper.getByRole("button", { name: "Delete the place" })).toHaveCount(0);
  await keeper.getByRole("button", { name: "Close the place" }).click();
  await keeper
    .getByRole("group", { name: "Close this place?" })
    .getByRole("button", { name: "Close the place" })
    .click();
  await expect(teacher.getByText("This place is closed")).toBeVisible();
  await expect(keeper).toContainText("This place is kept, and cannot be deleted.");
  await open(visitor, "/apprenticeships");
  await expect(visitor.getByText(maker)).toHaveCount(0);
});

test("a place a reader reports leaves the list until a reviewer has read it again", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const maker = `Workshop of the green gate ${once()}`;
  const teacher = await person(browser, baseURL!, "artisan");
  await open(teacher, "/apprenticeships/open?craft=zellige-fes");
  await written(teacher, maker);
  await teacher.locator("#place-own").check();
  await teacher.locator("#place-agreed").check();
  await teacher.getByRole("button", { name: "Send to a reviewer" }).click();
  await expect(teacher.getByRole("heading", { name: "Your place waits for a reviewer" })).toBeVisible();
  const reviewer = await person(browser, baseURL!, "reviewer");
  const address = await letIn(reviewer, maker);

  // a reader says what is wrong, in more than a word
  const reader = await person(browser, baseURL!, "learner");
  await open(reader, address);
  await reader.getByRole("button", { name: "Tell the reviewers about this place" }).click();
  await expect(reader.locator("#report-reason")).toBeFocused();
  const tell = reader.getByRole("button", { name: "Send to the reviewers" });
  await reader.locator("#report-reason").fill("Money asked");
  await tell.click();
  await expect(reader.locator("#report-reason-error")).toContainText("Say more about it");
  await reader.locator("#report-reason").fill("I was asked for money before any meeting, by telephone.");
  await tell.click();
  await expect(reader.getByText("The reviewers have your report.")).toBeVisible();
  await reader.reload();
  await expect(reader.getByText("The reviewers have your report.")).toBeVisible(); // once is enough

  // the practitioner is not told who wrote it, and the place stays on the list until a reviewer has decided
  await open(teacher, address);
  await expect(teacher.getByText("I was asked for money")).toHaveCount(0);
  await open(reviewer, "/review");
  const report = reviewer
    .getByRole("region", { name: "Reports about a place" })
    .getByRole("listitem")
    .filter({ hasText: maker });
  await expect(report).toContainText("I was asked for money before any meeting, by telephone.");
  await expect(report).toContainText("Demo learner");
  await report.getByRole("button", { name: "Take the place off the list" }).click();
  const off = report.getByRole("group", { name: "Take this place off the list?" });
  await off.getByLabel("What you found").fill("Learners must not be asked for money before they have met you.");
  await off.getByRole("button", { name: "Take the place off the list" }).click();
  await expect(reviewer.locator("#reports-title")).toBeFocused();

  // off the list for everybody, and its practitioner reads why
  const visitor = await person(browser, baseURL!);
  await open(visitor, "/apprenticeships");
  await expect(visitor.getByText(maker)).toHaveCount(0);
  expect((await visitor.goto(address))!.status()).toBe(404);
  await open(teacher, address);
  await expect(teacher.getByText("The reviewers took this place off the list after a report.")).toBeVisible();
  await expect(teacher.getByText("Learners must not be asked for money before they have met you.")).toBeVisible();

  // it waits among the places, to be let in again or declined
  const again = reviewer
    .getByRole("region", { name: "Places beside a practitioner" })
    .getByRole("listitem")
    .filter({ hasText: maker });
  await expect(again).toContainText("after a report");
  await again.getByRole("button", { name: "Decline" }).click();
  await again.getByRole("group", { name: "Decline this place?" }).getByRole("button", { name: "Decline" }).click();
  await expect(reviewer.locator("#places-title")).toBeFocused();
  await open(teacher, address);
  await expect(teacher.getByText("A reviewer did not let this place in.")).toBeVisible();

  // nobody has learned there: its practitioner deletes it, and is taken back to the places
  await teacher.getByRole("button", { name: "Delete the place" }).click();
  const gone = teacher.getByRole("group", { name: "Delete this place?" });
  await expect(gone.getByRole("button", { name: "Keep it" })).toBeFocused();
  await gone.getByRole("button", { name: "Delete the place" }).click();
  await expect(teacher).toHaveURL(/\/apprenticeships$/);
  await expect(teacher.getByText("The place was deleted.")).toBeVisible();
  expect((await teacher.goto(address))!.status()).toBe(404);
});
