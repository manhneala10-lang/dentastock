import Link from 'next/link';
import type { SiteSettings } from '@/lib/settings-defaults';
import { Brand } from './Brand';
import { ArrowBox, Calendar, Chat, Phone } from './Icons';

const L = ({ href, children }: { href: string; children: React.ReactNode }) =>
  /^https?:/.test(href) ? (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  ) : (
    <Link href={href}>{children}</Link>
  );

export function Footer({ site }: { site: SiteSettings }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand site={site} />
          <p>{site.footerAbout}</p>
        </div>
        <div>
          <h2>Đến phòng khám</h2>
          <ul>
            <li>{site.address}</li>
            <li>{site.hours}</li>
            <li>
              <a href={`tel:${site.hotline}`}>Hotline {site.hotlineDisplay}</a>
            </li>
          </ul>
        </div>
        <div>
          <h2>Thông tin khách hàng</h2>
          <ul>
            {site.footerCustomer.map((l) => (
              <li key={l.href}>
                <L href={l.href}>{l.label}</L>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Chính sách</h2>
          <ul>
            {site.footerPolicy.map((l) => (
              <li key={l.href}>
                <L href={l.href}>{l.label}</L>
              </li>
            ))}
            <li>
              <a href={site.mapUrl} target="_blank" rel="noopener" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Chỉ đường đến phòng khám <ArrowBox />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="container">
        <div className="footer-legal">
          {site.legalLines.map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
      </div>
    </footer>
  );
}

export function FloatingCta({ site }: { site: SiteSettings }) {
  return (
    <>
      <div className="float-zalo">
        <a className="z" href={site.zaloUrl} target="_blank" rel="noopener" aria-label="Nhắn Zalo cho phòng khám" data-track="zalo_float">
          Zalo
        </a>
      </div>
      <nav className="mobile-cta" aria-label="Liên hệ nhanh">
        <a href={`tel:${site.hotline}`} data-track="call_mobile_bar">
          <Phone />
          Gọi ngay
        </a>
        <a href={site.zaloUrl} target="_blank" rel="noopener" data-track="zalo_mobile_bar">
          <Chat />
          Zalo
        </a>
        <Link href="/dat-lich-kham/" className="book" data-track="booking_mobile_bar">
          <Calendar />
          Đặt lịch khám
        </Link>
      </nav>
    </>
  );
}
