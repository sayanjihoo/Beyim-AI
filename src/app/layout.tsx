import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Қадам AI · Сабақ шеберханасы",
  description: "Педагогке арналған бейімделген сабақтар",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="kk">
      <body>{children}</body>
    </html>
  );
}
