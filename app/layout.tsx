import type { Metadata } from "next";
import "./globals.css";
import AuthGuard from "@/components/auth-guard";

export const metadata: Metadata = {
  title: "Zazzle Automation",
  description: "Manage designs, product data, and Zazzle publishing workflows.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AuthGuard>{children}</AuthGuard></body></html>;
}
