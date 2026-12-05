import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { UIProviders } from "@/components/ui/providers";
import { Monitoring } from "@/components/monitoring";
import { InstallProvider } from "@/components/pwa/install-provider";
import "./globals.css";
const inter = localFont({
  src: "../public/fonts/InterVariable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});
const myanmar = localFont({
  src: [
    {
      path: "../public/fonts/NotoSansMyanmar-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/NotoSansMyanmar-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-myanmar",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "MoneyTrack", template: "%s | MoneyTrack" },
  description: "Personal income and expense tracker",
  applicationName: "MoneyTrack",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MoneyTrack", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  openGraph: {
    title: "MoneyTrack",
    description: "Track daily income, expenses and budgets in MMK, USD and THB.",
    type: "website",
    siteName: "MoneyTrack",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#065f46",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="my" className={`${inter.variable} ${myanmar.variable}`} suppressHydrationWarning>
      <body>
        <UIProviders>
          <InstallProvider>{children}</InstallProvider>
        </UIProviders>
        <Monitoring />
      </body>
    </html>
  );
}
