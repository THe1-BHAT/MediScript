import type { Metadata, Viewport } from "next";
import {
  Inter,
  Noto_Sans_Devanagari,
  Noto_Sans_Kannada,
} from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

const notoKannada = Noto_Sans_Kannada({
  subsets: ["kannada"],
  weight: ["400", "600", "700"],
  variable: "--font-kannada",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "MediScript AI — Beyond prescriptions. Towards understanding.",
  description:
    "Multilingual, voice-first healthcare communication assistant for doctor dictation, approved digital prescriptions, and patient teach-back verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoDevanagari.variable} ${notoKannada.variable}`}
    >
      <body
        className="bg-[#F0FDFA] text-[#1E3A5F] antialiased"
        style={{
          fontFamily:
            "var(--font-inter), var(--font-devanagari), var(--font-kannada), system-ui, sans-serif",
        }}
      >
        {children}
      </body>
    </html>
  );
}
