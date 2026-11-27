/** Cấu hình đọc từ biến môi trường. Không bao giờ in giá trị khóa ra log/giao diện. */
export const env = {
  siteUrl: (process.env.SITE_URL ?? 'http://localhost:3100').replace(/\/$/, ''),
  siteEnv: (process.env.SITE_ENV ?? 'development') as 'production' | 'staging' | 'development',
  get indexable() {
    return this.siteEnv === 'production';
  },
  cronSecret: process.env.CRON_SECRET ?? '',
  turnstileSiteKey: process.env.TURNSTILE_SITE_KEY ?? '',
  turnstileSecret: process.env.TURNSTILE_SECRET_KEY ?? '',
  googleSaB64: process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 ?? '',
  gscSiteUrl: process.env.GSC_SITE_URL ?? '',
  ga4PropertyId: process.env.GA4_PROPERTY_ID ?? '',
  ga4MeasurementId: process.env.GA4_MEASUREMENT_ID ?? '',
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? '',
  aiModel: process.env.AI_MODEL || 'claude-sonnet-5-5',
  warrantyApiUrl: process.env.WARRANTY_API_URL ?? '',
  warrantyApiToken: process.env.WARRANTY_API_TOKEN ?? '',
  warrantyFallbackUrl: process.env.WARRANTY_FALLBACK_URL ?? '',
};
