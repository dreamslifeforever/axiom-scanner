import type { FeatureStore } from '../types'

const LLM_URL = 'https://api.x.ai/v1/chat/completions'

interface AnalysisReport {
  sections: { icon: string; title: string; text: string }[]
  red_flags: string[]
  green_flags: string[]
  verdict: string
  threat_level: number
}

function classifyToken(f: FeatureStore): string {
  const age = f.token_age_days
  const mcap = f.market_cap_usd
  const holders = f.holder_count

  if (age > 180 && mcap > 10_000_000 && holders > 50_000)
    return 'ESTABLISHED MAJOR TOKEN'
  if (age > 90 && mcap > 1_000_000 && holders > 10_000)
    return 'ESTABLISHED TOKEN'
  if (age > 30 && mcap > 100_000 && holders > 1_000)
    return 'MID-TIER TOKEN'
  if (age > 7 && holders > 200)
    return 'YOUNG TOKEN'
  return 'NEW LAUNCH'
}

function buildDataDump(f: FeatureStore, tokenName: string, tokenSymbol: string, ca: string): string {
  const tier = classifyToken(f)

  const lines = [
    `TOKEN: ${tokenName} ($${tokenSymbol})`,
    `CA: ${ca}`,
    `CLASSIFICATION: ${tier}`,
    '',
    '=== MARKET DATA ===',
    `Price: $${f.price_usd}`,
    `Market Cap: $${f.market_cap_usd.toFixed(2)}`,
    `Liquidity: $${f.liquidity_usd.toFixed(2)}`,
    `Liq/MCap Ratio: ${(f.liq_mcap_ratio * 100).toFixed(2)}%`,
    `24h Volume: $${f.volume_24h.toFixed(2)}`,
    `24h Price Change: ${f.price_change_24h > 0 ? '+' : ''}${f.price_change_24h.toFixed(2)}%`,
    `24h Buy/Sell: ${(f.buy_sell_ratio_24h * 100).toFixed(1)}% buyers / ${((1 - f.buy_sell_ratio_24h) * 100).toFixed(1)}% sellers`,
    `24h Transactions: ${f.trade_count_24h}`,
    `24h Unique Wallets: ${f.unique_wallets_24h}`,
    `Token Age: ${f.token_age_days < 1 ? '<1 day' : f.token_age_days.toFixed(0) + ' days'}`,
    '',
    '=== HOLDERS (LP pools filtered out) ===',
    `Total Holders: ${f.holder_count}`,
    `Top 1 Real Holder: ${f.top1_holder_pct.toFixed(2)}%${f.top1_is_lp ? ' (LP pool - NOT a real holder)' : ''}`,
    `Top 10 Real Holders: ${f.top10_holder_pct.toFixed(2)}%`,
    '',
    '=== ON-CHAIN ===',
    `Mint Authority: ${f.mint_authority_revoked ? 'REVOKED' : 'ACTIVE'}`,
    `Freeze Authority: ${f.freeze_authority_revoked ? 'REVOKED' : 'ACTIVE'}`,
    '',
    '=== DEPLOYER ===',
    `Deployer: ${f.deployer || 'Unknown'}`,
    `Deployer Age: ${f.deployer_age_days < 1 ? '<1 day' : f.deployer_age_days.toFixed(0) + ' days'}`,
    `Deployer Tokens: ${f.deployer_token_count}`,
    `Bundle Detected: ${f.bundle_detected ? 'YES' : 'NO'}`,
    '',
    '=== SECURITY ===',
    `Rugcheck: ${f.rugcheck_score}/100`,
    `Jupiter Verified: ${f.jupiter_verified ? 'YES' : 'NO'}`,
    `LP Locked: ${f.lp_locked ? 'YES' : 'NO'}`,
  ]

  if (f.goplus_honeypot) lines.push('GoPlus: HONEYPOT DETECTED!')
  if (f.goplus_tax_pct > 0) lines.push(`GoPlus Tax: ${f.goplus_tax_pct.toFixed(1)}%`)
  if (f.coingecko_listed) lines.push(`CoinGecko: Listed${f.coingecko_mcap_rank > 0 ? ` (rank #${f.coingecko_mcap_rank})` : ''}`)

  if (f.rugcheck_risks.length > 0) {
    lines.push('Rugcheck Risks:')
    f.rugcheck_risks.forEach(r => lines.push(`  [${r.level}] ${r.name}: ${r.description}`))
  }

  lines.push(
    '',
    '=== TWITTER ===',
    `Handle: @${f.twitter_handle || 'not found'}`,
    `Followers: ${f.twitter_followers}`,
    `Following: ${f.twitter_following}`,
    `Posts: ${f.twitter_posts_count}`,
    `Created: ${f.twitter_created_at || 'Unknown'}`,
    `Account Age: ${f.twitter_account_age_days > 0 ? f.twitter_account_age_days.toFixed(1) + ' days' : 'Unknown'}`,
    `Bio: "${f.twitter_bio || 'none'}"`,
    `Follower/Following Ratio: ${f.twitter_follower_following_ratio.toFixed(2)}`,
  )

  if (f.website_url) {
    lines.push(
      '',
      '=== WEBSITE ===',
      `URL: ${f.website_url}`,
      `Status: ${f.website_status}`,
      `Title: ${f.website_title || 'N/A'}`,
      `Has Content: ${f.website_has_content ? 'YES' : 'NO'}`,
    )
    if (f.website_text_summary) {
      lines.push('Content:', f.website_text_summary.slice(0, 2000))
    }
  }

  return lines.join('\n')
}

const SYSTEM_PROMPT = [
  'You are AXIOM, a Solana token analyst. Your job is to give ACCURATE, CONTEXT-AWARE analysis.',
  '',
  'CRITICAL: Adjust your analysis based on the token CLASSIFICATION:',
  '',
  'ESTABLISHED MAJOR TOKEN (age >6mo, mcap >$10M, holders >50K):',
  '- This is a proven project. Do NOT flag normal things as risks.',
  '- Deployer having many tokens is NORMAL for old projects.',
  '- Focus on: market momentum, liquidity health, holder distribution trends, growth potential.',
  '- Low rugcheck score for established tokens usually means Rugcheck lacks data, not actual risk.',
  '- threat_level should be 1-4 unless there are REAL active threats.',
  '',
  'ESTABLISHED TOKEN (age >3mo, mcap >$1M, holders >10K):',
  '- Moderate scrutiny. Token has survived initial period.',
  '- Focus on: liquidity trends, holder growth, market stability.',
  '- threat_level typically 2-5.',
  '',
  'MID-TIER TOKEN (age >1mo, mcap >$100K, holders >1K):',
  '- Standard scrutiny. Check deployer, LP, and social presence.',
  '- threat_level typically 3-7.',
  '',
  'YOUNG TOKEN (age >7d, holders >200):',
  '- Higher scrutiny. Check for rug pull indicators.',
  '- threat_level typically 4-8.',
  '',
  'NEW LAUNCH (age <7d):',
  '- Maximum scrutiny. Check everything for scam indicators.',
  '- New deployer + new Twitter + no LP lock = very risky.',
  '- threat_level typically 5-10.',
  '',
  'OUTPUT: Valid JSON only. No markdown, no backticks.',
  '{"sections":[{"icon":"emoji","title":"TITLE","text":"2-4 sentences."}],"red_flags":["..."],"green_flags":["..."],"verdict":"3-5 sentences.","threat_level":5.0}',
  '',
  'Exactly 8 sections with these titles:',
  '1. "Token Overview" - age, mcap, liquidity, volume, price action summary',
  '2. "Token Authority" - mint/freeze authority status',
  '3. "Holder Distribution" - holder count, concentration (LP pools already filtered)',
  '4. "Deployer Analysis" - wallet age, history (CONTEXT: old token deployer having many txs is NORMAL)',
  '5. "Liquidity & LP" - LP lock status, liquidity depth vs mcap',
  '6. "Trading Activity" - 24h volume, wallets, buy/sell pressure',
  '7. "Twitter & Social" - follower analysis, bio, activity (if account not found, say so without marking as dead)',
  '8. "Security Status" - Rugcheck, Jupiter, GoPlus results summary',
  '',
  'IMPORTANT RULES:',
  '- Do NOT flag clean results as issues (no honeypot = dont mention honeypot, 0% tax = dont mention tax)',
  '- Do NOT flag LP burn 0% as risk - LP LOCK is what matters, not burn',
  '- Do NOT mark established tokens as high risk just because of deployer activity',
  '- If Twitter account is not found (404), say "account not found or renamed" - do NOT say "dead account with 0 followers"',
  '- Cite EXACT numbers from the data',
  '- red_flags: only REAL problems. Not "no CoinGecko listing" for a meme coin',
  '- green_flags: actual positives',
  '- threat_level: 1-10. Use the FULL RANGE. Established tokens CAN be 1-3. New scams should be 7-10.',
  '- Double quotes only, no trailing commas',
].join('\n')

function extractJSON(raw: string): AnalysisReport {
  let text = raw.trim()
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '')

  const firstBrace = text.indexOf('{')
  const lastBrace = text.lastIndexOf('}')
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('No JSON object found in response')
  }

  text = text.slice(firstBrace, lastBrace + 1)
  text = text.replace(/,(\s*[}\]])/g, '$1')
  text = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')

  try {
    return JSON.parse(text)
  } catch {
    let fixed = ''
    let inString = false
    let escaped = false
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      if (escaped) { fixed += ch; escaped = false; continue }
      if (ch === '\\') { fixed += ch; escaped = true; continue }
      if (ch === '"') { inString = !inString; fixed += ch; continue }
      if (inString && ch === '\n') { fixed += '\\n'; continue }
      if (inString && ch === '\t') { fixed += '\\t'; continue }
      fixed += ch
    }

    try {
      return JSON.parse(fixed)
    } catch (e2) {
      throw new Error(`JSON parse failed: ${(e2 as Error).message}`)
    }
  }
}

export async function generateReport(
  features: FeatureStore,
  tokenName: string,
  tokenSymbol: string,
  ca: string
): Promise<AnalysisReport> {
  const apiKey = process.env.LLM_API_KEY
  if (!apiKey) throw new Error('API key not configured')

  const dataDump = buildDataDump(features, tokenName, tokenSymbol, ca)

  const res = await fetch(LLM_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'grok-4-1-fast-reasoning',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Analyze:\n\n${dataDump}` },
      ],
      temperature: 0.3,
      max_tokens: 5000,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(90000),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Analysis API ${res.status}: ${errText.slice(0, 200)}`)
  }

  const json = await res.json()
  const content: string = json.choices?.[0]?.message?.content ?? ''
  if (!content) throw new Error('Empty analysis response')

  const parsed = extractJSON(content)

  if (!parsed.sections || !Array.isArray(parsed.sections)) {
    throw new Error('Invalid analysis response: missing sections')
  }
  if (typeof parsed.threat_level !== 'number') parsed.threat_level = 5

  return parsed
}
