import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ReactNode } from "react";
import { AuthProvider } from "@/app/lib/auth-context";

export const metadata: Metadata = {
  title: "Unify",
  description: "Unify app",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Unify",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
