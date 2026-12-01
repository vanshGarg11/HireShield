import React, { useEffect, useRef, useState } from 'react'

export const VantaHeroBackground: React.FC = () => {
  const vantaRef = useRef<HTMLDivElement>(null)
  const vantaEffectRef = useRef<any>(null)
  const [isSupported, setIsSupported] = useState<boolean>(true)

  useEffect(() => {
    // Fall back immediately if mobile or user prefers reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isMobile = window.innerWidth < 768

    if (prefersReducedMotion || isMobile) {
      setIsSupported(false)
      return
    }

    let effect: any = null
    let isCancelled = false

    const loadVanta = async () => {
      try {
        const THREE = await import('three')
        // Vanta dist bundle expects THREE on window
        if (typeof window !== 'undefined') {
          ;(window as any).THREE = THREE
        }

        // Lazy-load Vanta NET effect
        const vantaModule = await import('vanta/dist/vanta.net.min')
        const NET = (vantaModule as any).default || (window as any).VANTA?.NET

        if (isCancelled || !vantaRef.current || !NET) return

        const threeInstance = (THREE as any).default || THREE

        effect = NET({
          el: vantaRef.current,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          scale: 1.0,
          scaleMobile: 1.0,
          color: 0x3b82f6,
          backgroundColor: 0x0a0a0a,
          points: 11.0,
          maxDistance: 25.0,
          spacing: 16.0,
          showDots: true,
          THREE: threeInstance
        })

        vantaEffectRef.current = effect
      } catch (err) {
        console.warn('Vanta WebGL initialization fallback to CSS background:', err)
        if (!isCancelled) setIsSupported(false)
      }
    }

    loadVanta()

    // Pause on visibility change when tab is hidden
    const handleVisibilityChange = () => {
      if (document.hidden && effect?.pause) {
        effect.pause()
      } else if (!document.hidden && effect?.play) {
        effect.play()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      isCancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (effect && typeof effect.destroy === 'function') {
        try {
          effect.destroy()
        } catch {
          // cleanup safeguard
        }
      }
    }
  }, [])

  if (!isSupported) {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          background: 'radial-gradient(circle at 50% 20%, rgba(59, 130, 246, 0.08) 0%, transparent 65%)'
        }}
      />
    )
  }

  return (
    <div
      ref={vantaRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
        opacity: 1
      }}
    />
  )
}
