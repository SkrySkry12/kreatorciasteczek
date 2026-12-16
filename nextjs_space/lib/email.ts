import nodemailer from 'nodemailer'
import { logError, logWarn } from '@/lib/logger'

type SendArgs = {
  notificationId: string
  recipientEmail: string
  subject: string
  htmlBody: string
  replyTo?: string
}

// Transport SMTP — aktywny, gdy ustawiono SMTP_HOST (np. wasny serwer, Resend, Mailgun, Gmail).
function getSmtpTransport() {
  const host = process.env.SMTP_HOST
  if (!host) return null
  const port = parseInt(process.env.SMTP_PORT || '587', 10)
  const secure = process.env.SMTP_SECURE === 'true' || port === 465
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASSWORD
  return nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  })
}

export async function sendNotificationEmail({
  notificationId,
  recipientEmail,
  subject,
  htmlBody,
  replyTo,
}: SendArgs) {
  // 1) Jeli skonfigurowano SMTP — wylij przez wasny serwer poczty.
  const transport = getSmtpTransport()
  if (transport) {
    try {
      const fromAddress =
        process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@localhost'
      await transport.sendMail({
        from: `CiachoKreator <${fromAddress}>`,
        to: recipientEmail,
        subject,
        html: htmlBody,
        ...(replyTo ? { replyTo } : {}),
      })
      return { success: true }
    } catch (error) {
      logError('email.smtp', error)
      return { success: false }
    }
  }

  // 2) Fallback — API powiadomie platformy Abacus (dziaa tylko na platformie Abacus).
  if (!process.env.ABACUSAI_API_KEY) {
    logWarn(
      'email',
      'Brak konfiguracji SMTP oraz ABACUSAI_API_KEY — e-mail nie został wysłany.'
    )
    return { success: false, skipped: true }
  }

  const appUrl = process.env.NEXTAUTH_URL || ''
  let senderEmail: string | undefined
  try {
    senderEmail = appUrl ? `noreply@${new URL(appUrl).hostname}` : undefined
  } catch {
    senderEmail = undefined
  }

  try {
    const response = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: process.env.WEB_APP_ID,
        notification_id: notificationId,
        subject,
        body: htmlBody,
        is_html: true,
        recipient_email: recipientEmail,
        reply_to: replyTo,
        sender_email: senderEmail,
        sender_alias: 'CiachoKreator',
      }),
    })
    const result = await response.json()
    if (result?.sender_fallback) {
      logWarn('email.abacus', 'sender fallback', {
        reason:
          typeof result?.sender_fallback_reason === 'string'
            ? result.sender_fallback_reason
            : undefined,
      })
    }
    return result
  } catch (error) {
    logError('email.abacus', error)
    return { success: false }
  }
}
