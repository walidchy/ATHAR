import { expect, test } from "@playwright/test";
import { open, type Locale } from "./hand";

/** The narrowest window a page has to fit in, by the rules on accessibility: a small phone, or a wide screen at 400 %. */
const PHONE = { width: 320, height: 640 };

test("every page of the site map opens on a phone, in three languages", async ({ browser, baseURL, request }) => {
  test.setTimeout(300_000);
  const map = await (await request.get("/sitemap.xml")).text();
  const paths = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, at]) => new URL(at).pathname);
  expect(paths.length).toBeGreaterThan(60);

  const wrong: string[] = [];
  const links = new Map<string, string>();
  const read = async (locale: Locale) => {
    const context = await browser.newContext({ baseURL, viewport: PHONE, isMobile: true, hasTouch: true });
    await context.addCookies([{ name: "athar_locale", value: locale, url: baseURL! }]);
    const page = await context.newPage();
    let path = "";
    const note = (what: string) => wrong.push(`${locale} ${path}: ${what}`);
    page.on("console", (line) => line.type() === "error" && note(line.text()));
    page.on("pageerror", (error) => note(String(error)));
    for (path of paths) {
      const answer = await page.goto(path);
      if (answer?.status() !== 200) note(`answers ${answer?.status()}`);
      // a bench comes after its page, and may be what does not fit
      await expect(page.locator("main .animate-spin"), path).toHaveCount(0, { timeout: 20_000 });
      const seen = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        titles: document.querySelectorAll("h1").length,
        wider: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        links: [...document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')].map((a) => a.getAttribute("href")!),
        words: [
          document.title,
          document.querySelector<HTMLMetaElement>("meta[name=description]")?.content,
          document.body.innerText,
        ].join("\n"),
      }));
      if (seen.lang !== locale || seen.dir !== (locale === "ar" ? "rtl" : "ltr")) note(`is ${seen.lang} ${seen.dir}`);
      if (seen.titles !== 1) note(`has ${seen.titles} titles`);
      if (seen.wider > 0) note(`is ${seen.wider} px wider than the phone`);
      // a sentence that waits for a number or a name shows its blanks
      const blank = seen.words.match(/\{\w+\}|(^|\|)other:/m)?.[0];
      if (blank) note(`says ${blank}`);
      for (const link of seen.links) if (!links.has(link)) links.set(link, path);
    }
    await context.close();
  };
  await Promise.all([read("en"), read("fr"), read("ar")]);
  expect(wrong).toEqual([]);

  // and nothing they link to is missing, down to the place in the page
  const dead: string[] = [];
  const pages = new Map<string, Promise<{ status: number; html: string }>>();
  const fetched = (path: string) => {
    if (!pages.has(path))
      pages.set(
        path,
        request.get(path).then(async (answer) => ({ status: answer.status(), html: await answer.text() })),
      );
    return pages.get(path)!;
  };
  const waiting = [...links];
  const follow = async () => {
    for (let next = waiting.pop(); next; next = waiting.pop()) {
      const [link, from] = next;
      const [path, place] = link.split("#");
      const { status, html } = await fetched(path);
      if (status !== 200) dead.push(`${from} leads to ${link}, which answers ${status}`);
      else if (place && !html.includes(`id="${place}"`)) dead.push(`${from} leads to ${link}: no such place`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, follow));
  expect(dead).toEqual([]);
});

test("a page folds when its letters are twice as large", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  // set in the browser, as a person does it: the widths counted in letters follow
  const settings = await context.newCDPSession(page);
  await settings.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
  const wrong: string[] = [];
  for (const path of ["/", "/crafts", "/crafts/cedar-woodwork", "/courses", "/workshops/zellige", "/register"]) {
    await page.goto(path);
    await expect(page.locator("main .animate-spin"), path).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator("html"), path).toHaveCSS("font-size", "32px");
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (wider > 0) wrong.push(`${path} is ${wider} px wider than the phone`);
  }
  await context.close();
  expect(wrong).toEqual([]);
});

test("the header lays its links in a row only where they fit", async ({ browser, baseURL }) => {
  const MENU = { en: "Menu", fr: "Menu", ar: "القائمة" };
  const wrong: string[] = [];
  const read = async (locale: Locale) => {
    const context = await browser.newContext({ baseURL });
    await context.addCookies([{ name: "athar_locale", value: locale, url: baseURL! }]);
    const page = await context.newPage();
    // a small laptop, each side of the width where the row gives way to the drawer, and a wide screen
    for (const width of [1024, 1119, 1120, 1280]) {
      await page.setViewportSize({ width, height: 600 });
      await page.goto("/about");
      const banner = page.getByRole("banner");
      const row = banner.getByRole("navigation", { name: MENU[locale], exact: true });
      const drawer = banner.getByRole("button", { name: MENU[locale], exact: true });
      const [inRow, inDrawer] = [await row.isVisible(), await drawer.isVisible()];
      if (inRow !== width >= 1120 || inDrawer === inRow)
        wrong.push(
          `${locale} ${width}: the row is ${inRow ? "shown" : "hidden"}, the drawer ${inDrawer ? "offered" : "not offered"}`,
        );
      const seen = await page.evaluate(() => ({
        wider: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        high: document.querySelector("header")!.offsetHeight,
      }));
      if (seen.wider > 0) wrong.push(`${locale} ${width}: the page is ${seen.wider} px wider than its window`);
      // a link pushed onto a second line makes the header taller
      if (seen.high > 70) wrong.push(`${locale} ${width}: the header is ${seen.high} px high`);
    }
    await context.close();
  };
  await Promise.all([read("en"), read("fr"), read("ar")]);
  expect(wrong).toEqual([]);
});

