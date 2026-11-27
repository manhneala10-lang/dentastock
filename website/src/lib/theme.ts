import type { SiteSettings } from './settings-defaults';

/** Biến màu thương hiệu do admin cấu hình → CSS custom properties */
export function themeVars(site: SiteSettings) {
  const c = site.colors;
  return `:root{--g900:${c.green900};--g700:${c.green700};--g500:${c.green500};--g-accent:${c.green500};--gold-2:${c.gold};--bg:${c.bg}}`;
}
