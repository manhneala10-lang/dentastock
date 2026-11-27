'use client';
import { useState } from 'react';
import { MediaPicker } from './MediaPicker';

export function ImageInput({ name, altName, initial, initialAlt, label = 'Ảnh' }: { name: string; altName?: string; initial: string; initialAlt?: string; label?: string }) {
  const [url, setUrl] = useState(initial);
  const [alt, setAlt] = useState(initialAlt ?? '');
  const [open, setOpen] = useState(false);
  return (
    <div className="f">
      <span className="lbl">{label}</span>
      <div className="img-field">
        {url ? <img src={url} alt="" /> : <span className="muted small">Chưa chọn</span>}
        <div style={{ display: 'grid', gap: 6 }}>
          <input type="text" name={name} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL ảnh" aria-label={`${label} – URL`} />
          {altName && <input type="text" name={altName} value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Alt text (mô tả ảnh)" aria-label={`${label} – alt`} />}
          <div className="row"><button type="button" className="b sm" onClick={() => setOpen(true)}>Chọn từ thư viện</button>{url && <button type="button" className="b sm" onClick={() => setUrl('')}>Bỏ</button>}</div>
        </div>
      </div>
      {open && <MediaPicker onClose={() => setOpen(false)} onPick={(m) => { setUrl(m.url); if (m.alt && !alt) setAlt(m.alt); setOpen(false); }} />}
    </div>
  );
}
