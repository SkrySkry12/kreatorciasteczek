export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { BRAND_NAME, BRAND_TAGLINE, moldLabel } from '@/lib/constants'
import { getEnabledMold, getPriceForQuantity, getSettings } from '@/lib/settings'
import { sendNotificationEmail } from '@/lib/email'
import { kreatorOrderSchema } from '@/lib/validation'
import { escapeHtml, getClientIp, rateLimit, rateLimitResponse } from '@/lib/security'
import { verifyCaptcha } from '@/lib/captcha'
import { isP24Configured, registerTransaction } from '@/lib/przelewy24'
import { stickerColorLabel } from '@/lib/shapes'

function generateOrderNumber(): string {
  // Prefiks KR = zamówienie z kreatora 3D (odróżnialne w panelu od SN-).
  const prefix = 'KR'
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}-${random}`
}

// Zamówienie z kreatora 3D.
// Bezpieczeństwo: cena = cennik serwera (ilość musi odpowiadać progowi) +
// dopłata foremki z ustawień admina (wyłączony kształt = 400). Kwoty z
// przeglądarki są ignorowane. Captcha Turnstile + limit 10 zamówień/h/IP.
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`kreator-order:${ip}`, 10, 60 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const raw = await request.json().catch(() => null)
    const parsed = kreatorOrderSchema.safeParse(raw)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message
      // Komunikaty domyślne zod są po angielsku — pokazujemy je tylko, gdy są nasze (polskie).
      const friendly = msg && !/^Invalid|^Too|^Expected|^Unrecognized/i.test(msg) ? msg : 'Brak wymaganych pól lub nieprawidłowe dane.'
      return NextResponse.json({ error: friendly }, { status: 400 })
    }
    const {
      customerName, customerEmail, customerPhone, companyName,
      street, city, postalCode, quantity, shape, stickerColor,
      logoCloudPath, logoFileName, logoContentType, previewCloudPath,
      logoScale, backgroundRemoved, notes, captchaToken,
    } = parsed.data

    if (!(await verifyCaptcha(captchaToken, ip))) {
      return NextResponse.json(
        { error: 'Weryfikacja antybotowa nie powiodła się. Spróbuj ponownie.' },
        { status: 400 }
      )
    }

    const pricing = await getPriceForQuantity(Number(quantity))
    if (!pricing) {
      return NextResponse.json({ error: 'Nieprawidłowa ilość.' }, { status: 400 })
    }

    const mold = await getEnabledMold(shape)
    if (!mold || mold.id !== shape) {
      return NextResponse.json(
        { error: 'Wybrany kształt jest niedostępny. Wybierz inny.' },
        { status: 400 }
      )
    }

    const moldSurcharge = mold.surcharge
    const totalPrice = pricing.price + moldSurcharge
    const pricePerUnit = pricing.pricePerUnit
    const settings = await getSettings()
    const orderNumber = generateOrderNumber()

    // Parametry naklejki dopisujemy do uwag produkcyjnych (czytelne w panelu).
    const productionInfo = [
      `Kreator 3D — tło naklejki: ${stickerColorLabel(stickerColor)}`,
      typeof logoScale === 'number' ? `skala logo: ${Math.round(logoScale * 100)}%` : null,
      backgroundRemoved ? 'tło logo usunięte automatycznie' : null,
    ]
      .filter(Boolean)
      .join(', ')
    const fullNotes = [notes?.trim() || null, productionInfo].filter(Boolean).join('\n')

    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerName,
        customerEmail,
        customerPhone,
        companyName: companyName || null,
        street,
        city,
        postalCode,
        quantity,
        moldShape: mold.id,
        moldSurcharge,
        pricePerUnit,
        totalPrice,
        notes: fullNotes || null,
        logoCloudPath,
        logoFileName,
        logoIsPublic: false,
        logoContentType: logoContentType || null,
        stickerColor,
        previewCloudPath: previewCloudPath || null,
        status: 'NEW',
      },
    })

    const shapeLine = `${escapeHtml(moldLabel(mold.id))}${moldSurcharge > 0 ? ` (dopłata ${moldSurcharge} zł)` : ''}`

    try {
      await sendNotificationEmail({
        notificationId: process.env.NOTIF_ID_POTWIERDZENIE_ZAMWIENIA ?? '',
        recipientEmail: customerEmail,
        subject: `Potwierdzenie zamówienia ${orderNumber} — ${BRAND_NAME}`,
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
            <h2 style="color:#8B6914;border-bottom:2px solid #8B6914;padding-bottom:10px">Dziękujemy za zamówienie!</h2>
            <div style="background:#fdf6e3;padding:20px;border-radius:8px;margin:16px 0">
              <p><strong>Nr zamówienia:</strong> ${orderNumber}</p>
              <p><strong>Ilość:</strong> ${quantity} szt. pierników z nadrukiem</p>
              <p><strong>Kształt:</strong> ${shapeLine}</p>
              <p><strong>Tło naklejki:</strong> ${escapeHtml(stickerColorLabel(stickerColor))}</p>
              <p><strong>Kwota:</strong> ${totalPrice} zł netto</p>
              <p><strong>Adres dostawy:</strong> ${escapeHtml(street)}, ${escapeHtml(postalCode)} ${escapeHtml(city)}</p>
              ${notes ? `<p><strong>Uwagi:</strong> ${escapeHtml(notes)}</p>` : ''}
            </div>
            <p style="color:#666">Skontaktujemy się w celu potwierdzenia szczegółów i płatności.</p>
            <p style="color:#666;font-size:12px;margin-top:20px">${BRAND_NAME} — ${BRAND_TAGLINE}</p>
          </div>
        `,
      })
    } catch (emailErr: any) {
      console.error('Customer email error:', emailErr)
    }

    try {
      await sendNotificationEmail({
        notificationId: process.env.NOTIF_ID_NOWE_ZAMWIENIE ?? '',
        recipientEmail: settings.ownerOrderEmail || 'skryskry12@gmail.com',
        subject: `Nowe zamówienie z kreatora ${orderNumber} — ${quantity} szt.`,
        replyTo: customerEmail,
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
            <h2 style="color:#8B6914">Nowe zamówienie (kreator 3D)!</h2>
            <div style="background:#fdf6e3;padding:20px;border-radius:8px;margin:16px 0">
              <p><strong>Nr:</strong> ${orderNumber}</p>
              <p><strong>Klient:</strong> ${escapeHtml(customerName)}${companyName ? ` (${escapeHtml(companyName)})` : ''}</p>
              <p><strong>Email:</strong> ${escapeHtml(customerEmail)}</p>
              <p><strong>Telefon:</strong> ${escapeHtml(customerPhone)}</p>
              <p><strong>Ilość:</strong> ${quantity} szt.</p>
              <p><strong>Kształt:</strong> ${shapeLine}</p>
              <p><strong>Tło naklejki:</strong> ${escapeHtml(stickerColorLabel(stickerColor))}</p>
              <p><strong>Kwota:</strong> ${totalPrice} zł netto</p>
              <p><strong>Adres:</strong> ${escapeHtml(street)}, ${escapeHtml(postalCode)} ${escapeHtml(city)}</p>
              <p><strong>Logo:</strong> ${escapeHtml(logoFileName)}</p>
              <p><strong>Podgląd PNG:</strong> ${previewCloudPath ? 'dołączony (do pobrania w panelu)' : 'brak'}</p>
              ${fullNotes ? `<p><strong>Uwagi:</strong> ${escapeHtml(fullNotes).replace(/\n/g, '<br/>')}</p>` : ''}
            </div>
            <p>Zaloguj się do panelu admina, aby pobrać logo i podgląd oraz zmienić status.</p>
          </div>
        `,
      })
    } catch (emailErr: any) {
      console.error('Owner email error:', emailErr)
    }

    if (isP24Configured()) {
      const origin = (process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, '')
      const amountGrosze = Math.round(Number(totalPrice) * 100)
      const payment = await registerTransaction({
        sessionId: orderNumber,
        amount: amountGrosze,
        description: `Zamówienie ${orderNumber} — ${quantity} szt. pierników z nadrukiem (kreator)`,
        email: customerEmail,
        client: customerName,
        urlReturn: `${origin}/checkout/potwierdzenie?order=${encodeURIComponent(orderNumber)}`,
        urlStatus: `${origin}/api/payments/p24/status`,
      })
      if (payment.ok) {
        await prisma.order.update({
          where: { id: order.id },
          data: { paymentMethod: 'przelewy24', p24Token: payment.token },
        })
        return NextResponse.json({
          orderNumber: order.orderNumber,
          id: order.id,
          totalPrice,
          redirectUrl: payment.redirectUrl,
        })
      }
      console.error('P24 register failed:', payment.error)
    }

    return NextResponse.json({ orderNumber: order.orderNumber, id: order.id, totalPrice })
  } catch (error: any) {
    console.error('Kreator order creation error:', error)
    return NextResponse.json({ error: 'Nie udało się utworzyć zamówienia.' }, { status: 500 })
  }
}
