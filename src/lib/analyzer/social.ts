export interface SocialData {
  twitter_followers: number
  twitter_following: number
  twitter_posts_count: number
  twitter_account_age_days: number
  twitter_handle: string
  twitter_bio: string
  twitter_verified: boolean
  twitter_banner_url: string
  twitter_profile_image: string
  twitter_created_at: string
  website_status: 'live' | 'dead' | 'none'
  website_title: string
  website_has_content: boolean
  website_text_summary: string
}

const EMPTY: SocialData = {
  twitter_followers: 0,
  twitter_following: 0,
  twitter_posts_count: 0,
  twitter_account_age_days: 0,
  twitter_handle: '',
  twitter_bio: '',
  twitter_verified: false,
  twitter_banner_url: '',
  twitter_profile_image: '',
  twitter_created_at: '',
  website_status: 'none',
  website_title: '',
  website_has_content: false,
  website_text_summary: '',
}

export async function fetchSocialData(
  twitterUrl: string | null,
  websiteUrl: string | null
): Promise<SocialData> {
  const result = { ...EMPTY }
  const handle = twitterUrl ? extractHandle(twitterUrl) : ''
  if (handle) result.twitter_handle = handle

  const tasks: Promise<void>[] = []
  if (handle) tasks.push(fetchTwitterViaFxTwitter(handle, result))
  if (websiteUrl) tasks.push(fetchWebsiteFull(websiteUrl, result))
  await Promise.all(tasks)

  return result
}

async function fetchTwitterViaFxTwitter(handle: string, out: SocialData): Promise<void> {
  try {
    const res = await fetch(`https://api.fxtwitter.com/${handle}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return
    const json = await res.json()
    const user = json?.user
    if (!user) return

    out.twitter_followers = user.followers ?? 0
    out.twitter_following = user.following ?? 0
    out.twitter_posts_count = user.tweets ?? 0
    out.twitter_bio = (user.description ?? '').slice(0, 500)
    out.twitter_verified = !!user.verified
    out.twitter_banner_url = user.banner_url ?? ''
    out.twitter_profile_image = user.avatar_url ?? ''

    if (user.joined) {
      out.twitter_created_at = user.joined
      const created = new Date(user.joined)
      if (!isNaN(created.getTime())) {
        out.twitter_account_age_days = (Date.now() - created.getTime()) / 86_400_000
      }
    }
  } catch { /* fxtwitter failed */ }
}

async function fetchWebsiteFull(url: string, out: SocialData): Promise<void> {
  try {
    let fullUrl = url
    if (!fullUrl.startsWith('http')) fullUrl = `https://${fullUrl}`

    const res = await fetch(fullUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
    })

    if (!res.ok) { out.website_status = 'dead'; return }

    out.website_status = 'live'
    const html = await res.text()

    const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/is)
    if (titleMatch) out.website_title = titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 200)

    const metaDesc = html.match(/<meta[^>]*name=["']description["'][^>]*content=["'](.*?)["']/is)

    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
    if (!bodyMatch) return

    let body = bodyMatch[1]
    body = body.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    body = body.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')

    const links: string[] = []
    const linkMatches = body.matchAll(/href=["']([^"']+)["']/g)
    for (const lm of linkMatches) {
      const href = lm[1]
      if (href.includes('twitter.com') || href.includes('x.com') ||
          href.includes('t.me') || href.includes('discord') ||
          href.includes('github') || href.includes('docs') ||
          href.includes('whitepaper') || href.includes('telegram')) {
        links.push(href)
      }
    }

    const bodyLower = body.toLowerCase()
    const hasTeam = bodyLower.includes('team') || bodyLower.includes('founder') || bodyLower.includes('developer')
    const hasRoadmap = bodyLower.includes('roadmap') || bodyLower.includes('milestone')
    const hasWhitepaper = bodyLower.includes('whitepaper') || bodyLower.includes('litepaper') || bodyLower.includes('documentation')
    const hasTokenomics = bodyLower.includes('tokenomics') || bodyLower.includes('distribution') || bodyLower.includes('allocation')

    const textContent = body
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&#\d+;/g, '').replace(/\s+/g, ' ').trim()

    out.website_has_content = textContent.length > 200

    const summary: string[] = []
    if (metaDesc?.[1]) summary.push(`Meta description: ${metaDesc[1]}`)
    summary.push(`Text content (${textContent.length} chars): ${textContent.slice(0, 3000)}`)
    if (links.length > 0) summary.push(`Social links: ${links.join(', ')}`)
    summary.push(`Sections found: ${[
      hasTeam && 'Team',
      hasRoadmap && 'Roadmap',
      hasWhitepaper && 'Whitepaper/Docs',
      hasTokenomics && 'Tokenomics',
    ].filter(Boolean).join(', ') || 'NONE'}`)

    out.website_text_summary = summary.join('\n').slice(0, 4000)
  } catch {
    out.website_status = 'dead'
  }
}

function extractHandle(url: string): string {
  const cleaned = url.replace(/\/$/, '')
  const match = cleaned.match(/(?:twitter\.com|x\.com)\/(@?[\w]+)/)
  return match ? match[1].replace('@', '') : ''
}
