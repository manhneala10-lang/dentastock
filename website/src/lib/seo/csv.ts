/**
 * Đọc CSV xuất từ Search Console (giao diện tiếng Việt/Anh) hoặc CSV có cột date/query/page.
 * - "Truy vấn hàng đầu"/"Top queries" → hàng theo truy vấn (page rỗng)
 * - "Trang hàng đầu"/"Top pages" → hàng theo trang (query rỗng)
 * - Có cả cột query + page (+date) → hàng chi tiết
 */
import { normPath } from '../slug';

export interface CsvMetric { date: string | null; query: string; page: string; clicks: number; impressions: number; avgPosition: number }

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === '\t' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const H: Record<string, string[]> = {
  date: ['date', 'ngày'],
  query: ['top queries', 'query', 'queries', 'truy vấn hàng đầu', 'truy vấn'],
  page: ['top pages', 'page', 'pages', 'trang hàng đầu', 'trang', 'url'],
  clicks: ['clicks', 'số lượt nhấp', 'lượt nhấp'],
  impressions: ['impressions', 'số lần hiển thị', 'lượt hiển thị'],
  position: ['position', 'vị trí', 'average position', 'vị trí trung bình'],
};
const num = (v: string) => Number(String(v).replace(/%/g, '').replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) || 0;

export function parseGscCsv(text: string): { rows: CsvMetric[]; kind: 'query' | 'page' | 'detail' } {
  const grid = parseCsv(text);
  if (grid.length < 2) throw new Error('Tệp CSV trống');
  const head = grid[0].map((h) => h.trim().toLowerCase());
  const idx = (k: string) => head.findIndex((h) => H[k].includes(h));
  const c = { date: idx('date'), query: idx('query'), page: idx('page'), clicks: idx('clicks'), impressions: idx('impressions'), position: idx('position') };
  if (c.clicks < 0 || c.impressions < 0 || c.position < 0) throw new Error('Không nhận ra cột Clicks/Impressions/Position (hãy xuất CSV từ Search Console)');
  if (c.query < 0 && c.page < 0) throw new Error('CSV cần cột truy vấn hoặc trang');
  const rows = grid.slice(1).map((r) => ({
    date: c.date >= 0 ? (r[c.date] ?? '').trim() || null : null,
    query: c.query >= 0 ? (r[c.query] ?? '').trim() : '',
    page: c.page >= 0 && r[c.page] ? normPath(r[c.page]) : '',
    clicks: Math.round(num(r[c.clicks])),
    impressions: Math.round(num(r[c.impressions])),
    avgPosition: num(r[c.position]),
  })).filter((r) => r.impressions > 0 || r.clicks > 0);
  return { rows, kind: c.query >= 0 && c.page >= 0 ? 'detail' : c.query >= 0 ? 'query' : 'page' };
}
