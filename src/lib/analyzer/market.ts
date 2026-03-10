export interface MarketData {
  market_cap_usd: number
  liquidity_usd: number
  liq_mcap_ratio: number
  volume_24h: number
  vol_mcap_ratio: number
  buy_sell_ratio_24h: number
  trade_count_24h: number
  token_age_days: number
  pair_age_days: number
  token_name: string
  token_symbol: string
  token_image: string
  twitter_url: string | null
  website_url: string | null
  price_usd: number
  price_change_24h: number
}

const DAY_MS = 86_400_000

export async function fetchMarketData(ca: string): Promise<MarketData> {
  const [pairsRes, searchRes] = await Promise.all([
    fetch(`https://api.dexscreener.com/token-pairs/v1/solana/${ca}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    }).catch(() => null),
    fetch(`https://api.dexscreener.com/latest/dex/search?q=${ca}`, {
      signal: AbortSignal.timeout(10000),
    }).catch(() => null),
  ])

  let pair: Record<string, unknown> | null = null

  if (pairsRes?.ok) {
    const data = await pairsRes.json()
    pair = Array.isArray(data) && data.length > 0 ? data[0] : null
  }

  if (!pair && searchRes?.ok) {
    const data = await searchRes.json()
    const pairs = data?.pairs
    if (Array.isArray(pairs) && pairs.length > 0) {
      pair = pairs.find((p: Record<string, unknown>) =>
        (p.chainId as string) === 'solana'
      ) ?? pairs[0]
    }
  }

  if (!pair) return emptyMarket()

  const mcap = (pair.marketCap ?? pair.fdv ?? 0) as number
  const liq = ((pair.liquidity as Record<string, number>)?.usd ?? 0)
  const vol = ((pair.volume as Record<string, number>)?.h24 ?? 0)
  const txns = pair.txns as Record<string, Record<string, number>> | undefined
  const buys24 = txns?.h24?.buys ?? 0
  const sells24 = txns?.h24?.sells ?? 0
  const total = buys24 + sells24
  const createdAt = (pair.pairCreatedAt ?? Date.now()) as number
  const ageDays = (Date.now() - createdAt) / DAY_MS
  const priceChange = ((pair.priceChange as Record<string, number>)?.h24 ?? 0)

  const info = (pair.info ?? {}) as Record<string, unknown>
  const socials = (info.socials ?? []) as { type: string; url: string }[]
  const websites = (info.websites ?? []) as { url: string }[]
  const baseToken = (pair.baseToken ?? {}) as Record<string, string>

  let twitter_url = socials.find(s => s.type === 'twitter')?.url ?? null
  let website_url = websites[0]?.url ?? null

  if (!twitter_url && !website_url) {
    try {
      const profileRes = await fetch(
        `https://api.dexscreener.com/token-profiles/latest/v1`,
        { signal: AbortSignal.timeout(5000) }
      )
      if (profileRes.ok) {
        const profiles: { tokenAddress: string; url?: string; links?: { type: string; label: string; url: string }[] }[] = await profileRes.json()
        const match = profiles.find(p => p.tokenAddress === ca)
        if (match?.links) {
          const tw = match.links.find(l => l.type === 'twitter' || l.label?.toLowerCase().includes('twitter') || l.url?.includes('twitter.com') || l.url?.includes('x.com'))
          if (tw) twitter_url = tw.url
          const web = match.links.find(l => l.type === 'website' || l.label?.toLowerCase().includes('website'))
          if (web) website_url = web.url
        }
      }
    } catch { /* profiles fetch optional */ }
  }

  return {
    market_cap_usd: mcap,
    liquidity_usd: liq,
    liq_mcap_ratio: mcap > 0 ? liq / mcap : 0,
    volume_24h: vol,
    vol_mcap_ratio: mcap > 0 ? vol / mcap : 0,
    buy_sell_ratio_24h: total > 0 ? buys24 / total : 0.5,
    trade_count_24h: total,
    token_age_days: ageDays,
    pair_age_days: ageDays,
    token_name: baseToken.name ?? 'Unknown',
    token_symbol: baseToken.symbol ?? '???',
    token_image: (info.imageUrl as string) ?? '',
    twitter_url,
    website_url,
    price_usd: parseFloat((pair.priceUsd as string) ?? '0'),
    price_change_24h: priceChange,
  }
}

function emptyMarket(): MarketData {
  return {
    market_cap_usd: 0, liquidity_usd: 0, liq_mcap_ratio: 0,
    volume_24h: 0, vol_mcap_ratio: 0, buy_sell_ratio_24h: 0.5,
    trade_count_24h: 0, token_age_days: 0, pair_age_days: 0,
    token_name: 'Unknown', token_symbol: '???', token_image: '',
    twitter_url: null, website_url: null, price_usd: 0, price_change_24h: 0,
  }
}
