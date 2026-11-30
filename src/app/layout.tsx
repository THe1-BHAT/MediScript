import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "MediScript AI", description: "Doctor-approved patient communication" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
