import { PageHero } from '@/components/site/Page';
import { BookingForm } from '@/components/site/BookingForm';
import { SERVICE_OPTIONS } from '@/lib/leads';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Liên hệ',
  description: 'Liên hệ Nha khoa Đức Hậu: 213 Lê Quý Đôn, Phường Thái Bình, Tỉnh Hưng Yên. Hotline 0989 578 325, mở cửa 08:00–18:00 Thứ Hai – Chủ nhật.',
  path: '/lien-he/',
});

export default async function Contact() {
  const site = await getSetting('site');
  return (
    <>
      <PageHero crumbs={[{ name: 'Liên hệ', path: '/lien-he/' }]} eyebrow="Đến phòng khám" title="Liên hệ" accent="Nha khoa Đức Hậu." />
      <div className="container page-body contact-grid">
        <div>
          <ul className="info-list">
            <li><strong>Địa chỉ</strong>{site.address}</li>
            <li><strong>Giờ làm việc</strong>{site.hours}</li>
            <li><strong>Hotline</strong><a href={`tel:${site.hotline}`} data-track="call_contact">{site.hotlineDisplay}</a></li>
            <li><strong>Zalo</strong><a href={site.zaloUrl} target="_blank" rel="noopener" data-track="zalo_contact">{site.zaloUrl.replace('https://', '')}</a></li>
            <li><strong>Facebook</strong><a href={site.facebookUrl} target="_blank" rel="noopener">{site.facebookUrl.replace('https://www.', '')}</a></li>
          </ul>
          <p style={{ marginTop: 18 }}>
            <a className="btn btn-dark" href={site.mapUrl} target="_blank" rel="noopener">Chỉ đường trên Google Maps</a>
          </p>
        </div>
        <div className="form-card" style={{ marginTop: 0 }}>
          <BookingForm services={SERVICE_OPTIONS} withMessage />
        </div>
      </div>
    </>
  );
}
