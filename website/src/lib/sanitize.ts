import sanitizeHtml from 'sanitize-html';

/** Làm sạch HTML nhập từ CMS/WordPress: chỉ giữ thẻ trình bày nội dung, bỏ script/style/thuộc tính sự kiện. */
export function cleanHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'h2', 'h3', 'h4', 'h5', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'sup', 'sub', 'blockquote',
      'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div', 'iframe',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height', 'loading'],
      iframe: ['src', 'width', 'height', 'allowfullscreen', 'title'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
      '*': [],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedIframeHostnames: ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'],
    transformTags: {
      h1: 'h2',
      a: (tagName, attribs) => {
        const ext = attribs.href && /^https?:\/\//.test(attribs.href) && !attribs.href.includes('nhakhoaduchau.vn');
        return { tagName, attribs: { ...attribs, ...(ext ? { target: '_blank', rel: 'noopener nofollow' } : {}) } };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
    exclusiveFilter: (frame) => (frame.tag === 'p' || frame.tag === 'span' || frame.tag === 'div') && !frame.text.trim() && !frame.mediaChildren?.length,
  });
}

/** Văn bản thuần (không thẻ), dùng cho excerpt/meta */
export function plainText(html: string, max = 0): string {
  const t = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
  if (!max || t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}
