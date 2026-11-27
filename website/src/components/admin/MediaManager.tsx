'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const RATIOS: [string, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['3:2', 3 / 2], ['1:1', 1], ['4:5', 4 / 5]];

export function UploadForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  return (
    <form
      className="row"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg('');
        const fd = new FormData(e.currentTarget);
        const res = await fetch('/api/admin/media/upload/', { method: 'POST', body: fd });
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        setMsg(res.ok ? 'Đã tải lên' : j.message ?? 'Lỗi tải lên');
        if (res.ok) { (e.target as HTMLFormElement).reset(); router.refresh(); }
      }}
    >
      <input type="file" name="file" accept="image/*" required aria-label="Chọn ảnh" />
      <input type="text" name="alt" placeholder="Mô tả ảnh (alt text)" required style={{ width: 260 }} aria-label="Alt" />
      <input type="text" name="usageRights" placeholder="Quyền sử dụng / đồng ý của khách" style={{ width: 240 }} aria-label="Quyền sử dụng" />
      <button className="b primary" disabled={busy}>{busy ? 'Đang tải…' : 'Tải lên'}</button>
      {msg && <span className="small">{msg}</span>}
    </form>
  );
}

/** Cắt ảnh theo tỷ lệ khung ngay trên trình duyệt → lưu thành bản cắt mới (giữ ảnh gốc) */
export function Cropper({ id, url, alt }: { id: string; url: string; alt: string }) {
  const router = useRouter();
  const [ratio, setRatio] = useState(RATIOS[0]);
  const [pos, setPos] = useState({ x: 50, y: 50 }); // % vị trí tâm
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  async function save() {
    const img = imgRef.current;
    if (!img) return;
    const iw = img.naturalWidth, ih = img.naturalHeight, r = ratio[1];
    let cw = iw / zoom, ch = cw / r;
    if (ch > ih / zoom) { ch = ih / zoom; cw = ch * r; }
    const cx = Math.min(Math.max((pos.x / 100) * iw - cw / 2, 0), iw - cw);
    const cy = Math.min(Math.max((pos.y / 100) * ih - ch / 2, 0), ih - ch);
    const outW = Math.min(1600, Math.round(cw));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = Math.round(outW / r);
    canvas.getContext('2d')!.drawImage(img, cx, cy, cw, ch, 0, 0, canvas.width, canvas.height);
    setBusy(true);
    const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.86));
    const fd = new FormData();
    fd.append('file', new File([blob], `crop-${ratio[0].replace(':', 'x')}.jpg`, { type: 'image/jpeg' }));
    fd.append('parentId', id);
    fd.append('ratio', ratio[0]);
    fd.append('alt', alt);
    const res = await fetch('/api/admin/media/upload/', { method: 'POST', body: fd });
    setBusy(false);
    if (res.ok) { setOpen(false); router.refresh(); } else alert('Không lưu được ảnh cắt (ảnh từ tên miền khác có thể bị chặn CORS).');
  }

  if (!open) return <button type="button" className="b sm" onClick={() => setOpen(true)}>Cắt ảnh</button>;
  return (
    <div role="dialog" aria-modal="true" aria-label="Cắt ảnh" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 100, display: 'grid', placeItems: 'center' }}>
      <div className="panel" style={{ width: 'min(760px,94vw)', margin: 0 }}>
        <div className="row" style={{ marginBottom: 10 }}>
          {RATIOS.map((r) => <button key={r[0]} type="button" className={`b sm ${ratio[0] === r[0] ? 'primary' : ''}`} onClick={() => setRatio(r)}>{r[0]}</button>)}
        </div>
        <div style={{ position: 'relative', width: '100%', aspectRatio: String(ratio[1]), overflow: 'hidden', borderRadius: 8, background: '#222' }}>
          <img ref={imgRef} src={url} alt="" crossOrigin="anonymous" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${pos.x}% ${pos.y}%`, transform: `scale(${zoom})`, transformOrigin: `${pos.x}% ${pos.y}%` }} />
        </div>
        <div className="grid3" style={{ marginTop: 10 }}>
          <label className="small">Ngang <input type="range" min={0} max={100} value={pos.x} onChange={(e) => setPos({ ...pos, x: +e.target.value })} /></label>
          <label className="small">Dọc <input type="range" min={0} max={100} value={pos.y} onChange={(e) => setPos({ ...pos, y: +e.target.value })} /></label>
          <label className="small">Phóng to <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="b primary" onClick={save} disabled={busy}>{busy ? 'Đang lưu…' : `Lưu bản cắt ${ratio[0]}`}</button>
          <button type="button" className="b" onClick={() => setOpen(false)}>Hủy</button>
        </div>
      </div>
    </div>
  );
}
