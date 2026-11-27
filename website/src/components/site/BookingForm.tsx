'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowBox, ChevronDown } from './Icons';

type Errors = Partial<Record<'fullName' | 'phone' | 'serviceInterest' | 'preferredDate' | 'message' | 'form', string>>;

declare global {
  interface Window {
    gtag?: (...a: unknown[]) => void;
    turnstile?: { reset: (el?: string) => void };
  }
}

function readAttribution() {
  try {
    const raw = sessionStorage.getItem('dh_attr');
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

export function BookingForm({
  services,
  withMessage = false,
  defaultService = '',
  turnstileSiteKey = '',
}: {
  services: readonly string[];
  withMessage?: boolean;
  defaultService?: string;
  turnstileSiteKey?: string;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; duplicate: boolean } | null>(null);
  const [service, setService] = useState(defaultService);
  const [date, setDate] = useState('');
  const keyRef = useRef<string>('');
  const tokenRef = useRef<string>('');
  const today = useMemo(() => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), []);
  useEffect(() => {
    keyRef.current = uuid();
    fetch('/api/leads/token/', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => (tokenRef.current = j.token))
      .catch(() => {});
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = {
      fullName: String(fd.get('fullName') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      serviceInterest: service,
      preferredDate: date,
      message: String(fd.get('message') ?? ''),
      website: String(fd.get('website') ?? ''), // honeypot
      formToken: tokenRef.current,
      idempotencyKey: keyRef.current,
      landingPage: location.pathname,
      turnstileToken: String(fd.get('cf-turnstile-response') ?? ''),
      ...readAttribution(),
    };
    const errs: Errors = {};
    if (String(payload.fullName).trim().length < 2) errs.fullName = 'Vui lòng nhập họ và tên';
    if (String(payload.phone).replace(/\D/g, '').length < 9) errs.phone = 'Vui lòng nhập số điện thoại';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await fetch('/api/leads/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors({ ...(json.fields ?? {}), form: json.message ?? 'Không gửi được yêu cầu. Vui lòng gọi hotline.' });
        window.turnstile?.reset();
        return;
      }
      setDone({ code: json.code, duplicate: json.duplicate });
      window.gtag?.('event', 'generate_lead', { form_location: location.pathname, service_interest: service || 'unspecified' });
    } catch {
      setErrors({ form: 'Mất kết nối. Vui lòng thử lại hoặc gọi hotline 0989 578 325.' });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="form-alert ok" role="status" aria-live="polite">
        <strong>Đã tiếp nhận yêu cầu{done.duplicate ? ' (bạn đã gửi trước đó)' : ''}.</strong> Mã tiếp nhận: <strong>{done.code}</strong>.
        <br />
        Đây <strong>chưa phải lịch hẹn đã xác nhận</strong>. Nhân viên Nha khoa Đức Hậu sẽ gọi lại trong giờ làm việc để xác nhận ngày giờ khám.
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-light"
            style={{ height: 38 }}
            onClick={() => {
              keyRef.current = uuid();
              setDone(null);
            }}
          >
            Gửi yêu cầu khác
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-describedby="booking-note">
      <div className="form-grid">
        <div className="field" data-error={errors.fullName ? '' : undefined}>
          <label className="sr-only" htmlFor="bk-name">Họ và tên</label>
          <input id="bk-name" name="fullName" placeholder="Họ và tên" autoComplete="name" maxLength={80} required aria-invalid={!!errors.fullName} />
          {errors.fullName && <span className="field-error">{errors.fullName}</span>}
        </div>
        <div className="field" data-error={errors.phone ? '' : undefined}>
          <label className="sr-only" htmlFor="bk-phone">Số điện thoại</label>
          <input id="bk-phone" name="phone" placeholder="Số điện thoại" inputMode="tel" autoComplete="tel" maxLength={16} required aria-invalid={!!errors.phone} />
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </div>
        <div className="field full" data-error={errors.serviceInterest ? '' : undefined}>
          <label className="sr-only" htmlFor="bk-service">Dịch vụ quan tâm</label>
          <select id="bk-service" name="serviceInterest" value={service} onChange={(e) => setService(e.target.value)} className={service ? 'filled' : ''}>
            <option value="">Dịch vụ quan tâm</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ChevronDown className="chev" />
          {errors.serviceInterest && <span className="field-error">{errors.serviceInterest}</span>}
        </div>
        <div className="field full date-wrap" data-error={errors.preferredDate ? '' : undefined}>
          <label className="sr-only" htmlFor="bk-date">Ngày khám mong muốn</label>
          <input id="bk-date" type="date" name="preferredDate" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={date ? 'has-value' : ''} />
          <span className="ph" aria-hidden>Ngày khám mong muốn</span>
          <ChevronDown className="chev" />
          {errors.preferredDate && <span className="field-error">{errors.preferredDate}</span>}
        </div>
        {withMessage && (
          <div className="field full">
            <label className="sr-only" htmlFor="bk-msg">Ghi chú</label>
            <textarea id="bk-msg" name="message" placeholder="Tình trạng răng hoặc câu hỏi cho bác sĩ (không bắt buộc)" maxLength={500} />
          </div>
        )}
      </div>
      <div className="hp" aria-hidden>
        <label htmlFor="bk-web">Website</label>
        <input id="bk-web" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {turnstileSiteKey && <div className="cf-turnstile" data-sitekey={turnstileSiteKey} style={{ marginTop: 12 }} />}
      <button className="btn btn-gold form-submit" type="submit" disabled={busy} data-track="booking_submit">
        {busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt lịch'}
        {!busy && <ArrowBox />}
      </button>
      {errors.form && (
        <div className="form-alert err" role="alert">
          {errors.form}
        </div>
      )}
      <p className="form-note" id="booking-note">
        Thông tin chỉ dùng để liên hệ xác nhận lịch khám, theo <Link href="/chinh-sach-bao-mat-thong-tin/">chính sách bảo mật</Link>.
      </p>
    </form>
  );
}
