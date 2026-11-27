'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface NavItem { href: string; label: string; group?: string }
export function AdminNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  let last = '';
  return (
    <nav aria-label="Quản trị">
      {items.map((it) => {
        const showGroup = it.group && it.group !== last;
        if (it.group) last = it.group;
        const active = it.href === '/admin/' ? path === '/admin/' : path.startsWith(it.href);
        return (
          <div key={it.href}>
            {showGroup && <div className="grp">{it.group}</div>}
            <Link href={it.href} aria-current={active ? 'page' : undefined}>{it.label}</Link>
          </div>
        );
      })}
    </nav>
  );
}
