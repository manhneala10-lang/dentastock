/** Chỉ seed khi database trống — dùng trong bước build trên Vercel để không xóa dữ liệu thật. */
import { prisma } from '../src/server/db';
import { execSync } from 'child_process';

(async () => {
  const n = await prisma.branch.count();
  await prisma.$disconnect();
  if (n > 0) {
    console.log('Database đã có dữ liệu, bỏ qua seed.');
    return;
  }
  execSync('npx tsx prisma/seed.ts', { stdio: 'inherit' });
})();
