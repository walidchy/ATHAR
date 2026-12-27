import type { Metadata, Viewport } from "next";
import "@fontsource-variable/kufam";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { DIR } from "@/i18n";
import { BASE, wordsOf } from "@/i18n/messages";
import { PAGE } from "@/lib/paint";
import { getI18n, getTheme, serverUser, SITE } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: `ATHAR · أثر — ${t("brand.tagline")}`, template: "%s · ATHAR" },
    description: t("landing.hero.about"),
    applicationName: "ATHAR",
    manifest: "/manifest.json",
    metadataBase: new URL(SITE),
    // no title or description here: a shared link then says those of its own page
    openGraph: { type: "website", siteName: "ATHAR" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: PAGE.day },
    { media: "(prefers-color-scheme: dark)", color: PAGE.night },
  ],
  width: "device-width",
  initialScale: 1,
};

// Before the first paint: follow the system when no theme was chosen, so nothing flashes.
const THEME_SCRIPT = `(function(){try{var d=document.documentElement;if(!d.dataset.theme){d.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ locale }, theme, user] = await Promise.all([getI18n(), getTheme(), serverUser()]);
  return (
    // data-scroll-behavior: the page glides to a place on itself (globals.css), but opens another page at its top at once
    <html lang={locale} dir={DIR[locale]} data-theme={theme} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers locale={locale} messages={wordsOf(locale, BASE)} user={user} theme={theme}>
          <div className="flex min-h-dvh flex-col">
            <Header />
            {/* the skip link lands here, so it has to be able to take the keyboard */}
            <main id="content" tabIndex={-1} className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
