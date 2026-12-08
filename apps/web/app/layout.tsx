import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Awaz",
  description: "Emergency Voice Bridge",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
