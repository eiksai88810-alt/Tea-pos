import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { AdminShell } from "@/components/admin/admin-shell";
import { AppProviders } from "@/components/providers";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "POS Admin Dashboard",
  description: "Counter computer dashboard for live POS operations",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full antialiased ${outfit.variable}`}>
      <body className="min-h-full font-sans selection:bg-indigo-500 selection:text-white">
        <AppProviders>
          <AdminShell>{children}</AdminShell>
        </AppProviders>
      </body>
    </html>
  );
}
