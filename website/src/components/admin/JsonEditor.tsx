'use client';
import { useState } from 'react';
import { MediaPicker } from './MediaPicker';

type J = string | number | boolean | null | J[] | { [k: string]: J };

const LABELS: Record<string, string> = {
  order: 'Thứ tự khối', visible: 'Hiển thị', eyebrow: 'Nhãn nhỏ', title: 'Tiêu đề', titleAccent: 'Tiêu đề (chữ nghiêng nhấn)', lead: 'Mô tả',
  primaryCta: 'Nút chính', secondaryCta: 'Nút phụ', cta: 'Nút', label: 'Chữ trên nút / liên kết', href: 'Đường dẫn', image: 'Ảnh', src: 'URL ảnh', alt: 'Mô tả ảnh (alt)',
  captionName: 'Tên chú thích', captionRole: 'Chức danh chú thích', items: 'Danh sách', value: 'Giá trị', desc: 'Mô tả ngắn', otherLabel: 'Nhãn dịch vụ khác',
  otherText: 'Danh sách dịch vụ khác', otherCta: 'Liên kết dịch vụ khác', name: 'Tên', bullets: 'Gạch đầu dòng', imageCaption: 'Chú thích ảnh', certificates: 'Ảnh chứng nhận',
  tag: 'Nhãn', disclaimer: 'Lưu ý kết quả', videoLabel: 'Nhãn video', videoText: 'Mô tả video', videoCta: 'Liên kết video', source: 'Nguồn tin (manual = chọn tay, latest = mới nhất)',
  hero: 'Mở đầu (Hero)', stats: 'Số liệu', services: 'Dịch vụ', doctor: 'Bác sĩ & đội ngũ', technology: 'Công nghệ', cases: 'Hành trình khách hàng', commitments: 'Cam kết', news: 'Tin tức', booking: 'Đặt lịch',
  tagline: 'Dòng phụ dưới tên', logoUrl: 'Logo (để trống = logo mặc định)', logoAlt: 'Alt logo', address: 'Địa chỉ đầy đủ', addressTopbar: 'Địa chỉ trên thanh đầu trang', mapUrl: 'Link chỉ đường',
  hours: 'Giờ mở cửa (footer)', hoursTopbar: 'Giờ mở cửa (thanh đầu trang)', hotline: 'Hotline (0xxxxxxxxx)', hotlineDisplay: 'Hotline hiển thị', zaloUrl: 'Zalo', facebookUrl: 'Facebook',
  messengerUrl: 'Messenger', youtubeUrl: 'YouTube', bookingLabel: 'Chữ nút đặt lịch', menu: 'Menu chính', footerAbout: 'Giới thiệu ở footer', footerCustomer: 'Footer – Thông tin khách hàng',
  footerPolicy: 'Footer – Chính sách', legalLines: 'Dòng pháp lý', colors: 'Màu thương hiệu', green900: 'Xanh đậm', green700: 'Xanh', green500: 'Xanh nhấn', gold: 'Vàng champagne', bg: 'Nền trang',
};
const LONG = new Set(['lead', 'desc', 'footerAbout', 'otherText', 'disclaimer']);
const lbl = (k: string) => LABELS[k] ?? k;
const isImg = (v: J): v is { src: string; alt: string } => !!v && typeof v === 'object' && !Array.isArray(v) && 'src' in v && 'alt' in v && Object.keys(v).length === 2;
const blank = (v: J): J => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)])) : typeof v === 'boolean' ? true : typeof v === 'number' ? 0 : '');

function ImageField({ value, onChange }: { value: { src: string; alt: string }; onChange: (v: J) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="img-field">
      {value.src ? <img src={value.src} alt="" /> : <span className="muted small">—</span>}
      <div style={{ display: 'grid', gap: 6 }}>
        <input type="text" value={value.src} onChange={(e) => onChange({ ...value, src: e.target.value })} aria-label="URL ảnh" />
        <input type="text" value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} placeholder="Mô tả ảnh (alt)" aria-label="Alt ảnh" />
        <div><button type="button" className="b sm" onClick={() => setOpen(true)}>Chọn ảnh</button></div>
      </div>
      {open && <MediaPicker onClose={() => setOpen(false)} onPick={(m) => { onChange({ src: m.url, alt: value.alt || m.alt }); setOpen(false); }} />}
    </div>
  );
}

