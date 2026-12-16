import { Mail, Phone } from 'lucide-react'
import Link from 'next/link'
import { Logo } from '@/components/logo'
import { BRAND_NAME } from '@/lib/constants'
import { getSettings } from '@/lib/settings'

export async function SiteFooter() {
  const settings = await getSettings()
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-muted/50">
      <div className="mx-auto max-w-[1200px] px-4 py-12">
        <div className="grid gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="md:col-span-2">
            <Logo markClassName="h-8 w-8" textClassName="text-primary" />
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              Ciasteczka i pierniki z jadalnym nadrukiem Twojego projektu. Na wesela, urodziny,
              chrzciny, komunie, eventy firmowe i promocję marki.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="mb-3 font-display font-semibold">Nawigacja</h4>
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link href="/kreator" className="transition-colors hover:text-primary">Kreator 3D</Link>
              <Link href="/zamow" className="transition-colors hover:text-primary">Zamów</Link>
              <Link href="/faq" className="transition-colors hover:text-primary">FAQ</Link>
              <Link href="/kontakt" className="transition-colors hover:text-primary">Kontakt</Link>
              <Link href="/regulamin" className="transition-colors hover:text-primary">Regulamin</Link>
              <Link href="/polityka-prywatnosci" className="transition-colors hover:text-primary">Polityka prywatności</Link>
            </div>
          </div>

          {/* Contact */}
          <div>
            <h4 className="mb-3 font-display font-semibold">Kontakt</h4>
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-2 transition-colors hover:text-primary" suppressHydrationWarning>
                <Mail className="h-4 w-4" />
                <span suppressHydrationWarning>{settings.contactEmail}</span>
              </a>
              <a href={`tel:${(settings.contactPhone || '').replace(/\s/g, '')}`} className="flex items-center gap-2 transition-colors hover:text-primary" suppressHydrationWarning>
                <Phone className="h-4 w-4" />
                <span suppressHydrationWarning>{settings.contactPhone}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-border pt-6 text-center text-xs text-muted-foreground sm:flex-row">
          <span>© {year} {BRAND_NAME}. Wszystkie prawa zastrzeżone.</span>
          <span className="flex gap-4">
            <Link href="/regulamin" className="hover:text-primary">Regulamin</Link>
            <Link href="/polityka-prywatnosci" className="hover:text-primary">Polityka prywatności</Link>
          </span>
        </div>
      </div>
    </footer>
  )
}
