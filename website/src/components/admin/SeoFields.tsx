'use client';
import { useState } from 'react';

export function SeoFields({ initial, path, siteUrl }: { initial: { seoTitle: string; metaDescription: string; title: string }; path: string; siteUrl: string }) {
  const [t, setT] = useState(initial.seoTitle);
  const [d, setD] = useState(initial.metaDescription);
  const shownTitle = (t || initial.title) + ' | Nha khoa Đức Hậu';
  return (
    <>
      <div className="f">
        <label htmlFor="seoTitle">Title SEO <span className="muted">({t.length}/60)</span></label>
        <input id="seoTitle" name="seoTitle" type="text" value={t} onChange={(e) => setT(e.target.value)} maxLength={70} />
        {t.length > 60 && <span className="hint" style={{ color: '#a86b00' }}>Dài hơn 60 ký tự có thể bị cắt trên Google.</span>}
      </div>
      <div className="f">
        <label htmlFor="metaDescription">Meta description <span className="muted">({d.length}/155)</span></label>
        <textarea id="metaDescription" name="metaDescription" value={d} onChange={(e) => setD(e.target.value)} maxLength={170} style={{ minHeight: 64 }} />
      </div>
      <div style={{ border: '1px solid #e1e7e2', borderRadius: 8, padding: 10, background: '#fff', fontFamily: 'Arial, sans-serif' }} aria-label="Xem trước kết quả tìm kiếm">
        <div style={{ fontSize: 12, color: '#3c4043' }}>{siteUrl.replace(/^https?:\/\//, '')}{path}</div>
        <div style={{ fontSize: 17, color: '#1a0dab', lineHeight: 1.3 }}>{shownTitle.length > 63 ? shownTitle.slice(0, 60) + '…' : shownTitle}</div>
        <div style={{ fontSize: 13, color: '#4d5156' }}>{d ? (d.length > 158 ? d.slice(0, 155) + '…' : d) : <i>Google sẽ tự trích đoạn văn bản.</i>}</div>
      </div>
    </>
  );
}
