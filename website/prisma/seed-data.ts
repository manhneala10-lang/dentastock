/** Dữ liệu khởi tạo đã đối chiếu với website hiện tại. Mục đánh dấu "XÁC NHẬN" cần chủ website duyệt trước khi công khai. */

export const DEMO_USERS = [
  { email: 'admin@duchau.local', fullName: 'Quản trị viên', role: 'ADMIN' },
  { email: 'bientap@duchau.local', fullName: 'Biên tập viên', role: 'EDITOR' },
  { email: 'seo@duchau.local', fullName: 'Nhân viên SEO', role: 'SEO' },
  { email: 'letan@duchau.local', fullName: 'Lễ tân', role: 'RECEPTION' },
  { email: 'bacsi@duchau.local', fullName: 'BS.CK I Bùi Đức Hậu', role: 'DOCTOR' },
] as const;

const steps = `
<h2>Quy trình tại phòng khám</h2>
<ol>
<li>Tiếp nhận, khai thác nhu cầu và tiền sử sức khỏe.</li>
<li>Bác sĩ thăm khám, chụp phim khi cần để đánh giá tình trạng.</li>
<li>Trao đổi phương án, thời gian và chi phí trước khi điều trị.</li>
<li>Thực hiện điều trị theo kế hoạch đã thống nhất.</li>
<li>Hẹn tái khám, hướng dẫn chăm sóc và chính sách bảo hành theo dịch vụ.</li>
</ol>
<p>Phương án cụ thể chỉ được bác sĩ đưa ra sau khi thăm khám trực tiếp.</p>`;

