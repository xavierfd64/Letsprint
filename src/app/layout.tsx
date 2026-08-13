import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Letsprint — Printing Business Management System",
  description: "Quotation to release order lifecycle management for a printing business.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
