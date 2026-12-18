import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";

// Geist carries the interface, Newsreader carries the brand's voice in large
// headlines, Geist Mono is only for data (IDs, numbers, timestamps).
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  axes: ["opsz"],
});

export const metadata = {
  title: "Sovereign Agent",
  description: "An AI receptionist that answers calls, WhatsApp and your website in English and Spanish, and books the appointment.",
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-icon.png",
  },
};

export const viewport = {
  themeColor: "#08080B",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${newsreader.variable}`}>
      <head>
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
