export const BRAND_NAME = 'CiachoKreator'
export const BRAND_TAGLINE = 'Jadalny nadruk na każdą okazję'
export const BRAND_SLOGAN = 'Twój nadruk na słodko — na wesela, urodziny i eventy.'

// Domyślny cennik (fallback). Edytowalny w panelu admina → zapisywany w bazie.
export const DEFAULT_PRICING = [
  { quantity: 100, price: 149 },
  { quantity: 150, price: 199 },
  { quantity: 200, price: 249 },
  { quantity: 250, price: 299 },
  { quantity: 300, price: 349 },
] as const

// Zgodny z poprzednim kształtem (z pricePerUnit) — używany jako fallback.
export const QUANTITY_OPTIONS = DEFAULT_PRICING.map((o) => ({
  quantity: o.quantity,
  price: o.price,
  pricePerUnit: o.price / o.quantity,
}))

export const MIN_QUANTITY = 100

export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB (zgodnie z limitem serwera w lib/security.ts)

// SVG celowo niedozwolone (ryzyko skryptów w pliku XML) — logo wektorowe: AI/EPS/PDF.
export const ACCEPTED_FILE_EXTENSIONS = '.png,.jpg,.jpeg,.pdf,.ai,.eps'

// --- Foremki tematyczne ---
// Kształt piernika wybierany w konfiguratorze. Dopłata liczona po stronie
// serwera z ustawień (klucz "molds" w tabeli Setting, edytowalny w panelu
// admina); poniżej wartości domyślne (fallback).
export interface MoldShape {
  id: string
  label: string
  enabled: boolean
  surcharge: number // dopłata do zamówienia w zł (0 = w cenie)
}

export const MOLD_SHAPE_IDS = [
  'kolo',
  'kwadrat',
  'prostokat',
  'owal',
  'serce',
  'gwiazda',
  'szesciokat',
  'choinka',
  'klucz-francuski',
  'kolo-zebate',
  'domek',
  'nozyczki',
] as const

export type MoldShapeId = (typeof MOLD_SHAPE_IDS)[number]

// Koło = standard (0 zł). Pozostałe kształty są tematyczne (domyślnie +30 zł).
export const THEMATIC_MOLD_SURCHARGE = 30

export const DEFAULT_MOLDS: MoldShape[] = [
  { id: 'kolo', label: 'Koło (standard)', enabled: true, surcharge: 0 },
  { id: 'kwadrat', label: 'Kwadrat', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'prostokat', label: 'Prostokąt', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'owal', label: 'Owal', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'serce', label: 'Serce', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'gwiazda', label: 'Gwiazda', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'szesciokat', label: 'Sześciokąt', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'choinka', label: 'Choinka', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'klucz-francuski', label: 'Klucz francuski (mechanik)', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'kolo-zebate', label: 'Koło zębate', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'domek', label: 'Domek', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
  { id: 'nozyczki', label: 'Nożyczki', enabled: true, surcharge: THEMATIC_MOLD_SURCHARGE },
]

export function moldLabel(id: string | null | undefined): string {
  return DEFAULT_MOLDS.find((m) => m.id === id)?.label ?? 'Koło (standard)'
}

export const ORDER_STATUSES: Record<string, string> = {
  NEW: 'Nowe',
  IN_PROGRESS: 'W realizacji',
  SHIPPED: 'Wysłane',
}

export const IMAGES = {
  hero: 'https://cdn.abacus.ai/images/c7052d26-7a69-4337-a352-c99533f98c37.png',
  product: 'https://cdn.abacus.ai/images/c1f68d34-0346-42e0-8bc0-6063c231770c.png',
  packaging: 'https://cdn.abacus.ai/images/5eccc526-b308-4d80-861a-90c0be5b46b5.png',
  gallery1: 'https://cdn.abacus.ai/images/a704a31c-1357-4076-8213-42b9e857688a.png',
  gallery2: 'https://cdn.abacus.ai/images/1f5447e6-92d4-49df-9713-cbade69ec900.png',
  wedding: 'https://cdn.abacus.ai/images/75aeabf6-6d67-472e-b15d-8a8d0df2cd09.png',
  birthday: 'https://cdn.abacus.ai/images/22bb2090-d27e-4a0a-8ae6-cb94e86bf697.png',
  corporate: 'https://cdn.abacus.ai/images/fc94771f-5e42-4789-bf4a-f1af436e9104.png',
}

// Domyślne ustawienia (fallback). Edytowalne w panelu admina.
export const DEFAULT_SETTINGS: Record<string, string> = {
  legalName: '[Nazwa firmy — uzupełnij w panelu]',
  legalForm: '[Forma prawna — uzupełnij w panelu]',
  nip: '[NIP — uzupełnij]',
  regon: '',
  legalAddress: '[Adres siedziby — uzupełnij]',
  contactEmail: 'support@ciachokreator.pl',
  contactPhone: '+48 123 456 789',
  ownerOrderEmail: 'skryskry12@gmail.com',
  deliveryTime: '5–7 dni roboczych',
  currency: 'zł',
  // Foremki tematyczne jako JSON (edytowane w panelu admina → zakładka Foremki).
  molds: JSON.stringify(DEFAULT_MOLDS),
}

// Pomocnicze funkcje ceny (synchroniczne, z domyślnych wartości) — fallback.
export function getPrice(quantity: number): number {
  const option = QUANTITY_OPTIONS.find((o) => o.quantity === quantity)
  return option?.price ?? 149
}

export function getPricePerUnit(quantity: number): number {
  const option = QUANTITY_OPTIONS.find((o) => o.quantity === quantity)
  return option?.pricePerUnit ?? 1.49
}
