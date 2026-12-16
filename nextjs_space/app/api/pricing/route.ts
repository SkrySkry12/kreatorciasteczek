export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getMolds, getPricingTiers } from '@/lib/settings'
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/security'

export async function GET(request: Request) {
  const rl = rateLimit(`pricing:${getClientIp(request)}`, 120, 60 * 1000)
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)
  const [tiers, molds] = await Promise.all([getPricingTiers(), getMolds()])
  return NextResponse.json({ tiers, molds: molds.filter((m) => m.enabled) })
}
