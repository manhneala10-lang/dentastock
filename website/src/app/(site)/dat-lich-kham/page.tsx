import { PageHero } from '@/components/site/Page';
import { BookingForm } from '@/components/site/BookingForm';
import { SERVICE_OPTIONS } from '@/lib/leads';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';
import { env } from '@/lib/env';

export const metadata = buildMetadata({
  title: 'Đặt lịch khám',
  description: 'Đặt lịch khám tại Nha khoa Đức Hậu – 213 Lê Quý Đôn, P. Thái Bình, Hưng Yên. Phòng khám sẽ gọi lại xác nhận lịch hẹn.',
  path: '/dat-lich-kham/',
});

type P = { searchParams: { dich_vu?: string } };
export default async function Booking({ searchParams }: P) {
  const site = await getSetting('site');
  const pre = SERVICE_OPTIONS.find((s) => s === searchParams.dich_vu) ?? '';
  return (
    <>
      <PageHero crumbs={[{ name: 'Đặt lịch khám', path: '/dat-lich-kham/' }]} eyebrow="Đặt lịch khám" title="Trao đổi với bác sĩ" accent="về nụ cười của bạn." lead="Gửi yêu cầu, nhân viên phòng khám sẽ gọi lại để xác nhận ngày giờ khám. Yêu cầu chỉ trở thành lịch hẹn sau khi được xác nhận." />
      <div className="container page-body contact-grid">
        <div className="form-card" style={{ marginTop: 0 }}>
          <BookingForm services={SERVICE_OPTIONS} withMessage defaultService={pre} turnstileSiteKey={env.turnstileSiteKey} />
        </div>
        <div>
          <ul className="info-list">
            <li><strong>Hotline</strong><a href={`tel:${site.hotline}`} data-track="call_booking_page">{site.hotlineDisplay}</a></li>
            <li><strong>Zalo</strong><a href={site.zaloUrl} target="_blank" rel="noopener" data-track="zalo_booking_page">Nhắn Zalo phòng khám</a></li>
            <li><strong>Giờ làm việc</strong>{site.hours}</li>
            <li><strong>Địa chỉ</strong>{site.address}</li>
          </ul>
          <p className="notice" style={{ marginTop: 22 }}>Trường hợp đau nhức dữ dội, sưng lan rộng, chảy máu không cầm hoặc chấn thương hàm mặt, vui lòng đến trực tiếp cơ sở y tế gần nhất.</p>
        </div>
      </div>
    </>
  );
}
