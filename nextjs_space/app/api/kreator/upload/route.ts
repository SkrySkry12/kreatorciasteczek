export const dynamic = 'force-dynamic'

import { logError } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { generatePresignedUploadUrl } from '@/lib/s3'
import { kreatorUploadSchema } from '@/lib/validation'
import {
  getClientIp,
  isAllowedKreatorUpload,
  rateLimit,
  rateLimitResponse,
} from '@/lib/security'
import { signUploadPath } from '@/lib/uploadToken'

// Presigned URL do uploadu z kreatora 3D.
//  - kind=logo:    PNG/JPG, max 10 MB (logo klienta — oryginał),
//  - kind=preview: PNG wygenerowany w przeglądarce (podgląd piernika).
// Pliki zawsze trafiają do prywatnego prefiksu uploads/ (lib/s3.ts);
// rozmiar jest wiązany z podpisem (ContentLength).
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`kreator-upload:${ip}`, 15, 10 * 60 * 1000)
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
    // uploadToken wiąże ścieżkę z tym uploaderem — klient odsyła go przy
    // zamówieniu jako logoUploadToken (kind=logo) albo previewUploadToken
    // (kind=preview); endpoint zamówienia go weryfikuje. Brak sekretu
    // w produkcji => signUploadPath rzuca => 500 bez presigned URL-a.
    return NextResponse.json({
      ...result,
      uploadToken: signUploadPath(result.cloud_storage_path),
    })
  } catch (error: any) {
    logError('kreator-upload:presigned', error)
    return NextResponse.json({ error: 'Nie udało się wygenerować URL.' }, { status: 500 })
  }
}
