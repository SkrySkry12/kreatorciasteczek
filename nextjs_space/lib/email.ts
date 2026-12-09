export async function sendNotificationEmail({
  notificationId,
  recipientEmail,
  subject,
  htmlBody,
  replyTo,
}: {
  notificationId: string
  recipientEmail: string
  subject: string
  htmlBody: string
  replyTo?: string
}) {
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
        sender_alias: 'Słodki Nadruk',
      }),
    })
    const result = await response.json()
    if (result?.sender_fallback) {
      console.warn('Email sender fallback:', result?.sender_fallback_reason)
    }
    return result
  } catch (error) {
    console.error('Failed to send notification email:', error)
    return { success: false }
  }
}
