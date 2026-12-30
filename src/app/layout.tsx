import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "PaperTrail | Order tracking", description: "Globeia order tracking workspace" };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
