import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { LYING, seen, type Mm3 } from "@/lib/joinery";
import { onBench, open, person, tabTo } from "./hand";
import { heldUp } from "./held";

/** The solved exercises the engine itself is tested with. */
const golden = <T>(bench: string, challenge: string) =>
  (
    JSON.parse(readFileSync(`../../content/simulations/golden/${bench}.json`, "utf8")) as {
      cases: (T & { challenge: string; name: string })[];
    }
  ).cases.find((one) => one.challenge === challenge && one.name === "solution")!;

const coach = (page: Page) => page.getByRole("complementary", { name: "Coach" });

/** Carries a piece from the tray with the mouse, and lets go a little off its place: the bench finds the exact one. */
async function carry(page: Page, shape: RegExp, { x, y }: { x: number; y: number }) {
  await page.getByRole("button", { name: shape }).hover();
  await page.mouse.down();
  await page.mouse.move(...(await onBench(page, { x: x * 1.04, y: y * 1.04 })), { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("[data-tile]:focus"), "the piece just laid can be turned with R").toHaveCount(1);
}

test("a ring of almonds is closed with the mouse, in full screen", async ({ page }) => {
  const { tiles } = golden<{ tiles: { x: number; y: number }[] }>("zellige", "almond-ring");
  await open(page, "/workshops/zellige?challenge=almond-ring");
  await page.getByRole("button", { name: "Full screen" }).click();
  // finding the place of each piece is the exercise: the bench does not lay the others
  await carry(page, /^Add/, tiles[0]);
  await expect(page.getByRole("button", { name: "Repeat around the centre" })).toHaveCount(0);
  // a piece carried back to the others is one of them again
  await page.mouse.move(...(await onBench(page, tiles[0])));
  await page.mouse.down();
  await page.getByRole("button", { name: /^Add/ }).hover();
  await page.mouse.up();
  await expect(page.locator("[data-tile]")).toHaveCount(0);
  await carry(page, /^Add/, tiles[0]);
  for (const tile of tiles.slice(1)) await carry(page, /^Add/, tile);
  // a page in full screen lets the words of a button be selected, unless it says otherwise
  expect(await page.evaluate(() => getSelection()?.type), "the words on the way are left alone").toBe("None");
  await page.getByRole("button", { name: "Check my work" }).click();
  await expect(coach(page)).toContainText("This piece passes");
  // a browser draws only what is inside the part that fills the screen: what the bench says is said in there
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(":fullscreen").getByText("Undo brings your work back.")).toBeVisible();
});

test("a panel is mended with a hand before the camera, and nothing of the hand is sent", async ({ page }) => {
  test.setTimeout(180_000);
  const { tiles } = golden<{ tiles: { id: string; x: number; y: number }[] }>("zellige", "repair-panel");
  const place = (id: string) => onBench(page, tiles.find((one) => one.id === id)!); // prettier-ignore
  const sent: { state: object }[] = [];
  page.on("request", (one) => one.url().endsWith("/validate") && sent.push(one.postDataJSON()));
  const hand = await heldUp(page);
  await open(page, "/workshops/zellige?challenge=repair-panel");
  await page.getByRole("button", { name: "With your hand", exact: true }).click();
  expect(await hand.isFilmed(), "nothing is on before it is asked for").toBe(false);
  await page.getByRole("button", { name: "Use the camera" }).click();
  await expect(page.getByText("Bring thumb and index together on a piece or a button.")).toBeVisible({
    timeout: 60_000,
  });

  // the hole: a piece from the tray, in the glaze it has to have
  await hand.press(page.getByRole("radio", { name: "Honey" }));
  await expect(page.getByRole("radio", { name: "Honey" })).toBeChecked();
  await hand.take(page.getByRole("button", { name: /^Add: Saft/ }));
  await expect(page.getByText("Lean your hand to turn it. Open your fingers to lay it.")).toBeVisible();
  await hand.bring(...(await place("x00w")));
  await hand.open();
  await expect(page.getByText("8 pieces", { exact: true })).toBeVisible();
  const overlaps = page.getByText(/^\d+ overlaps?$/);
  await expect(overlaps, "it lies on none of the others").toHaveText("3 overlaps");

  // the piece that lies the wrong way, over three others: lifted and brought back, it finds its place again
  await hand.take(page.locator('[data-tile="x00n"]'));
  await hand.bring(...(await onBench(page, { x: 0, y: 2.6 })));
  await hand.bring(...(await place("x00n")));
  await hand.open();
  await expect(overlaps).toHaveCount(0);

  // the glaze that breaks the order, and the check, are pressed like any button
  await hand.press(page.locator('[data-tile="k10"]'));
  await hand.press(page.getByRole("radio", { name: "Green" }));
  await hand.press(page.getByRole("button", { name: "Check my work" }));
  await expect(coach(page)).toContainText("This piece passes");
  expect(sent.map(({ state }) => Object.keys(state))).toEqual([["tiles"]]);

  await page.getByRole("button", { name: "Turn the camera off" }).click();
  await expect(page.getByText("Camera on")).toBeHidden();
  expect(await hand.isFilmed()).toBe(false);
});

