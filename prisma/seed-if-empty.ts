/** Seed khi database chưa được seed hoàn chỉnh (dùng trong bước build trên Vercel; không xóa dữ liệu đã dùng thật). */
import { prisma } from '../src/server/db';
import { execSync } from 'child_process';

(async () => {
  const done = await prisma.setting.findUnique({ where: { key: 'seed_done' } });
  const branches = await prisma.branch.count();
  const docs = await prisma.stockDocument.count({ where: { type: { not: 'OPENING' } } });
  await prisma.$disconnect();
  if (done || (branches > 0 && docs > 1)) {
    console.log('Database đã có dữ liệu, bỏ qua seed.');
    return;
  }
  execSync('npx tsx prisma/seed.ts', { stdio: 'inherit' });
})();
