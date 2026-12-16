export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyTransaction } from '@/lib/przelewy24'
import { logError } from '@/lib/logger'

/**
 * Webhook Przelewy24 (urlStatus). P24 wywołuje ten adres po płatności.
 * Weryfikujemy transakcję w API P24 (autorytatywne źródło) i oznaczamy
 * zamówienie jako opłacone. Zawsze zwracamy 200, aby P24 nie ponawiało w nieskończoność.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body) return NextResponse.json({ ok: true })

    const sessionId: string | undefined = body.sessionId
    const orderId: number | undefined = body.orderId
    const amount: number | undefined = body.amount
    if (!sessionId || !orderId || typeof amount !== 'number') {
      return NextResponse.json({ ok: true })
    }

    const order = await prisma.order.findUnique({ where: { orderNumber: sessionId } })
    if (!order) return NextResponse.json({ ok: true })

    // Sprawdzamy, czy kwota się zgadza (ochrona przed manipulacją).
    const expected = Math.round(Number(order.totalPrice) * 100)
    if (amount !== expected) {
      logError('api.payments.p24.webhook', new Error('amount mismatch'), { amount, expected })
      return NextResponse.json({ ok: true })
    }

    const paid = await verifyTransaction({ sessionId, orderId, amount })
    if (paid) {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'PAID',
          paymentMethod: 'przelewy24',
          p24OrderId: orderId,
          status: order.status === 'NEW' ? 'PAID' : order.status,
        },
      })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    logError('api.payments.p24.webhook', e)
    return NextResponse.json({ ok: true })
  }
}
