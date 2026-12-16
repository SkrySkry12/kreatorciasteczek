// Weryfikacja Cloudflare Turnstile po stronie serwera.
//
// Konfiguracja (zmienne środowiskowe, np. w Coolify):
//   TURNSTILE_SECRET_KEY        — klucz sekretny (tylko serwer)
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY — klucz publiczny widgetu (przeglądarka)
//
// Gdy TURNSTILE_SECRET_KEY nie jest ustawiony:
//   - produkcja (NODE_ENV=production): FAIL-CLOSED — weryfikacja zwraca
//     false, więc formularze są odrzucane do czasu ustawienia klucza,
//   - dev: weryfikacja jest pomijana, ale logujemy ostrzeżenie.

let warnedMissingSecret = false

export function isCaptchaConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY)
}

export async function verifyCaptcha(
  token: string | null | undefined,
  remoteIp?: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      console.error(
        '[captcha] TURNSTILE_SECRET_KEY nie jest ustawiony w produkcji — weryfikacja Turnstile odrzuca zgłoszenie (fail-closed). Ustaw klucze Turnstile w zmiennych środowiskowych.'
      )
      return false
    }
    if (!warnedMissingSecret) {
      warnedMissingSecret = true
      console.warn(
        '[captcha] TURNSTILE_SECRET_KEY nie jest ustawiony — weryfikacja Turnstile jest WYŁĄCZONA. Ustaw klucze Turnstile w zmiennych środowiskowych przed publikacją.'
      )
    }
    return true
  }

  if (!token) return false

  try {
    const body = new URLSearchParams({ secret, response: token })
    if (remoteIp && remoteIp !== 'unknown') body.set('remoteip', remoteIp)

    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      }
    )
    if (!res.ok) {
      console.error('[captcha] Turnstile siteverify HTTP', res.status)
      return false
    }
    const data = (await res.json().catch(() => null)) as
      | { success?: boolean }
      | null
    return data?.success === true
  } catch (err) {
    console.error('[captcha] Turnstile verification error:', err)
    return false
  }
}
