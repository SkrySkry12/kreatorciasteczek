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
        <linearGradient id="snSparkMark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF2CF" />
          <stop offset="1" stopColor="#FFD36B" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#snGradMark)" />
      {/* ciastko */}
      <circle cx="29" cy="35" r="16" fill="#FFF6E4" />
      <circle cx="29" cy="35" r="16" fill="none" stroke="#E7C58A" strokeWidth="1.3" />
      <circle cx="23" cy="31" r="1.8" fill="#8A5A1E" />
      <circle cx="34" cy="31" r="1.8" fill="#8A5A1E" />
      <circle cx="26" cy="40" r="1.8" fill="#8A5A1E" />
      <circle cx="33" cy="41" r="1.6" fill="#8A5A1E" />
      {/* iskra kreatora */}
      <path
        d="M45 14 l2.6 6.9 6.9 2.6 -6.9 2.6 -2.6 6.9 -2.6 -6.9 -6.9 -2.6 6.9 -2.6 z"
        fill="url(#snSparkMark)"
      />
      <circle cx="52" cy="34" r="2" fill="#FFE6A8" />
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