test("a hand turns a piece with the wrist where the bench does not, and loses nothing when it goes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const hand = await heldUp(page);
  await open(page, "/workshops/zellige?challenge=swirl");
  await page.getByRole("button", { name: "With your hand", exact: true }).click();
  await page.getByRole("button", { name: "Use the camera" }).click();
  const free = page.getByText("Bring thumb and index together on a piece or a button.");
  await expect(free).toBeVisible({ timeout: 60_000 });
  const tray = page.getByRole("button", { name: /^Add: Saft/ });
  const laid = page.locator("[data-tile]");
  // beside the star, at mid height: a hand that leans there stays whole in the picture
  const aside = await onBench(page, { x: -4.3, y: 0.4 });

  // an eighth of a turn, and it is laid as it was shown
  await hand.take(tray);
  await hand.bring(...aside);
  const upright = await hand.slant();
  await hand.turn(true);
  await hand.open();
  await expect(laid).toHaveCount(1);
  await expect(tray).toContainText("7 left");
  expect(await hand.slant()).toBe((upright + 45) % 180);

  // a hand that leaves the picture leaves the piece where it lay
  const lies = () => laid.locator("polygon").first().getAttribute("points");
  const before = await lies();
  await hand.take(laid);
  await hand.bring(...(await onBench(page, { x: -3.7, y: 3.6 })));
  await hand.hide();
  await expect(page.getByText("Show one whole hand, with the light in front of you.")).toBeVisible();
  expect(await lies()).toBe(before);

  // and one carried back to the tray is in it again
  await hand.show();
  await expect(free).toBeVisible();
  await hand.take(laid);
  await hand.over(tray);
  await hand.open();
  await expect(laid).toHaveCount(0);
  await expect(tray).toContainText("8 left");
});

test("a model of the pattern book is made a ring at a time", async ({ browser, baseURL }) => {
  const { models } = JSON.parse(readFileSync("../../content/simulations/models/zellige.json", "utf8")) as {
    models: { id: string; drawing: { ring: number; x: number; y: number }[] }[];
  };
  const { drawing } = models.find((one) => one.id === "octagon-4")!;
  const ring = (n: number) => drawing.filter((tile) => tile.ring === n);

  const page = await person(browser, baseURL!, "learner");
  await open(page, "/workshops");
  await page.getByRole("link", { name: "Open the pattern book" }).first().click();
  await page.getByRole("link", { name: /^Octagon 4/ }).click();
  await expect(coach(page)).toContainText("24 pieces in 3 rings around a point");
  // a site that already runs may remember an earlier panel
  await page.getByRole("button", { name: "Start over" }).click();
  // the page says that Undo brings the work back: it says so above the bar, and lies on none of its buttons
  const said = page.getByText("Undo brings your work back.");
  await expect(said).toBeVisible();
  const [note, undo] = [await said.boundingBox(), await page.getByRole("button", { name: "Undo" }).boundingBox()];
  expect(note!.y + note!.height).toBeLessThanOrEqual(undo!.y);

  // the first almond lies there already: the second finds its place beside it, and the other six are its copies
  const laid = (n: number) => expect(page.getByText(`${n} pieces`, { exact: true })).toBeVisible();
  await carry(page, /^Add: Louza/, ring(0)[1]);
  await page.keyboard.press("a");
  await laid(7);
  await carry(page, /^Add: Square/, ring(1)[0]);
  await page.getByRole("button", { name: "Repeat around the centre" }).click();
  await laid(15);
  await carry(page, /^Add: Louza/, ring(2)[0]);
  await page.keyboard.press("a");
  await laid(23);
  await page.getByRole("button", { name: "Check my work" }).click();
  await expect(coach(page)).toContainText("This piece passes");

  // it is counted in the book, and the next plate is one press away
  await coach(page).getByRole("link", { name: "Next model: Octagon 5" }).last().click();
  await expect(coach(page).getByRole("heading", { name: "Octagon 5" })).toBeVisible();
  await coach(page).getByRole("link", { name: "Pattern book" }).click();
  await expect(page.getByText("Made: 1 of 48")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Octagon 4/ })).toContainText("Made");
});

