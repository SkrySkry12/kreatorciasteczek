import { cn } from '@/lib/utils'
import { BRAND_NAME } from '@/lib/constants'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={BRAND_NAME}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="snGradMark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E8A317" />
          <stop offset="1" stopColor="#9C5B1C" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#snGradMark)" />
      <circle cx="32" cy="33" r="16" fill="#FFF6E4" />
      <circle cx="25" cy="29" r="1.6" fill="#C98A2E" />
      <circle cx="39" cy="30" r="1.6" fill="#C98A2E" />
      <circle cx="28" cy="39" r="1.6" fill="#C98A2E" />
      <path
        d="M32 22 l2.6 6.4 6.4 2.6 -6.4 2.6 -2.6 6.4 -2.6 -6.4 -6.4 -2.6 6.4 -2.6 z"
        fill="#B5741A"
      />
    </svg>
  )
}

export function Logo({
  className,
  markClassName,
  textClassName,
  showText = true,
}: {
  className?: string
  markClassName?: string
  textClassName?: string
  showText?: boolean
}) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <LogoMark className={cn('h-8 w-8 shrink-0', markClassName)} />
      {showText && (
        <span className={cn('font-display text-xl font-bold tracking-tight', textClassName)}>
          {BRAND_NAME}
        </span>
      )}
    </span>
  )
}
