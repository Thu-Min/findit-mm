export const metadata = {
  title: "FindIt MM — Admin Dashboard",
  description: "Admin moderation and management dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
