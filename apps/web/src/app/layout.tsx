import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
  // La police d'attente réglée par Next (Arial) est cherchée parmi toutes celles du téléphone :
  // l'affichage attendait. Celle du système est prête tout de suite.
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: {
    default: "Boutiko",
    template: "%s · Boutiko",
  },
  description:
    "Créez votre boutique en ligne en quelques minutes et recevez vos paiements par Mobile Money.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${jakarta.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
