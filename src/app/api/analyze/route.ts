import { NextResponse } from 'next/server'
import { analyzeToken } from '@/lib/analyzer'

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const ca = (body.ca ?? '').trim()

    if (!ca || !BASE58.test(ca)) {
      return NextResponse.json(
        { success: false, error: 'Invalid contract address.' },
        { status: 400 }
      )
    }

    const result = await analyzeToken(ca)
    return NextResponse.json({ success: true, data: result })
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Analysis failed' },
      { status: 500 }
    )
  }
}
