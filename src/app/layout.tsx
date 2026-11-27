import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'DentaStock – Kho vật tư & Labo', description: 'Quản lý kho vật tư và đơn Labo nha khoa' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
