const P = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true } as const;
export const I = {
  home: <svg {...P}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
  box: <svg {...P}><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>,
  inbound: <svg {...P}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>,
  clipboard: <svg {...P}><path d="M9 3h6v4H9zM5 5h4M15 5h4v16H5V5" /><path d="M9 13l2 2 4-4" /></svg>,
  list: <svg {...P}><path d="M4 6h16M4 12h16M4 18h10" /></svg>,
  kanban: <svg {...P}><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="10" rx="1" /><rect x="17" y="4" width="4" height="13" rx="1" /></svg>,
  chart: <svg {...P}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  table: <svg {...P}><path d="M4 4h16v16H4zM4 9h16M9 9v11" /></svg>,
  check: <svg {...P}><path d="M20 6L9 17l-5-5" /></svg>,
  tooth: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3c-2 0-4 2-4 5 0 4 2 5 3 9 .5 2 1 4 2.5 4S10 18 12 18s2 3 3.5 3S17.5 19 18 17c1-4 3-5 3-9 0-3-2-5-4-5-2 0-3 1-5 1S9 3 7 3z" /></svg>,
  bell: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#344054" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" /></svg>,
  search: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#667085" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>,
  barcode: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0B6E7F" strokeWidth="2" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M17 8v8" /></svg>,
};
