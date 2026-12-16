import { prisma } from '@/lib/prisma'
import {
  DEFAULT_MOLDS,
  DEFAULT_PRICING,
  DEFAULT_SETTINGS,
  MOLD_SHAPE_IDS,
  type MoldShape,
} from '@/lib/constants'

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

// Foremki tematyczne z ustawień (klucz "molds", JSON). Zawsze zwraca pełną
// listę znanych kształtów — brakujące/niepoprawne wpisy uzupełnia domyślnymi,
// dopłatę przycina do 0–1000 zł. Kształt "kolo" jest zawsze włączony i bez dopłaty.
export function parseMolds(raw: string | null | undefined): MoldShape[] {
  let parsed: unknown = null
  try {
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    parsed = null
  }
  const byId = new Map<string, any>()
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        byId.set(item.id, item)
      }
    }
  }
  return DEFAULT_MOLDS.map((def) => {
    const saved = byId.get(def.id)
    if (!saved) return { ...def }
    const surcharge = Number(saved.surcharge)
    return {
      id: def.id,
      label: def.label,
      enabled: def.id === 'kolo' ? true : saved.enabled !== false,
      surcharge:
        def.id === 'kolo'
          ? 0
          : Number.isFinite(surcharge)
            ? Math.min(1000, Math.max(0, Math.round(surcharge)))
            : def.surcharge,
    }
  })
}

export async function getMolds(): Promise<MoldShape[]> {
  const settings = await getSettings()
  return parseMolds(settings.molds)
}

// Zwraca foremkę, jeśli istnieje i jest włączona; inaczej null.
export async function getEnabledMold(
  id: string | null | undefined
): Promise<MoldShape | null> {
  const moldId = id && (MOLD_SHAPE_IDS as readonly string[]).includes(id) ? id : 'kolo'
  const molds = await getMolds()
  return molds.find((m) => m.id === moldId && m.enabled) ?? null
}
