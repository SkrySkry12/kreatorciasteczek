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
// UWAGA: nagłówkom X-Forwarded-For / X-Real-IP ufamy TYLKO dlatego, że
// aplikacja stoi za reverse proxy Coolify (Traefik), które je ustawia/nadpisuje.
// Pierwszy element XFF może pochodzić od klienta (podrabialny), dlatego
// preferujemy X-Real-IP ustawiane przez proxy, a z XFF bierzemy OSTATNI
// element (dopisany przez najbliższe proxy), nie pierwszy.
// Jeśli aplikacja kiedykolwiek stanie bez zaufanego proxy, ten mechanizm
// trzeba zastąpić adresem z połączenia TCP.
export function getClientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  const xff = request.headers.get('x-forwarded-for')
  if (xff) {
    const parts = xff.split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length > 0) return parts[parts.length - 1]
  }
  return 'unknown'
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

// Sprawdzenie limitu BEZ naliczania próby (np. przed logowaniem —
// naliczamy dopiero nieudane próby przez rateLimitHit).
export function rateLimitCheck(
  key: string,
  limit: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt <= now) return { ok: true, retryAfterSec: 0 }
  if (entry.count >= limit) {
    return { ok: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) }
  }
  return { ok: true, retryAfterSec: 0 }
}

// Naliczenie jednej próby (np. nieudanego logowania).
export function rateLimitHit(key: string, windowMs: number): void {
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  entry.count += 1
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
// SVG celowo NIE jest dozwolone: to format XML, który może zawierać skrypty
// (ryzyko stored XSS przy podglądzie/pobraniu). Logo wektorowe przyjmujemy
// jako AI/EPS/PDF.
export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_UPLOAD_EXTENSIONS = ['png', 'jpg', 'jpeg', 'pdf', 'ai', 'eps']

// Dozwolone typy MIME per rozszerzenie — rozszerzenie i MIME muszą się zgadzać.
export const ALLOWED_UPLOAD_MIME_BY_EXT: Record<string, string[]> = {
  png: ['image/png'],
  jpg: ['image/jpeg', 'image/jpg'],
  jpeg: ['image/jpeg', 'image/jpg'],
  pdf: ['application/pdf', 'application/octet-stream'],
  ai: [
    'application/pdf',
    'application/illustrator',
    'application/postscript',
    'application/octet-stream',
  ],
  eps: ['application/postscript', 'application/eps', 'application/octet-stream'],
}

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
  const allowedMime = ALLOWED_UPLOAD_MIME_BY_EXT[ext]
  if (!allowedMime) return false
  const ct = (contentType || '').toLowerCase().split(';')[0].trim()
  // Brak MIME = odrzucamy (wcześniej przepuszczaliśmy — niespójne pary
  // rozszerzenie/MIME to klasyczny sposób obejścia walidacji).
  if (!ct) return false
  return allowedMime.includes(ct)
}

// Ścieżka logo w storage musi pochodzić z naszego uploadu: segment
// "uploads/<plik>", bez "..", bez ścieżek publicznych i bez wiodącego "/".
// Dopuszczamy opcjonalny prefiks folderu (AWS_FOLDER_PREFIX) przed "uploads/".
export function isValidLogoCloudPath(path: string): boolean {
  if (!path || path.length > 500) return false
  if (path.startsWith('/') || path.includes('..') || path.includes('\\')) return false
  if (path.includes('public/')) return false
  return /(^|\/)uploads\/[A-Za-z0-9._-]+$/.test(path)
}

// --- Kreator 3D: upload wyłącznie obrazów rastrowych ---
// Logo do kreatora musi być PNG/JPG (potrzebne do tekstury 3D i usuwania tła);
// podgląd generowany w przeglądarce jest zawsze PNG. Brak SVG/PDF/AI/EPS.
export const KREATOR_LOGO_MIME_BY_EXT: Record<string, string[]> = {
  png: ['image/png'],
  jpg: ['image/jpeg', 'image/jpg'],
  jpeg: ['image/jpeg', 'image/jpg'],
}

export function isAllowedKreatorUpload(
  fileName: string,
  contentType: string,
  kind: 'logo' | 'preview'
): boolean {
  const ext = getFileExtension(fileName)
  const ct = (contentType || '').toLowerCase().split(';')[0].trim()
  if (!ct) return false
  if (kind === 'preview') return ext === 'png' && ct === 'image/png'
  const allowed = KREATOR_LOGO_MIME_BY_EXT[ext]
  return Boolean(allowed && allowed.includes(ct))
}
