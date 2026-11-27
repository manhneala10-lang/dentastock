import { unstable_cache, revalidateTag } from 'next/cache';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { audit } from './audit';
import { DomainError } from './errors';
import { SETTING_DEFAULTS, type SettingKey, type SiteSettings, type HomepageSettings, type SeoSchedule } from './settings-defaults';

type ValueOf<K extends SettingKey> = K extends 'site' ? SiteSettings : K extends 'homepage' ? HomepageSettings : SeoSchedule;

/** Gộp sâu cấu hình đã lưu vào mặc định để bổ sung trường mới khi nâng cấp. */
function withDefaults<K extends SettingKey>(key: K, raw: unknown): ValueOf<K> {
  const def = SETTING_DEFAULTS[key];
  const merged = deepMerge(structuredClone(def.value), raw);
  const parsed = def.schema.safeParse(merged);
  return (parsed.success ? parsed.data : def.value) as ValueOf<K>;
}
function deepMerge(base: unknown, over: unknown): unknown {
  if (Array.isArray(over)) return over;
  if (over && typeof over === 'object' && base && typeof base === 'object' && !Array.isArray(base)) {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(over)) out[k] = deepMerge((base as Record<string, unknown>)[k], v);
    return out;
  }
  return over === undefined ? base : over;
}

async function readRow(key: SettingKey) {
  return prisma.setting.findUnique({ where: { key } });
}

export async function getSettingUncached<K extends SettingKey>(key: K, mode: 'published' | 'draft' = 'published'): Promise<ValueOf<K>> {
  const row = await readRow(key);
  return withDefaults(key, row ? row[mode] : undefined);
}

const cachedPublished = unstable_cache(
  async (key: SettingKey) => {
    const row = await readRow(key);
    return row?.published ?? null;
  },
  ['setting-published'],
  { tags: ['settings'], revalidate: 600 },
);

export async function getSetting<K extends SettingKey>(key: K): Promise<ValueOf<K>> {
  try {
    return withDefaults(key, await cachedPublished(key));
  } catch {
    return withDefaults(key, await (await readRow(key))?.published);
  }
}

export async function saveDraft<K extends SettingKey>(key: K, value: unknown, userId: string) {
  const parsed = SETTING_DEFAULTS[key].schema.safeParse(value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new DomainError('VALIDATION', `Dữ liệu không hợp lệ ở "${first.path.join('.')}": ${first.message}`);
  }
  const json = parsed.data as Prisma.InputJsonValue;
  const existing = await readRow(key);
  await prisma.setting.upsert({
    where: { key },
    create: { key, draft: json, published: (existing?.published ?? SETTING_DEFAULTS[key].value) as Prisma.InputJsonValue },
    update: { draft: json },
  });
  await audit(userId, 'SETTING_SAVE_DRAFT', 'Setting', key);
}

export async function publishSetting(key: SettingKey, userId: string, note?: string) {
  const version = await prisma.$transaction(async (tx) => {
    const row = await tx.setting.findUnique({ where: { key } });
    const value = (row?.draft ?? SETTING_DEFAULTS[key].value) as Prisma.InputJsonValue;
    await tx.setting.upsert({
      where: { key },
      create: { key, draft: value, published: value, publishedAt: new Date() },
      update: { published: value, publishedAt: new Date() },
    });
    const last = await tx.settingRevision.findFirst({ where: { key }, orderBy: { version: 'desc' } });
    const v = (last?.version ?? 0) + 1;
    await tx.settingRevision.create({ data: { key, version: v, value, note: note ?? null, userId } });
    await audit(userId, 'SETTING_PUBLISH', 'Setting', key, { version: v }, tx);
    return v;
  });
  safeRevalidate();
  return version;
}

/** Khôi phục phiên bản cũ: đưa vào bản nháp và xuất bản ngay thành phiên bản mới. */
export async function restoreSetting(key: SettingKey, version: number, userId: string) {
  const rev = await prisma.settingRevision.findUnique({ where: { key_version: { key, version } } });
  if (!rev) throw new DomainError('NOT_FOUND', 'Không tìm thấy phiên bản', 404);
  await prisma.setting.update({ where: { key }, data: { draft: rev.value as Prisma.InputJsonValue } });
  await audit(userId, 'SETTING_RESTORE', 'Setting', key, { version });
  return publishSetting(key, userId, `Khôi phục từ phiên bản ${version}`);
}

export async function resetDraftToDefault(key: SettingKey, userId: string) {
  await saveDraft(key, SETTING_DEFAULTS[key].value, userId);
}

function safeRevalidate() {
  try {
    revalidateTag('settings');
  } catch {
    /* ngoài ngữ cảnh Next (test/script) */
  }
}
