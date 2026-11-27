import Script from 'next/script';
import '../site.css';
import { getSetting } from '@/lib/settings';
import { TopBar, Header } from '@/components/site/Header';
import { Footer, FloatingCta } from '@/components/site/Footer';
import { Attribution } from '@/components/site/Attribution';
import { env } from '@/lib/env';
import { dentistLd, ldJson } from '@/lib/seo/jsonld';
import { themeVars } from '@/lib/theme';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSetting('site');
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeVars(site) }} />
      <a href="#main" className="skip-link">
        Bỏ qua đến nội dung
      </a>
      <TopBar site={site} />
      <Header site={site} />
      <main id="main">{children}</main>
      <Footer site={site} />
      <FloatingCta site={site} />
      <Attribution />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(dentistLd(site)) }} />
      {env.ga4MeasurementId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${env.ga4MeasurementId}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${env.ga4MeasurementId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {env.turnstileSiteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />}
    </>
  );
}
