import type { FC } from 'react'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  showTagline?: boolean
}

export const BrandLogo: FC<BrandLogoProps> = ({
  onClick
}) => {
  return (
    <div
      className="brand-wordmark"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onClick()
        }
      }}
    >
      <span>HireShield</span>
    </div>
  )
}
