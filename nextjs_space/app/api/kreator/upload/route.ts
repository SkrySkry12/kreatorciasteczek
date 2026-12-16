export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { generatePresignedUploadUrl } from '@/lib/s3'
import { kreatorUploadSchema } from '@/lib/validation'
import {
  getClientIp,
  isAllowedKreatorUpload,
  rateLimit,
  rateLimitResponse,
} from '@/lib/security'

// Presigned URL do uploadu z kreatora 3D.
//  - kind=logo:    PNG/JPG, max 10 MB (logo klienta — oryginał),
//  - kind=preview: PNG wygenerowany w przeglądarce (podgląd piernika).
// Pliki zawsze trafiają do prywatnego prefiksu uploads/ (lib/s3.ts);
// rozmiar jest wiązany z podpisem (ContentLength).
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`kreator-upload:${ip}`, 30, 10 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const body = await request.json().catch(() => null)
    const parsed = kreatorUploadSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane pliku.' },
        { status: 400 }
      )
    }
    const { kind, fileName, contentType, size } = parsed.data

    if (!isAllowedKreatorUpload(fileName, contentType, kind)) {
      return NextResponse.json(
        {
          error:
            kind === 'preview'
              ? 'Podgląd musi być plikiem PNG.'
              : 'Niedozwolony typ pliku. W kreatorze dozwolone są PNG i JPG (max 10 MB).',
        },
        { status: 400 }
      )
    }

    const prefixedName = kind === 'preview' ? `podglad-${fileName}` : fileName
    const result = await generatePresignedUploadUrl(prefixedName, contentType, size)
    return NextResponse.json(result)
  } catch (error: any) {
    console.error('Kreator presigned URL error:', error)
    return NextResponse.json({ error: 'Nie udało się wygenerować URL.' }, { status: 500 })
  }
}
