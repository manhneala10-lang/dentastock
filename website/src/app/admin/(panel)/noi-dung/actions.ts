'use server';
import type { ContentType } from '@prisma/client';
import { requireUser } from '@/lib/auth';
import { bool, guarded, str } from '@/lib/admin';
import { approveAndPublish, medicalApprove, rejectContent, restoreRevision, saveContent, submitForReview, unpublish } from '@/lib/content';
import { fromVnInput } from '@/lib/time';

const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);
const pairs = (v: string) => lines(v).map((l) => { const [src, ...alt] = l.split('|'); return { src: src.trim(), alt: alt.join('|').trim() }; });

function dataFrom(type: ContentType, fd: FormData): Record<string, unknown> {
  switch (type) {
    case 'SERVICE': {
      const faqs = str(fd, 'd_faqs').split(/\n\s*\n/).map((b) => {
        const q = b.match(/^H:\s*(.+)$/m)?.[1]?.trim();
        const a = b.match(/^Đ:\s*([\s\S]+)$/m)?.[1]?.trim();
        return q && a ? { q, a } : null;
      }).filter(Boolean);
      return { group: str(fd, 'd_group'), highlights: lines(str(fd, 'd_highlights')), faqs, priceGroup: str(fd, 'd_priceGroup'), inNav: bool(fd, 'd_inNav') };
    }
    case 'DOCTOR':
      return { degree: str(fd, 'd_degree'), position: str(fd, 'd_position'), specialties: lines(str(fd, 'd_specialties')), certificates: pairs(str(fd, 'd_certificates')) };
    case 'CASE':
      return { service: str(fd, 'd_service'), images: pairs(str(fd, 'd_images')), videoUrl: str(fd, 'd_videoUrl'), consent: bool(fd, 'd_consent'), consentNote: str(fd, 'd_consentNote') };
    case 'POST':
      return { tags: str(fd, 'd_tags').split(',').map((x) => x.trim()).filter(Boolean) };
    case 'FAQ':
      return { service: str(fd, 'd_service') };
    default:
      return { template: str(fd, 'd_template') || 'default' };
  }
}

export async function saveAction(fd: FormData) {
  const id = str(fd, 'id');
  const type = str(fd, 'type') as ContentType;
  await guarded(id ? `/admin/noi-dung/${id}/` : `/admin/noi-dung/moi/?type=${type}`, async () => {
    const u = await requireUser();
    let references: { title: string; url: string }[] = [];
    references = lines(str(fd, 'references')).map((l) => { const [title, url] = l.split('|').map((x) => x.trim()); return { title: title || url, url: url || title }; });
    const c = await saveContent(u, {
      id: id || undefined, type, title: str(fd, 'title'), slug: str(fd, 'slug'), excerpt: str(fd, 'excerpt'), body: String(fd.get('body') ?? ''),
      data: dataFrom(type, fd), featuredImage: str(fd, 'featuredImage'), featuredAlt: str(fd, 'featuredAlt'), categoryId: str(fd, 'categoryId'),
      authorId: str(fd, 'authorId'), medicalReviewerId: str(fd, 'medicalReviewerId'), requiresMedicalReview: bool(fd, 'requiresMedicalReview'), references,
      seoTitle: str(fd, 'seoTitle'), metaDescription: str(fd, 'metaDescription'), canonical: str(fd, 'canonical'), ogImage: str(fd, 'ogImage'),
      noindex: bool(fd, 'noindex'), focusKeyword: str(fd, 'focusKeyword'), relatedIds: str(fd, 'relatedIds').split(',').map((x) => x.trim()).filter(Boolean),
      sortOrder: Number(str(fd, 'sortOrder') || 0), menuPriority: str(fd, 'menuPriority') ? Number(str(fd, 'menuPriority')) : null,
    });
    if (str(fd, 'then') === 'submit') {
      await submitForReview(u, c.id);
      return { to: `/admin/noi-dung/${c.id}/`, msg: 'Đã lưu và gửi duyệt' };
    }
    return { to: `/admin/noi-dung/${c.id}/`, msg: 'Đã lưu bản nháp' };
  });
}

export async function workflowAction(fd: FormData) {
  const id = str(fd, 'id');
  const op = str(fd, 'op');
  await guarded(`/admin/noi-dung/${id}/`, async () => {
    const u = await requireUser();
    switch (op) {
      case 'submit': await submitForReview(u, id); return { msg: 'Đã gửi duyệt' };
      case 'medical': await medicalApprove(u, id, str(fd, 'reviewerAuthorId') || undefined); return { msg: 'Đã xác nhận duyệt chuyên môn' };
      case 'reject': await rejectContent(u, id, str(fd, 'note')); return { msg: 'Đã trả lại bản nháp' };
      case 'publish': {
        const at = fromVnInput(str(fd, 'publishAt'));
        const c = await approveAndPublish(u, id, at);
        return { msg: c.status === 'SCHEDULED' ? 'Đã duyệt và hẹn giờ xuất bản' : 'Đã xuất bản' };
      }
      case 'unpublish': await unpublish(u, id); return { msg: 'Đã gỡ khỏi website' };
      case 'restore': await restoreRevision(u, id, Number(str(fd, 'version'))); return { msg: 'Đã khôi phục vào bản nháp — cần duyệt lại trước khi xuất bản' };
      default: return { msg: 'Không có thao tác' };
    }
  });
}
