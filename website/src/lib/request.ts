import { headers } from 'next/headers';

export function clientIp(): string {
  const h = headers();
  return (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '0.0.0.0').trim();
}
