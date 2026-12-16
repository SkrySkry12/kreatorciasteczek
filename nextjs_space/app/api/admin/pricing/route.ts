export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { MIN_QUANTITY } from '@/lib/constants'
import { logError } from '@/lib/logger'
import { recordAudit } from '@/lib/audit'

async function requireAdmin() {
  const session = await auth()
  const isAdmin = !!session?.user && (session.user as any)?.role === 'admin'
  return { isAdmin, actorEmail: isAdmin ? session?.user?.email ?? null : null }
}

export async function GET() {
  if (!(await requireAdmin()).isAdmin) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  const tiers = await prisma.pricingTier.findMany({ orderBy: { quantity: 'asc' } })
  return NextResponse.json({ tiers })
}

export async function PUT(request: NextRequest) {
  const { isAdmin, actorEmail } = await requireAdmin()
  if (!isAdmin) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  try {
    const body = await request.json()
    const incoming = Array.isArray(body?.tiers) ? body.tiers : []
    const clean = incoming
      .map((t: any) => ({
        quantity: Math.round(Number(t?.quantity)),
        price: Number(t?.price),
        active: t?.active !== false,
      }))
      .filter(
        (t: any) =>
          Number.isFinite(t.quantity) &&
          t.quantity >= MIN_QUANTITY &&
          Number.isFinite(t.price) &&
          t.price > 0
      )

    if (clean.length === 0) {
      return NextResponse.json(
        { error: 'Cennik musi mieć co najmniej jeden poprawny wariant (min. 100 szt., cena > 0).' },
        { status: 400 }
      )
    }

    const byQty = new Map<number, any>()
    clean.forEach((t: any) => byQty.set(t.quantity, t))
    const finalTiers = Array.from(byQty.values()).sort((a, b) => a.quantity - b.quantity)
    const keepQ = finalTiers.map((t) => t.quantity)

    await prisma.pricingTier.deleteMany({ where: { quantity: { notIn: keepQ } } })
    for (let i = 0; i < finalTiers.length; i++) {
      const t = finalTiers[i]
      await prisma.pricingTier.upsert({
        where: { quantity: t.quantity },
        update: { price: t.price, active: t.active, sortOrder: i },
        create: { quantity: t.quantity, price: t.price, active: t.active, sortOrder: i },
      })
    }

    const result = await prisma.pricingTier.findMany({ orderBy: { quantity: 'asc' } })

    await recordAudit({
      actorEmail,
      action: 'pricing.update',
      entity: 'PricingTier',
      details: { tiers: finalTiers },
    })

    return NextResponse.json({ tiers: result })
  } catch (e: any) {
    logError('api.admin.pricing.update', e)
    return NextResponse.json({ error: 'Nie udało się zapisać cennika.' }, { status: 500 })
  }
}
