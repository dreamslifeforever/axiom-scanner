'use client'
import { useRef, useEffect } from 'react'

interface Props { score: number; grade: string }

export default function ScoreBar({ score, grade }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const w = 200, h = 100
    c.width = w * 2; c.height = h * 2
    c.style.width = w + 'px'; c.style.height = h + 'px'
    ctx.scale(2, 2)

    const target = score / 10
    let p = 0

    function color(t: number) {
      if (t <= 0.25) return '#22c55e'
      if (t <= 0.5) return '#2dd4bf'
      if (t <= 0.7) return '#f59e0b'
      if (t <= 0.85) return '#f97316'
      return '#ef4444'
    }

    function draw() {
      ctx.clearRect(0, 0, w, h)

      // Segmented bar background
      const barY = 52, barH = 8, barW = w - 20, barX = 10
      const segments = 20
      const segW = barW / segments
      const segGap = 2

      for (let i = 0; i < segments; i++) {
        const x = barX + i * segW
        const t = i / segments
        ctx.fillStyle = 'rgba(255,255,255,0.03)'
        ctx.fillRect(x + 1, barY, segW - segGap, barH)
      }

      // Filled segments
      const filledCount = Math.floor(p * segments)
      for (let i = 0; i < filledCount; i++) {
        const x = barX + i * segW
        const t = i / segments
        ctx.fillStyle = color(t)
        ctx.globalAlpha = 0.7 + (i / segments) * 0.3
        ctx.fillRect(x + 1, barY, segW - segGap, barH)
      }
      ctx.globalAlpha = 1

      // Grade text
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 34px "Space Grotesk", sans-serif'
      ctx.fillStyle = color(p)
      ctx.fillText(grade, w / 2, 24)

      // Score underneath bar
      ctx.font = '400 11px "JetBrains Mono", monospace'
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.fillText(`${(p * 10).toFixed(1)} / 10`, w / 2, 76)

      if (p < target) { p = Math.min(target, p + 0.015); requestAnimationFrame(draw) }
    }
    draw()
  }, [score, grade])

  return <canvas ref={ref} />
}
