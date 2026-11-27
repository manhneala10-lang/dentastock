import Link from 'next/link';
import './site.css';
import { getSetting } from '@/lib/settings';
import { TopBar, Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';

export const metadata = { title: 'Không tìm thấy trang', robots: { index: false } };

export default async function NotFound() {
  const site = await getSetting('site');
  return (
    <>
      <TopBar site={site} />
      <Header site={site} />
      <main id="main" className="container not-found">
        <p className="eyebrow" style={{ justifyContent: 'center' }}>Lỗi 404</p>
        <h1 className="display">
          Không tìm thấy <em>trang này.</em>
        </h1>
        <p className="lead">Đường dẫn có thể đã thay đổi hoặc nội dung đã được gỡ bỏ.</p>
        <p style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 28 }}>
          <Link className="btn btn-dark" href="/">Về trang chủ</Link>
          <Link className="btn btn-light" href="/dich-vu/">Xem dịch vụ</Link>
          <Link className="btn btn-light" href="/tin-tuc/">Tin tức</Link>
          <a className="btn btn-gold" href={`tel:${site.hotline}`}>Gọi {site.hotlineDisplay}</a>
        </p>
      </main>
      <Footer site={site} />
    </>
  );
}
