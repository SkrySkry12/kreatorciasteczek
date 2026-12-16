export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { getSettings, parseMolds } from '@/lib/settings'
import { DEFAULT_SETTINGS } from '@/lib/constants'
import { logError } from '@/lib/logger'
import { recordAudit } from '@/lib/audit'

async function requireAdmin() {
  const session = await auth()
  const isAdmin = !!session?.user && (session.user as any)?.role === 'admin'
  return { isAdmin, actorEmail: isAdmin ? session?.user?.email ?? null : null }
}

export async function GET() {
  if (!(await requireAdmin()).isAdmin) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  const settings = await getSettings()
  return NextResponse.json({ settings })
}

export async function PUT(request: NextRequest) {
  const { isAdmin, actorEmail } = await requireAdmin()
  if (!isAdmin) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  try {
    const body = await request.json()
    const incoming = (body?.settings ?? {}) as Record<string, unknown>
    const allowed = Object.keys(DEFAULT_SETTINGS)
    const changedKeys: string[] = []

    for (const key of allowed) {
      if (!(key in incoming)) continue
      let value = String(incoming[key] ?? '')
      // Foremki: zapisujemy tylko znormalizowaną listę znanych kształtów
      // (parseMolds odrzuca obce id i przycina dopłaty do 0–1000 zł).
      if (key === 'molds') value = JSON.stringify(parseMolds(value))
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
      changedKeys.push(key)
    }

    // Audyt: tylko nazwy zmienionych kluczy, bez wartości (mogą zawierać
    // dane firmy i adresy e-mail).
    if (changedKeys.length > 0) {
      await recordAudit({
        actorEmail,
        action: 'settings.update',
        entity: 'Setting',
        details: { changedKeys },
      })
    }

    const settings = await getSettings()
    return NextResponse.json({ settings })
  } catch (e: any) {
    logError('api.admin.settings.update', e)
    return NextResponse.json({ error: 'Nie udało się zapisać ustawień.' }, { status: 500 })
  }
}
