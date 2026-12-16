export const dynamic = 'force-dynamic'

import { logError } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { generatePresignedUploadUrl } from '@/lib/s3'
import { presignedSchema } from '@/lib/validation'
import { getClientIp, rateLimit, rateLimitResponse, isAllowedUpload } from '@/lib/security'
import { signUploadPath } from '@/lib/uploadToken'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`upload:${ip}`, 10, 10 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const body = await request.json().catch(() => null)
    const parsed = presignedSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Brak nazwy pliku lub typu.' }, { status: 400 })
    }
    const { fileName, contentType, size } = parsed.data

    if (!isAllowedUpload(fileName, contentType)) {
      return NextResponse.json(
        { error: 'Niedozwolony typ pliku. Dozwolone: PNG, JPG, PDF, AI, EPS (max 10 MB).' },
        { status: 400 }
      )
    }

    // isPublic od klienta jest ignorowane — logo zawsze trafia do
    // prywatnego prefiksu uploads/ (patrz lib/s3.ts).
    const result = await generatePresignedUploadUrl(fileName, contentType, size)

    // uploadToken wiąże ścieżkę z tym uploaderem — klient odsyła go przy
    // zamówieniu jako logoUploadToken, endpoint zamówienia go weryfikuje.
    // Brak sekretu w produkcji => signUploadPath rzuca => 500 bez wydania
    // presigned URL-a (fail-closed, patrz lib/uploadToken.ts).
    return NextResponse.json({
      ...result,
      uploadToken: signUploadPath(result.cloud_storage_path),
    })
  } catch (error: any) {
    logError('upload:presigned', error)
    return NextResponse.json({ error: 'Nie udało się wygenerować URL.' }, { status: 500 })
  }
}