export const SERVICES = [
  {
    slug: 'chinh-nha',
    title: 'Chỉnh nha – Niềng răng',
    excerpt: 'Niềng răng mắc cài, mắc cài mặt trong và khay trong suốt. Bác sĩ đánh giá khớp cắn và tư vấn phương án phù hợp.',
    image: '/images/home/dv-chinh-nha.jpg',
    menuPriority: 1,
    group: 'chinh-nha',
    highlights: ['Mắc cài kim loại, mắc cài sứ', 'Mắc cài mặt trong', 'Khay trong suốt (Invisalign và các hệ khay khác)'],
    body: `<p>Chỉnh nha giúp sắp xếp lại vị trí răng và cải thiện khớp cắn. Tại Nha khoa Đức Hậu, khách hàng được thăm khám, chụp phim và quét dấu răng kỹ thuật số để bác sĩ phân tích trước khi tư vấn.</p>
<h2>Các phương pháp niềng răng</h2>
<ul><li>Niềng răng mắc cài kim loại</li><li>Niềng răng mắc cài sứ, mắc cài pha lê</li><li>Niềng răng mắc cài mặt trong</li><li>Niềng răng khay trong suốt</li></ul>${steps}`,
    keywords: ['niềng răng thái bình', 'niềng răng khay trong tại thái bình', 'chi phí niềng răng', 'niềng răng mắc cài'],
  },
  {
    slug: 'cay-ghep-implant',
    title: 'Cấy ghép Implant',
    excerpt: 'Phục hồi răng mất bằng trụ Implant. Bác sĩ đánh giá xương hàm qua phim CT Cone Beam và nhu cầu ghép xương, nâng xoang.',
    image: '/images/home/dv-implant.jpg',
    menuPriority: 2,
    group: 'implant',
    highlights: ['Đánh giá xương hàm bằng phim CT Cone Beam 3D', 'Ghép xương, nâng xoang khi có chỉ định', 'Phục hình răng trên Implant'],
    body: `<p>Cấy ghép Implant là phương pháp phục hồi răng mất bằng trụ thay thế chân răng và phục hình phía trên. Không phải trường hợp nào cũng phù hợp ngay; bác sĩ cần đánh giá sức khỏe toàn thân, mật độ và thể tích xương hàm.</p>
<h2>Kỹ thuật hỗ trợ</h2><ul><li>Ghép xương</li><li>Nâng xoang</li></ul>${steps}`,
    keywords: ['trồng răng implant thái bình', 'cấy ghép implant', 'giá trồng răng implant', 'nâng xoang', 'ghép xương răng'],
  },
  {
    slug: 'rang-su-veneer',
    title: 'Răng sứ & Veneer',
    excerpt: 'Mặt dán sứ Veneer, mão sứ và cầu răng sứ. Lựa chọn vật liệu theo tình trạng răng và nhu cầu thẩm mỹ.',
    image: '/images/home/dv-rang-su-veneer.jpg',
    menuPriority: 3,
    group: 'rang-su',
    highlights: ['Mặt dán sứ Veneer', 'Mão răng toàn sứ, sứ kim loại', 'Cầu răng sứ'],
    body: `<p>Phục hình răng sứ giúp cải thiện hình dáng, màu sắc và chức năng ăn nhai. Bác sĩ đánh giá tình trạng tủy, mô nha chu và khớp cắn trước khi chỉ định mài răng hay dán sứ.</p>
<h2>Các loại phục hình</h2><ul><li>Mặt dán sứ Veneer</li><li>Bọc răng sứ thẩm mỹ (toàn sứ, sứ kim loại)</li><li>Cầu răng sứ</li></ul>${steps}`,
    keywords: ['bọc răng sứ thái bình', 'mặt dán sứ veneer', 'cầu răng sứ', 'răng toàn sứ'],
  },
  {
    slug: 'nho-rang-khon',
    title: 'Nhổ răng khôn',
    excerpt: 'Thăm khám, chụp phim đánh giá vị trí răng khôn trước khi chỉ định nhổ.',
    image: '/images/home/dv-nho-rang-khon.jpg',
    menuPriority: 4,
    group: 'nho-rang',
    highlights: ['Chụp phim đánh giá vị trí răng và dây thần kinh', 'Hỗ trợ bằng máy siêu âm Piezotome (theo chỉ định)', 'Hướng dẫn chăm sóc sau nhổ'],
    body: `<p>Răng khôn mọc lệch, mọc ngầm có thể gây đau, viêm hoặc ảnh hưởng răng bên cạnh. Bác sĩ chụp phim để đánh giá vị trí răng và đưa ra chỉ định phù hợp.</p>${steps}`,
    keywords: ['nhổ răng khôn thái bình', 'nhổ răng khôn có đau không'],
  },
  {
    slug: 'tay-trang-rang',
    title: 'Tẩy trắng răng',
    excerpt: 'Tẩy trắng tại phòng khám hoặc tại nhà theo hướng dẫn của bác sĩ.',
    image: '/images/home/dv-rang-su-veneer.jpg',
    menuPriority: 10,
    group: 'tham-my',
    highlights: ['Tẩy trắng tại phòng khám', 'Máng tẩy trắng tại nhà'],
    body: `<p>Bác sĩ kiểm tra tình trạng men răng, ê buốt và các phục hình cũ trước khi tư vấn phương pháp tẩy trắng.</p>${steps}`,
    keywords: ['tẩy trắng răng thái bình'],
  },
  {
    slug: 'nho-rang-sua-rang-ham',
    title: 'Nhổ răng sữa và răng hàm',
    excerpt: 'Nhổ răng sữa cho trẻ và nhổ răng hàm khi có chỉ định.',
    image: '/images/home/dv-nho-rang-khon.jpg',
    menuPriority: 11,
    group: 'nho-rang',
    highlights: [],
    body: `<p>Với trẻ em, bác sĩ theo dõi thời điểm thay răng để hạn chế ảnh hưởng tới răng vĩnh viễn. Với người lớn, nhổ răng hàm chỉ thực hiện khi không thể bảo tồn.</p>${steps}`,
    keywords: ['nhổ răng sữa cho trẻ em', 'nhổ răng hàm'],
  },
  {
    slug: 'cham-soc-rang-dinh-ky',
    title: 'Chăm sóc răng định kỳ',
    excerpt: 'Khám định kỳ, lấy cao răng và hướng dẫn vệ sinh răng miệng.',
    image: '/images/home/tin-buoi-hen-implant.jpg',
    menuPriority: 12,
    group: 'tong-quat',
    highlights: [],
    body: `<p>Khám răng định kỳ giúp phát hiện sớm sâu răng, viêm nướu và các vấn đề khớp cắn.</p>${steps}`,
    keywords: ['khám răng định kỳ', 'lấy cao răng thái bình'],
  },
  {
    slug: 'chua-cuoi-ho-loi',
    title: 'Chữa cười hở lợi',
    excerpt: 'Đánh giá nguyên nhân cười hở lợi và tư vấn phương án điều trị phù hợp.',
    image: '/images/home/ca-rang-su-veneer.jpg',
    menuPriority: 13,
    group: 'tham-my',
    highlights: [],
    body: `<p>Cười hở lợi có nhiều nguyên nhân (mô nướu, xương hàm, môi). Bác sĩ thăm khám để xác định nguyên nhân trước khi tư vấn.</p>${steps}`,
    keywords: ['chữa cười hở lợi'],
  },
] as const;

