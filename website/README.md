# Website Nha khoa Quốc tế Đức Hậu

Website công khai + CMS + CRM phòng khám + vòng phản hồi SEO hằng ngày.
Stack: **Next.js 14 (App Router) · TypeScript strict · PostgreSQL · Prisma 5 · Vitest · Playwright**.

## Vì sao không dùng WordPress?

Repository không chứa mã/WordPress đang vận hành (chỉ có app kho DentaStock ở thư mục gốc) và không có bản xuất CMS
được cấp quyền. Website cũ chỉ cho đọc qua REST API công khai. Vì vậy dựng mới bằng Next.js + PostgreSQL, admin tự xây
(phân quyền phía máy chủ, CRM tách quyền), và **di chuyển toàn bộ 572 bài viết qua REST API** (`scripts/import-wordpress.ts`)
giữ nguyên URL `/<slug>/`.

## Chạy local

```bash
cd website
npm install
cp .env.example .env          # sửa DATABASE_URL, SESSION_SECRET
npx prisma migrate deploy
npm run db:seed               # cấu hình mặc định theo thiết kế 3D, dịch vụ, bác sĩ, chuyển hướng, tài khoản demo
npm run import:wp             # nhập bài viết/trang từ https://nhakhoaduchau.vn (có cache .cache/wp)
npm run dev                   # http://localhost:3100  ·  admin: /admin/
```

Tài khoản demo (chỉ dev/staging, mật khẩu `Demo@123` hoặc `SEED_PASSWORD`):
`admin@` (Quản trị) · `bientap@` (Biên tập) · `seo@` (SEO) · `letan@` (Lễ tân) · `bacsi@` (Bác sĩ duyệt chuyên môn) — đuôi `@duchau.local`.
Trên production (`SITE_ENV=production`) seed **không** tạo tài khoản demo; dùng `ADMIN_EMAIL` + `ADMIN_PASSWORD`.

## Kiểm thử

```bash
npm run lint && npm run typecheck && npm test   # cần DB duchau_test (TEST_DATABASE_URL), tự reset bằng migration
npm run build
node e2e/shot.mjs http://localhost:3100/ e2e/output/home-1440.png 1440 2   # ảnh toàn trang desktop
```

## Kiến trúc

```
prisma/schema.prisma        Nội dung (bản làm việc + ảnh chụp bản công khai), phiên bản, cài đặt nháp/xuất bản,
                            CRM (Lead, LeadEvent), SEO (Keyword, SearchMetric, Opportunity, SeoTask, SeoChange…), AuditLog
prisma/seed-data.ts         Dịch vụ, bác sĩ, ca điều trị, bảng chuyển hướng URL cũ → mới, từ khóa
src/lib/content.ts          Quy trình: nháp → gửi duyệt → duyệt chuyên môn → xuất bản/hẹn giờ → khôi phục; đổi slug tự tạo 301
src/lib/leads.ts            CRM: chống trùng (idempotency + gộp SĐT/dịch vụ 24h), trạng thái Mới→…→Hoàn tất/Hủy, CSV, báo cáo nguồn
src/lib/settings*.ts        Trang chủ & cài đặt site: bản nháp, xem trước, xuất bản, phiên bản, mặc định = thiết kế 3D
src/lib/seo/                analysis (cơ hội), job (vòng hằng ngày), google (GSC/GA4), csv, ai (Claude), redirects, jsonld
src/middleware.ts           301/410 từ bảng Redirect, X-Robots-Tag noindex trên staging
src/app/(site)/             Trang công khai     src/app/admin/   Quản trị     src/app/preview/  Xem trước (cần đăng nhập)
```

## Staging & production

- **Staging hiện tại**: bản preview trên project Vercel `dentastock` (nhánh `claude/sleepy-brahmagupta-0efbdi`, thư mục gốc
  `website/`), CSDL Neon riêng `nhakhoa-duchau-staging`. `SITE_ENV=staging` ⇒ robots `Disallow: /`, meta + header `noindex`.
- Build Vercel: `npm run vercel-build` → `prisma migrate deploy` → seed (idempotent) → nhập WordPress nếu CSDL chưa có → `next build`.
- **Production (cần chủ website phê duyệt)**: tạo project Vercel riêng (root `website`), biến môi trường theo `.env.example`,
  `SITE_ENV=production`, `SITE_URL=https://nhakhoaduchau.vn`, `ADMIN_EMAIL/ADMIN_PASSWORD`, `BLOB_READ_WRITE_TOKEN` (ảnh tải lên),
  `LEGACY_MEDIA_ORIGIN` (giữ ảnh cũ `/wp-content/uploads/*`, ví dụ WordPress cũ chuyển sang subdomain). Sau đó đổi DNS.
- Cron: `vercel.json` gọi `/api/cron/tick` lúc 00:00 UTC (= 07:00 giờ VN). Để đổi giờ chạy tùy ý trong admin, dùng cron
  hằng giờ (`0 * * * *`, cần gói Vercel Pro) hoặc crontab: `npm run seo:run -- --if-due`.
- Sao lưu: dùng point-in-time restore của Neon hoặc `pg_dump "$DATABASE_URL" > backup.sql`; khôi phục `psql < backup.sql`.

## Hướng dẫn quản trị ngắn

| Việc | Ở đâu | Vai trò |
| --- | --- | --- |
| Xử lý yêu cầu đặt lịch, xác nhận lịch, ghi chú, phân công, nhắc gọi lại | Khách hàng (CRM) | Lễ tân, Quản trị |
| Xuất CSV khách hàng (có nhật ký) | Khách hàng → Xuất CSV | Chỉ Quản trị |
| Viết bài/dịch vụ/bác sĩ/ca điều trị, gửi duyệt | Nội dung | Biên tập, SEO |
| Duyệt chuyên môn y khoa | Nội dung → bài → “Xác nhận duyệt chuyên môn” | Bác sĩ |
| Xuất bản / hẹn giờ / gỡ / khôi phục phiên bản | Nội dung → bài | Quản trị |
| Sửa văn bản, ảnh, nút, thứ tự, ẩn/hiện khối trang chủ; xem trước desktop/tablet/mobile; khôi phục | Trang chủ | Biên tập (nháp), Quản trị (xuất bản) |
| Logo, menu, footer, hotline, giờ mở cửa, màu thương hiệu | Cài đặt chung | Quản trị |
| Ảnh, alt text, cắt theo tỷ lệ | Thư viện ảnh | Biên tập, SEO |
| Đề xuất SEO hằng ngày, lịch chạy, chạy lại, theo dõi 7/14/28 ngày | SEO hằng ngày, Lịch biên tập | SEO |
| Từ khóa, chuyển hướng, nhập CSV Search Console | SEO | SEO |

Bảng URL cũ → mới: `docs/migration/url-map.csv`. Các mục cần chủ website xác nhận: `docs/HANDOVER.md`.
