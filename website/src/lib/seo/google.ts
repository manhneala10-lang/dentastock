/**
 * Kết nối Search Console & GA4 bằng service account (không cần thư viện googleapis).
 * Cấu hình: GOOGLE_SERVICE_ACCOUNT_JSON_BASE64, GSC_SITE_URL, GA4_PROPERTY_ID.
 */
import crypto from 'crypto';
import { env } from '../env';
import { normPath } from '../slug';
import type { MetricRow } from './analysis';

type Fetch = typeof fetch;

export const gscConnected = () => !!(env.googleSaB64 && env.gscSiteUrl);
export const ga4Connected = () => !!(env.googleSaB64 && env.ga4PropertyId);

async function accessToken(scope: string, f: Fetch): Promise<string> {
  const sa = JSON.parse(Buffer.from(env.googleSaB64, 'base64').toString('utf8')) as { client_email: string; private_key: string; token_uri?: string };
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope, aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');
  const res = await f(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  if (!res.ok) throw new Error(`Google OAuth lỗi ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export interface DatedRow extends MetricRow { date: string }

/** Search Analytics theo ngày × truy vấn × trang */
export async function fetchGsc(start: string, end: string, f: Fetch = fetch): Promise<DatedRow[]> {
  const token = await accessToken('https://www.googleapis.com/auth/webmasters.readonly', f);
  const out: DatedRow[] = [];
  for (let startRow = 0; startRow < 250_000; startRow += 25_000) {
    const res = await f(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(env.gscSiteUrl)}/searchAnalytics/query`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ startDate: start, endDate: end, dimensions: ['date', 'query', 'page'], rowLimit: 25_000, startRow, dataState: 'final' }),
    });
    if (!res.ok) throw new Error(`Search Console lỗi ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const j = (await res.json()) as { rows?: { keys: string[]; clicks: number; impressions: number; position: number }[] };
    for (const r of j.rows ?? []) out.push({ date: r.keys[0], query: r.keys[1], page: normPath(r.keys[2]), clicks: r.clicks, impressions: r.impressions, avgPosition: r.position });
    if ((j.rows?.length ?? 0) < 25_000) break;
  }
  return out;
}

export interface Ga4Row { date: string; pagePath: string; sessions: number; organicSessions: number; conversions: number }

/** GA4: phiên, phiên tự nhiên và sự kiện chuyển đổi (key events) theo trang đích — không có dữ liệu cá nhân */
export async function fetchGa4(start: string, end: string, f: Fetch = fetch): Promise<Ga4Row[]> {
  const token = await accessToken('https://www.googleapis.com/auth/analytics.readonly', f);
  const res = await f(`https://analyticsdata.googleapis.com/v1beta/properties/${env.ga4PropertyId}:runReport`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate: start, endDate: end }],
      dimensions: [{ name: 'date' }, { name: 'landingPage' }, { name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }, { name: 'keyEvents' }],
      limit: 100000,
    }),
  });
  if (!res.ok) throw new Error(`GA4 lỗi ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
  const m = new Map<string, Ga4Row>();
  for (const r of j.rows ?? []) {
    const d = r.dimensionValues[0].value;
    const date = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const pagePath = normPath(r.dimensionValues[1].value || '/');
    const k = `${date}|${pagePath}`;
    const row = m.get(k) ?? { date, pagePath, sessions: 0, organicSessions: 0, conversions: 0 };
    const s = Number(r.metricValues[0].value) || 0;
    row.sessions += s;
    row.conversions += Number(r.metricValues[1].value) || 0;
    if (r.dimensionValues[2].value === 'Organic Search') row.organicSessions += s;
    m.set(k, row);
  }
  return [...m.values()];
}
