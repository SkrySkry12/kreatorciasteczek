export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { getFileUrl } from '@/lib/s3'
import { recordAudit } from '@/lib/audit'
import { logError } from '@/lib/logger'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user || (session.user as any)?.role !== 'admin') {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }

  const { id } = await params
  // ?file=preview → podpisany URL do podglądu PNG z kreatora 3D (jeśli istnieje).
  const wantPreview = new URL(request.url).searchParams.get('file') === 'preview'

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      select: { logoCloudPath: true, logoContentType: true, previewCloudPath: true },
    })

    if (!order) {
      return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
    }

    if (wantPreview && !order.previewCloudPath) {
      return NextResponse.json({ error: 'Brak podglądu' }, { status: 404 })
    }

    const url = wantPreview && order.previewCloudPath
      ? await getFileUrl(order.previewCloudPath, 'image/png', false)
      : await getFileUrl(
          order.logoCloudPath,
          order.logoContentType || 'application/octet-stream',
          false
        )

    await recordAudit({
      actorEmail: session.user.email ?? null,
      action: wantPreview ? 'order.preview_download' : 'order.logo_download',
      entity: 'Order',
      entityId: id,
    })
    return NextResponse.json({ url })
  } catch (error: any) {
    logError('order:logo-url', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
