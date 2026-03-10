import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AXIOM — Solana Token Intelligence',
  description: 'AXIOM protocol for deep Solana token analysis. Instant risk assessment powered by AI.',
  icons: { icon: '/favicon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=JetBrains+Mono:wght@300;400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  )
}
