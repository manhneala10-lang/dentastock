'use server';
import { revalidatePath } from 'next/cache';
import { requireUser, assertPermission } from '@/server/auth';
import { checkReceipt, receiptSchema, saveReceiptDraft } from '@/server/stockIn';
import { submitDocument } from '@/server/posting';
import { prisma } from '@/server/db';
import { parseGs1 } from '@/domain/barcode/gs1';
import { DomainError } from '@/lib/errors';
import { ZodError } from 'zod';

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof DomainError ? e.message : e instanceof ZodError ? e.issues.map((i) => i.message).join('; ') : 'Có lỗi xảy ra, vui lòng thử lại',
});

export async function checkReceiptAction(raw: unknown): Promise<Result<Awaited<ReturnType<typeof checkReceipt>>>> {
  try {
    await requireUser();
    const parsed = receiptSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' };
    return { ok: true, data: await checkReceipt(parsed.data) };
  } catch (e) {
    return fail(e);
  }
}

export async function saveReceiptAction(raw: unknown, submit: boolean): Promise<Result<{ id: string; status: string }>> {
  try {
    const user = await requireUser();
    const wh = await prisma.warehouse.findUnique({ where: { id: String((raw as { warehouseId?: string }).warehouseId ?? '') } });
    assertPermission(user, 'stock_in.create', wh?.branchId);
    const { doc, check } = await saveReceiptDraft(raw, user.id);
    if (submit) {
      if (check.errors.length) return { ok: false, error: check.errors.join('\n') };
      const d = await submitDocument(doc.id, user.id);
      revalidatePath('/', 'layout');
      return { ok: true, data: { id: d.id, status: d.status } };
    }
    revalidatePath('/stock-in');
    return { ok: true, data: { id: doc.id, status: doc.status } };
  } catch (e) {
    return fail(e);
  }
}

/** Quét mã: SKU, mã vạch, GTIN hoặc chuỗi GS1 (FR-A06, FR-B04). */
export async function resolveCodeAction(code: string): Promise<Result<{ itemId: string; lotNo?: string; expiry?: string; serial?: string }>> {
  try {
    await requireUser();
    const gs1 = parseGs1(code);
    const key = gs1?.gtin ?? code.trim();
    const item = await prisma.item.findFirst({ where: { OR: [{ gtin: key }, { barcode: key }, { sku: { equals: key, mode: 'insensitive' } }], isActive: true } });
    if (!item) return { ok: false, error: `Không tìm thấy vật tư với mã "${code}"` };
    const pad = (n: number) => String(n).padStart(2, '0');
    return { ok: true, data: { itemId: item.id, lotNo: gs1?.lot, serial: gs1?.serial, expiry: gs1?.expiry ? `${pad(gs1.expiry.getDate())}/${pad(gs1.expiry.getMonth() + 1)}/${gs1.expiry.getFullYear()}` : undefined } };
  } catch (e) {
    return fail(e);
  }
}
