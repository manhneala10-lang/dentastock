'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { SiteSettings } from '@/lib/settings-defaults';
import { Brand } from './Brand';
import { ArrowBox, Close, Menu } from './Icons';

export function TopBar({ site }: { site: SiteSettings }) {
  return (
    <div className="topbar">
      <div className="container">
        <span className="addr">{site.addressTopbar}</span>
        <div className="right">
          <span className="hours">{site.hoursTopbar}</span>
          <span className="sep" aria-hidden />
          <a href={`tel:${site.hotline}`} data-track="call_topbar">
            Hotline <strong>{site.hotlineDisplay}</strong>
          </a>
        </div>
      </div>
    </div>
  );
}

export function Header({ site }: { site: SiteSettings }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const isCurrent = (href: string) => href !== '/' && pathname.startsWith(href);
  return (
    <header className="site-header">
      <div className="container">
        <Brand site={site} />
        <nav className={`main-nav${open ? ' open' : ''}`} id="main-nav" aria-label="Menu chính">
          <ul>
            {site.menu.map((m) => (
              <li key={m.href}>
                <Link href={m.href} aria-current={isCurrent(m.href) ? 'page' : undefined}>
                  {m.label}
                </Link>
              </li>
            ))}
            <li className="mobile-only">
              <Link href="/dat-lich-kham/">{site.bookingLabel}</Link>
            </li>
            <li className="mobile-only">
              <a href={`tel:${site.hotline}`}>Gọi {site.hotlineDisplay}</a>
            </li>
          </ul>
        </nav>
        <Link href="/dat-lich-kham/" className="btn btn-dark header-cta" data-track="booking_header">
          {site.bookingLabel}
          <ArrowBox />
        </Link>
        <button type="button" className="nav-toggle" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((v) => !v)}>
          {open ? <Close /> : <Menu />}
          <span className="sr-only">{open ? 'Đóng menu' : 'Mở menu'}</span>
        </button>
      </div>
    </header>
  );
}