function Node({ k, v, onChange, depth }: { k: string; v: J; onChange: (v: J) => void; depth: number }) {
  if (k === 'order' && Array.isArray(v)) {
    const move = (i: number, d: number) => { const a = [...v]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
    return (
      <div className="json-group"><div className="gh"><strong>{lbl(k)}</strong></div>
        {v.map((x, i) => (
          <div key={String(x)} className="row" style={{ marginBottom: 4 }}>
            <span style={{ width: 200 }}>{i + 1}. {lbl(String(x))}</span>
            <button type="button" className="b sm" onClick={() => move(i, -1)} aria-label="Lên">↑</button>
            <button type="button" className="b sm" onClick={() => move(i, 1)} aria-label="Xuống">↓</button>
          </div>
        ))}
      </div>
    );
  }
  if (isImg(v)) return <div className="f"><span className="lbl">{lbl(k)}</span><ImageField value={v} onChange={onChange} /></div>;
  if (Array.isArray(v)) {
    const tpl = v.length ? blank(v[0]) : '';
    const set = (i: number, x: J) => onChange(v.map((y, j) => (j === i ? x : y)));
    const move = (i: number, d: number) => { const a = [...v]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
    return (
      <div className="json-group">
        <div className="gh"><strong>{lbl(k)}</strong><button type="button" className="b sm" onClick={() => onChange([...v, tpl])}>+ Thêm</button></div>
        {v.map((item, i) => (
          <div key={i} className="json-group">
            <div className="gh">
              <span className="small muted">#{i + 1}</span>
              <span className="row">
                <button type="button" className="b sm" onClick={() => move(i, -1)} aria-label="Lên">↑</button>
                <button type="button" className="b sm" onClick={() => move(i, 1)} aria-label="Xuống">↓</button>
                <button type="button" className="b sm danger" onClick={() => onChange(v.filter((_, j) => j !== i))}>Xóa</button>
              </span>
            </div>
            <Node k={`${k}[${i}]`} v={item} onChange={(x) => set(i, x)} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  if (v && typeof v === 'object') {
    const inner = Object.entries(v).map(([ck, cv]) => <Node key={ck} k={ck} v={cv} depth={depth + 1} onChange={(x) => onChange({ ...v, [ck]: x })} />);
    if (k.includes('[')) return <>{inner}</>;
    return depth === 0 ? (
      <details className="json-group" open={false}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{lbl(k)}{'visible' in v && !v.visible ? ' (đang ẩn)' : ''}</summary>
        <div style={{ marginTop: 10 }}>{inner}</div>
      </details>
    ) : (
      <div className="json-group"><div className="gh"><strong>{lbl(k)}</strong></div>{inner}</div>
    );
  }
  if (typeof v === 'boolean') return <label className="row small" style={{ marginBottom: 10 }}><input type="checkbox" checked={v} onChange={(e) => onChange(e.target.checked)} /> {lbl(k)}</label>;
  if (typeof v === 'number') return <div className="f"><label>{lbl(k)}</label><input type="number" value={v} onChange={(e) => onChange(Number(e.target.value))} /></div>;
  const name = k.replace(/\[\d+\]$/, '');
  const isColor = /^#[0-9a-f]{6}$/i.test(String(v));
  const isLong = LONG.has(name) || String(v).length > 90;
  return (
    <div className="f">
      <label>{lbl(name)}</label>
      {isColor ? (
        <span className="row"><input type="color" value={String(v)} onChange={(e) => onChange(e.target.value)} style={{ width: 48, height: 32, padding: 0 }} /><input type="text" value={String(v)} onChange={(e) => onChange(e.target.value)} style={{ width: 120 }} /></span>
      ) : isLong ? (
        <textarea value={String(v ?? '')} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type="text" value={String(v ?? '')} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

/** Trình sửa cấu hình theo cấu trúc dữ liệu — chỉ chỉnh trong các trường đã thiết kế. */
export function JsonEditor({ initial, name = 'json' }: { initial: Record<string, J>; name?: string }) {
  const [state, setState] = useState(initial);
  return (
    <div>
      {Object.entries(state).map(([k, v]) => (
        <Node key={k} k={k} v={v} depth={0} onChange={(x) => setState((s) => ({ ...s, [k]: x }))} />
      ))}
      <input type="hidden" name={name} value={JSON.stringify(state)} />
    </div>
  );
}

export function DevicePreview({ src }: { src: string }) {
  const [w, setW] = useState<'100%' | '768px' | '390px'>('100%');
  return (
    <div>
      <div className="row" style={{ marginBottom: 8 }}>
        {([['100%', 'Desktop'], ['768px', 'Tablet'], ['390px', 'Mobile']] as const).map(([x, l]) => (
          <button key={x} type="button" className={`b sm ${w === x ? 'primary' : ''}`} onClick={() => setW(x)}>{l}</button>
        ))}
        <a className="b sm" href={src} target="_blank" rel="noopener">Mở tab mới ↗</a>
      </div>
      <div className="preview-frame"><iframe src={src} style={{ width: w }} title="Xem trước" /></div>
    </div>
  );
}
