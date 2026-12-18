import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NavBar } from "@/components/NavBar";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RealtimeBoot } from "@/components/RealtimeBoot";
import { ReportStreamBoot } from "@/components/ReportStreamBoot";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Artifacts MMO — Dashboard",
  description: "Visualisation des personnages Artifacts MMO",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-gray-950 text-white">
        <NavBar />
        <AutoRefresh />
        <RealtimeBoot />
        <ReportStreamBoot />
        {/* pb : dégage la tab bar mobile fixée en bas (+ safe area) */}
        <div className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      </body>
    </html>
  );
}
