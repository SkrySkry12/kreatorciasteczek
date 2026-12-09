import { DM_Sans, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { ChunkLoadErrorHandler } from '@/components/chunk-load-error-handler'
import { AuthProvider } from '@/components/providers'
import { BRAND_NAME, BRAND_TAGLINE } from '@/lib/constants'
import type { Metadata, Viewport } from 'next'

export const dynamic = 'force-dynamic'

const dmSans = DM_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-sans' })
const jakartaSans = Plus_Jakarta_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-display' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: `${BRAND_NAME} — jadalny nadruk na ciasteczkach i piernikach`,
      template: `%s | ${BRAND_NAME}`,
    },
    description:
      'Ciasteczka i pierniki z jadalnym nadrukiem Twojego projektu — na wesela, urodziny, chrzciny, eventy firmowe i promocję marki. Minimum 100 sztuk.',
    icons: {
      icon: '/favicon.svg',
      shortcut: '/favicon.svg',
      apple: '/icon-192.png',
    },
    openGraph: {
      title: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
      description:
        'Ciasteczka i pierniki z jadalnym nadrukiem Twojego projektu — na wesela, urodziny, eventy firmowe i promocję marki.',
      images: ['/og-image.png'],
    },
    manifest: '/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      title: BRAND_NAME,
    },
  }
}

export const viewport: Viewport = {
  themeColor: '#8B6914',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pl" suppressHydrationWarning>
      <head>
        <script src="https://apps.abacus.ai/chatllm/appllm-lib.js" />
      </head>
      <body
        className={`${dmSans.variable} ${jakartaSans.variable} ${jetbrainsMono.variable} font-sans`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            {children}
            <Toaster />
            <ChunkLoadErrorHandler />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
