import crypto from 'crypto'

/**
 * Integracja z Przelewy24 (REST API v1).
 *
 * Konfiguracja — wystarczy ustawić te zmienne środowiskowe (panel hostingu):
 *   P24_MERCHANT_ID  — ID sprzedawcy (z panelu Przelewy24)
 *   P24_POS_ID       — ID sklepu/POS (zwykle takie samo jak Merchant ID)
 *   P24_CRC          — klucz CRC (Moje dane > Klucze / Konfiguracja)
 *   P24_API_KEY      — klucz do API REST (Konfiguracja > Dostęp do API)
 *   P24_SANDBOX      — "true" dla trybu testowego (domyślnie true, dopóki nie ustawisz na "false")
 *
 * Dopóki klucze nie są ustawione, sklep działa bez płatności online
 * (zamówienie zapisuje się, płatność ustalana indywidualnie).
 */

export interface P24Config {
  merchantId: number
  posId: number
  crc: string
  apiKey: string
  sandbox: boolean
  baseUrl: string
}

/** Zwraca pustą wartość dla undefined/""/"null" (Coolify zapisuje puste pola jako literał "null"). */
function clean(v: string | undefined): string {
  const t = (v || '').trim()
  return t.toLowerCase() === 'null' ? '' : t
}

export function getP24Config(): P24Config | null {
  const merchantId = parseInt(clean(process.env.P24_MERCHANT_ID), 10)
  const posId = parseInt(clean(process.env.P24_POS_ID) || clean(process.env.P24_MERCHANT_ID), 10)
  const crc = clean(process.env.P24_CRC)
  const apiKey = clean(process.env.P24_API_KEY)
  if (!merchantId || !posId || !crc || !apiKey) return null
  // Domyślnie sandbox — produkcja dopiero po jawnym ustawieniu P24_SANDBOX=false
  const sandbox = (process.env.P24_SANDBOX || 'true').toLowerCase() !== 'false'
  const baseUrl = sandbox
    ? 'https://sandbox.przelewy24.pl'
    : 'https://secure.przelewy24.pl'
  return { merchantId, posId, crc, apiKey, sandbox, baseUrl }
}

export function isP24Configured(): boolean {
  return getP24Config() !== null
}

function sha384(input: string): string {
  return crypto.createHash('sha384').update(input, 'utf8').digest('hex')
}

function authHeader(cfg: P24Config): string {
  const token = Buffer.from(`${cfg.posId}:${cfg.apiKey}`).toString('base64')
  return `Basic ${token}`
}

/** Podpis rejestracji transakcji (SHA-384 z JSON w ściśle określonej kolejności pól). */
function registerSign(cfg: P24Config, sessionId: string, amount: number): string {
  const payload = JSON.stringify({
    sessionId,
    merchantId: cfg.merchantId,
    amount,
    currency: 'PLN',
    crc: cfg.crc,
  })
  return sha384(payload)
}

/** Podpis weryfikacji transakcji. */
function verifySign(cfg: P24Config, sessionId: string, orderId: number, amount: number): string {
  const payload = JSON.stringify({
    sessionId,
    orderId,
    amount,
    currency: 'PLN',
    crc: cfg.crc,
  })
  return sha384(payload)
}

export interface RegisterParams {
  sessionId: string
  amount: number // w groszach
  description: string
  email: string
  urlReturn: string
  urlStatus: string
  client?: string
}

/** Rejestruje transakcję i zwraca URL do przekierowania klienta na bramkę. */
export async function registerTransaction(
  params: RegisterParams
): Promise<{ ok: true; redirectUrl: string; token: string } | { ok: false; error: string }> {
  const cfg = getP24Config()
  if (!cfg) return { ok: false, error: 'Przelewy24 nie jest skonfigurowane.' }

  const body = {
    merchantId: cfg.merchantId,
    posId: cfg.posId,
    sessionId: params.sessionId,
    amount: params.amount,
    currency: 'PLN',
    description: params.description,
    email: params.email,
    client: params.client || undefined,
    country: 'PL',
    language: 'pl',
    urlReturn: params.urlReturn,
    urlStatus: params.urlStatus,
    sign: registerSign(cfg, params.sessionId, params.amount),
    encoding: 'UTF-8',
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/api/v1/transaction/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader(cfg),
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data?.data?.token) {
      const msg = data?.error || data?.message || `Błąd rejestracji (HTTP ${res.status})`
      return { ok: false, error: typeof msg === 'string' ? msg : JSON.stringify(msg) }
    }
    const token = data.data.token as string
    return { ok: true, token, redirectUrl: `${cfg.baseUrl}/trnRequest/${token}` }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Błąd połączenia z Przelewy24.' }
  }
}

/** Weryfikuje płatność po otrzymaniu powiadomienia (urlStatus). Zwraca true gdy opłacona. */
export async function verifyTransaction(args: {
  sessionId: string
  orderId: number
  amount: number // w groszach
}): Promise<boolean> {
  const cfg = getP24Config()
  if (!cfg) return false
  const body = {
    merchantId: cfg.merchantId,
    posId: cfg.posId,
    sessionId: args.sessionId,
    amount: args.amount,
    currency: 'PLN',
    orderId: args.orderId,
    sign: verifySign(cfg, args.sessionId, args.orderId, args.amount),
  }
  try {
    const res = await fetch(`${cfg.baseUrl}/api/v1/transaction/verify`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader(cfg),
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    return res.ok && data?.data?.status === 'success'
  } catch {
    return false
  }
}
