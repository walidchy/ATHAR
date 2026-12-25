import type { Metadata } from "next";
import { Inter, Manrope, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider, ThemeProvider } from "@/lib/auth";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PwaOfflineStatus, PwaRegistration } from "@/components/pwa/PwaExperience";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap" });

export const metadata: Metadata = {
  title: "ATHAR — أثر | Human Knowledge Transfer Platform",
  description:
    "Human knowledge should never be lost. AI-powered Human Knowledge Transfer and Interactive Vocational Learning Platform — Born in Morocco. Built for humanity.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/athar-icon.svg", type: "image/svg+xml" },
      { url: "/brand/athar-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/brand/athar-icon-192.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} ${arabic.variable}`} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col font-sans">
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <Navbar />
              <PwaRegistration />
              <PwaOfflineStatus />
              <main className="flex-1">{children}</main>
              <Footer />
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
