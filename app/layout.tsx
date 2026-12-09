import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "French for Business | Google Review Card Sales Masterclass",
  description: "A 30-day French course for shop visits, product demos, and sales conversations.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
