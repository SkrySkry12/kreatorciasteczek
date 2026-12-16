// Klucz idempotencji zamówienia.
//
// Formularz generuje klucz RAZ przy otwarciu (mount) i wysyła go w payloadzie
// zamówienia jako `idempotencyKey` przy każdej próbie wysyłki — retry po
// błędzie sieci / podwójny klik nie utworzy drugiego zamówienia, bo serwer
// rozpozna ten sam klucz (pole w body albo nagłówek Idempotency-Key).
// Kolejne zamówienie = nowy mount formularza = nowy klucz.
//
// Klucz nie jest sekretem, ma być tylko unikalny. Format akceptowany przez
// serwer: [A-Za-z0-9_-]{8,128} (UUID z crypto.randomUUID() się w nim mieści).

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback dla kontekstów bez randomUUID (np. http poza localhost):
  // 16 losowych bajtów jako hex (32 znaki, mieści się w formacie).
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 18)}`
}
