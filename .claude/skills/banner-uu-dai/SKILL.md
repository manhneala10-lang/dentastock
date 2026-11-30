---
name: banner-uu-dai
description: Thiết kế banner ưu đãi cho phòng khám nha khoa/thẩm mỹ theo công thức "1 ảnh lớn (bác sĩ) + cột 3 thẻ ưu đãi", mặc định nền vàng nhạt. Dùng khi người dùng cần làm banner khuyến mãi, poster ưu đãi hoặc ảnh quảng cáo Facebook cho dịch vụ nha khoa/thẩm mỹ, hoặc cần phân tích (decode) một banner mẫu.
---

# Banner ưu đãi: nền vàng nhạt, bác sĩ và 3 thẻ ưu đãi

> **Sở thích của người dùng: luôn dùng NỀN VÀNG NHẠT** (`template.html`). Chỉ dùng tông navy (`template-navy.html`) khi người dùng yêu cầu rõ.

Công thức rút ra khi phân tích banner thẩm mỹ "Ưu đãi ngập tràn". Đã áp dụng thành công cho Nha khoa Sơn Phương.

## 1. Bố cục (khung vuông 1200×1200, xuất ở 2x)
- **Bên trái, khoảng 65% diện tích:** ảnh hero với bác sĩ đã tách nền. Bên dưới là dòng chữ viết tay, tiêu đề vàng 3D và một khung câu phụ bo tròn.
- **Bên phải:** 3 thẻ ưu đãi xếp dọc, cùng khuôn.
- **Thanh dưới cùng màu gold:** địa chỉ và hotline.
- **Logo** ở góc trên bên trái.
- Đường nhìn theo chữ Z: khuôn mặt → tiêu đề → các thẻ.

## 2. Màu sắc (mặc định: nền vàng nhạt)
- **Nền:** gradient tỏa tròn màu kem / vàng nhạt (#fffdf6 → #fdf4dc → #f6e3b4 → #efd59a), tia sáng trắng và quầng sáng trắng sau nhân vật.
- **Header thẻ và khung câu phụ:** gold đậm (#d9a23e → #9a6614), chữ trắng.
- **Tiêu đề 3D:** gradient gold đậm (#f9dc8a → #e6ac3c → #b5761a → #8a5410) để đủ tương phản trên nền sáng. Viền sáng 2px, bóng nâu 4px.
- **Đỏ #d4141c:** CHỈ dùng cho con số ưu đãi. Khung "CHI PHÍ ..." dùng màu đỏ đậm (#b5121a → #7a0a10).
- **Chữ phụ và dòng miễn trừ:** màu nâu (#7a5a24, #8a5a14). Không dùng chữ trắng trên nền sáng.
- **Biến thể navy** (`template-navy.html`): nền navy (#2a63d8 → #0b2468 → #06143e), gold ánh kim và đỏ, theo nguyên tắc nền lạnh, điểm nhấn nóng.

## 3. Nhân vật
- Bác sĩ mặc blouse trắng, khoanh tay, cười, nhìn thẳng vào người xem. Đây là yếu tố tạo uy tín.
- Ghi tên trong khung gold, đặt trên tầng cao hơn dải lụa để không bị che.
- Mép dưới ảnh mờ dần vào nền và có dải lụa vàng cong vắt ngang.

## 4. Chi tiết tạo chuyển động
- Phiếu giảm giá bay, xoay nghiêng ±12–14°, ghi lại các con số ưu đãi.
- Đốm lấp lánh hình chữ thập.
- Biểu tượng hộp quà 🎁 trên header mỗi thẻ và trong khung câu phụ.

## 5. Chữ
- **Font:** Be Vietnam Pro 800/900 cho tiêu đề và con số. Dancing Script cho câu viết tay.
- **Tiêu đề 3D:** chữ dùng gradient gold qua `background-clip:text`, cộng 2 lớp `drop-shadow` nâu đậm và 1 lớp bóng mềm.
- **Tiêu đề:** 2–3 chữ mang tính cảm xúc, ví dụ "ƯU ĐÃI CỰC KHỦNG" hoặc "ƯU ĐÃI NGẬP TRÀN".

## 6. Thẻ ưu đãi
- **Header navy:** tên dịch vụ, dòng 2 màu gold.
- **Ảnh minh họa:** cao khoảng 150px. Chỉnh `--op` (object-position) để thấy được chi tiết chính của ảnh.
- **Phiếu gold** có khía tròn hai bên, gồm 3 phần:
  - Nhãn nhỏ: "GIẢM NGAY" hoặc "CHỈ TỪ".
  - Con số đỏ cỡ lớn.
  - Khung bo tròn màu navy: "CHI PHÍ ...".
- **Cách viết con số:** dịch vụ giá cao, giá cố định thì ghi **số tiền** ("Giảm 3 triệu", "Chỉ từ 4TR999"). Dịch vụ có giá thay đổi thì ghi **phần trăm**. Luôn chọn cách viết cho con số trông lớn hơn.
- Có thể ghi tên hãng vật liệu (Straumann, Osstem, Cercon, Emax…) để ưu đãi đáng tin hơn.
- Dòng miễn trừ nhỏ, in nghiêng: "*Kết quả có thể khác nhau tùy tình trạng của mỗi khách hàng".

## 7. Tuân thủ
- Quảng cáo dịch vụ y tế ở Việt Nam cần xác nhận nội dung quảng cáo của Sở Y tế. Hãy nhắc người dùng.
- Không chèn dấu chấm vào từ để lách kiểm duyệt; cách này có thể lọt bộ lọc tự động nhưng không qua được duyệt thủ công.
- Chỉ dùng chức danh "BS." khi chắc chắn người đó là bác sĩ.

## 8. Quy trình kỹ thuật
1. **Tách nền:** `python3 scripts/cutout.py anh.jpg x1 y1 x2 y2 people_final.png`. Model `birefnet-portrait` cho kết quả tốt nhất; `isnet`/`u2net` thường sót nền.
2. **Ảnh minh họa và logo:** cắt từ banner cũ của khách nếu có. Logo cắt hình tròn.
3. **Dựng banner:** chép `template.html`, sửa chữ, các ảnh (`people_final.png`, `logo_c.png`, `nieng.jpg`, `su.jpg`, `implant.jpg`) và vị trí tên/phiếu.
4. **Xuất ảnh:** `node scripts/render.js out.png 2` (Playwright; font tải từ Google Fonts qua proxy).
5. **Kiểm tra bản xem trước ở 1x:** mép tách nền, chữ bị che, ảnh thẻ cắt đúng chi tiết chưa, chính tả tiếng Việt có dấu.
