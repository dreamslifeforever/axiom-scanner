export interface BirdeyeData {
  unique_wallets_24h: number
  liquidity: number
  buy_24h: number
  sell_24h: number
  trade_24h: number
  mc: number
}

const EMPTY: BirdeyeData = {
  unique_wallets_24h: 0, liquidity: 0,
  buy_24h: 0, sell_24h: 0, trade_24h: 0, mc: 0,
}

export async function fetchBirdeyeData(ca: string): Promise<BirdeyeData> {
  try {
    const res = await fetch(
      `https://public-api.birdeye.so/defi/token_overview?address=${ca}`,
      {
        headers: {
          Accept: 'application/json',
          'X-Chain': 'solana',
        },
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!res.ok) return EMPTY
    const json = await res.json()
    const d = json?.data
    if (!d) return EMPTY

    return {
      unique_wallets_24h: d.uniqueWallet24h ?? d.uniqueWallet ?? 0,
      liquidity: d.liquidity ?? d.realLiquidity ?? 0,
      buy_24h: d.buy24h ?? 0,
      sell_24h: d.sell24h ?? 0,
      trade_24h: d.trade24h ?? 0,
      mc: d.mc ?? d.realMc ?? 0,
    }
  } catch {
    return EMPTY
  }
}
