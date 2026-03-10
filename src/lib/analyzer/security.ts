const RPC = 'https://api.mainnet-beta.solana.com'

const LP_PROGRAMS = new Set([
  '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8',
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
  'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
  '9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP',
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo',
  'Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB',
  'SSwpkEEcbUqx4vtoEByFjSkhKdCT862DNVb52nZg1UZ',
  'routeUGWgWzqBWFcrCfv8tritsqukccJPu3q5GPP3xS',
  '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
  'TSLvdd1pWpHVjahSpsvCXUbgwsL3JAcvokwaKt1eokM',
])

export interface SecurityData {
  goplus_honeypot: boolean
  goplus_tax_pct: number
  rugcheck_score: number
  rugcheck_risks: { name: string; level: string; description: string }[]
  jupiter_verified: boolean
  lp_locked: boolean
  lp_burned_pct: number
  total_holders: number
  top1_holder_pct: number
  top10_holder_pct: number
  top1_holder_address: string
  top1_is_lp: boolean
  creator: string
  total_liquidity: number
}

export async function fetchSecurityData(ca: string): Promise<SecurityData> {
  const [goplus, rugcheck, jupiter] = await Promise.all([
    fetchGoPlus(ca),
    fetchRugcheck(ca),
    checkJupiterVerified(ca),
  ])
  return { ...rugcheck, ...goplus, jupiter_verified: jupiter }
}

async function fetchGoPlus(ca: string) {
  const defaults = { goplus_honeypot: false, goplus_tax_pct: 0 }
  try {
    const res = await fetch(
      `https://api.gopluslabs.io/api/v1/solana/token_security/${ca}`,
      { signal: AbortSignal.timeout(8000) }
    )
    const json = await res.json()
    const data = json?.result?.[ca.toLowerCase()] ?? json?.result?.[ca] ?? null
    if (!data) return defaults
    return {
      goplus_honeypot: data.is_honeypot === '1' || data.is_honeypot === 1,
      goplus_tax_pct: Math.max(
        parseFloat(data.buy_tax ?? '0'),
        parseFloat(data.sell_tax ?? '0')
      ) * 100,
    }
  } catch { return defaults }
}

async function fetchRugcheck(ca: string) {
  const defaults: Omit<SecurityData, 'goplus_honeypot' | 'goplus_tax_pct' | 'jupiter_verified'> = {
    rugcheck_score: 0,
    rugcheck_risks: [],
    lp_locked: false,
    lp_burned_pct: 0,
    total_holders: 0,
    top1_holder_pct: 0,
    top10_holder_pct: 0,
    top1_holder_address: '',
    top1_is_lp: false,
    creator: '',
    total_liquidity: 0,
  }
  try {
    const res = await fetch(
      `https://api.rugcheck.xyz/v1/tokens/${ca}/report`,
      { signal: AbortSignal.timeout(10000) }
    )
    const json = await res.json()

    defaults.rugcheck_score = json?.score_normalised ?? 0
    defaults.total_holders = json?.totalHolders ?? 0
    defaults.creator = json?.creator ?? ''
    defaults.total_liquidity = json?.totalMarketLiquidity ?? 0

    const topHolders: { owner: string; pct: number; insider: boolean }[] = json?.topHolders ?? []
    if (topHolders.length > 0) {
      const realHolders: { owner: string; pct: number }[] = []
      const lpHolders: { owner: string; pct: number }[] = []

      const checksNeeded = topHolders.slice(0, 5)
      const ownerChecks = await Promise.all(
        checksNeeded.map(h => getAccountOwner(h.owner).catch(() => null))
      )

      for (let i = 0; i < topHolders.length; i++) {
        const h = topHolders[i]
        const ownerProgram = i < ownerChecks.length ? ownerChecks[i] : null

        if (ownerProgram && LP_PROGRAMS.has(ownerProgram)) {
          lpHolders.push({ owner: h.owner, pct: h.pct })
        } else {
          realHolders.push({ owner: h.owner, pct: h.pct })
        }
      }

      if (realHolders.length > 0) {
        defaults.top1_holder_pct = realHolders[0].pct
        defaults.top1_holder_address = realHolders[0].owner
        defaults.top1_is_lp = false
        defaults.top10_holder_pct = realHolders.slice(0, 10).reduce((s, h) => s + h.pct, 0)
      } else {
        defaults.top1_holder_pct = topHolders[0].pct
        defaults.top1_holder_address = topHolders[0].owner
        defaults.top1_is_lp = true
        defaults.top10_holder_pct = topHolders.slice(0, 10).reduce((s, h) => s + h.pct, 0)
      }
    }

    defaults.rugcheck_risks = (json?.risks ?? []).map((r: { name: string; level: string; description: string }) => ({
      name: r.name,
      level: r.level,
      description: r.description ?? '',
    }))

    if (json?.markets) {
      for (const m of json.markets) {
        if (m.lp?.lpLockedPct > 0) defaults.lp_locked = true
        defaults.lp_burned_pct = Math.max(defaults.lp_burned_pct, m.lp?.lpBurnedPct ?? 0)
      }
    }

    return defaults
  } catch { return defaults }
}

async function getAccountOwner(address: string): Promise<string | null> {
  try {
    const res = await fetch(RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1,
        method: 'getAccountInfo',
        params: [address, { encoding: 'jsonParsed' }],
      }),
      signal: AbortSignal.timeout(5000),
    })
    const json = await res.json()
    return json?.result?.value?.owner ?? null
  } catch { return null }
}

async function checkJupiterVerified(ca: string): Promise<boolean> {
  try {
    const res = await fetch(`https://tokens.jup.ag/token/${ca}`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return false
    const data = await res.json()
    return !!data?.address
  } catch { return false }
}