test("a cloth of the pattern book is woven over its picture", async ({ browser, baseURL }) => {
  const page = await person(browser, baseURL!, "learner");
  await open(page, "/workshops/loom/models");
  await page.getByRole("link", { name: /^Small lozenges/ }).click();
  await expect(coach(page)).toContainText("31 rows on 4 treadles, with 1 yarn");
  await page.getByRole("button", { name: "Start over" }).click();
  // the count is shown, and after a repeat it is also said
  const woven = (rows: number) => expect(page.getByText(`${rows} picks woven`).first()).toBeVisible();
  await woven(0);

  // the wrong yarn, then the wrong treadle: each row is compared with the pale one it covers
  await page.getByRole("radio", { name: "Saffron" }).click();
  await page.getByRole("button", { name: /^Treadle 1/ }).focus();
  await page.keyboard.press("1");
  await expect(page.getByText("Row 1 leaves the model")).toBeAttached();
  await page.keyboard.press("Backspace");
  await page.getByRole("radio", { name: "Walnut brown" }).click();
  await page.getByRole("button", { name: /^Treadle 1/ }).focus();
  for (const key of "124") await page.keyboard.press(key);
  await expect(page.getByText("Row 3 leaves the model")).toBeAttached();
  await page.keyboard.press("Backspace");
  for (const key of "34") await page.keyboard.press(key);
  await expect(page.getByText(/leaves the model/)).toHaveCount(0);

  // there, back again, and the round goes on by itself: the row it begins with is woven once
  await page.keyboard.press("b");
  await woven(7);
  await page.keyboard.press("Backspace");
  await page.getByRole("button", { name: "Repeat these rows" }).click();
  await woven(31);
  await page.getByRole("button", { name: "Check my work" }).click();
  await expect(coach(page)).toContainText("This piece passes");
  await coach(page).getByRole("link", { name: "Pattern book" }).click();
  await expect(page.getByRole("link", { name: /^Small lozenges/ })).toContainText("Made");
});

test("a door of the pattern book is closed on its panels, then kept", async ({ browser, baseURL }) => {
  const { models } = JSON.parse(readFileSync("../../content/simulations/models/woodworking.json", "utf8")) as {
    models: { id: string; work: { slots: { id: string; at: Mm3 }[] } }[];
  };
  const { slots } = models.find((one) => one.id === "door-two")!.work;

  const page = await person(browser, baseURL!, "learner");
  await open(page, "/workshops/woodworking/models");
  await page.getByRole("link", { name: /^Door with two panels/ }).click();
  await expect(coach(page)).toContainText("7 parts, 14 joints");
  await page.getByRole("button", { name: "Start over" }).click();
  const closed = (joints: number) => expect(page.getByText(`${joints} of 14 joints closed`)).toBeVisible();
  const take = (part: string) => page.getByRole("radio", { name: new RegExp(`^${part}`) }).check({ force: true });
  const put = async (part: string, ...places: string[]) => {
    await take(part);
    for (const place of places) await page.getByRole("button", { name: `Place at: ${place}` }).click();
  };

  // a frame that is closed leaves no way in for its panels: the bench names what stands in the way
  await put("Stile", "Left stile");
  await put("Rail", "Top rail", "Middle rail", "Bottom rail");
  await put("Stile", "Right stile");
  await closed(6);
  await put("Panel", "Top panel");
  await expect(page.getByRole("alert").filter({ hasText: "Move refused" })).toContainText("Right stile");
  await closed(6);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await closed(3);

  // the simple view is a drawing, and its places can be pressed
  await page.getByRole("button", { name: "Simple view" }).click();
  await take("Panel");
  const bench = page.getByRole("figure", { name: "Main bench" }).locator("svg");
  for (const id of ["panel-t", "panel-b"]) {
    const [x, y] = await bench.evaluate(
      (svg: SVGSVGElement, [x, y]) => {
        const { x: left, y: top } = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!);
        return [left, top];
      },
      [...seen(LYING, slots.find((slot) => slot.id === id)!.at)],
    );
    await page.mouse.click(x, y);
    await closed(id === "panel-t" ? 6 : 9);
  }
  await put("Stile", "Right stile");
  await closed(14);
  await page.getByRole("button", { name: "Check my work" }).click();
  await expect(coach(page)).toContainText("This piece passes");

  // kept, it is drawn from its own parts
  await page.getByLabel("Name of the piece").fill("A door for the workshop");
  await page.getByRole("button", { name: "Keep this piece" }).click();
  await coach(page).getByRole("link", { name: "My wall" }).click();
  const kept = page.getByRole("listitem").filter({ hasText: "A door for the workshop" }).first();
  await expect(kept.getByRole("img", { name: "Drawing of “A door for the workshop”" })).toBeVisible();
  await expect(kept).not.toContainText("Drawn here: the bench");
});

