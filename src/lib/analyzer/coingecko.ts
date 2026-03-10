export interface CoinGeckoData {
  listed: boolean
  mcap_rank: number
  cg_market_cap: number
  cg_volume_24h: number
}

const EMPTY: CoinGeckoData = {
  listed: false, mcap_rank: 0, cg_market_cap: 0, cg_volume_24h: 0,
}

export async function fetchCoinGeckoData(ca: string): Promise<CoinGeckoData> {
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/solana/contract/${ca}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!res.ok) return EMPTY
    const json = await res.json()

    return {
      listed: true,
      mcap_rank: json.market_cap_rank ?? 0,
      cg_market_cap: json.market_data?.market_cap?.usd ?? 0,
      cg_volume_24h: json.market_data?.total_volume?.usd ?? 0,
    }
  } catch {
    return EMPTY
  }
}
