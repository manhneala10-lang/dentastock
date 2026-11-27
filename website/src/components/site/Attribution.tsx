'use client';
import { useEffect } from 'react';

/** Lưu nguồn truy cập (UTM, referrer, trang đến) trong phiên để gắn vào yêu cầu đặt lịch. Không gửi dữ liệu cá nhân đi đâu. */
export function Attribution() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('dh_attr')) return;
      const q = new URLSearchParams(location.search);
      const a: Record<string, string> = {};
      const map: Record<string, string> = { utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign', utm_term: 'utmTerm', utm_content: 'utmContent' };
      for (const [k, v] of Object.entries(map)) if (q.get(k)) a[v] = q.get(k)!.slice(0, 150);
      if (!a.utmSource && q.get('gclid')) Object.assign(a, { utmSource: 'google', utmMedium: 'cpc' });
      if (!a.utmSource && q.get('fbclid')) Object.assign(a, { utmSource: 'facebook', utmMedium: 'social' });
      if (document.referrer && !document.referrer.startsWith(location.origin)) {
        a.referrer = document.referrer.slice(0, 500);
        if (!a.utmSource) {
          const h = new URL(document.referrer).hostname;
          if (/google\./.test(h)) Object.assign(a, { utmSource: 'google', utmMedium: 'organic' });
          else if (/bing\.|coccoc\./.test(h)) Object.assign(a, { utmSource: h.split('.').slice(-2, -1)[0], utmMedium: 'organic' });
          else if (/facebook\.|fb\./.test(h)) Object.assign(a, { utmSource: 'facebook', utmMedium: 'social' });
          else if (/zalo/.test(h)) Object.assign(a, { utmSource: 'zalo', utmMedium: 'social' });
          else Object.assign(a, { utmSource: h, utmMedium: 'referral' });
        }
      }
      sessionStorage.setItem('dh_attr', JSON.stringify(a));
    } catch {}
    // Đo nhấp gọi/Zalo (sự kiện không chứa dữ liệu cá nhân)
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest('[data-track]') as HTMLElement | null;
      if (el && window.gtag) window.gtag('event', 'cta_click', { cta: el.dataset.track });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  return null;
}
