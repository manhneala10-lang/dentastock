import type { Metadata, Viewport } from 'next';
import '@fontsource/noto-sans/vietnamese-400.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/vietnamese-600.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/vietnamese-700.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-serif/vietnamese-400.css';
import '@fontsource/noto-serif/latin-400.css';
import '@fontsource/noto-serif/vietnamese-400-italic.css';
import '@fontsource/noto-serif/latin-400-italic.css';
import '@fontsource/noto-serif/vietnamese-500.css';
import '@fontsource/noto-serif/latin-500.css';
import { env } from '@/lib/env';

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: 'Nha khoa Đức Hậu – Nha khoa Quốc tế tại Thái Bình', template: '%s | Nha khoa Đức Hậu' },
  description: 'Nha khoa Quốc tế Đức Hậu: chỉnh nha, cấy ghép Implant, răng sứ thẩm mỹ, nhổ răng khôn tại 213 Lê Quý Đôn, Thái Bình (Hưng Yên). Hotline 0989 578 325.',
  applicationName: 'Nha khoa Đức Hậu',
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0d3b2e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
