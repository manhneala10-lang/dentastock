import Link from 'next/link';
import type { SiteSettings } from '@/lib/settings-defaults';
import { breadcrumbLd, ldJson } from '@/lib/seo/jsonld';
import { ArrowBox } from './Icons';
import { fmtDate } from '@/lib/time';

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(data) }} />;
}

export function PageHero({
  crumbs,
  title,
  accent,
  lead,
  eyebrow,
  children,
}: {
  crumbs: { name: string; path: string }[];
  title: string;
  accent?: string;
  lead?: string | null;
  eyebrow?: string;
  children?: React.ReactNode;
}) {
  const all = [{ name: 'Trang chủ', path: '/' }, ...crumbs];
  return (
    <section className="container page-hero">
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumb">
          {all.map((c, i) => (
            <li key={c.path}>{i < all.length - 1 ? <Link href={c.path}>{c.name}</Link> : <span aria-current="page">{c.name}</span>}</li>
          ))}
        </ol>
      </nav>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="display">
        {title} {accent && <em>{accent}</em>}
      </h1>
      {lead && <p className="lead" style={{ maxWidth: 720, marginTop: 16 }}>{lead}</p>}
      {children}
      <JsonLd data={breadcrumbLd(all)} />
    </section>
  );
}

export function SideBooking({ site, service }: { site: SiteSettings; service?: string }) {
  return (
    <aside className="side-card">
      <h2>Trao đổi với bác sĩ</h2>
      <p>Để lại thông tin, phòng khám sẽ gọi lại xác nhận lịch khám{service ? ` về ${service.toLowerCase()}` : ''}.</p>
      <Link className="btn btn-gold" href="/dat-lich-kham/" data-track="booking_sidebar">
        Đặt lịch khám <ArrowBox />
      </Link>
      <a className="btn btn-ghost-dark" href={`tel:${site.hotline}`} data-track="call_sidebar">
        Gọi {site.hotlineDisplay}
      </a>
      <a className="btn btn-ghost-dark" href={site.zaloUrl} target="_blank" rel="noopener" data-track="zalo_sidebar">
        Nhắn Zalo
      </a>
    </aside>
  );
}

export interface CardItem {
  href: string;
  title: string;
  excerpt?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  tag?: string | null;
  date?: Date | null;
}
export function CardGrid({ items, headingLevel = 2 }: { items: CardItem[]; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="list-grid">
      {items.map((p) => (
        <Link href={p.href} className="card post-card" key={p.href}>
          <div className="media">{p.image ? <img src={p.image} alt={p.imageAlt || p.title} loading="lazy" /> : null}</div>
          <div className="body">
            {p.tag && <span className="tag">{p.tag}</span>}
            <H>{p.title}</H>
            {p.excerpt && <p>{p.excerpt.length > 150 ? p.excerpt.slice(0, 150) + '…' : p.excerpt}</p>}
            {p.date && <p style={{ marginTop: 8, fontSize: 12 }}>{fmtDate(p.date)}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}

export function Pager({ base, page, pages }: { base: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (n: number) => (n === 1 ? base : `${base}?trang=${n}`);
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label="Phân trang">
      {page > 1 && <Link href={href(page - 1)} rel="prev">‹ Trước</Link>}
      {nums.map((n) => (n === page ? <span className="cur" key={n} aria-current="page">{n}</span> : <Link key={n} href={href(n)}>{n}</Link>))}
      {page < pages && <Link href={href(page + 1)} rel="next">Sau ›</Link>}
    </nav>
  );
}
