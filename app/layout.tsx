import type { Metadata, Viewport } from "next";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Market Radar",
  description: "What is moving Indian shares, what may move them next, and why.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Market Radar", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, interactiveWidget: "resizes-content",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#eef3f9" }, { media: "(prefers-color-scheme: dark)", color: "#0a1524" }],
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
