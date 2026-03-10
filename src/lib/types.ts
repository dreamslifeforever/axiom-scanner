export interface FeatureStore {
  market_cap_usd: number
  liquidity_usd: number
  liq_mcap_ratio: number
  volume_24h: number
  vol_mcap_ratio: number
  buy_sell_ratio_24h: number
  holder_count: number
  top1_holder_pct: number
  top10_holder_pct: number
  top1_is_lp: boolean
  deployer_token_count: number
  deployer_age_days: number
  bundle_detected: boolean
  lp_locked: boolean
  lp_burned_pct: number
  sell_pressure_score: number
  mint_authority_revoked: boolean
  freeze_authority_revoked: boolean
  goplus_honeypot: boolean
  goplus_tax_pct: number
  rugcheck_score: number
  rugcheck_risks: { name: string; level: string; description: string }[]
  jupiter_verified: boolean
  trade_count_24h: number
  unique_wallets_24h: number
  // Twitter (from FxTwitter)
  twitter_followers: number
  twitter_following: number
  twitter_account_age_days: number
  twitter_url: string | null
  twitter_handle: string
  twitter_posts_count: number
  twitter_bio: string
  twitter_verified: boolean
  twitter_created_at: string
  twitter_follower_following_ratio: number
  // Website
  website_url: string | null
  website_status: 'live' | 'dead' | 'none'
  website_title: string
  website_has_content: boolean
  website_text_summary: string
  // Birdeye
  birdeye_unique_wallets_24h: number
  birdeye_liquidity: number
  birdeye_buy_24h: number
  birdeye_sell_24h: number
  // CoinGecko
  coingecko_listed: boolean
  coingecko_mcap_rank: number
  // Price
  price_usd: number
  price_change_24h: number
  // Meta
  token_age_days: number
  pair_age_days: number
  deployer: string
}

export interface TokenInfo {
  name: string
  symbol: string
  image: string
  supply: number
  decimals: number
  deployer: string
  price_usd: number
}

export interface ReportSection {
  icon: string
  title: string
  text: string
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'

export interface AnalysisResult {
  ca: string
  token: TokenInfo
  score: number
  grade: Grade
  label: string
  sections: ReportSection[]
  red_flags: string[]
  green_flags: string[]
  verdict: string
  features: FeatureStore
  timing_ms: number
}
