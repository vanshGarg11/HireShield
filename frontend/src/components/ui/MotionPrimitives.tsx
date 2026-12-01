import React, { useRef, useState, useEffect } from 'react'
import { motion, useReducedMotion, AnimatePresence } from 'motion/react'

/**
 * WordByWordHeadline — word-by-word fade-up with slight blur-to-sharp, staggered 60-80ms
 */
export const WordByWordHeadline: React.FC<{
  text: string
  className?: string
  style?: React.CSSProperties
}> = ({ text, className = '', style }) => {
  const shouldReduceMotion = useReducedMotion()
  const words = text.split(' ')

  if (shouldReduceMotion) {
    return <h1 className={className} style={style}>{text}</h1>
  }

  return (
    <h1 className={className} style={{ ...style, display: 'block' }}>
      {words.map((word, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.35, delay: i * 0.065, ease: 'easeOut' }}
          style={{ display: 'inline-block', marginRight: '0.26em' }}
        >
          {word}
        </motion.span>
      ))}
    </h1>
  )
}

/**
 * MorphingText — smooth animated text-loop / morphing effect for rotating phrases
 */
export const MorphingText: React.FC<{
  phrases: string[]
  interval?: number
  className?: string
  style?: React.CSSProperties
}> = ({ phrases, interval = 2800, className = '', style }) => {
  const [index, setIndex] = useState(0)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length)
    }, interval)
    return () => clearInterval(timer)
  }, [phrases.length, interval])

  if (shouldReduceMotion) {
    return <span className={className} style={style}>{phrases[index]}</span>
  }

  return (
    <span style={{ display: 'inline-block', minWidth: '160px', ...style }}>
      <AnimatePresence mode="wait">
        <motion.span
          key={phrases[index]}
          initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -8, filter: 'blur(3px)' }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={className}
          style={{ display: 'inline-block' }}
        >
          {phrases[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * ScrambleText — text decode scramble effect on the verdict word
 */
export const ScrambleText: React.FC<{
  text: string
  className?: string
  style?: React.CSSProperties
}> = ({ text, className = '', style }) => {
  const [display, setDisplay] = useState(text)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplay(text)
      return
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%'
    let iteration = 0
    const interval = setInterval(() => {
      setDisplay(
        text
          .split('')
          .map((letter, index) => {
            if (letter === ' ') return ' '
            if (index < iteration) {
              return text[index]
            }
            return chars[Math.floor(Math.random() * chars.length)]
          })
          .join('')
      )
      if (iteration >= text.length) {
        clearInterval(interval)
      }
      iteration += 1 / 2
    }, 28)

    return () => clearInterval(interval)
  }, [text, shouldReduceMotion])

  return <span className={className} style={style}>{display}</span>
}

/**
 * CountUp — count-up animation for scores and confidence
 */
export const CountUp: React.FC<{
  value?: number
  to?: number
  suffix?: string
  duration?: number
  className?: string
  style?: React.CSSProperties
}> = ({ value, to, suffix = '', duration = 0.5, className = '', style }) => {
  const target = value !== undefined ? value : (to !== undefined ? to : 0)
  const [count, setCount] = useState(0)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    if (shouldReduceMotion) {
      setCount(target)
      return
    }
    let start = 0
    const end = Number(target) || 0
    const totalSteps = 20
    const stepTime = (duration * 1000) / totalSteps
    const increment = (end - start) / totalSteps

    let step = 0
    const timer = setInterval(() => {
      step++
      start += increment
      if (step >= totalSteps) {
        setCount(end)
        clearInterval(timer)
      } else {
        setCount(Math.round(start))
      }
    }, stepTime)

    return () => clearInterval(timer)
  }, [target, duration, shouldReduceMotion])

  return (
    <span className={`tabular-nums ${className}`} style={style}>
      {count}{suffix}
    </span>
  )
}

/**
 * ScrollReveal — viewport scroll reveal (runs once)
 */
export const ScrollReveal: React.FC<{
  children: React.ReactNode
  className?: string
  delay?: number
  style?: React.CSSProperties
}> = ({ children, className = '', delay = 0, style }) => {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    return <div className={className} style={style}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  )
}

/**
 * SpotlightCard — Subtle cursor-follow spotlight border on the landing page
 */
export const SpotlightCard: React.FC<{
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
}> = ({ children, className = '', style }) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isHovered, setIsHovered] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current || shouldReduceMotion) return
    const rect = cardRef.current.getBoundingClientRect()
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    })
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        borderRadius: 'var(--radius-lg)',
        ...style
      }}
    >
      {!shouldReduceMotion && isHovered && (
        <div
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            inset: 0,
            background: `radial-gradient(320px circle at ${coords.x}px ${coords.y}px, rgba(59, 130, 246, 0.14), transparent 70%)`,
            zIndex: 0
          }}
        />
      )}
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  )
}

/**
 * StaggerContainer & StaggerItem for lists and tables
 */
export const StaggerContainer: React.FC<{
  children: React.ReactNode
  className?: string
  delay?: number
  style?: React.CSSProperties
  as?: 'div' | 'ul' | 'ol'
}> = ({ children, className = '', delay = 0, style, as = 'div' }) => {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    const Tag = as
    return <Tag className={className} style={style}>{children}</Tag>
  }

  const MotionTag = as === 'ul' ? motion.ul : as === 'ol' ? motion.ol : motion.div

  return (
    <MotionTag
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: {
          opacity: 1,
          transition: {
            staggerChildren: 0.05,
            delayChildren: delay
          }
        }
      }}
      className={className}
      style={style}
    >
      {children}
    </MotionTag>
  )
}

export const StaggerItem: React.FC<{
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  as?: 'div' | 'li'
}> = ({ children, className = '', style, as = 'div' }) => {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    const Tag = as
    return <Tag className={className} style={style}>{children}</Tag>
  }

  const MotionTag = as === 'li' ? motion.li : motion.div

  return (
    <MotionTag
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.25, ease: 'easeOut' }
        }
      }}
      className={className}
      style={style}
    >
      {children}
    </MotionTag>
  )
}

/**
 * TypewriterText — typewriter effect for empty states, cursor stops after finishing
 */
export const TypewriterText: React.FC<{
  text: string
  speed?: number
  className?: string
  style?: React.CSSProperties
}> = ({ text, speed = 25, className = '', style }) => {
  const [displayed, setDisplayed] = useState('')
  const [isDone, setIsDone] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayed(text)
      setIsDone(true)
      return
    }

    setDisplayed('')
    setIsDone(false)
    let idx = 0

    const timer = setInterval(() => {
      idx++
      setDisplayed(text.slice(0, idx))
      if (idx >= text.length) {
        clearInterval(timer)
        setIsDone(true)
      }
    }, speed)

    return () => clearInterval(timer)
  }, [text, speed, shouldReduceMotion])

  return (
    <span className={className} style={style}>
      {displayed}
      {!isDone && (
        <span
          style={{
            display: 'inline-block',
            width: '2px',
            height: '1em',
            background: 'var(--accent)',
            marginLeft: '2px',
            verticalAlign: 'text-bottom'
          }}
        />
      )}
    </span>
  )
}
