import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

/** Lưu tệp: Vercel Blob nếu có BLOB_READ_WRITE_TOKEN, ngược lại ghi vào public/uploads (local/VPS). */
export async function storeFile(buf: Buffer, filename: string, mime: string): Promise<string> {
  const safe = filename.toLowerCase().replace(/[^a-z0-9.\-]+/g, '-').replace(/-+/g, '-').slice(-80);
  const key = `${new Date().toISOString().slice(0, 7)}/${crypto.randomBytes(4).toString('hex')}-${safe}`;
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (token) {
    const res = await fetch(`https://blob.vercel-storage.com/uploads/${key}`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'x-content-type': mime, 'x-api-version': '7' },
      body: buf,
    });
    if (!res.ok) throw new Error(`Blob upload failed ${res.status}`);
    return ((await res.json()) as { url: string }).url;
  }
  const dir = path.join(process.cwd(), 'public', 'uploads', path.dirname(key));
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(process.cwd(), 'public', 'uploads', key), buf);
  return `/uploads/${key}`;
}

/** Đọc kích thước ảnh từ phần đầu tệp (PNG, JPEG, WebP, GIF) — không cần thư viện ngoài. */
export function imageSize(b: Buffer): { width: number; height: number } | null {
  if (b.length < 24) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') { const n = b.readUInt32LE(21); return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

export const ALLOWED_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const MAX_UPLOAD = 8 * 1024 * 1024;
