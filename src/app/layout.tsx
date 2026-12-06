import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/app/components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Goszip | Live conversations",
  description: "A focused place for live conversations, community rooms, and direct messages.",
  applicationName: "Goszip",
  openGraph: {
    title: "Goszip | Live conversations",
    description: "A focused place for live conversations, community rooms, and direct messages.",
    siteName: "Goszip",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Goszip | Live conversations",
    description: "A focused place for live conversations, community rooms, and direct messages.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><ThemeProvider>{children}</ThemeProvider></body>
    </html>
  );
}
