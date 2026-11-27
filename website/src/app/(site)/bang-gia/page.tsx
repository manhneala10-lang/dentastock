import { prisma } from '@/lib/db';
import { getLiveByPath } from '@/lib/content';
import { PageHero, SideBooking } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Bảng giá dịch vụ nha khoa',
  description: 'Chi phí tham khảo các dịch vụ chỉnh nha, Implant, răng sứ, nhổ răng tại Nha khoa Đức Hậu. Chi phí chính xác được bác sĩ tư vấn sau thăm khám.',
  path: '/bang-gia/',
});

const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' đ';
function price(from: number | null, to: number | null) {
  if (from == null && to == null) return 'Liên hệ';
  if (from != null && to != null && to !== from) return `${vnd(from)} – ${vnd(to)}`;
  return vnd((from ?? to)!);
}

export default async function Pricing() {
  const [items, intro, site] = await Promise.all([
    prisma.priceItem.findMany({ where: { visible: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    getLiveByPath('/bang-gia/'),
    getSetting('site'),
  ]);
  const groups = [...new Set(items.map((i) => i.group))];
  const unverified = items.some((i) => !i.verified);
  return (
    <>
      <PageHero crumbs={[{ name: 'Bảng giá', path: '/bang-gia/' }]} eyebrow="Minh bạch chi phí" title="Bảng giá" accent="tham khảo." lead="Chi phí phụ thuộc tình trạng răng và phương án điều trị. Bác sĩ sẽ trao đổi phương án và chi phí trước khi điều trị." />
      <div className="container page-body">
        <div className="layout-2">
          <div>
            {unverified && <p className="notice">Một số mức giá đang chờ phòng khám xác nhận lại. Vui lòng gọi hotline để được báo giá chính xác.</p>}
            {groups.length === 0 && <p className="lead">Bảng giá đang được cập nhật. Vui lòng liên hệ hotline {site.hotlineDisplay}.</p>}
            {groups.map((g) => (
              <table className="price-table" key={g}>
                <caption>{g}</caption>
                <thead>
                  <tr>
                    <th scope="col">Dịch vụ</th>
                    <th scope="col">Đơn vị</th>
                    <th scope="col">Chi phí tham khảo</th>
                  </tr>
                </thead>
                <tbody>
                  {items
                    .filter((i) => i.group === g)
                    .map((i) => (
                      <tr key={i.id}>
                        <td>
                          {i.name}
                          {i.note && <div style={{ fontSize: 12, color: 'var(--muted)' }}>{i.note}</div>}
                        </td>
                        <td>{i.unit}</td>
                        <td className="price">{price(i.priceFrom, i.priceTo)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ))}
            {intro?.body && <div className="prose" dangerouslySetInnerHTML={{ __html: intro.body }} />}
          </div>
          <SideBooking site={site} />
        </div>
      </div>
    </>
  );
}
