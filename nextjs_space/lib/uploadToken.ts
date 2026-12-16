import { createHmac, timingSafeEqual } from 'node:crypto'

// Token powiązujący zamówienie z uploaderem pliku.
//
// Endpoint uploadu (presigned) zwraca klientowi `uploadToken` dla wygenerowanej
// ścieżki w storage. Klient odsyła go przy składaniu zamówienia
// (`logoUploadToken` / `previewUploadToken`), a endpoint zamówienia weryfikuje
// go przez verifyUploadToken(ścieżka, token). Dzięki temu nie da się podpiąć
// pod zamówienie cudzej / zgadniętej ścieżki `uploads/...` — trzeba było
// faktycznie dostać presigned URL dla dokładnie tej ścieżki.
//
// Format: base64url(payload).base64url(hmac)
//   payload = JSON { v: 1, exp: <unix seconds> }  (ważność 2 h)
//   hmac    = HMAC-SHA256(sekret, "upload-token:v1:<path>:<payloadSegment>")
// Ścieżka nie jest wpisana w payload, tylko związana podpisem — token jest
// krótki i nie ujawnia ścieżki, a zmiana ścieżki unieważnia podpis.
//
// Fail-closed w produkcji: brak AUTH_SECRET/NEXTAUTH_SECRET =>
// signUploadPath rzuca (endpoint uploadu zwróci 500 i nie wyda presigned
// URL-a), a verifyUploadToken zwraca false. Żadnego fallbackowego sekretu.
// Poza produkcją signUploadPath zwraca pusty token (dev bez sekretu działa,
// a endpointy zamówień dopuszczają brak tokenu tylko poza produkcją —
// patrz isUploadOwnershipValid w lib/orderGuard.ts).
//
// UWAGA: token jest dowodem posiadania (bearer), nie jest jednorazowy —
// w oknie 2 h można go użyć ponownie dla tej samej ścieżki (np. retry
// zamówienia). Nie logować tokenów.
//
// Moduł serwerowy (node:crypto + sekret) — nie importować w komponentach
// klienckich.

export const UPLOAD_TOKEN_TTL_SEC = 2 * 60 * 60 // 2 h

const TOKEN_VERSION = 1
const MAX_TOKEN_LENGTH = 512
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/
// Dopuszczalny zapas na rozjazd zegarów przy górnej granicy exp.
const CLOCK_SKEW_SEC = 5 * 60

function getSecret(): string | null {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  return secret && secret.trim() ? secret : null
}

function hmac(secret: string, path: string, payloadSegment: string): Buffer {
  return createHmac('sha256', secret)
    .update(`upload-token:v${TOKEN_VERSION}:${path}:${payloadSegment}`, 'utf8')
    .digest()
}

/**
 * Wystawia token dla ścieżki uploadu (ważny UPLOAD_TOKEN_TTL_SEC).
 * Brak sekretu w produkcji => rzuca (fail-closed); poza produkcją zwraca
 * pusty string. Pusta ścieżka => rzuca zawsze.
 */
export function signUploadPath(path: string): string {
  const secret = getSecret()
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Brak AUTH_SECRET/NEXTAUTH_SECRET — nie można wystawić tokenu uploadu.')
    }
    return ''
  }
  if (!path) {
    throw new Error('Pusta ścieżka uploadu — nie można wystawić tokenu.')
  }
  const exp = Math.floor(Date.now() / 1000) + UPLOAD_TOKEN_TTL_SEC
  const payloadSegment = Buffer.from(
    JSON.stringify({ v: TOKEN_VERSION, exp }),
    'utf8'
  ).toString('base64url')
  const signatureSegment = hmac(secret, path, payloadSegment).toString('base64url')
  return `${payloadSegment}.${signatureSegment}`
}

/**
 * Weryfikuje token dla dokładnie tej ścieżki. Zwraca false dla: braku
 * sekretu, braku/uszkodzonego tokenu, złego podpisu (w tym tokenu wystawionego
 * dla innej ścieżki) oraz tokenu wygasłego. Nigdy nie rzuca.
 */
export function verifyUploadToken(
  path: string,
  token: string | null | undefined
): boolean {
  try {
    const secret = getSecret()
    if (!secret || !path || !token || token.length > MAX_TOKEN_LENGTH) return false

    const parts = token.split('.')
    if (parts.length !== 2) return false
    const [payloadSegment, signatureSegment] = parts
    if (!BASE64URL_RE.test(payloadSegment) || !BASE64URL_RE.test(signatureSegment)) {
      return false
    }

    // Podpis najpierw — payloadowi ufamy dopiero po jego weryfikacji.
    const expected = hmac(secret, path, payloadSegment)
    const provided = Buffer.from(signatureSegment, 'base64url')
    if (provided.length !== expected.length) return false
    if (!timingSafeEqual(provided, expected)) return false

    const payload = JSON.parse(
      Buffer.from(payloadSegment, 'base64url').toString('utf8')
    ) as { v?: unknown; exp?: unknown }
    if (payload.v !== TOKEN_VERSION) return false
    if (typeof payload.exp !== 'number' || !Number.isInteger(payload.exp)) return false

    const now = Math.floor(Date.now() / 1000)
    if (payload.exp <= now) return false
    // Token z exp daleko w przyszłości nie mógł wyjść z signUploadPath.
    if (payload.exp > now + UPLOAD_TOKEN_TTL_SEC + CLOCK_SKEW_SEC) return false

    return true
  } catch {
    return false
  }
}
