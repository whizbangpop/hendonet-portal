import type { Metadata, Viewport } from "next";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./globals.css";
import { PORTAL_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: PORTAL_NAME, template: `%s - ${PORTAL_NAME}` },
  description: "Access to HendoNET and myHearth services.",
};

export const viewport: Viewport = {
  themeColor: "#003366",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className="h-full">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
