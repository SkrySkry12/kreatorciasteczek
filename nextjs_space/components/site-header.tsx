'use client'

import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useState } from 'react'
import { Menu, X, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { href: '/', label: 'Strona główna' },
  { href: '/kreator', label: 'Kreator 3D' },
  { href: '/zamow', label: 'Zamów' },
  { href: '/faq', label: 'FAQ' },
  { href: '/kontakt', label: 'Kontakt' },
]

export function SiteHeader() {
  const { data: session } = useSession()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isAdmin = (session?.user as any)?.role === 'admin'

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4">
        <Link href="/" aria-label="Strona główna">
          <Logo markClassName="h-8 w-8" textClassName="text-primary" />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              <Button variant="ghost" size="sm">
                {link.label}
              </Button>
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin">
              <Button variant="ghost" size="sm" className="text-primary">
                <ShieldCheck className="mr-1 h-4 w-4" />
                Admin
              </Button>
            </Link>
          )}
          <Link href="/zamow">
            <Button size="sm" className="ml-2">
              Zamów pierniki
            </Button>
          </Link>
        </nav>

        {/* Mobile burger */}
        <button
          className="md:hidden p-2"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile nav */}
      <div
        className={cn(
          'overflow-hidden transition-all duration-normal md:hidden',
          mobileOpen ? 'max-h-96 border-t border-border/40' : 'max-h-0'
        )}
      >
        <nav className="mx-auto flex max-w-[1200px] flex-col gap-1 px-4 py-3">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full justify-start">
                {link.label}
              </Button>
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" onClick={() => setMobileOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full justify-start text-primary">
                <ShieldCheck className="mr-1 h-4 w-4" />
                Admin
              </Button>
            </Link>
          )}
          <Link href="/zamow" onClick={() => setMobileOpen(false)}>
            <Button size="sm" className="mt-2 w-full">
              Zamów pierniki
            </Button>
          </Link>
        </nav>
      </div>
    </header>
  )
}
