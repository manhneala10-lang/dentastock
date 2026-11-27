import { z } from 'zod';
import { env } from './env';

/**
 * Tra cứu bảo hành qua API của hệ thống quản lý phòng khám (nếu được cấp).
 * Hợp đồng API mong đợi (cần xác nhận với đơn vị cung cấp phần mềm):
 *   GET {WARRANTY_API_URL}?code=<mã thẻ bảo hành>&phone_last4=<4 số cuối SĐT>
 *   Authorization: Bearer {WARRANTY_API_TOKEN}
 *   → 200 { found: boolean, items: [{ service, teeth, start_date, end_date, status }] }
 * Không bao giờ trả kết quả giả: khi chưa cấu hình, trả trạng thái "not_connected".
 */
const itemSchema = z.object({
  service: z.string(),
  teeth: z.string().optional().default(''),
  start_date: z.string(),
  end_date: z.string(),
  status: z.string(),
});
const respSchema = z.object({ found: z.boolean(), items: z.array(itemSchema).default([]) });

export type WarrantyResult =
  | { kind: 'not_connected' }
  | { kind: 'not_found' }
  | { kind: 'error'; message: string }
  | { kind: 'found'; items: z.infer<typeof itemSchema>[] };

export const warrantyConnected = () => !!env.warrantyApiUrl;

export async function lookupWarranty(code: string, phoneLast4: string, fetcher: typeof fetch = fetch): Promise<WarrantyResult> {
  if (!env.warrantyApiUrl) return { kind: 'not_connected' };
  const url = new URL(env.warrantyApiUrl);
  url.searchParams.set('code', code);
  url.searchParams.set('phone_last4', phoneLast4);
  try {
    const res = await fetcher(url, { headers: { Authorization: `Bearer ${env.warrantyApiToken}` }, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return { kind: 'not_found' };
    if (!res.ok) return { kind: 'error', message: `Hệ thống bảo hành phản hồi lỗi ${res.status}` };
    const parsed = respSchema.safeParse(await res.json());
    if (!parsed.success) return { kind: 'error', message: 'Dữ liệu bảo hành không đúng định dạng' };
    return parsed.data.found && parsed.data.items.length ? { kind: 'found', items: parsed.data.items } : { kind: 'not_found' };
  } catch {
    return { kind: 'error', message: 'Không kết nối được hệ thống bảo hành' };
  }
}
