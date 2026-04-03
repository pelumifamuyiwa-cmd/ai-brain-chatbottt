import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Brain Chatbot — Intelligent Self-Contained AI",
  description: "A self-contained AI chatbot with built-in NLP engine. No external API keys needed. Train, customize, and chat with your own AI brain.",
  keywords: ["AI Brain", "Chatbot", "NLP", "Machine Learning", "Next.js", "TypeScript"],
  authors: [{ name: "AI Brain Team" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "AI Brain Chatbot",
    description: "Self-contained AI chatbot with built-in NLP engine",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
