import React from 'react'
import { cn } from '@/lib/utils'

/**
 * CumminsLogo — Official brand SVG component
 *
 * Brand rules (from Cummins identity guidelines):
 * - NEVER render in red — only black or white
 * - Always include ® registration mark
 * - Enforce clear-space via component padding
 * - Use `variant="dark"` on light backgrounds, `variant="light"` on dark backgrounds
 */
interface CumminsLogoProps {
  /** "dark" = black logo (for light backgrounds), "light" = white logo (for dark backgrounds) */
  variant?: 'dark' | 'light'
  height?: number
  className?: string
  'aria-label'?: string
}

export function CumminsLogo({
  variant = 'dark',
  height = 32,
  className,
  'aria-label': ariaLabel = 'Cummins®',
}: CumminsLogoProps) {
  const fill = variant === 'light' ? '#FFFFFF' : '#000000'

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 48"
      height={height}
      className={cn('flex-shrink-0', className)}
      role="img"
      aria-label={ariaLabel}
      focusable="false"
    >
      {/* Wordmark: CUMMINS in bold Helvetica-style capitals */}
      <text
        x="0"
        y="38"
        fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="-1"
        fill={fill}
      >
        CUMMINS
      </text>
      {/* Registration mark */}
      <text
        x="222"
        y="14"
        fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
        fontWeight="400"
        fontSize="12"
        fill={fill}
      >
        ®
      </text>
    </svg>
  )
}

export default CumminsLogo
