import type { Metadata, Viewport } from "next";
import "./globals.css";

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
    <html lang="en">
      <body
        className="bg-[#F0FDFA] text-[#1E3A5F] antialiased"
        style={{
          fontFamily:
            'Inter, "Noto Sans Devanagari", "Noto Sans Kannada", system-ui, sans-serif',
        }}
      >
        {children}
      </body>
    </html>
  );
}
