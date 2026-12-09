export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { getSettings } from '@/lib/settings'
import { DEFAULT_SETTINGS } from '@/lib/constants'

async function isAdmin() {
  const session = await auth()
  return !!session?.user && (session.user as any)?.role === 'admin'
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  const settings = await getSettings()
  return NextResponse.json({ settings })
}

export async function PUT(request: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  try {
    const body = await request.json()
    const incoming = (body?.settings ?? {}) as Record<string, unknown>
    const allowed = Object.keys(DEFAULT_SETTINGS)

    for (const key of allowed) {
      if (!(key in incoming)) continue
      const value = String(incoming[key] ?? '')
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    }

    const settings = await getSettings()
    return NextResponse.json({ settings })
  } catch (e: any) {
    console.error('Settings update error:', e)
    return NextResponse.json({ error: 'Nie udało się zapisać ustawień.' }, { status: 500 })
  }
}
