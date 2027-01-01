import type { Metadata } from "next";
import { Archivo, Public_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const heading = Archivo({ variable: "--font-heading", subsets: ["latin"], weight: ["700", "800"] });
const body = Public_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Still Here: find accounts former staff can still use",
  description: "Compare your staff list with the user lists of your tools, and see who can still sign in after leaving.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <footer className="no-print mx-auto flex w-full max-w-3xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted">
          <Link href="/account" className="underline">
            Saved reviews
          </Link>
          <a href="https://github.com/SumonMSelim/still-here" className="underline">
            Source code
          </a>
          <span>Version {process.env.PUBLIC_VERSION}</span>
        </footer>
      </body>
    </html>
  );
}
