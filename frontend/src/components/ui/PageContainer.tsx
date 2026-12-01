import React from 'react'

interface PageContainerProps {
  maxWidth?: '1280px' | '1200px' | '1040px' | '960px' | '720px' | 'landing'
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}

export const PageContainer: React.FC<PageContainerProps> = ({
  maxWidth = '1200px',
  className = '',
  style,
  children
}) => {
  let maxW = '1200px'
  if (maxWidth === '1280px') maxW = '1280px'
  else if (maxWidth === '1040px') maxW = '1040px'
  else if (maxWidth === '960px') maxW = '960px'
  else if (maxWidth === '720px') maxW = '720px'
  else if (maxWidth === 'landing') maxW = '1200px'

  return (
    <div
      className={`page-container ${className}`}
      style={{
        maxWidth: maxW,
        margin: '0 auto',
        width: '100%',
        padding: '24px 32px 64px',
        boxSizing: 'border-box',
        minWidth: 0,
        ...style
      }}
    >
      {children}
    </div>
  )
}
