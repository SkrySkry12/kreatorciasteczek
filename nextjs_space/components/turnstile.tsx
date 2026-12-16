'use client'

import { useEffect, useRef } from 'react'

// Widget Cloudflare Turnstile. Renderuje się tylko, gdy ustawiono
// NEXT_PUBLIC_TURNSTILE_SITE_KEY; bez klucza zwraca null (dev).
// Token przekazywany jest przez onToken i wysyłany z formularzem
// jako `captchaToken` — serwer weryfikuje go w lib/captcha.ts.

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string
          callback: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
          theme?: 'auto' | 'light' | 'dark'
          language?: string
        }
      ) => string
      remove: (id: string) => void
    }
  }
}

const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let scriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Turnstile script failed'))
      document.head.appendChild(script)
    })
  }
  return scriptPromise
}

export function TurnstileWidget({
  onToken,
}: {
  onToken: (token: string) => void
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const containerRef = useRef<HTMLDivElement>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    if (!siteKey || !containerRef.current) return
    let widgetId: string | undefined
    let cancelled = false

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          language: 'pl',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => onTokenRef.current(''),
        })
      })
      .catch((err) => console.error('[turnstile]', err))

    return () => {
      cancelled = true
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId)
        } catch {
          // widget mógł już zniknąć wraz z DOM
        }
      }
    }
  }, [siteKey])

  if (!siteKey) return null
  return <div ref={containerRef} className="min-h-[65px]" />
}
