import React from 'react'

export type BadgeVariant = 'safe' | 'caution' | 'danger' | 'primary' | 'neutral'

interface BadgeProps {
  children: React.ReactNode
  variant?: BadgeVariant
  icon?: React.ReactNode
  pulse?: boolean
  className?: string
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  icon,
  pulse = false,
  className = ''
}) => {
  return (
    <span className={`hs-badge hs-badge-${variant} ${className}`.trim()}>
      {pulse && <span className="hs-pulse-dot" />}
      {icon && <span className="hs-badge-icon">{icon}</span>}
      <span>{children}</span>
    </span>
  )
}
