import "./globals.css";
import type { ReactNode } from "react";
import { QueryProvider } from "@/providers/query-provider";

export const metadata = {
  title: "FindIt MM — Business Dashboard",
  description: "Manage your business listing and respond to reviews.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
