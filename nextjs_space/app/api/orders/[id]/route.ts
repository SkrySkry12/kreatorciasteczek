export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'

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

    const order = await prisma.order.update({
      where: { id },
      data: { status },
    })

    return NextResponse.json({ success: true, status: order?.status })
  } catch (error: any) {
    console.error('Status update error:', error)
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
    console.error('Order fetch error:', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
