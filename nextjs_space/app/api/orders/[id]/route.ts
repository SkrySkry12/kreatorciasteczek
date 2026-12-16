export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { recordAudit } from '@/lib/audit'
import { logError } from '@/lib/logger'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user || (session.user as any)?.role !== 'admin') {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }

  const { id } = await params

  try {
    const body = await request.json()
    const { status } = body ?? {}

    if (!status || !['NEW', 'IN_PROGRESS', 'SHIPPED'].includes(status)) {
      return NextResponse.json({ error: 'Nieprawidłowy status' }, { status: 400 })
    }

    const before = await prisma.order.findUnique({ where: { id }, select: { status: true } })
    const order = await prisma.order.update({
      where: { id },
      data: { status },
    })
    await recordAudit({
      actorEmail: session.user.email ?? null,
      action: 'order.status_change',
      entity: 'Order',
      entityId: id,
      details: { from: before?.status ?? null, to: status },
    })

    return NextResponse.json({ success: true, status: order?.status })
  } catch (error: any) {
    logError('order:status-update', error)
    return NextResponse.json({ error: 'Nie udało się zaktualizować statusu.' }, { status: 500 })
  }
}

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
    const order = await prisma.order.findUnique({ where: { id } })
    if (!order) {
      return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
    }
    return NextResponse.json({ order })
  } catch (error: any) {
    logError('order:fetch', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
