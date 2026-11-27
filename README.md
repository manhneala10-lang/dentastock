# DentaStock – Quản lý Kho vật tư & Labo nha khoa

Bản MVP xây theo SRS "Phần mềm Quản lý Kho vật tư & Labo nha khoa" và 5 màn hình thiết kế.
Stack: Next.js 14 (App Router) · TypeScript strict · PostgreSQL 16 · Prisma 5 · Vitest.

## Chạy thử

Yêu cầu: Node 20+, PostgreSQL 16.

```bash
npm install
```

```bash
cp .env.example .env   # sửa DATABASE_URL, SESSION_SECRET
```

```bash
npx prisma db push && psql "$DATABASE_URL" -c 'ALTER TABLE "StockBalance" ADD CONSTRAINT stock_nonneg CHECK (qty >= 0);'
```

```bash
npm run db:seed
```

```bash
npm run build && npm start   # http://localhost:3000
```

Tài khoản mẫu (mật khẩu `Demo@123`, chỉ dùng cho môi trường dev):

| Email | Vai trò |
| --- | --- |
| thukho@dentastock.local | Thủ kho CN01 |
| quanly@dentastock.local | Quản lý chi nhánh CN01 (duyệt chứng từ) |
| bacsi@dentastock.local | Bác sĩ (tạo đơn Labo, QC) |
| trothu@dentastock.local | Trợ thủ (xuất vật tư cho ca, không thấy giá vốn) |
| owner@dentastock.local / admin@dentastock.local | Chủ doanh nghiệp / Quản trị |

## Kiểm thử

```bash
npm test
```

Cần database `dentastock_test` (đã `prisma db push` + ràng buộc CHECK như trên). 27 test: logic nghiệp vụ thuần và
integration trên Postgres thật cho TC-01, 02, 03, 04, 05, 07, 08, 09 (20 lệnh xuất đồng thời), 11, 13, 14, 19, 21.

## Kiến trúc

```text
prisma/schema.prisma      Schema theo SRS 3.2 (+ ItemCost, DocSequence, PeriodLock)
prisma/seed.ts            Dữ liệu mẫu SRS 11.1 — tồn đầu kỳ ghi qua postDocument
src/domain/               Logic thuần: giá vốn BQ, FEFO, số chứng từ, GS1, máy trạng thái & cảnh báo Labo
src/server/posting.ts     NƠI DUY NHẤT thay đổi tồn kho: transaction + SELECT … FOR UPDATE, sổ cái chỉ thêm
src/server/*.ts           Phiếu nhập, xuất theo ca, đơn Labo, truy vấn màn hình, phân quyền, audit
src/app/(app)/…           Các màn hình (CSS lấy nguyên từ bản thiết kế)
```

## Phạm vi đã làm (so với SRS)

| Nhóm | Đã làm | Chưa làm |
| --- | --- | --- |
| A Danh mục | Schema đầy đủ, dữ liệu mẫu, quy đổi đơn vị, thuộc tính implant | Giao diện CRUD danh mục, nhập Excel, in tem |
| B Nhập kho | Phiếu nhập: lô/hạn/serial, quy đổi, VAT, cảnh báo cận hạn → duyệt, chặn hàng hết hạn, quét GS1, công nợ | PO, OCR, đính kèm file |
| C Xuất theo ca | BOM × số răng, FEFO tự tách lô, serial implant gắn răng & bệnh nhân, lý do chênh lệch, cảnh báo > 500.000 đ, giá vốn ca | Kho con/bổ sung, phiếu hủy, kiosk, in thẻ bảo hành PDF |
| D Tồn kho | Tồn thời gian thực, khả dụng, min/max, cận hạn, hết hạn, kho cách ly | Kiểm kê, điều chuyển, gợi ý đặt hàng, dự báo, thu hồi |
| E Labo | Kanban, máy trạng thái đầy đủ, cảnh báo đỏ/vàng, QC đạt/không đạt, cộng chi phí vào ca khi gắn | Form tạo đơn + sơ đồ răng, file STL, cổng Labo, đối soát, chấm điểm |
| F Tài chính | Giá vốn BQ theo chi nhánh, công nợ tự sinh, khóa kỳ (ở tầng ghi sổ) | Màn hình công nợ/thanh toán/khóa kỳ, tích hợp kế toán |
| G Báo cáo | Số liệu trang chủ | 10 báo cáo RP-01…RP-10 |
| H Phân quyền | 8 vai trò, quyền theo chi nhánh, ẩn giá vốn, không tự duyệt, audit log, khóa tài khoản sau 5 lần sai | 2FA TOTP, màn hình quản trị người dùng, xem audit |
| I, J | Responsive | Webhook/API mở, Zalo/Telegram, offline, tìm kiếm toàn cục |

Ghi chú: quy tắc cảnh báo hẹn gắn được hiểu là "hẹn gắn trong 2 ngày lịch tới" để khớp cả quy tắc lẫn ví dụ AC của FR-E04
(ví dụ trong SRS cách 49 giờ nhưng yêu cầu báo đỏ).
