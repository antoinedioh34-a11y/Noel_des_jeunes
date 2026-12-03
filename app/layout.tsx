import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Noël des jeunes | Sibassor",
  description: "Réservez votre place au Noël des jeunes de la Paroisse Saint Joseph Ouvrier de Sibassor.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
