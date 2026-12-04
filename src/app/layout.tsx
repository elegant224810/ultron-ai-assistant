import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ULTRON — Personal Voice AI Assistant",
  description:
    "Futuristic personal voice AI assistant powered by Gemini, ElevenLabs, YouTube Data API, Google Calendar, Stock Insights, and Long-Term Memory.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Ultron",
  },
};

export const viewport: Viewport = {
  themeColor: "#070305",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-[#070305] text-[#f8ecee] antialiased selection:bg-red-600/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
