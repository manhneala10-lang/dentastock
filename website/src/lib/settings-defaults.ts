import { z } from 'zod';

/* ───────────────────────── Cấu hình site ───────────────────────── */
const link = z.object({ label: z.string().min(1).max(80), href: z.string().min(1).max(300) });

export const siteSchema = z.object({
  name: z.string().min(1).max(80),
  tagline: z.string().max(80),
  logoUrl: z.string().max(300), // rỗng = dùng logo SVG mặc định
  logoAlt: z.string().max(120),
  address: z.string().max(200),
  addressTopbar: z.string().max(120),
  mapUrl: z.string().max(500),
  hours: z.string().max(120),
  hoursTopbar: z.string().max(120),
  hotline: z.string().regex(/^0\d{9}$/, 'Hotline dạng 0xxxxxxxxx'),
  hotlineDisplay: z.string().max(20),
  zaloUrl: z.string().max(300),
  facebookUrl: z.string().max(300),
  messengerUrl: z.string().max(300),
  youtubeUrl: z.string().max(300),
  bookingLabel: z.string().max(40),
  menu: z.array(link).max(12),
  footerAbout: z.string().max(300),
  footerCustomer: z.array(link).max(8),
  footerPolicy: z.array(link).max(8),
  legalLines: z.array(z.string().max(300)).max(4),
  colors: z.object({
    green900: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    green700: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    green500: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    gold: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    bg: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
});
export type SiteSettings = z.infer<typeof siteSchema>;

export const DEFAULT_SITE: SiteSettings = {
  name: 'Nha khoa Đức Hậu',
  tagline: 'NHA KHOA QUỐC TẾ',
  logoUrl: '',
  logoAlt: 'Logo Nha khoa Quốc tế Đức Hậu',
  address: '213 Lê Quý Đôn, Phường Thái Bình, Tỉnh Hưng Yên',
  addressTopbar: '213 Lê Quý Đôn, P. Thái Bình, Hưng Yên',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Nha+khoa+%C4%90%E1%BB%A9c+H%E1%BA%ADu+213+L%C3%AA+Qu%C3%BD+%C4%90%C3%B4n',
  hours: '08:00–18:00 · Thứ Hai – Chủ nhật',
  hoursTopbar: 'Thứ Hai – Chủ nhật · 08:00–18:00',
  hotline: '0989578325',
  hotlineDisplay: '0989 578 325',
  zaloUrl: 'https://zalo.me/0989578325',
  facebookUrl: 'https://www.facebook.com/nhakhoaduchau',
  messengerUrl: 'https://www.facebook.com/messages/t/1484460125181259',
  youtubeUrl: 'https://www.youtube.com/channel/UCeiaiFgkdxGFTyiQsel7v1g',
  bookingLabel: 'Đặt lịch khám',
  menu: [
    { label: 'Giới thiệu', href: '/gioi-thieu/' },
    { label: 'Dịch vụ', href: '/dich-vu/' },
    { label: 'Công nghệ', href: '/cong-nghe/' },
    { label: 'Khách hàng', href: '/ca-dieu-tri/' },
    { label: 'Bảng giá', href: '/bang-gia/' },
    { label: 'Bảo hành', href: '/kiem-tra-bao-hanh/' },
    { label: 'Tin tức', href: '/tin-tuc/' },
  ],
  footerAbout: 'Chỉnh nha, Implant, răng sứ thẩm mỹ và chăm sóc răng miệng tại Thái Bình.',
  footerCustomer: [
    { label: 'Bảng giá & ưu đãi', href: '/bang-gia/' },
    { label: 'Tra cứu bảo hành', href: '/kiem-tra-bao-hanh/' },
    { label: 'Chính sách bảo hành', href: '/chinh-sach-bao-hanh/' },
  ],
  footerPolicy: [
    { label: 'Bảo mật thông tin', href: '/chinh-sach-bao-mat-thong-tin/' },
    { label: 'Chính sách thanh toán', href: '/chinh-sach-thanh-toan/' },
  ],
  legalLines: [
    'Nha khoa Đức Hậu · Chịu trách nhiệm chuyên môn BS.CK I Bùi Đức Hậu',
    'Giấy phép hoạt động khám bệnh, chữa bệnh số 000634/SYT – GPHĐ theo thông tin công bố trên website.',
  ],
  colors: { green900: '#0d3b2e', green700: '#14573f', green500: '#1f7a55', gold: '#e2c48b', bg: '#f5f7f2' },
};

/* ───────────────────────── Trang chủ ───────────────────────── */
const img = z.object({ src: z.string().max(500), alt: z.string().max(200) });
const cta = link;
const heading = { eyebrow: z.string().max(80), title: z.string().max(120), titleAccent: z.string().max(120) };

export const homepageSchema = z.object({
  order: z.array(z.enum(['hero', 'stats', 'services', 'doctor', 'technology', 'cases', 'commitments', 'news', 'booking'])),
  hero: z.object({
    visible: z.boolean(),
    ...heading,
    lead: z.string().max(400),
    primaryCta: cta,
    secondaryCta: cta,
    image: img,
    captionName: z.string().max(80),
    captionRole: z.string().max(120),
  }),
  stats: z.object({ visible: z.boolean(), items: z.array(z.object({ value: z.string().max(20), label: z.string().max(60) })).max(6) }),
  services: z.object({
    visible: z.boolean(),
    ...heading,
    cta,
    items: z.array(z.object({ title: z.string().max(60), desc: z.string().max(200), href: z.string().max(300), image: img })).max(8),
    otherLabel: z.string().max(40),
    otherText: z.string().max(200),
    otherCta: cta,
  }),
  doctor: z.object({
    visible: z.boolean(),
    eyebrow: z.string().max(80),
    name: z.string().max(80),
    lead: z.string().max(400),
    bullets: z.array(z.string().max(160)).max(6),
    image: img,
    imageCaption: z.string().max(80),
    href: z.string().max(300),
    certificates: z.array(img).max(6),
  }),
  technology: z.object({
    visible: z.boolean(),
    ...heading,
    lead: z.string().max(300),
    image: img,
    items: z.array(z.object({ title: z.string().max(60), desc: z.string().max(200), image: img, href: z.string().max(300) })).max(4),
  }),
  cases: z.object({
    visible: z.boolean(),
    ...heading,
    lead: z.string().max(300),
    items: z.array(z.object({ tag: z.string().max(40), title: z.string().max(80), href: z.string().max(300), image: img })).max(6),
    disclaimer: z.string().max(200),
    videoLabel: z.string().max(40),
    videoText: z.string().max(160),
    videoCta: cta,
  }),
  commitments: z.object({
    visible: z.boolean(),
    eyebrow: z.string().max(80),
    title: z.string().max(120),
    items: z.array(z.object({ title: z.string().max(60), desc: z.string().max(200) })).max(6),
  }),
  news: z.object({
    visible: z.boolean(),
    ...heading,
    cta,
    source: z.enum(['manual', 'latest']),
    items: z.array(z.object({ tag: z.string().max(40), title: z.string().max(140), href: z.string().max(300), image: img })).max(6),
  }),
  booking: z.object({
    visible: z.boolean(),
    ...heading,
    lead: z.string().max(300),
  }),
});
export type HomepageSettings = z.infer<typeof homepageSchema>;

export const DEFAULT_HOMEPAGE: HomepageSettings = {
  order: ['hero', 'stats', 'services', 'doctor', 'technology', 'cases', 'commitments', 'news', 'booking'],
  hero: {
    visible: true,
    eyebrow: 'Nha khoa Đức Hậu · Từ năm 2010',
    title: 'Chăm sóc nụ cười',
    titleAccent: 'từ gốc.',
    lead: 'Từ chỉnh nha đến phục hồi răng mất, bác sĩ cùng bạn lựa chọn phương án phù hợp và giải thích rõ từng bước trước khi điều trị.',
    primaryCta: { label: 'Đặt lịch tư vấn', href: '#dat-lich' },
    secondaryCta: { label: 'Khám phá dịch vụ', href: '/dich-vu/' },
    image: { src: '/images/home/bac-si-bui-duc-hau.jpg', alt: 'BS.CK I Bùi Đức Hậu, nhà sáng lập Nha khoa Đức Hậu' },
    captionName: 'BS.CK I Bùi Đức Hậu',
    captionRole: 'Nhà sáng lập · Giám đốc chuyên môn',
  },
  stats: {
    visible: true,
    items: [
      { value: '15+', label: 'Năm đồng hành' },
      { value: '30.000+', label: 'Khách hàng đã phục vụ' },
      { value: '05', label: 'Bác sĩ chủ chốt' },
      { value: '15', label: 'Ghế điều trị' },
    ],
  },
  services: {
    visible: true,
    eyebrow: 'Dịch vụ nha khoa',
    title: 'Điều trị theo nhu cầu',
    titleAccent: 'của từng người.',
    cta: { label: 'Xem bảng giá', href: '/bang-gia/' },
    items: [
      { title: 'Chỉnh nha', desc: 'Niềng răng mắc cài, mắc cài mặt trong và khay trong suốt.', href: '/dich-vu/chinh-nha/', image: { src: '/images/home/dv-chinh-nha.jpg', alt: 'Khay niềng răng trong suốt' } },
      { title: 'Cấy ghép Implant', desc: 'Phục hồi răng mất. Đánh giá nhu cầu ghép xương hoặc nâng xoang.', href: '/dich-vu/cay-ghep-implant/', image: { src: '/images/home/dv-implant.jpg', alt: 'Mô hình trụ Implant và mão sứ' } },
      { title: 'Răng sứ & Veneer', desc: 'Mặt dán sứ, mão sứ và cầu răng sứ theo tình trạng răng.', href: '/dich-vu/rang-su-veneer/', image: { src: '/images/home/dv-rang-su-veneer.jpg', alt: 'So màu răng sứ Veneer' } },
      { title: 'Nhổ răng khôn', desc: 'Thăm khám và đánh giá trước khi chỉ định nhổ răng.', href: '/dich-vu/nho-rang-khon/', image: { src: '/images/home/dv-nho-rang-khon.jpg', alt: 'Minh họa răng khôn mọc lệch' } },
    ],
    otherLabel: 'Dịch vụ khác',
    otherText: 'Tẩy trắng răng · Nhổ răng sữa và răng hàm · Chăm sóc răng định kỳ',
    otherCta: { label: 'Hỏi bác sĩ', href: '#dat-lich' },
  },
  doctor: {
    visible: true,
    eyebrow: 'Nhà sáng lập · Giám đốc chuyên môn',
    name: 'BS.CK I Bùi Đức Hậu',
    lead: 'Bác sĩ chuyên khoa Răng Hàm Mặt, trực tiếp phụ trách chuyên môn tại Nha khoa Đức Hậu.',
    bullets: [
      'Thành viên Hội Răng Hàm Mặt Việt Nam',
      'Được đào tạo về chỉnh nha Invisalign',
      'Hoàn thành đào tạo cấy ghép Implant và thiết kế nụ cười',
    ],
    image: { src: '/images/home/doi-ngu.jpg', alt: 'Đội ngũ bác sĩ và trợ thủ Nha khoa Đức Hậu' },
    imageCaption: 'Đội ngũ Nha khoa Đức Hậu',
    href: '/bac-si/bui-duc-hau/',
    certificates: [
      { src: '/images/home/chung-nhan-9.jpg', alt: 'Chứng nhận tham dự hội nghị VOSA' },
      { src: '/images/home/chung-nhan-8.jpg', alt: 'Chứng nhận Hội Răng Hàm Mặt Việt Nam' },
      { src: '/images/home/chung-nhan-5.jpg', alt: 'Chứng nhận đào tạo chuyên môn' },
      { src: '/images/home/chung-nhan-4.jpg', alt: 'Chứng nhận đào tạo Implant' },
    ],
  },
  technology: {
    visible: true,
    eyebrow: 'Trang thiết bị',
    title: 'Công nghệ hỗ trợ',
    titleAccent: 'quyết định lâm sàng.',
    lead: 'Hình ảnh số giúp bác sĩ phân tích tình trạng răng và giải thích trực quan hơn trong buổi tư vấn.',
    image: { src: '/images/home/cong-nghe-ct-cone-beam.jpg', alt: 'Kỹ thuật viên hướng dẫn khách hàng chụp phim CT Cone Beam' },
    items: [
      { title: 'CT Cone Beam 3D', desc: 'Hỗ trợ đánh giá xương hàm và cấu trúc vùng điều trị.', href: '/cong-nghe/#ct-cone-beam', image: { src: '/images/home/cong-nghe-ct-cone-beam.jpg', alt: 'Máy CT Cone Beam' } },
      { title: 'Quét dấu răng iTero 5D', desc: 'Ghi nhận hình dạng răng để hỗ trợ lập kế hoạch điều trị.', href: '/cong-nghe/#itero', image: { src: '/images/home/cong-nghe-itero.jpg', alt: 'Máy quét dấu răng iTero 5D' } },
      { title: 'Thiết kế nụ cười 3D', desc: 'Trao đổi với bác sĩ về hình dáng răng và phương án phục hình.', href: '/cong-nghe/#thiet-ke-nu-cuoi', image: { src: '/images/home/cong-nghe-dsd.jpg', alt: 'Phần mềm thiết kế nụ cười kỹ thuật số' } },
    ],
  },
  cases: {
    visible: true,
    eyebrow: 'Hình ảnh từ phòng khám',
    title: 'Hành trình',
    titleAccent: 'nụ cười.',
    lead: 'Những ca điều trị đã được Nha khoa Đức Hậu giới thiệu trên website.',
    items: [
      { tag: 'Chỉnh nha', title: 'Niềng răng mắc cài', href: '/ca-dieu-tri/', image: { src: '/images/home/ca-nieng-rang.jpg', alt: 'Khách hàng sau khi tháo niềng răng' } },
      { tag: 'Răng sứ thẩm mỹ', title: 'Phục hình răng sứ và Veneer', href: '/ca-dieu-tri/', image: { src: '/images/home/ca-rang-su-veneer.jpg', alt: 'Hình ảnh trước và sau phục hình răng sứ' } },
      { tag: 'Cấy ghép Implant', title: 'Phục hồi răng hàm trên', href: '/ca-dieu-tri/', image: { src: '/images/home/ca-implant.jpg', alt: 'Phim X-quang toàn cảnh sau cấy ghép Implant' } },
    ],
    disclaimer: 'Kết quả điều trị phụ thuộc vào tình trạng răng miệng và đáp ứng của từng người.',
    videoLabel: 'Video khách hàng',
    videoText: 'Chia sẻ về quá trình niềng răng tại Đức Hậu',
    videoCta: { label: 'Xem video', href: 'https://www.youtube.com/channel/UCeiaiFgkdxGFTyiQsel7v1g' },
  },
  commitments: {
    visible: true,
    eyebrow: 'Cam kết chăm sóc',
    title: 'Mỗi bước đều rõ ràng.',
    items: [
      { title: 'Thăm khám kỹ', desc: 'Đánh giá tình trạng và hội chẩn khi cần.' },
      { title: 'Minh bạch chi phí', desc: 'Trao đổi phương án và chi phí trước khi điều trị.' },
      { title: 'Kiểm soát vô khuẩn', desc: 'Thực hiện quy trình vệ sinh, vô khuẩn dụng cụ.' },
      { title: 'Theo dõi và bảo hành', desc: 'Hẹn tái khám và hướng dẫn chính sách theo dịch vụ.' },
    ],
  },
  news: {
    visible: true,
    eyebrow: 'Kiến thức & cập nhật',
    title: 'Góc',
    titleAccent: 'nha khoa.',
    cta: { label: 'Xem tin từ phòng khám', href: '/tin-tuc/' },
    source: 'manual',
    items: [
      { tag: 'Implant', title: 'Giải pháp phục hồi cho người mất răng', href: '/tet-nay-lieu-co-lai-phai-an-nhung-mon-minh-khong-thich-giai-phap-trong-rang-implant-cho-nguoi-mat-rang/', image: { src: '/images/home/tin-implant.jpg', alt: 'Minh họa trụ Implant trong xương hàm' } },
      { tag: 'Implant', title: 'Buổi hẹn trồng răng Implant diễn ra thế nào?', href: '/trong-rang-implant-chi-voi-3-buoi-hen-an-tam-don-tet-tron-ven-niem-vui-cung-nha-khoa-duc-hau/', image: { src: '/images/home/tin-buoi-hen-implant.jpg', alt: 'Bác sĩ thăm khám cho khách hàng' } },
      { tag: 'Tin phòng khám', title: 'Cập nhật chương trình ưu đãi tại Đức Hậu', href: '/3-tang-uu-dai-3-dip-dac-biet-hang-loat-quyen-loi-hap-dan-tai-nha-khoa-duc-hau/', image: { src: '/images/home/tin-phong-kham.jpg', alt: 'Mặt tiền Nha khoa Quốc tế Đức Hậu' } },
    ],
  },
  booking: {
    visible: true,
    eyebrow: 'Đặt lịch khám',
    title: 'Trao đổi với bác sĩ',
    titleAccent: 'về nụ cười của bạn.',
    lead: 'Để lại thông tin để phòng khám liên hệ xác nhận lịch hẹn.',
  },
};

/* ───────────────────────── Lịch chạy SEO ───────────────────────── */
export const seoScheduleSchema = z.object({
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: z.literal('Asia/Ho_Chi_Minh'),
  paused: z.boolean(),
  maxAttempts: z.number().int().min(1).max(5),
  useDemoData: z.boolean(),
});
export type SeoSchedule = z.infer<typeof seoScheduleSchema>;
export const DEFAULT_SEO_SCHEDULE: SeoSchedule = { time: '07:00', timezone: 'Asia/Ho_Chi_Minh', paused: false, maxAttempts: 3, useDemoData: false };

export const SETTING_DEFAULTS = {
  site: { schema: siteSchema, value: DEFAULT_SITE },
  homepage: { schema: homepageSchema, value: DEFAULT_HOMEPAGE },
  'seo-schedule': { schema: seoScheduleSchema, value: DEFAULT_SEO_SCHEDULE },
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
