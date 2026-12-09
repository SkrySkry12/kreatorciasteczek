export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { generatePresignedUploadUrl } from '@/lib/s3'
import { presignedSchema } from '@/lib/validation'
import { getClientIp, rateLimit, rateLimitResponse, isAllowedUpload } from '@/lib/security'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`upload:${ip}`, 20, 10 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const body = await request.json().catch(() => null)
    const parsed = presignedSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Brak nazwy pliku lub typu.' }, { status: 400 })
    }
    const { fileName, contentType, isPublic } = parsed.data

    if (!isAllowedUpload(fileName, contentType)) {
      return NextResponse.json(
        { error: 'Niedozwolony typ pliku. Dozwolone: PNG, JPG, PDF, AI, SVG, EPS.' },
        { status: 400 }
      )
    }

    const result = await generatePresignedUploadUrl(
      fileName,
      contentType,
      isPublic ?? false
    )

    return NextResponse.json(result)
  } catch (error: any) {
    console.error('Presigned URL error:', error)
    return NextResponse.json({ error: 'Nie udało się wygenerować URL.' }, { status: 500 })
  }
}
