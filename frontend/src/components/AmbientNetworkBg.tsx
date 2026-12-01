import { useEffect, useRef } from 'react'

export const AmbientNetworkBg = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let animId = 0
    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let offset = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height)

      const isLight =
        document.documentElement.getAttribute('data-theme') === 'light' ||
        document.body.classList.contains('light-theme')

      const horizonY = height * 0.44
      const floorHeight = height - horizonY
      const centerX = width * 0.5

      // Soft horizon glow
      const glow = ctx.createRadialGradient(centerX, horizonY, 10, centerX, horizonY, width * 0.48)
      if (isLight) {
        glow.addColorStop(0, 'rgba(16, 185, 129, 0.14)')
        glow.addColorStop(0.5, 'rgba(59, 130, 246, 0.08)')
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
      } else {
        glow.addColorStop(0, 'rgba(16, 185, 129, 0.18)')
        glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.09)')
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      }
      ctx.fillStyle = glow
      ctx.fillRect(0, horizonY - 120, width, floorHeight + 120)

      // Horizon line
      const lineRgb = isLight ? '24, 24, 27' : '161, 161, 170'
      const accentRgb = '16, 185, 129'

      const hGrad = ctx.createLinearGradient(0, horizonY, width, horizonY)
      hGrad.addColorStop(0, 'rgba(0,0,0,0)')
      hGrad.addColorStop(0.5, isLight ? 'rgba(24,24,27,0.22)' : 'rgba(16,185,129,0.35)')
      hGrad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.strokeStyle = hGrad
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, horizonY)
      ctx.lineTo(width, horizonY)
      ctx.stroke()

      // Perspective vertical lines radiating from vanishing point
      const numCols = 22
      const spreadBottom = width * 2.1
      for (let i = -numCols; i <= numCols; i++) {
        const ratio = i / numCols
        const bottomX = centerX + ratio * (spreadBottom * 0.5)
        const topX = centerX + ratio * (width * 0.08)
        const distFade = Math.max(0.04, 1 - Math.abs(ratio) * 0.85)
        const alpha = (isLight ? 0.14 : 0.18) * distFade

        const grad = ctx.createLinearGradient(topX, horizonY, bottomX, height)
        grad.addColorStop(0, `rgba(${accentRgb}, 0)`)
        grad.addColorStop(0.35, `rgba(${lineRgb}, ${(alpha * 0.65).toFixed(3)})`)
        grad.addColorStop(1, `rgba(${lineRgb}, ${alpha.toFixed(3)})`)

        ctx.strokeStyle = grad
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(topX, horizonY)
        ctx.lineTo(bottomX, height)
        ctx.stroke()
      }

      // Scrolling horizontal perspective depth lines
      const numRows = 14
      if (!reducedMotion) {
        offset = (offset + 0.0045) % (1 / numRows)
      }

      for (let r = 0; r < numRows; r++) {
        const t = r / numRows + offset
        // Perspective foreshortening: t^2.4 crowds lines near horizon and speeds up toward viewer
        const depth = Math.pow(t, 2.35)
        const y = horizonY + depth * floorHeight
        const alpha = Math.min(isLight ? 0.2 : 0.24, depth * (isLight ? 0.26 : 0.32))

        ctx.strokeStyle = `rgba(${lineRgb}, ${alpha.toFixed(3)})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      if (!reducedMotion) {
        animId = requestAnimationFrame(renderFrame)
      }
    }

    renderFrame()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none'
      }}
    />
  )
}
