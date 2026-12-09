import { z } from 'zod'

export const signupSchema = z.object({
  email: z.string().email('Nieprawidłowy adres email.').max(200),
  password: z.string().min(8, 'Hasło musi mieć minimum 8 znaków.').max(200),
  name: z.string().max(120).optional().nullable(),
})

export const contactSchema = z.object({
  name: z.string().min(1, 'Imię jest wymagane.').max(120),
  email: z.string().email('Nieprawidłowy adres email.').max(200),
  subject: z.string().min(1, 'Temat jest wymagany.').max(200),
  message: z.string().min(1, 'Wiadomość jest wymagana.').max(5000),
})

export const orderSchema = z.object({
  customerName: z.string().min(1, 'Imię i nazwisko są wymagane.').max(120),
  customerEmail: z.string().email('Nieprawidłowy adres email.').max(200),
  customerPhone: z.string().min(1, 'Telefon jest wymagany.').max(40),
  companyName: z.string().max(160).optional().nullable(),
  street: z.string().min(1, 'Adres jest wymagany.').max(200),
  city: z.string().min(1, 'Miasto jest wymagane.').max(120),
  postalCode: z.string().min(1, 'Kod pocztowy jest wymagany.').max(20),
  quantity: z.coerce.number().int().positive('Nieprawidłowa ilość.'),
  logoCloudPath: z.string().min(1).max(500),
  logoFileName: z.string().min(1).max(200),
  logoContentType: z.string().max(200).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
})

export const presignedSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(200),
  isPublic: z.boolean().optional(),
})
