import React from 'react'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  variant?: 'default' | 'subtle' | 'elevated' | 'glass'
  glow?: 'none' | 'primary' | 'safe' | 'danger'
  interactive?: boolean
  className?: string
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  glow = 'none',
  interactive = false,
  className = '',
  ...props
}) => {
  const classes = [
    'hs-card',
    `hs-card-${variant}`,
    glow !== 'none' ? `hs-card-glow-${glow}` : '',
    interactive ? 'hs-card-interactive' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  )
}
