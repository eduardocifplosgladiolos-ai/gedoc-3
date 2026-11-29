import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "GeDoc 3.0 · Gestión Docente · CIFP Los Gladiolos",
  description:
    "Gestión Docente 3.0: asistente minimalista para crear Programaciones Didácticas oficiales (PC.01-POC.02 F1) y aulas virtuales Moodle con trazabilidad automática.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="bg-[#F8F8F6] text-zinc-900 antialiased font-sans min-h-screen">
        {children}
      </body>
    </html>
  );
}
