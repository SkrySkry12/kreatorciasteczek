import { NextResponse } from 'next/server'

// --- Escapowanie HTML (dla treści e-maili budowanych z danych użytkownika) ---
const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return ''
  return String(input).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch)
}

// --- Pobranie adresu IP klienta ---
export function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0]?.trim() || 'unknown'
  return request.headers.get('x-real-ip') || 'unknown'
}

// --- Limitowanie zapytań (rate limiting) w pamięci procesu ---
// Uwaga: licznik żyje w pamięci instancji i zeruje się po restarcie.
// Dla pojedynczej instancji (np. Coolify) to wystarczy; przy wielu instancjach
// potrzebny byłby wspólny magazyn (np. Redis).
type Hit = { count: number; resetAt: number }
const buckets = new Map<string, Hit>()

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }
  if (entry.count >= limit) {
    return { ok: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) }
  }
  entry.count += 1
  return { ok: true, retryAfterSec: 0 }
}

// Okresowe czyszczenie wygasłych wpisów, aby mapa nie rosła w nieskończoność.
const cleanup = setInterval(() => {
  const now = Date.now()
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) buckets.delete(k)
  }
}, 10 * 60 * 1000)
cleanup.unref?.()

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    { error: 'Zbyt wiele prób. Spróbuj ponownie za chwilę.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } }
  )
}

// --- Walidacja przesyłanych plików (logo) ---
export const ALLOWED_UPLOAD_EXTENSIONS = ['png', 'jpg', 'jpeg', 'pdf', 'ai', 'svg', 'eps']

export const ALLOWED_UPLOAD_MIME = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/pdf',
  'image/svg+xml',
  'application/postscript', // ai, eps
  'application/illustrator',
]

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.')
  if (idx === -1) return ''
  return fileName.slice(idx + 1).toLowerCase()
}

export function sanitizeFileName(fileName: string): string {
  // Zostaw tylko nazwę pliku (bez ścieżek), potem oczyść znaki.
  const base = fileName.split(/[\\/]/).pop() || 'plik'
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_')
  // Bez wiodących kropek (ukryte pliki) i z ograniczeniem długości.
  const trimmed = cleaned.replace(/^\.+/, '').slice(-120)
  return trimmed || 'plik'
}

export function isAllowedUpload(fileName: string, contentType: string): boolean {
  const ext = getFileExtension(fileName)
  if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) return false
  const ct = (contentType || '').toLowerCase().split(';')[0].trim()
  if (!ct) return true
  if (ALLOWED_UPLOAD_MIME.includes(ct)) return true
  // AI/EPS/PDF bywają wysyłane jako octet-stream — dopuszczamy tylko dla nich.
  if (ct === 'application/octet-stream' && ['ai', 'eps', 'pdf'].includes(ext)) return true
  return false
}