export const DOCTOR = {
  slug: 'bui-duc-hau',
  title: 'BS.CK I Bùi Đức Hậu',
  excerpt: 'Bác sĩ chuyên khoa Răng Hàm Mặt, nhà sáng lập và giám đốc chuyên môn Nha khoa Đức Hậu.',
  image: '/images/home/bac-si-bui-duc-hau.jpg',
  body: `<p>BS.CK I Bùi Đức Hậu trực tiếp phụ trách chuyên môn tại Nha khoa Đức Hậu (Giấy phép hoạt động khám bệnh, chữa bệnh số 000634/SYT – GPHĐ).</p>
<h2>Đào tạo và chứng nhận</h2>
<ul><li>Thành viên Hội Răng Hàm Mặt Việt Nam</li><li>Được đào tạo về chỉnh nha Invisalign</li><li>Hoàn thành đào tạo cấy ghép Implant và thiết kế nụ cười</li><li>Tham dự Hội nghị Răng Hàm Mặt quốc tế VOSA (2013, 2015)</li></ul>`,
  data: {
    degree: 'Bác sĩ chuyên khoa I Răng Hàm Mặt',
    position: 'Nhà sáng lập · Giám đốc chuyên môn',
    specialties: ['Chỉnh nha', 'Cấy ghép Implant', 'Phục hình răng sứ', 'Thiết kế nụ cười'],
    certificates: [
      { src: '/images/home/chung-nhan-9.jpg', alt: 'Chứng nhận tham dự hội nghị VOSA 2015' },
      { src: '/images/home/chung-nhan-8.jpg', alt: 'Chứng nhận Hội Răng Hàm Mặt Việt Nam 2013' },
      { src: '/images/home/chung-nhan-5.jpg', alt: 'Chứng nhận đào tạo chuyên môn' },
      { src: '/images/home/chung-nhan-4.jpg', alt: 'Chứng nhận đào tạo Implant' },
    ],
  },
};

export const CASES = [
  { slug: 'nieng-rang-mac-cai', title: 'Niềng răng mắc cài', service: 'Chỉnh nha', image: '/images/home/ca-nieng-rang.jpg' },
  { slug: 'phuc-hinh-rang-su-va-veneer', title: 'Phục hình răng sứ và Veneer', service: 'Răng sứ thẩm mỹ', image: '/images/home/ca-rang-su-veneer.jpg' },
  { slug: 'phuc-hoi-rang-ham-tren-implant', title: 'Phục hồi răng hàm trên', service: 'Cấy ghép Implant', image: '/images/home/ca-implant.jpg' },
];

