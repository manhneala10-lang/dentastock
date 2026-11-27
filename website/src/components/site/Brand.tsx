import Link from 'next/link';
import { LogoMark } from './Icons';
import type { SiteSettings } from '@/lib/settings-defaults';

export function Brand({ site, className = '' }: { site: SiteSettings; className?: string }) {
  return (
    <Link href="/" className={`brand ${className}`} aria-label={`${site.name} – Trang chủ`}>
      {site.logoUrl ? <img src={site.logoUrl} alt={site.logoAlt} className="brand-mark" width={42} height={42} /> : <LogoMark className="brand-mark" />}
      <span className="brand-text">
        <span className="brand-name">{site.name}</span>
        <span className="brand-tag">{site.tagline}</span>
      </span>
    </Link>
  );
}
