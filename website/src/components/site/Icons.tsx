import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const ArrowUpRight = (p: P) => (
  <svg viewBox="0 0 12 12" {...base} strokeWidth={1.6} {...p}>
    <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
  </svg>
);
export const ArrowBox = () => (
  <span className="arrow-box">
    <ArrowUpRight />
  </span>
);
export const Phone = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />
  </svg>
);
export const Calendar = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 11h18" />
  </svg>
);
export const Chat = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p}>
    <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1.1-4.4A8 8 0 1121 12z" />
  </svg>
);
export const Menu = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const Close = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const ChevronDown = (p: P) => (
  <svg viewBox="0 0 10 10" {...base} {...p}>
    <path d="M2.5 4l2.5 2.5L7.5 4" />
  </svg>
);
export const Play = (p: P) => (
  <svg viewBox="0 0 10 10" fill="currentColor" aria-hidden {...p}>
    <path d="M2.5 1.5v7l6-3.5z" />
  </svg>
);

/** Logo SVG mặc định (khi admin chưa tải logo riêng) */
export const LogoMark = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
    <path d="M15.5 9.5c-5.2 0-8.5 4.1-8.5 9.4 0 4.6 1.8 7.3 3.1 10.6 1.4 3.6 1.6 9.1 4 12.2 1.6 2 3.6 1.4 4.3-1.4.8-3.2 1.2-8.6 5.6-8.6s4.8 5.4 5.6 8.6c.7 2.8 2.7 3.4 4.3 1.4 2.4-3.1 2.6-8.6 4-12.2 1.3-3.3 3.1-6 3.1-10.6 0-5.3-3.3-9.4-8.5-9.4-3.6 0-5.4 2.1-8.5 2.1s-4.9-2.1-8.5-2.1Z" stroke="#7a9a8a" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M24 30.5c.2-6.4 2.2-11.2 7.6-14.6-1 5.9-3.6 10.6-7.6 14.6Z" fill="#7cc142" />
    <path d="M24 30.5c-.6-4.6-2.6-8.3-6.6-10.6.3 4.6 2.6 8.4 6.6 10.6Z" fill="#a5d36a" />
  </svg>
);
