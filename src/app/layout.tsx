import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const atkinson = localFont({
  src: "./fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2",
  variable: "--font-atkinson",
  weight: "200 800",
  // Para aparelhos sem Arial, a base do ajuste automático.
  fallback: ["system-ui", "sans-serif"],
});

const atkinsonMono = localFont({
  src: "./fonts/atkinson-hyperlegible-mono-latin-wght-normal.woff2",
  variable: "--font-atkinson-mono",
  weight: "200 800",
  // O ajuste automático usa uma fonte proporcional como reserva.
  adjustFontFallback: false,
  fallback: ["ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  title: "QRypt: prova técnica",
  description: "Prova técnica de posse de domínio por DNS",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${atkinson.variable} ${atkinsonMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