/** Danh mục giá: chưa có bảng giá chính thức trên website cũ → để trống ("Liên hệ"), chờ phòng khám nhập. XÁC NHẬN */
export const PRICE_ITEMS: { group: string; name: string; unit: string }[] = [
  { group: 'Chỉnh nha – Niềng răng', name: 'Niềng răng mắc cài kim loại', unit: '2 hàm' },
  { group: 'Chỉnh nha – Niềng răng', name: 'Niềng răng mắc cài sứ / pha lê', unit: '2 hàm' },
  { group: 'Chỉnh nha – Niềng răng', name: 'Niềng răng mắc cài mặt trong', unit: '2 hàm' },
  { group: 'Chỉnh nha – Niềng răng', name: 'Niềng răng khay trong suốt', unit: 'Liệu trình' },
  { group: 'Cấy ghép Implant', name: 'Trụ Implant (theo hãng)', unit: '1 trụ' },
  { group: 'Cấy ghép Implant', name: 'Ghép xương', unit: '1 vùng' },
  { group: 'Cấy ghép Implant', name: 'Nâng xoang', unit: '1 bên' },
  { group: 'Răng sứ & Veneer', name: 'Mặt dán sứ Veneer', unit: '1 răng' },
  { group: 'Răng sứ & Veneer', name: 'Răng toàn sứ', unit: '1 răng' },
  { group: 'Răng sứ & Veneer', name: 'Răng sứ kim loại', unit: '1 răng' },
  { group: 'Nhổ răng', name: 'Nhổ răng khôn', unit: '1 răng' },
  { group: 'Nhổ răng', name: 'Nhổ răng sữa', unit: '1 răng' },
  { group: 'Thẩm mỹ & tổng quát', name: 'Tẩy trắng răng tại phòng khám', unit: '2 hàm' },
  { group: 'Thẩm mỹ & tổng quát', name: 'Lấy cao răng', unit: '2 hàm' },
];

/**
 * Bảng chuyển hướng URL cũ → mới (ngoài 572 bài viết giữ nguyên URL).
 * to = null + 410: gỡ bỏ (dữ liệu cá nhân, không có nội dung thay thế).
 */
