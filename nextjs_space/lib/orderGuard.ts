import { prisma } from '@/lib/prisma'
import { verifyUploadToken } from '@/lib/uploadToken'

// Wspólne zabezpieczenia endpointów zamówień (audyt 2026-12-16):
// idempotencja, limit per email, wiązanie uploadu z uploaderem (HMAC).

const IDEMPOTENCY_RE = /^[A-Za-z0-9_-]{8,128}$/

/** Klucz idempotencji z nagłówka Idempotency-Key albo pola idempotencyKey w body. */
export function getIdempotencyKey(request: Request, raw: unknown): string | null {
  const header = request.headers.get('idempotency-key')?.trim()
  const bodyKey =
    raw && typeof raw === 'object' && 'idempotencyKey' in raw
      ? String((raw as { idempotencyKey?: unknown }).idempotencyKey ?? '').trim()
      : ''
  const key = header || bodyKey
  return IDEMPOTENCY_RE.test(key) ? key : null
}

/** Istniejące zamówienie dla klucza idempotencji (retry zwraca to samo zamówienie). */
export async function findOrderByIdempotencyKey(key: string | null) {
  if (!key) return null
  return prisma.order.findUnique({
    where: { idempotencyKey: key },
    select: { id: true, orderNumber: true, totalPrice: true },
  })
}

/** Limit zamówień per email: maks. 10 w 24 h (ochrona przed spamem zamówień). */
export async function isEmailOrderLimitExceeded(email: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const count = await prisma.order.count({
    where: { customerEmail: email.trim().toLowerCase(), createdAt: { gte: since } },
  })
  return count >= 10
}

/**
 * Upload musi należeć do tego, kto składa zamówienie: ścieżka jest podpisana
 * HMAC-em przy wydawaniu presigned URL. W produkcji brak/zły token = odrzucenie
 * (nie da się podpiąć cudzej ścieżki uploads/...). W dev bez sekretu dopuszczamy
 * brak tokenu, ale obecny token zawsze weryfikujemy.
 */
export function isUploadOwnershipValid(path: string, token?: string | null): boolean {
  if (token) return verifyUploadToken(path, token)
  return process.env.NODE_ENV !== 'production'
}
