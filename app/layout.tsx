import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth";
import "./globals.css";

const title = "EventQR: tickets that work once";
const description =
  "Import your guest list, send QR tickets by WhatsApp or email, add them to Apple and Google Wallet, and check guests in at the door from any phone.";

export const metadata: Metadata = {
  title: { default: title, template: "%s | EventQR" },
  description,
  openGraph: { title, description, type: "website", images: [{ url: "/images/hero.jpg", width: 1333, height: 2000 }] },
  appleWebApp: { capable: true, title: "EventQR", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#f05537", width: "device-width", initialScale: 1 };

// Satoshi (Indian Type Foundry) is served by Fontshare's CDN under its free commercial licence.
const SATOSHI = "https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const body = (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href={SATOSHI} />
      </head>
      <body className="min-h-full flex flex-col bg-sand text-ink font-sans">{children}</body>
    </html>
  );
  return clerkConfigured() ? (
    <ClerkProvider
      appearance={{
        variables: { colorPrimary: "#d1410c", colorForeground: "#39364f", fontFamily: "Satoshi, system-ui, sans-serif", borderRadius: "0.5rem" },
      }}
    >
      {body}
    </ClerkProvider>
  ) : (
    body
  );
}