test.describe("with the keyboard alone", () => {
  test("a ring of almonds is closed, by ear", async ({ page }) => {
    const { tiles } = golden<{ tiles: { x: number; y: number; r: number }[] }>("zellige", "almond-ring");
    await open(page, "/workshops/zellige?challenge=almond-ring");
    const almond = page.getByRole("button", { name: /^Add/ });
    await tabTo(page, almond);

    // all that is known of the piece in hand is what a screen reader is told
    const heard = async () => {
      const text = await page.getByText(/across, .* up, turned/).innerText();
      const [x, y, r] = text.match(/-?[\d.]+/g)!.map(Number);
      return { x, y, turn: r / 45 };
    };
    for (const { x, y, r } of tiles) {
      await page.keyboard.press("Enter");
      // the piece has its own ring: an outline would be measured in units of the panel, and be a hand wide
      await expect(page.locator("[data-tile]:focus")).toHaveCSS("outline-style", "none");
      // half a turn gives the same almond
      while (((await heard()).turn - r) % 4) await page.keyboard.press("r");
      for (let i = 0; i < 40; i++) {
        const at = await heard();
        const [dx, dy] = [x - at.x, y - at.y];
        if (Math.hypot(dx, dy) < 0.16) break;
        const arrow =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowUp" : "ArrowDown";
        await page.keyboard.press(Math.hypot(dx, dy) < 0.6 ? `Shift+${arrow}` : arrow);
      }
      await page.keyboard.press("Enter");
      await page.keyboard.press("Escape");
      await expect(almond).toBeFocused();
    }
    await page.keyboard.press("Control+Enter");
    await expect(coach(page)).toContainText("This piece passes");
  });

  test("a hint is read, and the cutting list put away, without losing one's place", async ({ page }) => {
    await open(page, "/workshops/zellige?challenge=almond-ring");
    // the last hint takes its button away: the hint itself has the keyboard then
    const more = page.getByRole("button", { name: "Show a hint" });
    for (let i = 1; await more.isVisible(); i++) {
      await tabTo(page, more);
      await page.keyboard.press("Enter");
      await expect(page.locator(":focus")).toContainText(`Hint ${i}`);
    }
    const list = page.getByRole("button", { name: "Cutting list" });
    await tabTo(page, list, "Shift+Tab");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("region", { name: "Cutting list" }).getByRole("button", { name: "Close" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list).toBeFocused();
  });

  test("a plain cloth is woven", async ({ page }) => {
    await open(page, "/workshops/loom?challenge=plain-weave");
    // a digit pressed before the loom has the focus was meant for something else
    await page.keyboard.press("1");
    await expect(page.getByText("0 picks woven")).toBeVisible();
    await tabTo(page, page.getByRole("button", { name: /^Treadle 1/ }));
    for (const key of ["1", "2", "2", "Backspace", "1", "2", "1", "2", "1", "2"]) await page.keyboard.press(key);
    await expect(page.getByText("8 picks woven")).toBeVisible();
    await page.keyboard.press("Control+Enter");
    await expect(coach(page)).toContainText("This piece passes");
  });

  test("a row of the cloth changes its yarn", async ({ page }) => {
    await open(page, "/workshops/loom?challenge=free");
    await tabTo(page, page.getByRole("button", { name: /^Treadle 1/ }));
    await page.keyboard.press("1");
    await page.keyboard.press("2");
    const yarns = page.getByRole("group", { name: "Weft yarn" }).getByRole("radio");
    const other = yarns.nth(3);
    const name = (await other.getAttribute("aria-label"))!;
    await tabTo(page, page.getByRole("radio", { checked: true }).first());
    while (!(await other.isChecked())) await page.keyboard.press("ArrowRight");
    await tabTo(page, page.getByRole("application", { name: /^The yarn of each row/ }));
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Space");
    await expect(page.getByText(`Row 2: ${name}`, { exact: true })).toBeAttached();
  });

  test("a tenon is marked", async ({ page }) => {
    const { state } = golden<{ state: { near: number; far: number } }>("woodworking", "mark-tenon");
    await open(page, "/workshops/woodworking?challenge=mark-tenon");
    for (const [pin, at] of [
      ["First pin", state.near],
      ["Second pin", state.far],
    ] as const) {
      await tabTo(page, page.getByRole("spinbutton", { name: new RegExp(pin) }));
      await page.keyboard.press("Control+a");
      await page.keyboard.type(String(at));
    }
    await page.keyboard.press("Control+Enter");
    await expect(coach(page)).toContainText("This piece passes");
  });

  test("a stool goes together", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, "/workshops/woodworking?challenge=stool");
    const joints = page.getByText(/ joints closed$/);
    const choose = async (group: string, name: string) => {
      const wanted = page.getByRole("group", { name: group }).getByRole("radio", { name: new RegExp(`^${name}`) });
      if (await wanted.isChecked()) return;
      await tabTo(page, page.getByRole("group", { name: group }).getByRole("radio", { checked: true }), "Shift+Tab");
      while (!(await wanted.isChecked())) await page.keyboard.press("ArrowDown");
    };
    const put = async (place: string) => {
      const chip = page.getByRole("button", { name: `Place at: ${place}` });
      await tabTo(page, chip);
      await page.keyboard.press("Enter");
      await expect(chip).toHaveCount(0);
      // the place is taken and its button gone: the keyboard is on the next one, not back at the top
      await expect(page.locator(":focus")).toHaveCount(1);
    };
    const turn = async () => {
      await tabTo(page, page.getByRole("button", { name: "Turn the part" }), "Shift+Tab");
      await page.keyboard.press("Enter");
    };
    await put("Front left leg");
    await choose("Parts", "Rail");
    await put("Front rail");
    await choose("Parts", "Stretcher");
    await put("Front stretcher");
    await choose("Parts", "Leg");
    await turn();
    await put("Front right leg");
    await choose("Place on", "Side bench");
    await turn();
    await put("Back right leg");
    await choose("Parts", "Rail");
    await put("Back rail");
    await choose("Parts", "Stretcher");
    await put("Back stretcher");
    await choose("Parts", "Leg");
    await turn();
    await put("Back left leg");
    await choose("Place on", "Main bench");
    await choose("Parts", "Rail");
    await put("Left rail");
    await put("Right rail");
    await tabTo(page, page.getByRole("button", { name: "Close the two benches together" }));
    await page.keyboard.press("Enter");
    await put("Seat");
    await expect(joints).toHaveText(/^(\d+) of \1 joints closed$/);
    await page.keyboard.press("Control+Enter");
    await expect(coach(page)).toContainText("This piece passes");
  });
});

