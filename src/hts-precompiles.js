/**
 * Hedera system contract (precompile) lookup table.
 * These are native network services at reserved EVM addresses.
 * They have no deployable bytecode — calls to them are intercepted
 * at the consensus layer and routed to HAPI.
 */

const PRECOMPILES = {
  // Hedera Token Service — token create/transfer/manage/associate
  '0x0000000000000000000000000000000000000167': {
    name: 'HTS',
    fullName: 'Hedera Token Service',
    color: '#7c5cfc',
    description: 'Native Hedera Token Service. Handles fungible token and NFT operations: create, transfer, associate, dissociate, approve, mint, burn, wipe, freeze, KYC, and more.',
    docsUrl: 'https://docs.hedera.com/hedera/sdks-and-apis/hedera-api/token-service',
    methods: {
      '0x49146bde': 'transferTokens(address,address[],int64[])',
      '0x2c4ba191': 'transferNFTs(address,address[],address[],int64[])',
      '0xeca36917': 'transferToken(address,address,address,int64)',
      '0x5cfc9011': 'transferNFT(address,address,address,int64)',
      '0x278e0b88': 'createFungibleToken(tuple,uint)',
      '0xd9580ffa': 'createNonFungibleToken(tuple)',
      '0x9dc711e0': 'createFungibleTokenWithCustomFees(tuple,uint,tuple[],tuple[])',
      '0xabb54eb5': 'createNonFungibleTokenWithCustomFees(tuple,tuple[],tuple[])',
      '0x0e71804f': 'approveNFT(address,address,uint256)',
      '0x7336aaf0': 'setApprovalForAll(address,address,bool)',
      '0x5a7dd4f4': 'allowance(address,address,address)',
      '0x4d8fdd6d': 'approve(address,address,uint256)',
      '0x9632a0c2': 'associateTokens(address,address[])',
      '0x49146bde': 'dissociateTokens(address,address[])',
      '0x2b79805d': 'isApprovedForAll(address,address,address)',
      '0x46de0fb1': 'mintToken(address,uint64,bytes[])',
      '0xacb9cff9': 'burnToken(address,uint64,int64[])',
      '0x3b3bff0f': 'deleteToken(address)',
      '0xf069f712': 'freezeToken(address,address)',
      '0x52f91387': 'unfreezeToken(address,address)',
      '0x8f8d7f99': 'wipeTokenAccount(address,address,uint32)',
    }
  },

  // Exchange Rate — HBAR ↔ USD tinycents
  '0x0000000000000000000000000000000000000168': {
    name: 'ExchangeRate',
    fullName: 'Exchange Rate System Contract',
    color: '#f59e0b',
    icon: '💱',
    description: 'Provides access to the network consensus exchange rate between HBAR and USD tinycents. Used for fee calculations and price-denominated logic.',
    docsUrl: 'https://docs.hedera.com/hedera/core-concepts/smart-contracts/system-smart-contracts/exchange-rate-system-contract',
    methods: {
      '0x43a88769': 'tinycentsToTinybars(uint256)',
      '0x2e3cff6a': 'tinybarsToTinycents(uint256)',
    }
  },

  // PRNG — on-chain pseudorandom number generation
  '0x0000000000000000000000000000000000000169': {
    name: 'PRNG',
    fullName: 'Pseudorandom Number Generator',
    color: '#10b981',
    icon: '🎲',
    description: 'Provides pseudorandom number generation using network-level entropy. Useful for on-chain randomness in games, NFT reveals, and lotteries.',
    docsUrl: 'https://docs.hedera.com/hedera/core-concepts/smart-contracts/system-smart-contracts/pseudorandom-number-generator-prng-system-contract',
    methods: {
      '0xd83bf9a1': 'getPseudorandomSeed()',
    }
  },

  // Hedera Account Service
  '0x000000000000000000000000000000000000016a': {
    name: 'HAS',
    fullName: 'Hedera Account Service',
    color: '#06b6d4',
    icon: '👤',
    description: 'Hedera Account Service. Provides account-level operations including HBAR allowances, authorizations, and account metadata.',
    docsUrl: 'https://docs.hedera.com/hedera/core-concepts/smart-contracts/system-smart-contracts',
    methods: {
      '0x86aff07c': 'hbarAllowance(address,address)',
      '0xa8ecde7d': 'hbarApprove(address,address,int256)',
    }
  },

  // ERC-20 / ERC-721 HTS proxy pattern — tokens deployed via HTS
  // have these as their implementation addresses
};

/**
 * Given a full 20-byte EVM address (lowercase, 0x-prefixed),
 * returns the precompile descriptor or null.
 */
export function resolvePrecompile(address) {
  if (!address) return null;
  const normalized = address.toLowerCase();
  // Try full address
  if (PRECOMPILES[normalized]) return PRECOMPILES[normalized];
  // Try short form match (e.g. 0x167)
  for (const [key, val] of Object.entries(PRECOMPILES)) {
    if (key.endsWith(normalized.replace('0x', '').replace(/^0+/, ''))) {
      return val;
    }
  }
  return null;
}

/**
 * Tries to resolve a 4-byte method selector within a precompile's
 * known method table.
 */
export function resolvePrecompileMethod(precompile, selector) {
  if (!precompile?.methods) return null;
  return precompile.methods[selector.toLowerCase()] || null;
}

export { PRECOMPILES };
