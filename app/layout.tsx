import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { SessionProvider } from "@/components/auth/session-provider";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "Gestor de Capacitats Clau",
  description: "Gestió de portfoli i capacitats clau dels alumnes",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ca" className={cn("font-sans", geist.variable)} suppressHydrationWarning>
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
