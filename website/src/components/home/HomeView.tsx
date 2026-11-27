import Link from 'next/link';
import type { HomepageSettings, SiteSettings } from '@/lib/settings-defaults';
import { ArrowBox, Phone, Play } from '@/components/site/Icons';
import { BookingForm } from '@/components/site/BookingForm';
import { SERVICE_OPTIONS } from '@/lib/leads';

type Block = HomepageSettings['order'][number];
export interface NewsCard {
  tag: string;
  title: string;
  href: string;
  image: { src: string; alt: string };
}

const isExternal = (h: string) => /^https?:\/\//.test(h);
function A({ href, className, children, track }: { href: string; className?: string; children: React.ReactNode; track?: string }) {
  if (isExternal(href))
    return (
      <a href={href} className={className} target="_blank" rel="noopener" data-track={track}>
        {children}
      </a>
    );
  if (href.startsWith('#'))
    return (
      <a href={href} className={className} data-track={track}>
        {children}
      </a>
    );
  return (
    <Link href={href} className={className} data-track={track}>
      {children}
    </Link>
  );
}

/** Tách dấu chấm cuối để tô màu như thiết kế ("từ gốc." – dấu chấm màu trắng) */
function Accent({ text }: { text: string }) {
  const m = text.match(/^(.*?)([.!?…]?)$/);
  return (
    <>
      {m?.[1] ?? text}
      {m?.[2] ? <span className="dot">{m[2]}</span> : null}
    </>
  );
}

function SectionHead({ eyebrow, title, accent, right, oneLine = false, id }: { eyebrow: string; title: string; accent?: string; right?: React.ReactNode; oneLine?: boolean; id?: string }) {
  return (
    <div className="section-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display" id={id}>
          {oneLine ? (
            <>
              {title} {accent && <em>{accent}</em>}
            </>
          ) : (
            <>
              <span className="line">{title}</span>
              {accent && <em className="line">{accent}</em>}
            </>
          )}
        </h2>
      </div>
      {right}
    </div>
  );
}

