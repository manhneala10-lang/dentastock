import { redirect } from 'next/navigation';
import { isDomainError } from './errors';

const withParam = (url: string, k: string, v: string) => `${url}${url.includes('?') ? '&' : '?'}${k}=${encodeURIComponent(v)}`;

/** Chạy server action; lỗi nghiệp vụ → quay lại trang với ?err=, thành công → ?ok= */
export async function guarded(back: string, fn: () => Promise<{ to?: string; msg?: string } | void>): Promise<never> {
  let target: string;
  try {
    const r = (await fn()) ?? {};
    target = withParam(r.to ?? back, 'ok', r.msg ?? 'Đã lưu');
  } catch (e) {
    if (isDomainError(e)) target = withParam(back, 'err', e.message + (e.fields ? ': ' + Object.values(e.fields).join('; ') : ''));
    else if (e instanceof Error && e.message === 'NEXT_REDIRECT') throw e;
    else {
      console.error(e);
      target = withParam(back, 'err', 'Lỗi hệ thống, vui lòng thử lại');
    }
  }
  redirect(target);
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
export const bool = (fd: FormData, k: string) => fd.get(k) === 'on' || fd.get(k) === 'true';