test("the open way to contribute is in sight on a phone, however long the row", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  // in French the four names are twice as wide as the phone
  await context.addCookies([{ name: "athar_locale", value: "fr", url: baseURL! }]);
  const page = await context.newPage();
  const row = page.getByRole("navigation", { name: "Quatre façons de contribuer" }).getByRole("list");
  /** How far the open tab runs out of its row, in pixels: under one is the rounding of a width. */
  const cut = () =>
    row.evaluate((list) => {
      const box = list.getBoundingClientRect();
      const at = list.querySelector('[aria-current="page"]')!.getBoundingClientRect();
      return Math.max(box.left - at.left, at.right - box.right, 0);
    });

  // opened on the last of them, by a link from elsewhere
  await open(page, "/contribute?tab=name");
  await expect(row.getByRole("link", { name: "Nommer un métier" })).toHaveAttribute("aria-current", "page");
  await expect.poll(cut).toBeLessThan(1);

  // and pressed: the page stays, and the row follows
  await row.getByRole("link", { name: "Enregistrer un métier" }).click();
  await expect(page).toHaveURL(/\/contribute$/);
  await expect.poll(cut).toBeLessThan(1);
  await row.getByRole("link", { name: "Accueillir un apprenant" }).click();
  await expect(page).toHaveURL(/tab=teach/);
  await expect.poll(cut).toBeLessThan(1);
  await context.close();
});

test("a link to a page introduces that page", async ({ page, request }) => {
  for (const path of ["/", "/crafts/zellige-fes", "/films"]) {
    await page.goto(path);
    const said = (name: string) => page.locator(`meta[property="og:${name}"]`).getAttribute("content");
    expect(await said("title")).toBe(await page.title());
    expect(await said("description")).toBe(await page.locator("meta[name=description]").getAttribute("content"));
    const picture = await request.get((await said("image"))!);
    expect(picture.headers()["content-type"]).toBe("image/jpeg");
  }
});

test("the name of a craft stands over its star", async ({ page }) => {
  await page.goto("/");
  const wall = page.locator("main canvas");
  await expect(wall.or(page.getByRole("list", { name: "The crafts on the wall" })).first()).toBeAttached();
  test.skip(!(await wall.isVisible()), "nothing draws in 3D here: the stars are plain links");
  const box = (await wall.boundingBox())!;
  const name = page.locator("canvas + a");
  // somewhere on this line the pointer meets a star
  const y = box.y + box.height * 0.45;
  let x = box.x + box.width * 0.45;
  while (!(await name.isVisible()) && x < box.x + box.width) await page.mouse.move((x += 8), y);
  const at = (await name.boundingBox())!;
  expect(Math.abs(at.x + at.width / 2 - x), "it is centred on the star").toBeLessThan(40);
  expect(Math.abs(at.y + at.height - y), "it stands just above the star").toBeLessThan(60);
});

test("the back button leads back to the page it left", async ({ page }) => {
  // the first four write their filters or their exercise in the address as they open
  for (const path of ["/crafts?q=zel", "/crafts", "/films", "/workshops/zellige", "/courses"]) {
    await open(page, path);
    const title = page.getByRole("heading", { level: 1 });
    const left = await title.innerText();
    await page.getByRole("banner").getByRole("link", { name: "Paths", exact: true }).click();
    await expect(title).not.toHaveText(left);
    await page.goBack();
    await expect(title).toHaveText(left);
  }
});

test("a search and an exercise are found again, however fast one comes back", async ({ page }) => {
  await open(page, "/courses");
  const menu = (name: string) => page.getByRole("banner").getByRole("link", { name, exact: true });
  const search = page.getByRole("searchbox");
  await menu("Atlas").click();
  await search.fill("wood");
  await page.waitForURL("**/crafts?q=wood");
  await menu("Films").click();
  await page.waitForURL("**/films");
  await page.goBack();
  await expect(search).toHaveValue("wood");
  await expect(page).toHaveURL(/\/crafts\?q=wood$/);
  // the menu leads to the whole atlas, from the atlas too
  await menu("Atlas").click();
  await expect(search).toHaveValue("");

  await open(page, "/workshops/loom");
  const exercise = page.getByRole("navigation", { name: "Exercises" }).getByRole("button", { name: /^The lozenge/ });
  await exercise.click();
  await page.waitForURL("**/workshops/loom?challenge=lozenge");
  await menu("Films").click();
  await page.waitForURL("**/films");
  await page.goBack();
  await expect(exercise).toHaveAttribute("aria-current", "step");
  await expect(page).toHaveURL(/\?challenge=lozenge$/);
});

test("an address that does not exist says so, and leads back", async ({ page }) => {
  const answer = await page.goto("/crafts/no-such-craft");
  expect(answer?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.getByRole("main").getByRole("link").first().click();
  await expect(page).not.toHaveURL(/no-such-craft/);
});
