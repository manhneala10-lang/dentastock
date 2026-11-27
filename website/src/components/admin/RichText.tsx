'use client';
import { useEffect, useRef, useState } from 'react';
import { MediaPicker } from './MediaPicker';

/** Trình soạn thảo gọn: định dạng cơ bản + chèn ảnh + xem/sửa HTML. HTML được làm sạch lại ở máy chủ. */
export function RichText({ name, initial }: { name: string; initial: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState(false);
  const [html, setHtml] = useState(initial);
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (ref.current && !source) ref.current.innerHTML = html;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);
  const sync = () => {
    const v = source ? html : ref.current?.innerHTML ?? '';
    if (hidden.current) hidden.current.value = v;
    if (!source) setHtml(v);
  };
  const cmd = (c: string, v?: string) => {
    ref.current?.focus();
    document.execCommand(c, false, v);
    sync();
  };
  return (
    <div>
      <div className="rte-bar" role="toolbar" aria-label="Định dạng">
        <button type="button" onClick={() => cmd('formatBlock', 'h2')}>H2</button>
        <button type="button" onClick={() => cmd('formatBlock', 'h3')}>H3</button>
        <button type="button" onClick={() => cmd('formatBlock', 'p')}>¶</button>
        <button type="button" onClick={() => cmd('bold')}><b>B</b></button>
        <button type="button" onClick={() => cmd('italic')}><i>I</i></button>
        <button type="button" onClick={() => cmd('insertUnorderedList')}>• Danh sách</button>
        <button type="button" onClick={() => cmd('insertOrderedList')}>1. Danh sách</button>
        <button type="button" onClick={() => cmd('formatBlock', 'blockquote')}>❝</button>
        <button type="button" onClick={() => { const u = prompt('Đường dẫn (vd /dich-vu/chinh-nha/ hoặc https://…)'); if (u) cmd('createLink', u); }}>Liên kết</button>
        <button type="button" onClick={() => cmd('unlink')}>Bỏ liên kết</button>
        <button type="button" onClick={() => setPicker(true)}>Ảnh</button>
        <button type="button" onClick={() => cmd('removeFormat')}>Xóa định dạng</button>
        <button type="button" onClick={() => { sync(); setSource((s) => !s); }} aria-pressed={source}>{source ? 'Soạn thảo' : 'HTML'}</button>
      </div>
      {source ? (
        <textarea className="rte" style={{ fontFamily: 'monospace', fontSize: 12.5, width: '100%' }} value={html} onChange={(e) => { setHtml(e.target.value); if (hidden.current) hidden.current.value = e.target.value; }} aria-label="Mã HTML" />
      ) : (
        <div ref={ref} className="rte" contentEditable suppressContentEditableWarning onInput={sync} onBlur={sync} aria-label="Nội dung" role="textbox" aria-multiline="true" />
      )}
      <input type="hidden" name={name} ref={hidden} defaultValue={initial} />
      {picker && (
        <MediaPicker
          onClose={() => setPicker(false)}
          onPick={(m) => {
            setPicker(false);
            const alt = prompt('Mô tả ảnh (alt text):', m.alt) ?? m.alt;
            cmd('insertHTML', `<img src="${m.url}" alt="${alt.replace(/"/g, '&quot;')}">`);
          }}
        />
      )}
    </div>
  );
}
