import type { Metadata } from "next";
import Link from "next/link";
import { dataset } from "../server/orders";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaperTrail | Order tracking",
  description: "Globeia order tracking workspace",
};

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header>
          <nav className="wrap mast">
            <Link href="/" className="brand">
              <span className="mark" aria-hidden="true">
                ≋
              </span>
              PaperTrail
            </Link>
            <Link href="/priorities">Today’s priorities</Link>
            <Link href="/track">Customer tracking</Link>
            <span className="workspace">
              Globeia <span> / </span> Operations
            </span>
          </nav>
        </header>
        <main className="wrap">{children}</main>
        <footer className="wrap">
          <span>Globeia · Order operations</span>
          <span>
            {dataset() === "demo" ? "Demo dataset" : "Order workspace"}
          </span>
        </footer>
      </body>
    </html>
  );
}
