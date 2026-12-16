// Bezpieczne logowanie po stronie serwera.
//
// Zasady (audyt bezpieczeństwa, pkt 13):
// - logujemy tylko nazwę błędu, jego kod (jeśli jest) i komunikat po redakcji,
// - NIGDY nie logujemy pełnych obiektów błędów ani stack trace'ów — mogą
//   zawierać dane osobowe, fragmenty zapytań i sekrety,
// - z komunikatów i kontekstu wycinamy e-maile, tokeny, hasła, klucze API
//   oraz query stringi URL-i (mogą nieść tokeny i dane klientów).
//
// Logger nigdy nie rzuca wyjątku — awaria logowania nie może wywrócić
// obsługi żądania.

const MAX_MESSAGE_LENGTH = 500
const MAX_CONTEXT_KEYS = 20
const MAX_ARRAY_LENGTH = 20
const MAX_DEPTH = 4

// Klucze, których wartości nigdy nie trafiają do logów ani audytu.
const SENSITIVE_KEY =
  /(pass(word)?|passwd|pwd|token|secret|api[_-]?key|auth|cookie|session|credential|private|signature|crc|hash)/i

const REDACTED = '[redacted]'

/**
 * Redaguje wrażliwe fragmenty dowolnego tekstu: e-maile, tokeny, hasła,
 * nagłówki Authorization, poświadczenia w URL-ach i query stringi.
 */
export function redactSensitive(input: string): string {
  let out = input

  // URL-e: zostawiamy protokół + host + ścieżkę, wycinamy poświadczenia
  // (user:hasło@) i cały query string (tokeny, dane klientów).
  out = out.replace(
    /\b([a-z][a-z0-9+.-]*:\/\/)(?:[^/@\s]*@)?([^\s/?#]+)([^\s?#]*)(?:\?[^\s#]*)?/gi,
    (_m, proto: string, host: string, path: string) => `${proto}${host}${path}`
  )

  // Nagłówki / schematy autoryzacji.
  out = out.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`)

  // JWT (trzy segmenty base64url rozdzielone kropkami).
  out = out.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, REDACTED)

  // Znane prefiksy kluczy API / tokenów.
  out = out.replace(
    /\b(sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{8,}|gho_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{8,}|AKIA[0-9A-Z]{12,}|xox[baprs]-[A-Za-z0-9-]{8,})\b/g,
    REDACTED
  )

  // Pary klucz=wartość / klucz: wartość dla wrażliwych kluczy
  // (np. password=..., "token": "...", api_key: ...).
  out = out.replace(
    /("?\b(?:password|passwd|pwd|token|secret|api[_-]?key|auth|cookie|session|credential|signature|crc)\b"?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;}&]+)/gi,
    `$1${REDACTED}`
  )

  // Adresy e-mail (dane osobowe klientów i adminów).
  out = out.replace(/\b[^\s@<>()[\]{}"']+@[^\s@<>()[\]{}"']+\.[^\s@<>()[\]{}"']+\b/g, '[email]')

  if (out.length > MAX_MESSAGE_LENGTH) {
    out = `${out.slice(0, MAX_MESSAGE_LENGTH)}…[truncated]`
  }
  return out
}

/**
 * Głęboka sanityzacja wartości przeznaczonej do logu / audit logu:
 * - klucze wrażliwe (hasła, tokeny, sekrety…) są zastępowane [redacted],
 * - stringi przechodzą redakcję (e-maile, tokeny, URL-e z query),
 * - obiekty inne niż plain object / tablice nie są serializowane w całości
 *   (zwracamy tylko nazwę typu) — chroni to przed wyciekiem np. obiektów
 *   błędów, requestów czy rekordów z bazy,
 * - limity głębokości, długości tablic i liczby kluczy; cykle są bezpieczne.
 */
export function sanitizeForLog(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value ?? null
  if (typeof value === 'string') return redactSensitive(value)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Date) return value.toISOString()
  if (typeof value !== 'object') return `[${typeof value}]`
  if (depth >= MAX_DEPTH) return '[truncated]'
  if (seen.has(value)) return '[circular]'
  seen.add(value)

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_LENGTH).map((item) => sanitizeForLog(item, depth + 1, seen))
  }

  // Tylko plain objecty rozkładamy na pola; reszta (Error, Request, Buffer…)
  // trafia do logu wyłącznie jako nazwa typu.
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) {
    const name = (value as { constructor?: { name?: string } }).constructor?.name
    return `[object ${typeof name === 'string' && name ? name : 'unknown'}]`
  }

  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(value as Record<string, unknown>).slice(0, MAX_CONTEXT_KEYS)) {
    if (val === undefined) continue
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : sanitizeForLog(val, depth + 1, seen)
  }
  return out
}

export type LogContext = Record<string, unknown>

function safeContext(context?: LogContext): Record<string, unknown> {
  if (!context) return {}
  const sanitized = sanitizeForLog(context)
  return sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)
    ? (sanitized as Record<string, unknown>)
    : {}
}

function emit(
  level: 'error' | 'warn' | 'info',
  scope: string,
  fields: Record<string, unknown>
): void {
  try {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      scope: redactSensitive(String(scope)).slice(0, 100),
      ...fields,
    })
    if (level === 'error') console.error(line)
    else if (level === 'warn') console.warn(line)
    else console.info(line)
  } catch {
    // Logowanie nie może wywrócić obsługi żądania.
    try {
      console.error(`[${String(scope).slice(0, 100)}] ${level} (logger fallback)`)
    } catch {
      // Nic więcej nie da się zrobić.
    }
  }
}

/**
 * Loguje błąd wyłącznie jako: nazwa + kod (jeśli jest) + zredagowany komunikat.
 * Bez stack trace'a i bez serializacji obiektu błędu.
 *
 * Uwaga: błędy Prismy w komunikacie zawierają treść wywołania wraz z
 * argumentami (np. danymi klienta), dlatego dla nich logujemy tylko nazwę
 * i kod (np. P2002), bez komunikatu.
 */
export function logError(scope: string, err: unknown, context?: LogContext): void {
  let name = 'UnknownError'
  let code: string | undefined
  let message: string | undefined

  if (err instanceof Error) {
    name = err.name || 'Error'
    const rawCode = (err as { code?: unknown }).code
    if (typeof rawCode === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(rawCode)) {
      code = rawCode
    } else if (typeof rawCode === 'number' && Number.isFinite(rawCode)) {
      code = String(rawCode)
    }
    if (!name.startsWith('Prisma')) {
      message = redactSensitive(err.message || '')
    }
  } else if (typeof err === 'string') {
    name = 'Error'
    message = redactSensitive(err)
  } else if (err !== null && err !== undefined) {
    // Obiekt niebędący Errorem: tylko nazwa typu, nigdy zawartość.
    const ctor = (err as { constructor?: { name?: string } }).constructor?.name
    name = typeof ctor === 'string' && ctor ? ctor : typeof err
  }

  emit('error', scope, {
    error: name,
    ...(code ? { code } : {}),
    ...(message ? { message } : {}),
    ...safeContext(context),
  })
}

export function logWarn(scope: string, message: string, context?: LogContext): void {
  emit('warn', scope, { message: redactSensitive(String(message)), ...safeContext(context) })
}

export function logInfo(scope: string, message: string, context?: LogContext): void {
  emit('info', scope, { message: redactSensitive(String(message)), ...safeContext(context) })
}
