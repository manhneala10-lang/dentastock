import { env } from '../env';
import type { SiteSettings } from '../settings-defaults';

export const abs = (p: string) => (/^https?:\/\//.test(p) ? p : `${env.siteUrl}${p.startsWith('/') ? '' : '/'}${p}`);

export function dentistLd(site: SiteSettings) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dentist',
    '@id': `${env.siteUrl}/#clinic`,
    name: site.name,
    alternateName: 'Nha khoa Quốc tế Đức Hậu',
    url: `${env.siteUrl}/`,
    telephone: `+84${site.hotline.slice(1)}`,
    image: abs('/images/home/tin-phong-kham.jpg'),
    logo: abs('/logo.svg'),
    address: { '@type': 'PostalAddress', streetAddress: '213 Lê Quý Đôn', addressLocality: 'Phường Thái Bình', addressRegion: 'Hưng Yên', addressCountry: 'VN' },
    openingHoursSpecification: [
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '08:00', closes: '18:00' },
    ],
    sameAs: [site.facebookUrl, site.youtubeUrl].filter(Boolean),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function articleLd(a: {
  title: string; path: string; description?: string | null; image?: string | null; published?: Date | null; modified?: Date | null;
  author?: string | null; reviewer?: string | null; reviewedAt?: Date | null;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': a.reviewer ? 'MedicalWebPage' : 'Article',
    headline: a.title.slice(0, 110),
    name: a.title,
    url: abs(a.path),
    mainEntityOfPage: abs(a.path),
    ...(a.description ? { description: a.description } : {}),
    ...(a.image ? { image: abs(a.image) } : {}),
    ...(a.published ? { datePublished: a.published.toISOString() } : {}),
    ...(a.modified ? { dateModified: a.modified.toISOString() } : {}),
    ...(a.author ? { author: { '@type': 'Person', name: a.author } } : { author: { '@type': 'Organization', name: 'Nha khoa Đức Hậu' } }),
    ...(a.reviewer ? { reviewedBy: { '@type': 'Person', name: a.reviewer }, ...(a.reviewedAt ? { lastReviewed: a.reviewedAt.toISOString().slice(0, 10) } : {}) } : {}),
    publisher: { '@type': 'Organization', name: 'Nha khoa Đức Hậu', logo: { '@type': 'ImageObject', url: abs('/logo.svg') } },
  };
}

export function faqLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

export function physicianLd(d: { name: string; path: string; image?: string | null; position?: string; specialties?: string[] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: d.name,
    url: abs(d.path),
    ...(d.image ? { image: abs(d.image) } : {}),
    jobTitle: d.position || 'Bác sĩ Răng Hàm Mặt',
    ...(d.specialties?.length ? { knowsAbout: d.specialties } : {}),
    worksFor: { '@id': `${env.siteUrl}/#clinic` },
  };
}

/** Chèn JSON-LD an toàn (chặn "</script>") */
export const ldJson = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');
