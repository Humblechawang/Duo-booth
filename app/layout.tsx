import type { Metadata, Viewport } from "next";
import { Caveat, Inter, JetBrains_Mono, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const script = Caveat({
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
});

const serif = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://duo-booth.vercel.app"),
  title: {
    default: "Duo-booth | Online Photo Booth for Couples, Friends & Long Distance",
    template: "%s | Duo-booth",
  },
  description:
    "Create a shared online photo booth with someone anywhere. Talk live, choose your poses and photo layout, add film effects and stickers, then download a keepsake.",
  keywords: [
    "online photo booth",
    "virtual photo booth for couples",
    "photo booth with friends online",
    "long distance couple photo booth",
    "video call photo booth",
    "photo strips and frames",
    "online photo booth stickers and effects",
  ],
  openGraph: {
    type: "website",
    siteName: "Duo-booth",
    title: "Duo-booth | Online Photo Booth for Couples, Friends & Long Distance",
    description:
      "Talk, pose and make photo booth keepsakes together from anywhere. No signup or app install required.",
    images: [
      {
        url: "/images/look/vintage-couple-strip.jpg",
        alt: "A couple sharing a series of playful photo booth portraits",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Duo-booth | Online Photo Booth for Couples, Friends & Long Distance",
    description:
      "Talk, pose and make photo booth keepsakes together from anywhere.",
    images: ["/images/look/vintage-couple-strip.jpg"],
  },
  robots: { index: true, follow: true },
  verification: {
    // Replace with the verification code from Google Search Console.
    google: process.env.GOOGLE_SITE_VERIFICATION || "ADD_GOOGLE_VERIFICATION_CODE_HERE",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF9F6" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} ${script.variable} ${serif.variable}`}>
      <body className="bg-surface font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
