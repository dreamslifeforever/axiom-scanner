import type { AnalysisResult, FeatureStore, TokenInfo, Grade } from '../types'
import { fetchMarketData } from './market'
import { fetchOnchainData } from './onchain'
import { fetchSecurityData } from './security'
import { fetchSocialData } from './social'
import { fetchBirdeyeData } from './birdeye'
import { fetchCoinGeckoData } from './coingecko'
import { generateReport } from './reporter'

function getGrade(score: number): { grade: Grade; label: string } {
  if (score <= 2) return { grade: 'S', label: 'Very Safe' }
  if (score <= 3.5) return { grade: 'A', label: 'Low Risk' }
  if (score <= 5) return { grade: 'B', label: 'Moderate' }
  if (score <= 6.5) return { grade: 'C', label: 'Risky' }
  if (score <= 8) return { grade: 'D', label: 'High Risk' }
  return { grade: 'F', label: 'Extreme Risk' }
}

export async function analyzeToken(ca: string): Promise<AnalysisResult> {
  const start = Date.now()

  const [market, onchain, security, birdeye, coingecko] = await Promise.all([
    fetchMarketData(ca),
    fetchOnchainData(ca),
    fetchSecurityData(ca),
    fetchBirdeyeData(ca),
    fetchCoinGeckoData(ca),
  ])

  const social = await fetchSocialData(market.twitter_url, market.website_url)

  const holderCount = security.total_holders
  const deployer = security.creator || onchain.deployer

  const bestLiquidity = birdeye.liquidity > 0
    ? birdeye.liquidity
    : security.total_liquidity > 0
      ? security.total_liquidity
      : market.liquidity_usd

  const uniqueWallets = birdeye.unique_wallets_24h > 0
    ? birdeye.unique_wallets_24h
    : market.trade_count_24h

  const followerRatio = social.twitter_following > 0
    ? social.twitter_followers / social.twitter_following
    : 0

  const features: FeatureStore = {
    market_cap_usd: market.market_cap_usd,
    liquidity_usd: bestLiquidity,
    liq_mcap_ratio: market.market_cap_usd > 0 ? bestLiquidity / market.market_cap_usd : 0,
    volume_24h: market.volume_24h,
    vol_mcap_ratio: market.vol_mcap_ratio,
    buy_sell_ratio_24h: market.buy_sell_ratio_24h,
    holder_count: holderCount,
    top1_holder_pct: security.top1_holder_pct,
    top10_holder_pct: security.top10_holder_pct,
    top1_is_lp: security.top1_is_lp,
    deployer_token_count: onchain.deployer_token_count,
    deployer_age_days: onchain.deployer_age_days,
    bundle_detected: onchain.bundle_detected,
    lp_locked: security.lp_locked,
    lp_burned_pct: security.lp_burned_pct,
    sell_pressure_score: (1 - market.buy_sell_ratio_24h) * 10,
    mint_authority_revoked: onchain.mint_authority_revoked,
    freeze_authority_revoked: onchain.freeze_authority_revoked,
    goplus_honeypot: security.goplus_honeypot,
    goplus_tax_pct: security.goplus_tax_pct,
    rugcheck_score: security.rugcheck_score,
    rugcheck_risks: security.rugcheck_risks,
    jupiter_verified: security.jupiter_verified,
    trade_count_24h: market.trade_count_24h,
    unique_wallets_24h: uniqueWallets,
    twitter_followers: social.twitter_followers,
    twitter_following: social.twitter_following,
    twitter_account_age_days: social.twitter_account_age_days,
    twitter_url: market.twitter_url,
    twitter_handle: social.twitter_handle,
    twitter_posts_count: social.twitter_posts_count,
    twitter_bio: social.twitter_bio,
    twitter_verified: social.twitter_verified,
    twitter_created_at: social.twitter_created_at,
    twitter_follower_following_ratio: followerRatio,
    website_url: market.website_url,
    website_status: social.website_status,
    website_title: social.website_title,
    website_has_content: social.website_has_content,
    website_text_summary: social.website_text_summary,
    birdeye_unique_wallets_24h: birdeye.unique_wallets_24h,
    birdeye_liquidity: birdeye.liquidity,
    birdeye_buy_24h: birdeye.buy_24h,
    birdeye_sell_24h: birdeye.sell_24h,
    coingecko_listed: coingecko.listed,
    coingecko_mcap_rank: coingecko.mcap_rank,
    price_usd: market.price_usd,
    price_change_24h: market.price_change_24h,
    token_age_days: market.token_age_days,
    pair_age_days: market.pair_age_days,
    deployer,
  }

  const token: TokenInfo = {
    name: market.token_name,
    symbol: market.token_symbol,
    image: market.token_image,
    supply: onchain.supply,
    decimals: onchain.decimals,
    deployer,
    price_usd: market.price_usd,
  }

  const report = await generateReport(features, token.name, token.symbol, ca)

  const score = Math.round(report.threat_level * 10) / 10
  const { grade, label } = getGrade(score)

  return {
    ca, token, score, grade, label,
    sections: report.sections,
    red_flags: report.red_flags,
    green_flags: report.green_flags,
    verdict: report.verdict,
    features,
    timing_ms: Date.now() - start,
  }
}
