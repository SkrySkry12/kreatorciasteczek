export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendNotificationEmail } from '@/lib/email'
import { contactSchema } from '@/lib/validation'
import { escapeHtml, getClientIp, rateLimit, rateLimitResponse } from '@/lib/security'
import { verifyCaptcha } from '@/lib/captcha'
import { logError } from '@/lib/logger'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`contact:${ip}`, 5, 10 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const body = await request.json().catch(() => null)
    const parsed = contactSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane.' },
        { status: 400 }
      )
    }
    const { name, email, subject, message, captchaToken } = parsed.data

    if (!(await verifyCaptcha(captchaToken, ip))) {
      return NextResponse.json(
        { error: 'Weryfikacja antybotowa nie powiodła się. Spróbuj ponownie.' },
        { status: 400 }
      )
    }

    await prisma.contactMessage.create({
      data: { name, email, subject, message },
    })

    try {
      await sendNotificationEmail({
        notificationId: process.env.NOTIF_ID_FORMULARZ_KONTAKTOWY ?? '',
        recipientEmail: 'skryskry12@gmail.com',
        subject: `Nowa wiadomość: ${subject}`,
        replyTo: email,
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
            <h2 style="color:#8B6914">Nowa wiadomość z formularza kontaktowego</h2>
            <div style="background:#fdf6e3;padding:20px;border-radius:8px;margin:16px 0">
              <p><strong>Od:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
              <p><strong>Temat:</strong> ${escapeHtml(subject)}</p>
              <div style="background:white;padding:15px;border-radius:4px;border-left:4px solid #8B6914;margin-top:10px">
                ${escapeHtml(message).replace(/\n/g, '<br>')}
              </div>
            </div>
          </div>
        `,
      })
    } catch (emailErr: any) {
      logError('api.contact.email', emailErr)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    logError('api.contact', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
