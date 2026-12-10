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

export const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

export const ACCEPTED_FILE_EXTENSIONS = '.png,.jpg,.jpeg,.pdf,.ai,.svg,.eps'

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
  contactEmail: 'kontakt@ciachokreator.pl',
  contactPhone: '+48 123 456 789',
  ownerOrderEmail: 'skryskry12@gmail.com',
  deliveryTime: '5–7 dni roboczych',
  currency: 'zł',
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
