import "./globals.css"; // Baris ini HARUS ada di paling atas
import LayoutWrapper from "../components/LayoutWrapper";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Tambahkan bg-slate-50 di sini untuk latar belakang modern */}
      <body className="antialiased bg-slate-50">
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
      </body>
    </html>
    
  );
}