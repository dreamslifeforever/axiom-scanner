const RPC = 'https://api.mainnet-beta.solana.com'

export interface OnchainData {
  mint_authority_revoked: boolean
  freeze_authority_revoked: boolean
  supply: number
  decimals: number
  deployer: string
  deployer_age_days: number
  deployer_token_count: number
  bundle_detected: boolean
}

async function rpc(method: string, params: unknown[]) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(12000),
  })
  const json = await res.json()
  if (json.error) throw new Error(json.error.message)
  return json.result
}

export async function fetchOnchainData(ca: string): Promise<OnchainData> {
  const result: OnchainData = {
    mint_authority_revoked: false, freeze_authority_revoked: false,
    supply: 0, decimals: 0, deployer: '',
    deployer_age_days: 0, deployer_token_count: 0, bundle_detected: false,
  }

  try {
    const mintInfo = await rpc('getAccountInfo', [ca, { encoding: 'jsonParsed' }]).catch(() => null)

    if (mintInfo?.value?.data?.parsed?.info) {
      const info = mintInfo.value.data.parsed.info
      result.decimals = info.decimals ?? 0
      result.supply = parseFloat(info.supply ?? '0') / Math.pow(10, result.decimals)
      result.mint_authority_revoked = !info.mintAuthority
      result.freeze_authority_revoked = !info.freezeAuthority
    }

    try {
      const sigs = await rpc('getSignaturesForAddress', [ca, { limit: 20 }])
      if (sigs?.length > 0) {
        const oldestSig = sigs[sigs.length - 1].signature
        const tx = await rpc('getTransaction', [
          oldestSig,
          { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
        ])
        if (tx?.transaction?.message?.accountKeys) {
          const keys = tx.transaction.message.accountKeys
          const first = keys[0]
          result.deployer = typeof first === 'string' ? first : first?.pubkey ?? ''

          if (result.deployer) {
            const depSigs = await rpc('getSignaturesForAddress', [result.deployer, { limit: 30 }])
            result.deployer_token_count = depSigs?.length ?? 0
            if (depSigs?.length > 0) {
              const oldest = depSigs[depSigs.length - 1]
              if (oldest?.blockTime) {
                result.deployer_age_days = (Date.now() / 1000 - oldest.blockTime) / 86400
              }
            }
          }
        }

        if (sigs.length >= 6) {
          const firstSlots = sigs.slice(0, 10).map((s: { slot: number }) => s.slot)
          const slotCounts = new Map<number, number>()
          for (const slot of firstSlots) {
            slotCounts.set(slot, (slotCounts.get(slot) ?? 0) + 1)
          }
          for (const count of slotCounts.values()) {
            if (count >= 3) { result.bundle_detected = true; break }
          }
        }
      }
    } catch { /* deployer forensics optional */ }
  } catch { /* on-chain failed */ }

  return result
}
