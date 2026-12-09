import { prisma } from '@/lib/prisma'
import { DEFAULT_PRICING, DEFAULT_SETTINGS } from '@/lib/constants'

export interface Tier {
  quantity: number
  price: number
  pricePerUnit: number
}

const fallbackTiers = (): Tier[] =>
  DEFAULT_PRICING.map((o) => ({
    quantity: o.quantity,
    price: o.price,
    pricePerUnit: o.price / o.quantity,
  }))

export async function getPricingTiers(): Promise<Tier[]> {
  try {
    const tiers = await prisma.pricingTier.findMany({
      where: { active: true },
      orderBy: { quantity: 'asc' },
    })
    if (!tiers || tiers.length === 0) return fallbackTiers()
    return tiers.map((t) => ({
      quantity: t.quantity,
      price: t.price,
      pricePerUnit: t.price / t.quantity,
    }))
  } catch {
    return fallbackTiers()
  }
}

export async function getPriceForQuantity(
  quantity: number
): Promise<{ price: number; pricePerUnit: number } | null> {
  const tiers = await getPricingTiers()
  const t = tiers.find((x) => x.quantity === quantity)
  if (!t) return null
  return { price: t.price, pricePerUnit: t.pricePerUnit }
}

export async function getSettings(): Promise<Record<string, string>> {
  try {
    const rows = await prisma.setting.findMany()
    const map: Record<string, string> = { ...DEFAULT_SETTINGS }
    for (const r of rows) map[r.key] = r.value
    return map
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}
