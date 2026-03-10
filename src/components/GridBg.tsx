'use client'
import { useRef, useEffect } from 'react'

export default function GridBg() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    let w = 0, h = 0

    const shapes: { x: number; y: number; size: number; rot: number; speed: number; a: number }[] = []

    function resize() {
      w = c!.width = window.innerWidth
      h = c!.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Grid spacing
    const gap = 60

    // Floating diamond shapes
    for (let i = 0; i < 20; i++) {
      shapes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: Math.random() * 8 + 3,
        rot: Math.random() * Math.PI,
        speed: (Math.random() - 0.5) * 0.2,
        a: Math.random() * 0.12 + 0.02,
      })
    }

    let raf: number
    function draw() {
      ctx.clearRect(0, 0, w, h)

      // Draw grid lines
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.025)'
      ctx.lineWidth = 1
      for (let x = 0; x < w; x += gap) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
      }
      for (let y = 0; y < h; y += gap) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
      }

      // Draw floating diamonds
      for (const s of shapes) {
        s.y += s.speed
        s.rot += 0.003
        if (s.y < -20) s.y = h + 20
        if (s.y > h + 20) s.y = -20

        ctx.save()
        ctx.translate(s.x, s.y)
        ctx.rotate(s.rot)
        ctx.beginPath()
        ctx.moveTo(0, -s.size)
        ctx.lineTo(s.size, 0)
        ctx.lineTo(0, s.size)
        ctx.lineTo(-s.size, 0)
        ctx.closePath()
        ctx.strokeStyle = `rgba(168, 85, 247, ${s.a})`
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()
      }

      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize) }
  }, [])

  return <canvas ref={ref} className="grid-bg" />
}
