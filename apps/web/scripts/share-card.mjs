/**
 * Takes the picture shown wherever a link to ATHAR is shared: the first screen of the home page, without
 * its buttons. The wall in it is the real one, so take it again when many more of its stars are glazed.
 *
 * With ATHAR running, from this folder's parent:
 *
 *     node scripts/share-card.mjs [http://localhost:3010]
 *
 * Writes src/app/opengraph-image.jpg, which Next declares on every page.
 */
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3010";

// what a card has no use for goes, and the words grow to be read on a phone
const CARD = `
  header nav, header .wrap > :not(:first-child), .hero-legend, .hero-words .btn, .hero-words > p:first-child,
  nextjs-portal { display: none !important }
  header { position: absolute !important; inset: 0 0 auto; background: none !important; border: 0 !important; z-index: 20 }
  header .wrap, .hero .wrap { max-width: none !important; padding-inline: 56px !important }
  header .wrap { padding-top: 40px !important }
  header svg { width: 52px !important; height: 52px !important }
  header .display { font-size: 38px !important }
  .hero > div:nth-child(2) { height: 630px !important; min-height: 0 !important }
  .hero-words { max-width: 500px !important }
  .hero-words h1 { font-size: 56px !important; line-height: 1.08 !important; margin-top: 84px !important }
  .hero-words h1 + p { font-size: 25px !important; line-height: 1.4 !important; max-width: 430px !important }
`;

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light", locale: "en-GB" });
await page.goto(site, { waitUntil: "networkidle" });
await page.addStyleTag({ content: CARD });
// the page counts its crafts, and the number would be wrong before the picture is
await page.evaluate(() => {
  document.querySelector(".hero-words h1 + p").textContent = document.querySelector("meta[name=description]").content;
});
await page.waitForTimeout(4000); // the tiles turn over once, from the first to the last
await page.screenshot({ path: "src/app/opengraph-image.jpg", type: "jpeg", quality: 86 });
await browser.close();