export const REDIRECTS: { from: string; to: string | null; status?: number; prefix?: boolean; note: string }[] = [
  // Trang dịch vụ (custom post type "service") — 13/20 URL trong sitemap cũ trả 404
  { from: '/boc-rang-su-tham-my/', to: '/dich-vu/rang-su-veneer/', note: 'service CPT (404 trên site cũ)' },
  { from: '/cau-rang-su/', to: '/dich-vu/rang-su-veneer/', note: 'service CPT (404)' },
  { from: '/mat-dan-su-veneer/', to: '/dich-vu/rang-su-veneer/', note: 'service CPT (404)' },
  { from: '/rang-toan-su/', to: '/dich-vu/rang-su-veneer/', note: 'service CPT (404)' },
  { from: '/rang-kim-loai-1/', to: '/dich-vu/rang-su-veneer/', note: 'service CPT (404)' },
  { from: '/dv-nieng-rang-mac-cai-kim-loai/', to: '/dich-vu/chinh-nha/', note: 'service CPT (404)' },
  { from: '/nieng-rang-mac-cai-su/', to: '/dich-vu/chinh-nha/', note: 'service CPT (404)' },
  { from: '/nieng-rang-mat-trong/', to: '/dich-vu/chinh-nha/', note: 'service CPT (404)' },
  { from: '/nieng-rang-trong-suot/', to: '/dich-vu/chinh-nha/', note: 'service CPT (WP đoán sang bài khác)' },
  { from: '/mac-cai-kim-loai-tu-buoc-duc-hau/', to: '/dich-vu/chinh-nha/', note: 'service CPT (404)' },
  { from: '/cay-ghep-rang-implant-duc-hau/', to: '/dich-vu/cay-ghep-implant/', note: 'service CPT (404)' },
  { from: '/ghep-xuong-rang/', to: '/dich-vu/cay-ghep-implant/', note: 'service CPT (404)' },
  { from: '/nang-xoang/', to: '/dich-vu/cay-ghep-implant/', note: 'service CPT (WP đoán sang bài khác)' },
  { from: '/tay-rang-trang-tai-nha-phong-kham/', to: '/dich-vu/tay-trang-rang/', note: 'service CPT (404)' },
  { from: '/tay-trang-rang-white-max/', to: '/dich-vu/tay-trang-rang/', note: 'service CPT (404)' },
  { from: '/nho-rang-sua/', to: '/dich-vu/nho-rang-sua-rang-ham/', note: 'service CPT (WP đoán sang bài khác)' },
  { from: '/nho-rang-khon/', to: '/dich-vu/nho-rang-khon/', note: 'service CPT (WP đoán sang bài khác)' },
  { from: '/nho-rang-ham/', to: '/dich-vu/nho-rang-sua-rang-ham/', note: 'service CPT (WP đoán sang bài khác)' },
  // Danh mục dịch vụ (service_cat)
  { from: '/nieng-rang/', to: '/dich-vu/chinh-nha/', note: 'service_cat' },
  { from: '/boc-rang-su/', to: '/dich-vu/rang-su-veneer/', note: 'service_cat' },
  { from: '/trong-implant/', to: '/dich-vu/cay-ghep-implant/', note: 'service_cat' },
  { from: '/tay-trang-rang/', to: '/dich-vu/tay-trang-rang/', note: 'service_cat' },
  { from: '/nho-rang/', to: '/dich-vu/nho-rang-khon/', note: 'service_cat' },
  // Danh mục bài viết mang tính dịch vụ → trang dịch vụ (gộp ý định tìm kiếm thương mại)
  { from: '/rang-boc-su/', to: '/dich-vu/rang-su-veneer/', prefix: true, note: 'category rang-boc-su và con' },
  { from: '/trong-rang-implant/', to: '/dich-vu/cay-ghep-implant/', prefix: true, note: 'category trong-rang-implant và con' },
  { from: '/https-nhakhoaduchau-vn-chinh-nha-nieng-rang/', to: '/dich-vu/chinh-nha/', note: 'category chỉnh nha (slug lỗi)' },
  { from: '/nieng-rang-khay-trong-tai-thai-binh/', to: '/dich-vu/chinh-nha/', note: 'category 154 bài – từ khóa địa phương' },
  { from: '/trang-thiet-bi/', to: '/cong-nghe/', prefix: true, note: 'category trang thiết bị' },
  { from: '/trang-thiet-bi-nha-khoa/', to: '/cong-nghe/', note: 'page trống' },
  { from: '/tong-quan-ve-nha-khoa-duc-hau/gioi-thieu-ve-nha-khoa-duc-hau/', to: '/gioi-thieu/', note: 'category con (danh mục cha trùng URL bài viết đang giữ)' },
  { from: '/ve-nha-khoa-duc-hau/', to: '/gioi-thieu/', note: 'page trùng nội dung /gioi-thieu/' },
  // about CPT (404, nội dung sao chép của bệnh viện khác)
  { from: '/loi-gioi-thieu/', to: '/gioi-thieu/', note: 'about CPT (404)' },
  { from: '/su-menh-tam-nhin/', to: '/gioi-thieu/', note: 'about CPT (404)' },
  { from: '/van-hoa-thu-cuc-thanh-vien-cua-tap-doan-zinnia/', to: '/gioi-thieu/', note: 'about CPT (404) – nội dung của BV Thu Cúc' },
  { from: '/co-so-vat-chat-cua-benh-vien-da-khoa-quoc-te-thu-cuc/', to: '/gioi-thieu/', note: 'about CPT (404) – nội dung của BV Thu Cúc' },
  { from: '/van-hoa-benh-vien-hong-phuc/', to: '/gioi-thieu/', note: 'about CPT (404) – nội dung của BV Hồng Phúc' },
  // Bác sĩ (bacsi CPT)
  { from: '/doi-ngu-bac-si/', to: '/bac-si/', note: 'trang bác sĩ' },
  { from: '/bac-si-chuyen-khoa-cap-1-bui-duc-hau/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  { from: '/bang-bac-si-chuyen-khoa-cap-1/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  { from: '/chung-nhan-cua-viet-nam-odonto/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  { from: '/giay-chung-nhan-quoc-te/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  { from: '/chung-nhan-cua-vien-rang-ham-mat/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  { from: '/chung-nhan-cua-hoi-rang-ham-mat-viet-nam/', to: '/bac-si/bui-duc-hau/', note: 'bacsi CPT (404)' },
  // Video & khách hàng
  { from: '/cay-minivis-trong-chinh-nha/', to: '/ca-dieu-tri/', note: 'video CPT (404)' },
  { from: '/khach-hang-nhan-khay-nieng-vincismile/', to: '/ca-dieu-tri/', note: 'video CPT (404)' },
  { from: '/khach-hang-nho-2-rang-so-8/', to: '/ca-dieu-tri/', note: 'video CPT (404)' },
  { from: '/phau-thuat-cuoi-ho-loi-bang-laser/', to: '/ca-dieu-tri/', note: 'video CPT (404)' },
  { from: '/khach-hang-thao-mac-cai/', to: '/ca-dieu-tri/', note: 'video CPT (404)' },
  { from: '/customer_cat/', to: '/ca-dieu-tri/', prefix: true, note: 'customer_cat' },
  { from: '/video_cat/', to: '/ca-dieu-tri/', prefix: true, note: 'video_cat' },
  // Trang WordPress cũ
  { from: '/dich-vu-y-te/', to: '/dich-vu/', note: 'page trống' },
  { from: '/dang-ky-thanh-cong/', to: '/dat-lich-kham/', note: 'trang cảm ơn cũ' },
  { from: '/dat-cau-hoi/', to: '/dat-lich-kham/', note: 'page trống' },
  { from: '/trang-chu/', to: '/', note: 'page trống' },
  { from: '/chuong-trinh-uu-dai/', to: '/tin-tuc/', note: 'page gần như trống' },
  { from: '/chinh-sach-bao-hiem-y-te/', to: '/bang-gia/', note: 'page trống – XÁC NHẬN chính sách BHYT' },
  { from: '/mien-tru-trach-nhiem/', to: '/chinh-sach-bao-mat-thong-tin/', note: 'page trống – XÁC NHẬN nội dung miễn trừ' },
  { from: '/huong-dan-kham-benh/', to: '/dat-lich-kham/', note: 'nội dung sao chép BV Hồng Phúc – không di chuyển' },
  { from: '/tag/', to: '/tin-tuc/', prefix: true, note: '74 trang tag mỏng' },
  { from: '/author/', to: '/tin-tuc/', prefix: true, note: 'trang tác giả WP' },
  { from: '/feed/', to: '/tin-tuc/', note: 'RSS' },
  { from: '/wp-sitemap.xml/', to: '/sitemap.xml', note: 'sitemap cũ' },
  { from: '/wp-sitemap-', to: '/sitemap.xml', prefix: true, note: 'sitemap con cũ' },
  { from: '/sitemap_index.xml/', to: '/sitemap.xml', note: 'sitemap cũ' },
  // Dữ liệu bảo hành cá nhân bị công khai (1.833 URL) → gỡ bỏ (410)
  { from: '/verifi/', to: null, status: 410, prefix: true, note: '1.833 trang bảo hành chứa họ tên khách hàng – gỡ khỏi chỉ mục' },
];

/** Từ khóa khởi tạo theo cụm dịch vụ (cần SEO rà lại theo dữ liệu Search Console thực) */
export const KEYWORDS: { term: string; cluster: string; intent: 'COMMERCIAL' | 'INFORMATIONAL' | 'LOCAL' | 'TRANSACTIONAL' | 'NAVIGATIONAL'; target: string; priority: number }[] = [
  { term: 'nha khoa đức hậu', cluster: 'thuong-hieu', intent: 'NAVIGATIONAL', target: '/', priority: 1 },
  { term: 'nha khoa thái bình', cluster: 'thuong-hieu', intent: 'LOCAL', target: '/', priority: 1 },
  ...SERVICES.flatMap((s) =>
    s.keywords.map((k, i) => ({
      term: k,
      cluster: s.group,
      intent: (/thái bình/.test(k) ? 'LOCAL' : /chi phí|giá/.test(k) ? 'COMMERCIAL' : i === 0 ? 'COMMERCIAL' : 'INFORMATIONAL') as 'LOCAL' | 'COMMERCIAL' | 'INFORMATIONAL',
      target: `/dich-vu/${s.slug}/`,
      priority: i === 0 ? 1 : 2,
    })),
  ),
  { term: 'bảng giá nha khoa thái bình', cluster: 'bang-gia', intent: 'COMMERCIAL', target: '/bang-gia/', priority: 1 },
  { term: 'chụp ct cone beam', cluster: 'cong-nghe', intent: 'INFORMATIONAL', target: '/cong-nghe/', priority: 3 },
];
