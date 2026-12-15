import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crescent｜互动科普书",
  description: "从一段文字，开始一次可回看来源的互动探索。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
