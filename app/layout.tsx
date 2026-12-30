import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { SignOutWatch } from "@/components/sign-out-watch";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

// Field Notes type (D-19). Downloaded at build time and served by Trail
// itself, with metric-matched fallbacks so swapping doesn't shift the layout.
const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const sans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  display: "swap",
});

// Cyrillic holds "№" (U+2116), which Latin doesn't. Browsers fetch that file
// only when a page contains one of its characters.
const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

// The mark as the favicon, Blaze on ink or paper by the browser's scheme. A
// data URL needs no request, so the sign-in page shows it without the gate
// opening another path.
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>rect.b{fill:#f9f6f1}.s{fill:#ac430e}@media (prefers-color-scheme:dark){rect.b{fill:#100e0c}.s{fill:#fb9344}}</style><rect class="b" width="32" height="32" rx="7"/><g class="s"><circle cx="7" cy="16" r="2.6" opacity=".45"/><circle cx="14" cy="16" r="2.6" opacity=".7"/><circle cx="21" cy="16" r="2.6"/><rect x="24.5" y="9.5" width="3.5" height="13" rx="1"/></g></svg>`;

export const metadata: Metadata = {
  title: { default: "Trail", template: "%s · Trail" },
  description: "A private gallery of working prototypes.",
  icons: { icon: `data:image/svg+xml,${encodeURIComponent(ICON)}` },
};

// The browser's own bar matches ink or paper (hex: not every browser reads oklch here).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#100e0c" },
    { media: "(prefers-color-scheme: light)", color: "#f9f6f1" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <SignOutWatch />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
