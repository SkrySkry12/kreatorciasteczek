// Wycena po stronie klienta (podgląd na żywo w kreatorze).
//
// UWAGA: to tylko lustrzane odbicie logiki serwera. Ostateczna cena
// zamówienia jest ZAWSZE liczona na serwerze (app/api/kreator/order/route.ts)
// na podstawie cennika i ustawień foremek z bazy — wartości przesłane
// przez przeglądarkę nie mają wpływu na kwotę.

import { DEFAULT_MOLDS, DEFAULT_PRICING, type MoldShape } from '@/lib/constants'

export interface PriceTier {
  quantity: number
  price: number // cena netto za cały próg (zł)
  pricePerUnit: number
}

export interface PricingData {
  tiers: PriceTier[]
  molds: MoldShape[]
}

export interface Estimate {
  quantity: number
  basePrice: number
  pricePerUnit: number
  surcharge: number
  total: number
  isThematic: boolean
}

export const FALLBACK_PRICING: PricingData = {
  tiers: DEFAULT_PRICING.map((t) => ({
    quantity: t.quantity,
    price: t.price,
    pricePerUnit: t.price / t.quantity,
  })),
  molds: DEFAULT_MOLDS.filter((m) => m.enabled),
}

export function findTier(tiers: PriceTier[], quantity: number): PriceTier | undefined {
  return tiers.find((t) => t.quantity === quantity)
}

export function calculateEstimate(
  pricing: PricingData,
  quantity: number,
  shapeId: string
): Estimate {
  const tier = findTier(pricing.tiers, quantity) ?? pricing.tiers[0]
  const mold = pricing.molds.find((m) => m.id === shapeId)
  const surcharge = mold?.surcharge ?? 0
  const basePrice = tier?.price ?? 0
  return {
    quantity: tier?.quantity ?? quantity,
    basePrice,
    pricePerUnit: tier?.pricePerUnit ?? 0,
    surcharge,
    total: basePrice + surcharge,
    isThematic: surcharge > 0,
  }
}

export function formatPln(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(2)} zł`
}

/** Pobiera cennik i foremki z serwera; w razie błędu zwraca wartości domyślne. */
export async function fetchPricing(signal?: AbortSignal): Promise<PricingData> {
  try {
    const res = await fetch('/api/pricing', { signal })
    if (!res.ok) return FALLBACK_PRICING
    const data = (await res.json()) as Partial<PricingData>
    const tiers = Array.isArray(data.tiers) && data.tiers.length > 0 ? data.tiers : FALLBACK_PRICING.tiers
    const molds = Array.isArray(data.molds) && data.molds.length > 0 ? data.molds : FALLBACK_PRICING.molds
    return { tiers, molds }
  } catch {
    return FALLBACK_PRICING
  }
}
