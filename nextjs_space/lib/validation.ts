import { z } from 'zod'
import { MOLD_SHAPE_IDS } from '@/lib/constants'
import { isValidLogoCloudPath, MAX_UPLOAD_SIZE } from '@/lib/security'
import { IDEMPOTENCY_KEY_PATTERN } from '@/lib/idempotency'

// Token Cloudflare Turnstile (opcjonalny w schemacie — wymagany dopiero,
// gdy serwer ma ustawiony TURNSTILE_SECRET_KEY; patrz lib/captcha.ts).
const captchaToken = z.string().max(2048).optional().nullable()

// Token uploadu z odpowiedzi endpointu presigned (lib/uploadToken.ts).
// W schemacie opcjonalny — wymuszenie weryfikacji (verifyUploadToken dla
// logoCloudPath/previewCloudPath) robią endpointy zamówień.
const uploadToken = z.string().max(512).optional().nullable()

// Klucz idempotencji generowany przez formularz raz na jego otwarcie
// (lib/idempotency.ts). Opcjonalny w schemacie — obsługę deduplikacji
// (pole w body albo nagłówek Idempotency-Key) robią endpointy zamówień.
const idempotencyKey = z
  .string()
  .regex(IDEMPOTENCY_KEY_PATTERN, 'Nieprawidłowy klucz idempotencji.')
  .optional()
  .nullable()

export const signupSchema = z.object({
  email: z.string().email('Nieprawidłowy adres email.').max(200),
  password: z.string().min(8, 'Hasło musi mieć minimum 8 znaków.').max(200),
  name: z.string().max(120).optional().nullable(),
  captchaToken,
})

export const contactSchema = z.object({
  name: z.string().min(1, 'Imię jest wymagane.').max(120),
  email: z.string().email('Nieprawidłowy adres email.').max(200),
  subject: z.string().min(1, 'Temat jest wymagany.').max(200),
  message: z.string().min(1, 'Wiadomość jest wymagana.').max(5000),
  captchaToken,
})

export const orderSchema = z.object({
  customerName: z.string().min(1, 'Imię i nazwisko są wymagane.').max(120),
  customerEmail: z.string().email('Nieprawidłowy adres email.').max(200),
  customerPhone: z.string().min(1, 'Telefon jest wymagany.').max(40),
  companyName: z.string().max(160).optional().nullable(),
  street: z.string().min(1, 'Adres jest wymagany.').max(200),
  city: z.string().min(1, 'Miasto jest wymagane.').max(120),
  postalCode: z.string().min(1, 'Kod pocztowy jest wymagany.').max(20),
  // Ilość musi odpowiadać progowi cennika — sprawdzane po stronie serwera
  // (getPriceForQuantity zwraca null dla ilości spoza cennika).
  quantity: z.coerce.number().int().positive('Nieprawidłowa ilość.'),
  // Kształt foremki; dopłatę liczy serwer z ustawień, klient jej nie podaje.
  moldShape: z.enum(MOLD_SHAPE_IDS).optional().default('kolo'),
  logoCloudPath: z
    .string()
    .min(1)
    .max(500)
    .refine(isValidLogoCloudPath, 'Nieprawidłowy plik logo. Prześlij logo ponownie.'),
  logoFileName: z.string().min(1).max(200),
  logoContentType: z.string().max(200).optional().nullable(),
  logoUploadToken: uploadToken,
  notes: z.string().max(2000).optional().nullable(),
  captchaToken,
  idempotencyKey,
})

export const presignedSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(200),
  // Rozmiar pliku w bajtach — serwer wiąże go z presigned URL (ContentLength),
  // więc nie da się wgrać większego pliku, niż zadeklarowano.
  size: z
    .number()
    .int()
    .positive('Nieprawidłowy rozmiar pliku.')
    .max(MAX_UPLOAD_SIZE, 'Plik jest za duży. Maksymalny rozmiar to 10 MB.'),
  // isPublic celowo NIE jest przyjmowane od klienta — uploady logo są
  // zawsze prywatne (wymusza serwer). Pole zostawione jako ignorowane,
  // żeby starszy klient nie wywalał walidacji.
  isPublic: z.boolean().optional(),
})

// --- Kreator 3D ---

// Upload z kreatora: tylko obrazy rastrowe PNG/JPG (logo) oraz PNG (podgląd
// wygenerowany w przeglądarce). Rozszerzenie i MIME muszą się zgadzać —
// sprawdzane dodatkowo w isAllowedKreatorUpload (lib/security.ts).
export const kreatorUploadSchema = z.object({
  kind: z.enum(['logo', 'preview']).default('logo'),
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(200),
  size: z
    .number()
    .int()
    .positive('Nieprawidłowy rozmiar pliku.')
    .max(MAX_UPLOAD_SIZE, 'Plik jest za duży. Maksymalny rozmiar to 10 MB.'),
})

export const STICKER_COLOR_IDS_SCHEMA = z.enum(['white', 'black', 'cream'])

// Zamówienie z kreatora 3D. Cena, dopłata i kształt są weryfikowane/liczone
// po stronie serwera — klient przesyła tylko wybory (ilość, kształt, kolor).
export const kreatorOrderSchema = z.object({
  customerName: z.string().trim().min(1, 'Imię i nazwisko są wymagane.').max(120),
  customerEmail: z.string().trim().email('Nieprawidłowy adres email.').max(200),
  customerPhone: z.string().trim().min(1, 'Telefon jest wymagany.').max(40),
  companyName: z.string().trim().max(160).optional().nullable(),
  street: z.string().trim().min(1, 'Adres jest wymagany.').max(200),
  city: z.string().trim().min(1, 'Miasto jest wymagane.').max(120),
  postalCode: z.string().trim().min(1, 'Kod pocztowy jest wymagany.').max(20),
  quantity: z.coerce.number().int().positive('Nieprawidłowa ilość.'),
  shape: z.enum(MOLD_SHAPE_IDS, { message: 'Nieprawidłowy kształt piernika.' }),
  stickerColor: STICKER_COLOR_IDS_SCHEMA.default('white'),
  logoCloudPath: z
    .string()
    .min(1, 'Prześlij logo.')
    .max(500)
    .refine(isValidLogoCloudPath, 'Nieprawidłowy plik logo. Prześlij logo ponownie.'),
  logoFileName: z.string().min(1).max(200),
  logoContentType: z.string().max(200).optional().nullable(),
  previewCloudPath: z
    .string()
    .max(500)
    .refine((v) => v === '' || isValidLogoCloudPath(v), 'Nieprawidłowy plik podglądu.')
    .optional()
    .nullable(),
  logoUploadToken: uploadToken,
  previewUploadToken: uploadToken,
  // Ustawienia logo na naklejce — tylko informacyjnie dla produkcji (w uwagach).
  logoScale: z.number().min(0.5).max(1.1).optional(),
  backgroundRemoved: z.boolean().optional(),
  notes: z.string().max(2000).optional().nullable(),
  captchaToken,
  idempotencyKey,
})

export type KreatorOrderInput = z.infer<typeof kreatorOrderSchema>
