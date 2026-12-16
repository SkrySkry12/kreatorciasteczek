export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/auth'
import { BRAND_NAME, BRAND_TAGLINE, moldLabel } from '@/lib/constants'
import { getEnabledMold, getPriceForQuantity, getSettings } from '@/lib/settings'
import { sendNotificationEmail } from '@/lib/email'
import { orderSchema } from '@/lib/validation'
import { escapeHtml, getClientIp, rateLimit, rateLimitResponse } from '@/lib/security'
import { verifyCaptcha } from '@/lib/captcha'
import { isP24Configured, registerTransaction } from '@/lib/przelewy24'

function generateOrderNumber(): string {
  const prefix = 'SN'
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}-${random}`
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = rateLimit(`order:${ip}`, 10, 60 * 60 * 1000)
    if (!rl.ok) return rateLimitResponse(rl.retryAfterSec)

    const raw = await request.json().catch(() => null)
    const parsed = orderSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Brak wymaganych pól.' },
        { status: 400 }
      )
    }
    const {
      customerName, customerEmail, customerPhone, companyName,
      street, city, postalCode, quantity, moldShape, logoCloudPath,
      logoFileName, logoContentType, notes, captchaToken,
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
    // Foremka tematyczna: dopłatę liczy serwer z ustawień admina,
    // klient podaje tylko kształt. Wyłączona foremka = błąd zamówienia.
    const mold = await getEnabledMold(moldShape)
    if (!mold) {
      return NextResponse.json(
        { error: 'Wybrana foremka jest niedostępna. Wybierz inną.' },
        { status: 400 }
      )
    }
    const moldSurcharge = mold.surcharge
    const totalPrice = pricing.price + moldSurcharge
    const pricePerUnit = pricing.pricePerUnit
    const settings = await getSettings()
    const orderNumber = generateOrderNumber()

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
        notes: notes || null,
        logoCloudPath,
        logoFileName,
        logoIsPublic: false,
        logoContentType: logoContentType || null,
        status: 'NEW',
      },
    })

    // Send confirmation to customer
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
            <p><strong>Foremka:</strong> ${escapeHtml(moldLabel(mold.id))}${moldSurcharge > 0 ? ` (dopłata ${moldSurcharge} zł)` : ''}</p>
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

    // Send notification to owner
    try {
      await sendNotificationEmail({
        notificationId: process.env.NOTIF_ID_NOWE_ZAMWIENIE ?? '',
        recipientEmail: settings.ownerOrderEmail || 'skryskry12@gmail.com',
        subject: `Nowe zamówienie ${orderNumber} — ${quantity} szt.`,
        replyTo: customerEmail,
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
            <h2 style="color:#8B6914">Nowe zamówienie!</h2>
            <div style="background:#fdf6e3;padding:20px;border-radius:8px;margin:16px 0">
              <p><strong>Nr:</strong> ${orderNumber}</p>
              <p><strong>Klient:</strong> ${escapeHtml(customerName)}${companyName ? ` (${escapeHtml(companyName)})` : ''}</p>
              <p><strong>Email:</strong> ${escapeHtml(customerEmail)}</p>
              <p><strong>Telefon:</strong> ${escapeHtml(customerPhone)}</p>
              <p><strong>Ilość:</strong> ${quantity} szt.</p>
              <p><strong>Foremka:</strong> ${escapeHtml(moldLabel(mold.id))}${moldSurcharge > 0 ? ` (dopłata ${moldSurcharge} zł)` : ''}</p>
              <p><strong>Kwota:</strong> ${totalPrice} zł netto</p>
              <p><strong>Adres:</strong> ${escapeHtml(street)}, ${escapeHtml(postalCode)} ${escapeHtml(city)}</p>
              <p><strong>Logo:</strong> ${escapeHtml(logoFileName)}</p>
              ${notes ? `<p><strong>Uwagi:</strong> ${escapeHtml(notes)}</p>` : ''}
            </div>
            <p>Zaloguj się do panelu admina, aby pobrać logo i zmienić status.</p>
          </div>
        `,
      })
    } catch (emailErr: any) {
      console.error('Owner email error:', emailErr)
    }

    // Płatność online Przelewy24 — aktywna, gdy ustawiono klucze P24_* w środowisku.
    if (isP24Configured()) {
      const origin =
        (process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, '')
      const amountGrosze = Math.round(Number(totalPrice) * 100)
      const payment = await registerTransaction({
        sessionId: orderNumber,
        amount: amountGrosze,
        description: `Zamówienie ${orderNumber} — ${quantity} szt. pierników z nadrukiem`,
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
          orderNumber: order?.orderNumber,
          id: order?.id,
          redirectUrl: payment.redirectUrl,
        })
      }
      // Jeśli rejestracja płatności się nie powiodła — zamówienie i tak jest zapisane.
      console.error('P24 register failed:', payment.error)
    }

    return NextResponse.json({ orderNumber: order?.orderNumber, id: order?.id })
  } catch (error: any) {
    console.error('Order creation error:', error)
    return NextResponse.json({ error: 'Nie udało się utworzyć zamówienia.' }, { status: 500 })
  }
}

// GET - list orders (admin only)
export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user || (session.user as any)?.role !== 'admin') {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')

  try {
    const where = status && status !== 'ALL' ? { status } : {}
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        companyName: true,
        street: true,
        city: true,
        postalCode: true,
        quantity: true,
        moldShape: true,
        moldSurcharge: true,
        stickerColor: true,
        previewCloudPath: true,
        totalPrice: true,
        notes: true,
        logoFileName: true,
        status: true,
        createdAt: true,
      },
    })

    return NextResponse.json({ orders })
  } catch (error: any) {
    console.error('Orders fetch error:', error)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
