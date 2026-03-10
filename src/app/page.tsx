'use client'
import { useState, useRef, useEffect } from 'react'
import type { AnalysisResult } from '@/lib/types'
import GridBg from '@/components/GridBg'
import ScoreBar from '@/components/ScoreBar'

export default function Home() {
  const [ca, setCa] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<{ ca: string; name: string; grade: string; score: number }[]>([])
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ax_hist')
      if (raw) setHistory(JSON.parse(raw))
    } catch {/* */}
  }, [])

  async function scan(address?: string) {
    const target = (address ?? ca).trim()
    if (!target) return
    if (address) setCa(target)
    setLoading(true); setError(''); setResult(null)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ca: target }),
      })
      const json = await res.json()
      if (!json.success) {
        const msg = json.error?.toLowerCase() ?? ''
        if (msg.includes('not found') || msg.includes('unknown') || msg.includes('invalid') || json.data?.token?.name === 'Unknown') {
          setError('Token not found. Double-check the contract address and try again.')
        } else {
          setError(json.error)
        }
        return
      }
      if (json.data?.token?.name === 'Unknown' && json.data?.features?.market_cap_usd === 0) {
        setError('Token not found on any DEX. Verify the contract address is correct.')
        return
      }
      setResult(json.data)
      const entry = { ca: target, name: json.data.token.name, grade: json.data.grade, score: json.data.score }
      const updated = [entry, ...history.filter(h => h.ca !== target)].slice(0, 10)
      setHistory(updated)
      localStorage.setItem('ax_hist', JSON.stringify(updated))
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200)
    } catch { setError('Network error. Please try again.') }
    finally { setLoading(false) }
  }

  return (
    <div className="root">
      <GridBg />

      <nav className="nav">
        <span className="brand">AXIOM</span>
        <div className="nav-links">
          <span className="ca-chip">CA: TBA</span>
          <a href="https://x.com/axiomscan" target="_blank" rel="noopener noreferrer">Twitter</a>
        </div>
      </nav>

      <main className="container">
        <section className="intro">
          <div className="tag">Token Intelligence Protocol</div>
          <h1>Deep-scan any Solana<br />token instantly</h1>
          <p className="intro-desc">AI-driven risk profiling across 7+ data sources with real-time threat scoring</p>

          {!result && !loading && (
            <div className="steps-wrap">
              <div className="steps">
                <div className="step">
                  <div className="step-idx">01</div>
                  <h4>Input Contract</h4>
                  <p>Enter any Solana token mint address to begin the deep scan</p>
                </div>
                <div className="step">
                  <div className="step-idx">02</div>
                  <h4>Multi-Source Scan</h4>
                  <p>Parallel analysis across RPC, DexScreener, Rugcheck, Birdeye, GoPlus, Twitter, and more</p>
                </div>
                <div className="step">
                  <div className="step-idx">03</div>
                  <h4>AI Assessment</h4>
                  <p>AXIOM engine synthesizes all data into a comprehensive threat profile with actionable insights</p>
                </div>
              </div>
            </div>
          )}

          <div className="search-box">
            <input
              type="text"
              value={ca}
              onChange={e => { setCa(e.target.value); setError('') }}
              onKeyDown={e => e.key === 'Enter' && !loading && scan()}
              placeholder="Enter Solana token address..."
              disabled={loading}
              spellCheck={false}
              autoComplete="off"
            />
            <button onClick={() => scan()} disabled={loading || !ca.trim()}>
              {loading ? <span className="spin" /> : 'ANALYZE'}
            </button>
          </div>

          {error && <p className="alert">{error}</p>}
          {loading && (
            <div className="scan-progress">
              <div className="scan-list">
                <ScanStep label="Querying on-chain state" delay={0} />
                <ScanStep label="Running security checks" delay={800} />
                <ScanStep label="Evaluating social signals" delay={1600} />
                <ScanStep label="Synthesizing intelligence report..." delay={3000} />
              </div>
            </div>
          )}
        </section>

        {!result && !loading && (
          <section className="sources">
            <div className="sources-grid">
              <div className="source-card">
                <div className="source-tag">CHAIN</div>
                <h3>On-Chain Analysis</h3>
                <p className="source-sub">Direct Solana RPC queries</p>
                <ul>
                  <li>Mint / freeze authority</li>
                  <li>Token supply &amp; decimals</li>
                  <li>Deployer wallet forensics</li>
                  <li>Bundle / sniper detection</li>
                </ul>
              </div>
              <div className="source-card">
                <div className="source-tag">INTEL</div>
                <h3>Data Aggregation</h3>
                <p className="source-sub">7 sources in parallel</p>
                <ul>
                  <li>DexScreener market data</li>
                  <li>Rugcheck holder &amp; LP analysis</li>
                  <li>GoPlus security scan</li>
                  <li>Jupiter verification</li>
                  <li>Birdeye wallet analytics</li>
                  <li>Twitter profile audit</li>
                  <li>Website content scan</li>
                </ul>
              </div>
              <div className="source-card">
                <div className="source-tag">ENGINE</div>
                <h3>AXIOM Core</h3>
                <p className="source-sub">Context-aware reasoning</p>
                <ul>
                  <li>Token tier classification</li>
                  <li>Adaptive risk scoring</li>
                  <li>Red / green flag detection</li>
                  <li>Market health analysis</li>
                  <li>Final verdict synthesis</li>
                </ul>
              </div>
            </div>
          </section>
        )}

        {history.length > 0 && !result && !loading && (
          <section className="recent">
            <h3>History</h3>
            <div className="recent-list">
              {history.map((h, i) => (
                <button key={i} className="recent-item" onClick={() => scan(h.ca)}>
                  <span className="ri-grade" data-g={h.grade}>{h.grade}</span>
                  <span className="ri-name">{h.name}</span>
                  <span className="ri-score">{h.score}/10</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {result && (
          <section className="output" ref={resultRef}>
            <div className="out-header">
              <div className="out-token">
                {result.token.image && <img src={result.token.image} alt="" className="out-img" />}
                <div>
                  <h2>{result.token.name} <span className="out-sym">${result.token.symbol}</span></h2>
                  <span className="out-ca">{result.ca}</span>
                </div>
              </div>
              <div className="out-score-area">
                <ScoreBar score={result.score} grade={result.grade} />
                <span className="out-risk-label">{result.label}</span>
              </div>
            </div>

            <div className="metrics">
              {[
                ['MCap', fmt(result.features.market_cap_usd)],
                ['Liquidity', fmt(result.features.liquidity_usd)],
                ['Holders', result.features.holder_count.toLocaleString()],
                ['24h Vol', fmt(result.features.volume_24h)],
                ['Rugcheck', result.features.rugcheck_score + '/100'],
                ['Age', result.features.token_age_days < 1 ? '<1d' : result.features.token_age_days.toFixed(0) + 'd'],
                ['Wallets 24h', result.features.unique_wallets_24h.toLocaleString()],
                ['Twitter', result.features.twitter_followers > 0 ? result.features.twitter_followers.toLocaleString() : 'N/A'],
              ].map(([label, val]) => (
                <div key={label} className="metric">
                  <span className="m-label">{label}</span>
                  <span className="m-val">{val}</span>
                </div>
              ))}
            </div>

            <div className="analysis">
              {result.sections.map((sec, i) => (
                <div key={i} className="a-block">
                  <h4>{sec.icon} {sec.title}</h4>
                  <p>{sec.text}</p>
                </div>
              ))}

              {result.red_flags.length > 0 && (
                <div className="a-block a-danger">
                  <h4>WARNINGS</h4>
                  <ul>{result.red_flags.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </div>
              )}
              {result.green_flags.length > 0 && (
                <div className="a-block a-safe">
                  <h4>POSITIVES</h4>
                  <ul>{result.green_flags.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </div>
              )}

              <div className="a-block a-final">
                <h4>CONCLUSION</h4>
                <p>{result.verdict}</p>
                <div className="risk-meter">
                  <span>THREAT</span>
                  <div className="rm-track">
                    <div className="rm-fill" style={{ width: `${result.score * 10}%` }} />
                  </div>
                  <span className="rm-val">{result.score}/10</span>
                </div>
              </div>
            </div>

            <div className="out-footer">
              Processed in {(result.timing_ms / 1000).toFixed(1)}s &middot; Powered by AXIOM
            </div>
          </section>
        )}
      </main>

      <footer className="bottom">
        <span>AXIOM &middot; $AXIOM &middot; </span>
        <a href="https://x.com/axiomscan" target="_blank" rel="noopener noreferrer">@axiomscan</a>
      </footer>
    </div>
  )
}

function fmt(v: number) {
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'
  if (v >= 1e3) return '$' + (v / 1e3).toFixed(2) + 'K'
  return '$' + v.toFixed(2)
}

function ScanStep({ label, delay }: { label: string; delay: number }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  if (!visible) return null
  return (
    <div className="scan-item">
      <span className="scan-dot" />
      <span>{label}</span>
    </div>
  )
}
