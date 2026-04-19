import "./globals.css";
import type { ReactNode } from "react";
import { QueryProvider } from "@/providers/query-provider";

export const metadata = {
  title: "FindIt MM — Admin Dashboard",
  description: "Admin moderation and platform management for FindIt MM.",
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
