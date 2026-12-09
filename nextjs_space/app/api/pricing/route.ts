export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getPricingTiers } from '@/lib/settings'

export async function GET() {
  const tiers = await getPricingTiers()
  return NextResponse.json({ tiers })
}
