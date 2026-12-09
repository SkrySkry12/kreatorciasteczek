export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { getFileUrl } from '@/lib/s3'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user || (session.user as any)?.role !== 'admin') {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }

  const { id } = await params

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      select: { logoCloudPath: true, logoIsPublic: true, logoContentType: true },
    })

    if (!order) {
      return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
    }

    const url = await getFileUrl(
      order.logoCloudPath,
      order.logoContentType || 'application/octet-stream',
      order.logoIsPublic
    )

    return NextResponse.json({ url })
  } catch (error: any) {
    console.error('Logo URL error:', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
