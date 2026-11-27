/** Chạy vòng SEO thủ công từ dòng lệnh / crontab: `npm run seo:run` (thêm --if-due để chỉ chạy khi đến giờ) */
import { runSeoDaily, shouldRunScheduled } from '../src/lib/seo/job';
import { publishDue } from '../src/lib/content';
import { prisma } from '../src/lib/db';

(async () => {
  console.log('Xuất bản theo lịch:', await publishDue());
  if (process.argv.includes('--if-due')) {
    const d = await shouldRunScheduled();
    if (!d.run) return console.log('Bỏ qua:', d.reason);
  }
  const r = await runSeoDaily('manual');
  console.log(r.status, JSON.stringify(r.stats), r.errors);
})().finally(() => prisma.$disconnect());
