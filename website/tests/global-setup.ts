import { execSync } from 'child_process';

export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/duchau_test';
  execSync('npx prisma migrate reset --force --skip-generate --skip-seed', { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore' });
}
