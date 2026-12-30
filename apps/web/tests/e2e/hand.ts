import { expect, type Browser, type Locator, type Page } from "@playwright/test";

export type Locale = "en" | "fr" | "ar";

/** The demo accounts every development database starts with. */
const ACCOUNTS = {
  learner: ["learner@athar.example", "AtharLearn!2026"],
  artisan: ["artisan@athar.example", "AtharCraft!2026"],
  reviewer: ["reviewer@athar.example", "AtharReview!2026"],
} as const;

/** Waits until React answers: what is typed or pressed before that is lost. */
const awake = (page: Page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll("button")].some((one) => Object.keys(one).some((key) => key.startsWith("__react"))),
  );

/** Opens a page and waits until it can be used. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await awake(page);
}

/** A person in a window of their own, reading one language. */
export async function person(browser: Browser, site: string, account?: keyof typeof ACCOUNTS, locale: Locale = "en") {
  const context = await browser.newContext({ baseURL: site, viewport: { width: 1280, height: 860 } });
  await context.addCookies([{ name: "athar_locale", value: locale, url: site }]);
  const page = await context.newPage();
  if (account) {
    const [email, password] = ACCOUNTS[account];
    await open(page, "/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => url.pathname !== "/login");
  }
  return page;
}

/** Where a place of the zellige bench is on the screen. */
export const onBench = (page: Page, { x, y }: { x: number; y: number }) =>
  page.getByRole("group", { name: /^The bench/ }).evaluate(
    (svg: SVGSVGElement, [x, y]) => {
      const at = new DOMPoint(x, -y).matrixTransform(svg.getScreenCTM()!);
      return [at.x, at.y] as const;
    },
    [x, y],
  );

/** Presses Tab until the focus is on `target`, as someone without a mouse would. */
export async function tabTo(page: Page, target: Locator, key: "Tab" | "Shift+Tab" = "Tab", most = 120) {
  await expect(target).toBeVisible();
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((one) => one === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error(`${most} presses of ${key} never reached ${target}`);
}