for (const who of ["visitor", "learner"] as const)
  test(`a ${who} finds the cloth as it was left`, async ({ browser, baseURL }) => {
    const page = await person(browser, baseURL!, who === "learner" ? who : undefined);
    await open(page, "/workshops/loom?challenge=plain-weave");
    const exercise = (name: string) =>
      page.getByRole("navigation", { name: "Exercises" }).getByRole("button", { name: new RegExp(name) });
    const weave = async (keys: string) => {
      await page.getByRole("button", { name: /^Treadle 1/ }).focus();
      for (const key of keys) await page.keyboard.press(key);
    };
    const woven = (picks: number) => expect(page.getByText(`${picks} picks woven`)).toBeVisible();

    // a site that already runs may remember an earlier cloth
    await page.getByRole("button", { name: "Start over" }).click();
    await woven(0);
    await weave("12");
    await page.keyboard.press("Control+Enter");
    await expect(coach(page)).toContainText("What was measured");
    // what is woven after a check counts too, however soon another exercise is opened
    await weave("121");
    await exercise("Make the cloth walk").click();
    await expect(coach(page)).toContainText("Make the cloth walk");
    await exercise("One over, one under").click();
    await woven(5);
    await page.keyboard.press("Control+z");
    await woven(4);

    // and however soon the page is left
    await weave("2");
    await page.getByRole("banner").getByRole("link", { name: "Films", exact: true }).click();
    await page.waitForURL("**/films");
    await page.goBack();
    await woven(5);
    await page.reload();
    await woven(5);
  });
