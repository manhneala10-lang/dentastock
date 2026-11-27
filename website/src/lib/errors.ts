export class DomainError extends Error {
  constructor(public code: string, message: string, public status = 400, public fields?: Record<string, string>) {
    super(message);
  }
}
export const isDomainError = (e: unknown): e is DomainError => e instanceof DomainError;
