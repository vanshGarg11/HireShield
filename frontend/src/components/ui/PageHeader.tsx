import React from 'react'
import { WordByWordHeadline, MorphingText } from './MotionPrimitives'

interface PageHeaderProps {
  title: string
  subtitlePrefix?: string
  rotatingPhrases?: string[]
  subtitleSuffix?: string
  staticSubtitle?: string
  className?: string
  style?: React.CSSProperties
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitlePrefix,
  rotatingPhrases,
  subtitleSuffix = '.',
  staticSubtitle,
  className = '',
  style
}) => {
  return (
    <div
      className={`page-header-standard ${className}`}
      style={{
        paddingTop: '20px',
        marginBottom: '36px',
        ...style
      }}
    >
      <WordByWordHeadline
        text={title}
        style={{
          fontSize: '40px',
          fontWeight: 600,
          letterSpacing: '-0.025em',
          color: 'var(--text-main)',
          margin: '0 0 10px',
          lineHeight: 1.15
        }}
      />
      <div
        style={{
          fontSize: '16px',
          lineHeight: 1.5,
          color: 'var(--text-muted)',
          margin: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          gap: '6px'
        }}
      >
        {staticSubtitle ? (
          <span>{staticSubtitle}</span>
        ) : (
          <>
            {subtitlePrefix && <span>{subtitlePrefix}</span>}
            {rotatingPhrases && rotatingPhrases.length > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'baseline' }}>
                <MorphingText
                  phrases={rotatingPhrases}
                  style={{
                    color: 'var(--accent)',
                    fontWeight: 500,
                    display: 'inline-block'
                  }}
                />
                {subtitleSuffix && <span>{subtitleSuffix}</span>}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
