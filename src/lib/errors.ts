/** Lỗi nghiệp vụ: mã tiếng Anh viết hoa, thông báo tiếng Việt (SRS 10.3 quy tắc 7). */
export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 422,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
