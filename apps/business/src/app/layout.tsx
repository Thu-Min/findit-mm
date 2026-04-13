export const metadata = {
  title: "FindIt MM — Business Dashboard",
  description: "Manage your business listing and reviews",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
