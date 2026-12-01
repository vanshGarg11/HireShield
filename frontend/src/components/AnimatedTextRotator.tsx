import { useState, useEffect } from 'react'

interface AnimatedTextRotatorProps {
  phrases?: string[]
  intervalMs?: number
  className?: string
  prefix?: string
}

const defaultPhrases = [
  'Wire Transfer & Fake Checks',
  'Telegram Recruiter Traps',
  'Upfront Equipment Fees',
  'Lookalike & Spoofed Domains',
  'High-Salary Task Fraud Schemes'
]

export const AnimatedTextRotator = ({
  phrases = defaultPhrases,
  intervalMs = 3200,
  className = '',
  prefix = ''
}: AnimatedTextRotatorProps) => {
  const [index, setIndex] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => {
      setIsAnimating(true)
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % phrases.length)
        setIsAnimating(false)
      }, 350)
    }, intervalMs)

    return () => clearInterval(timer)
  }, [phrases.length, intervalMs])

  return (
    <span className={`hs-rotator-wrap ${className}`} style={{ display: 'inline-flex', alignItems: 'center' }}>
      {prefix && <span style={{ marginRight: '6px' }}>{prefix}</span>}
      <span
        className={`hs-rotator-word text-gradient-shimmer ${isAnimating ? 'rotator-exit' : 'rotator-enter'}`}
        style={{
          display: 'inline-block',
          transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease',
          opacity: isAnimating ? 0 : 1,
          transform: isAnimating ? 'translateY(10px) scale(0.96)' : 'translateY(0) scale(1)'
        }}
      >
        {phrases[index]}
      </span>
      <span className="hs-rotator-cursor" />
    </span>
  )
}