export function HomeView({ home, site, news }: { home: HomepageSettings; site: SiteSettings; news: NewsCard[] }) {
  const blocks: Record<Block, () => React.ReactNode> = {
    hero: () => {
      const h = home.hero;
      return (
        <section className="hero-wrap" aria-labelledby="hero-title" key="hero">
          <div className="hero">
            <div className="hero-inner">
              <div className="hero-copy">
                <p className="eyebrow on-dark">{h.eyebrow}</p>
                <h1 className="hero-title" id="hero-title">
                  {h.title}
                  <em>
                    <Accent text={h.titleAccent} />
                  </em>
                </h1>
                <p className="hero-lead">{h.lead}</p>
                <div className="hero-ctas">
                  <A href={h.primaryCta.href} className="btn btn-gold" track="booking_hero">
                    {h.primaryCta.label}
                    <ArrowBox />
                  </A>
                  <A href={h.secondaryCta.href} className="btn btn-ghost-dark">
                    {h.secondaryCta.label}
                  </A>
                </div>
              </div>
              <div className="hero-visual">
                <div className="hero-panel">
                  <img src={h.image.src} alt={h.image.alt} width={647} height={603} fetchPriority="high" />
                  <div className="hero-caption">
                    <strong>{h.captionName}</strong>
                    <span>{h.captionRole}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      );
    },
    stats: () => (
      <section className="container stats" aria-label="Số liệu phòng khám" key="stats">
        <div className="stats-card">
          {home.stats.items.map((s) => (
            <div className="stat" key={s.label}>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>
    ),
    services: () => {
      const s = home.services;
      return (
        <section className="container section services" aria-labelledby="svc-title" key="services">
          <SectionHead
            id="svc-title"
            eyebrow={s.eyebrow}
            title={s.title}
            accent={s.titleAccent}
            right={
              <A href={s.cta.href} className="btn btn-light">
                {s.cta.label}
                <ArrowBox />
              </A>
            }
          />
          <div className="svc-grid">
            {s.items.map((it) => (
              <article className="card svc-card hoverable" key={it.title}>
                <div className="media">
                  <img src={it.image.src} alt={it.image.alt} loading="lazy" width={293} height={196} />
                </div>
                <div className="body">
                  <h3>{it.title}</h3>
                  <p>{it.desc}</p>
                  <A href={it.href} className="link-more">
                    Tìm hiểu thêm
                    <ArrowBox />
                    <span className="sr-only"> về {it.title}</span>
                  </A>
                </div>
              </article>
            ))}
          </div>
          <div className="other-bar">
            <strong>{s.otherLabel}</strong>
            <span className="mid">{s.otherText}</span>
            <A href={s.otherCta.href} className="link-more end">
              {s.otherCta.label}
              <ArrowBox />
            </A>
          </div>
        </section>
      );
    },
    doctor: () => {
      const d = home.doctor;
      return (
        <section className="container doctor" aria-labelledby="doctor-title" key="doctor">
          <div className="doctor-card">
            <div className="doctor-media">
              <img src={d.image.src} alt={d.image.alt} loading="lazy" width={530} height={475} />
              <span className="chip">{d.imageCaption}</span>
            </div>
            <div className="doctor-body">
              <p className="eyebrow on-dark">{d.eyebrow}</p>
              <h2 className="doctor-name" id="doctor-title">
                <Link href={d.href}>{d.name}</Link>
              </h2>
              <p className="lead">{d.lead}</p>
              <ul>
                {d.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className="certs">
                {d.certificates.map((c) => (
                  <Link href={d.href} key={c.src} title={c.alt}>
                    <img src={c.src} alt={c.alt} loading="lazy" width={82} height={52} />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      );
    },
    technology: () => {
      const t = home.technology;
      return (
        <section className="tech" aria-labelledby="tech-title" key="technology">
          <div className="container">
            <SectionHead id="tech-title" eyebrow={t.eyebrow} title={t.title} accent={t.titleAccent} right={<p className="lead">{t.lead}</p>} />
            <div className="tech-grid">
              <div className="tech-photo">
                <img src={t.image.src} alt={t.image.alt} loading="lazy" width={636} height={380} />
              </div>
              <div className="tech-list">
                {t.items.map((it) => (
                  <Link href={it.href} className="tech-item" key={it.title}>
                    <img src={it.image.src} alt={it.image.alt} loading="lazy" width={96} height={66} />
                    <div>
                      <h3>{it.title}</h3>
                      <p>{it.desc}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      );
    },
    cases: () => {
      const c = home.cases;
      return (
        <section className="container cases" aria-labelledby="cases-title" key="cases">
          <SectionHead id="cases-title" oneLine eyebrow={c.eyebrow} title={c.title} accent={c.titleAccent} right={<p className="lead">{c.lead}</p>} />
          <div className="case-grid">
            {c.items.map((it) => (
              <Link href={it.href} className="card case-card" key={it.title}>
                <div className="media">
                  <img src={it.image.src} alt={it.image.alt} loading="lazy" width={396} height={200} />
                </div>
                <div className="body">
                  <span className="tag">{it.tag}</span>
                  <h3>{it.title}</h3>
                </div>
              </Link>
            ))}
          </div>
          <p className="disclaimer">{c.disclaimer}</p>
          <div className="video-bar">
            <span className="play" aria-hidden>
              <Play />
            </span>
            <strong>{c.videoLabel}</strong>
            <span className="txt">{c.videoText}</span>
            <A href={c.videoCta.href} className="link-more end">
              {c.videoCta.label}
              <ArrowBox />
            </A>
          </div>
        </section>
      );
    },
    commitments: () => {
      const c = home.commitments;
      return (
        <section className="commit" aria-labelledby="commit-title" key="commitments">
          <div className="container">
            <p className="eyebrow on-dark">{c.eyebrow}</p>
            <h2 className="display on-dark" id="commit-title">
              {c.title}
            </h2>
            <div className="commit-grid">
              {c.items.map((it) => (
                <div className="commit-item" key={it.title}>
                  <h3>{it.title}</h3>
                  <p>{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    },
    news: () => {
      const n = home.news;
      return (
        <section className="container news" aria-labelledby="news-title" key="news">
          <SectionHead
            id="news-title"
            oneLine
            eyebrow={n.eyebrow}
            title={n.title}
            accent={n.titleAccent}
            right={
              <A href={n.cta.href} className="btn btn-light">
                {n.cta.label}
                <ArrowBox />
              </A>
            }
          />
          <div className="news-grid">
            {news.map((it) => (
              <Link href={it.href} className="card news-card" key={it.href}>
                <div className="media">
                  <img src={it.image.src} alt={it.image.alt} loading="lazy" width={396} height={203} />
                </div>
                <div className="body">
                  <span className="tag">{it.tag}</span>
                  <h3>{it.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      );
    },
    booking: () => {
      const b = home.booking;
      return (
        <section className="booking" id="dat-lich" aria-labelledby="booking-title" key="booking">
          <div className="container booking-grid">
            <div>
              <p className="eyebrow">{b.eyebrow}</p>
              <h2 className="display" id="booking-title">
                <span className="line">{b.title}</span>
                <em className="line">{b.titleAccent}</em>
              </h2>
              <p className="lead">{b.lead}</p>
              <a href={`tel:${site.hotline}`} className="call-link" data-track="call_booking">
                Gọi {site.hotlineDisplay}
                <ArrowBox />
                <Phone className="sr-only" />
              </a>
            </div>
            <div className="form-card">
              <BookingForm services={SERVICE_OPTIONS} turnstileSiteKey={process.env.TURNSTILE_SITE_KEY ?? ''} />
            </div>
          </div>
        </section>
      );
    },
  };

  return <>{home.order.filter((k) => home[k].visible).map((k) => blocks[k]())}</>;
}
