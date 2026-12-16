export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { signupSchema } from '@/lib/validation'
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/security'
import { verifyCaptcha } from '@/lib/captcha'
import { logError } from '@/lib/logger'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`signup:${ip}`, 5, 60 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const body = await request.json().catch(() => null)
    const parsed = signupSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane.' },
        { status: 400 }
      )
    }
    const { password, name, captchaToken } = parsed.data
    const email = parsed.data.email.trim().toLowerCase()

    if (!(await verifyCaptcha(captchaToken, ip))) {
      return NextResponse.json(
        { error: 'Weryfikacja antybotowa nie powiodła się. Spróbuj ponownie.' },
        { status: 400 }
      )
    }

    // Hashujemy przed sprawdzeniem istnienia konta, żeby czas odpowiedzi
    // nie zdradzał, czy konto istnieje (ochrona przed enumeracją adresów).
    const hashedPassword = await bcrypt.hash(password, 12)

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      // Ta sama odpowiedź co przy udanej rejestracji — nie ujawniamy,
      // czy konto z tym adresem istnieje. Formularz spróbuje zalogować
      // podanymi danymi i w razie niepowodzenia przekieruje na /login.
      return NextResponse.json({ success: true })
    }

    try {
      await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          name: name || null,
          role: 'user',
        },
      })
    } catch (err: any) {
      // Wyścig dwóch rejestracji tego samego adresu — też bez enumeracji.
      if (err?.code === 'P2002') {
        return NextResponse.json({ success: true })
      }
      throw err
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    logError('api.signup', error)
    return NextResponse.json({ error: 'Wystąpił błąd serwera.' }, { status: 500 })
  }
}
