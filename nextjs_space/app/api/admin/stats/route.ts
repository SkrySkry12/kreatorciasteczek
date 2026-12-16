export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { logError } from '@/lib/logger'

async function isAdmin() {
  const session = await auth()
  return !!session?.user && (session.user as any)?.role === 'admin'
}

const MONTHS_PL = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })

  try {
    const now = new Date()
    const d30 = new Date(now.getTime() - 30 * 86400000)
    const d180 = new Date(now.getFullYear(), now.getMonth() - 5, 1)

    const [totalOrders, agg, statusGroups, ordersLast30, revenue30Agg, contactCount, recent, monthlyRows, moldGroups] =
      await Promise.all([
        prisma.order.count(),
        prisma.order.aggregate({ _sum: { totalPrice: true, quantity: true } }),
        prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.order.count({ where: { createdAt: { gte: d30 } } }),
        prisma.order.aggregate({ _sum: { totalPrice: true }, where: { createdAt: { gte: d30 } } }),
        prisma.contactMessage.count(),
        prisma.order.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, orderNumber: true, customerName: true, totalPrice: true, status: true, createdAt: true },
        }),
        prisma.order.findMany({
          where: { createdAt: { gte: d180 } },
          select: { createdAt: true, totalPrice: true },
        }),
        prisma.order.groupBy({ by: ['moldShape'], _count: { _all: true }, _sum: { moldSurcharge: true } }),
      ])

    const statusCounts: Record<string, number> = { NEW: 0, IN_PROGRESS: 0, SHIPPED: 0 }
    for (const g of statusGroups) statusCounts[g.status] = (g as any)?._count?._all ?? 0

    // Buckety miesięczne (ostatnie 6 miesięcy)
    const buckets: { label: string; key: string; revenue: number; count: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      buckets.push({ label: MONTHS_PL[d.getMonth()], key: `${d.getFullYear()}-${d.getMonth()}`, revenue: 0, count: 0 })
    }
    const bucketMap = new Map(buckets.map((b) => [b.key, b]))
    for (const row of monthlyRows) {
      const d = new Date(row.createdAt)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      const b = bucketMap.get(key)
      if (b) {
        b.revenue += row.totalPrice ?? 0
        b.count += 1
      }
    }

    const moldCounts: Record<string, { count: number; surcharge: number }> = {}
    for (const g of moldGroups) {
      moldCounts[g.moldShape] = {
        count: (g as any)?._count?._all ?? 0,
        surcharge: (g as any)?._sum?.moldSurcharge ?? 0,
      }
    }

    const totalRevenue = agg?._sum?.totalPrice ?? 0
    const totalQuantity = agg?._sum?.quantity ?? 0
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

    return NextResponse.json({
      totalOrders,
      totalRevenue,
      totalQuantity,
      avgOrderValue,
      ordersLast30,
      revenueLast30: revenue30Agg?._sum?.totalPrice ?? 0,
      statusCounts,
      moldCounts,
      contactCount,
      recent,
      monthly: buckets.map(({ label, revenue, count }) => ({ label, revenue, count })),
    })
  } catch (e: any) {
    logError('api.admin.stats', e)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
