# Bàn giao – mục cần chủ website xác nhận trước khi công khai

## Thông tin mâu thuẫn phát hiện khi kiểm kê nhakhoaduchau.vn

| # | Nội dung | Nguồn A | Nguồn B | Đang dùng |
|---|---|---|---|---|
| 1 | Số năm hoạt động | Ảnh thiết kế: “Từ năm 2010”, “15+ năm” | Bài viết cũ: “hơn 20 năm”; ĐKKD 27/7/2015; GPHĐ 26/12/2016 | Theo thiết kế – **cần xác nhận** |
| 2 | Số liệu 30.000+ khách, 05 bác sĩ chủ chốt, 15 ghế | Chỉ có trong ảnh thiết kế | Không có trên site cũ | Theo thiết kế – **cần xác nhận** |
| 3 | Địa chỉ | Footer: 213 Lê Quý Đôn, P. Thái Bình, Tỉnh Hưng Yên | Popup: “Cơ sở 01: 213 Lê Quý Đôn – Ngã tư Chợ Bo – TP Thái Bình” và “Cơ sở 02: 578 Lê Quý Đôn”; trang Liên hệ: “Bồ Xuyên” | 1 cơ sở theo thiết kế – **cơ sở 02 còn hoạt động?** |
| 4 | Chứng nhận BS.CK I Bùi Đức Hậu (Invisalign, Implant, thiết kế nụ cười) | Ảnh thiết kế | Ảnh chứng nhận VOSA 2013/2015 trên site cũ | Cần bản scan chứng nhận gốc |
| 5 | Bảng giá | Không có bảng giá chính thức | Chỉ có giá khuyến mãi trong bài (9.999K, 7.999K) | Để “Liên hệ” – **cần nhập giá** |

## Nội dung không di chuyển (sao chép của đơn vị khác hoặc trống)
- `/hoi-dap-chuyen-gia/`, `/huong-dan-kham-benh/`, `/dat-lich-kham/` (cũ) ghi “Bệnh viện đa khoa Hồng Phúc”.
- About CPT “Văn hóa Thu Cúc”, “Cơ sở vật chất BV Thu Cúc”, “Văn hóa BV Hồng Phúc” (đang 404). → chuyển hướng về `/gioi-thieu/`.
- Trang trống: miễn trừ trách nhiệm, chính sách BHYT, chương trình ưu đãi → cần soạn nội dung nếu muốn giữ.

## Rủi ro dữ liệu cá nhân trên site cũ
- **1.833 URL `/verifi/…`** công khai họ tên khách hàng + thông tin bảo hành, có trong sitemap. Site mới trả **410 Gone**.
  Khuyến nghị gỡ ngay trên site cũ và dùng công cụ Xóa URL trong Search Console.

## Ảnh & quyền sử dụng
- Ảnh trang chủ lấy từ website hiện tại (chân dung bác sĩ, đội ngũ, chứng nhận, ảnh khách hàng). Ảnh khách hàng (niềng răng,
  răng sứ, X-quang) **cần văn bản đồng ý**; ca điều trị trong CMS để NHÁP và bị chặn xuất bản đến khi tick “đã có đồng ý”.
- Logo hiện là SVG dựng lại theo thiết kế; cần file logo gốc (vector). Chân dung bác sĩ gốc chỉ 751×632 px – nên chụp lại ảnh độ phân giải cao.

## Nội dung y khoa
- 572 bài viết cũ và 8 trang dịch vụ mẫu đang công khai nhưng **chưa có xác nhận duyệt chuyên môn** (lọc “Chưa duyệt chuyên môn”
  trong admin). Nội dung mới bắt buộc qua bác sĩ duyệt trước khi công khai.

## Tích hợp
| Tích hợp | Trạng thái | Cần |
|---|---|---|
| WordPress REST (di chuyển) | **Dữ liệu thật** – 572 bài, 4 trang chính sách, 564 ảnh đại diện | — |
| Google Search Console API | Chưa kết nối (hỗ trợ nhập CSV) | Service account + quyền đọc property |
| GA4 Data API / gắn thẻ | Chưa kết nối | `GA4_PROPERTY_ID`, `GA4_MEASUREMENT_ID` |
| Claude API (bản nháp AI) | Chưa kết nối | `ANTHROPIC_API_KEY` |
| Tra cứu bảo hành | Chưa có API – hiện thông báo “chưa kết nối”, **không trả kết quả giả** | API phần mềm quản lý phòng khám |
| Chống spam Turnstile | Tùy chọn (đang dùng honeypot + token thời gian + giới hạn tần suất) | Khóa Cloudflare |
| Lưu ảnh tải lên trên Vercel | Cần `BLOB_READ_WRITE_TOKEN` (hệ thống tệp Vercel chỉ đọc) | Vercel Blob |
