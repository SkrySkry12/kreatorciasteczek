export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getMolds, getPricingTiers } from '@/lib/settings'

export async function GET() {
  const [tiers, molds] = await Promise.all([getPricingTiers(), getMolds()])
  return NextResponse.json({ tiers, molds: molds.filter((m) => m.enabled) })
}
