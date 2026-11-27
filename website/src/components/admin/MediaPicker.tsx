'use client';
import { useEffect, useState } from 'react';

export interface PickedMedia { url: string; alt: string }
export function MediaPicker({ onPick, onClose }: { onPick: (m: PickedMedia) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<{ id: string; url: string; alt: string; filename: string; ratio: string | null }[]>([]);
  const [url, setUrl] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/admin/media/?q=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : [])).then(setItems).catch(() => setItems([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Chọn ảnh" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 100, display: 'grid', placeItems: 'center' }} onClick={onClose}>
      <div className="panel" style={{ width: 'min(900px,94vw)', maxHeight: '86vh', overflow: 'auto', margin: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Thư viện ảnh</h2>
          <button type="button" className="b sm" onClick={onClose}>Đóng</button>
        </div>
        <div className="row" style={{ marginBottom: 12 }}>
          <input type="search" placeholder="Tìm theo tên/alt…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 260 }} />
          <input type="url" placeholder="hoặc dán URL ảnh" value={url} onChange={(e) => setUrl(e.target.value)} style={{ maxWidth: 320 }} />
          <button type="button" className="b sm" disabled={!url} onClick={() => onPick({ url, alt: '' })}>Dùng URL</button>
          <a className="b sm" href="/admin/media/" target="_blank">Tải ảnh mới ↗</a>
        </div>
        <div className="media-grid">
          {items.map((m) => (
            <button type="button" key={m.id} onClick={() => onPick({ url: m.url, alt: m.alt })} style={{ padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left' }}>
              <figure>
                <img src={m.url} alt={m.alt} />
                <figcaption>{m.ratio ? `[${m.ratio}] ` : ''}{m.alt || m.filename}</figcaption>
              </figure>
            </button>
          ))}
          {!items.length && <p className="muted">Chưa có ảnh.</p>}
        </div>
      </div>
    </div>
  );
}
