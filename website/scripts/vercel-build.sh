#!/bin/sh
# Build trên Vercel: migration → seed (idempotent) → nhập WordPress lần đầu → next build
set -e
export DATABASE_URL_RUNTIME="$DATABASE_URL"
export DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
if [ "${SKIP_WP_IMPORT:-0}" != "1" ]; then
  npx tsx scripts/import-wordpress.ts --if-empty || echo "Cảnh báo: nhập WordPress lỗi, tiếp tục build"
fi
export DATABASE_URL="$DATABASE_URL_RUNTIME"
npx next build
