import { z } from 'zod'
import { MOLD_SHAPE_IDS } from '@/lib/constants'
import { isValidLogoCloudPath, MAX_UPLOAD_SIZE } from '@/lib/security'

// Token Cloudflare Turnstile (opcjonalny w schemacie — wymagany dopiero,
// gdy serwer ma ustawiony TURNSTILE_SECRET_KEY; patrz lib/captcha.ts).
const captchaToken = z.string().max(2048).optional().nullable()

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
  notes: z.string().max(2000).optional().nullable(),
  captchaToken,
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
