import React, { useEffect, useState } from 'react'

interface GaugeProps {
  score: number // 0 to 100
  verdict: 'safe' | 'caution' | 'risky'
  size?: number
  label?: string
}

export const Gauge: React.FC<GaugeProps> = ({
  score,
  verdict,
  size = 200,
  label = 'TrustScore'
}) => {
  const [animatedScore, setAnimatedScore] = useState(0)

  useEffect(() => {
    let start = 0
    const end = Math.min(Math.max(Math.round(score), 0), 100)
    const duration = 1000
    const frameRate = 16
    const totalFrames = duration / frameRate
    const increment = (end - start) / totalFrames

    const timer = setInterval(() => {
      start += increment
      if ((increment > 0 && start >= end) || (increment <= 0 && start <= end)) {
        setAnimatedScore(end)
        clearInterval(timer)
      } else {
        setAnimatedScore(Math.round(start))
      }
    }, frameRate)

    return () => clearInterval(timer)
  }, [score])

  const strokeWidth = 14
  const radius = (size - strokeWidth * 2) / 2
  const center = size / 2

  // Gauge uses a 240 degree arc (from 150deg to 390deg)
  const arcLength = (240 / 360) * (2 * Math.PI * radius)
  const strokeDashoffset = arcLength - (animatedScore / 100) * arcLength

  const colorMap = {
    safe: { stroke: '#10b981', glow: 'rgba(16, 185, 129, 0.4)', text: 'VERIFIED SAFE' },
    caution: { stroke: '#f59e0b', glow: 'rgba(245, 158, 11, 0.4)', text: 'SUSPICIOUS' },
    risky: { stroke: '#ef4444', glow: 'rgba(239, 68, 68, 0.5)', text: 'CRITICAL RISK' }
  }

  const currentTheme = colorMap[verdict] || colorMap.caution

  return (
    <div className="hs-gauge-container" style={{ width: size, height: size * 0.85, margin: '0 auto', position: 'relative' }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: 'rotate(150deg)', overflow: 'visible' }}
      >
        <defs>
          <filter id="gauge-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Background Track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(222, 220, 255, 0.08)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} 9999`}
          strokeLinecap="round"
        />

        {/* Active Animated Arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={currentTheme.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} 9999`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          filter="url(#gauge-glow)"
          style={{
            transition: 'stroke-dashoffset 80ms ease-out, stroke 300ms ease'
          }}
        />
      </svg>

      {/* Center Score Reading */}
      <div
        className="hs-gauge-reading"
        style={{
          position: 'absolute',
          top: '38%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '2px' }}>
          <span
            style={{
              fontSize: '2.5rem',
              fontWeight: 900,
              letterSpacing: '-0.04em',
              lineHeight: 1,
              color: 'var(--text-main)',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {animatedScore}
          </span>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-muted)' }}>%</span>
        </div>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: currentTheme.stroke,
            marginTop: '4px',
            textTransform: 'uppercase'
          }}
        >
          {currentTheme.text}
        </span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
          {label}
        </span>
      </div>
    </div>
  )
}
