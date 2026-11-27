/**
 * Tạo BẢN NHÁP bài viết từ brief bằng Claude API (tùy chọn, cần ANTHROPIC_API_KEY).
 * - Chỉ gửi brief tổng hợp (truy vấn, dàn ý, liên kết nội bộ, nguồn đã duyệt) — KHÔNG gửi tên/SĐT/ghi chú khách hàng.
 * - Kết quả luôn là bản nháp, cần bác sĩ duyệt chuyên môn và người có quyền duyệt xuất bản.
 */
import Anthropic from '@anthropic-ai/sdk';
import { env } from '../env';

export const aiConnected = () => !!env.anthropicKey;

export interface DraftResult {
  title: string;
  metaDescription: string;
  html: string;
  model: string;
}

const SYSTEM = `Bạn là biên tập viên nội dung y khoa cho một phòng khám nha khoa tại Việt Nam.
Viết bản nháp bài blog tiếng Việt dựa trên brief được cung cấp. Yêu cầu:
- Văn phong rõ ràng, trung thực, dễ hiểu cho người bệnh; không phóng đại.
- Không cam kết kết quả điều trị, không dùng "tốt nhất", "số 1", "không đau 100%", không nêu giá cụ thể.
- Chỉ dựa trên kiến thức nha khoa phổ thông và các nguồn trong brief; chỗ nào cần bác sĩ xác nhận thì đánh dấu [CẦN BÁC SĨ XÁC NHẬN].
- Trả về HTML thuần: dòng đầu là <h1>tiêu đề</h1>, dòng thứ hai là <p data-meta>meta description ≤ 155 ký tự</p>, sau đó nội dung với <h2>, <h3>, <p>, <ul>, <ol>. Không dùng markdown, không dùng script/style.`;

export async function generateDraft(brief: unknown, client?: Anthropic): Promise<DraftResult> {
  if (!env.anthropicKey && !client) throw new Error('AI chưa được kết nối (thiếu ANTHROPIC_API_KEY)');
  const c = client ?? new Anthropic({ apiKey: env.anthropicKey });
  const response = await c.beta.messages.create({
    model: env.aiModel,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: `Brief (JSON):\n${JSON.stringify(brief, null, 2)}` }],
  });
  if (response.stop_reason === 'refusal') throw new Error('Mô hình từ chối tạo nội dung cho brief này');
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  const title = text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
  const meta = text.match(/<p data-meta[^>]*>([\s\S]*?)<\/p>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
  const html = text.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, '').replace(/<p data-meta[^>]*>[\s\S]*?<\/p>/i, '').trim();
  if (!title || !html) throw new Error('Phản hồi AI không đúng định dạng');
  return { title, metaDescription: meta.slice(0, 160), html, model: response.model };
}
