/**
 * Hedera Mirror Node REST API client.
 * Public API — no auth required, CORS enabled.
 */

const MIRROR_NODES = {
  mainnet: 'https://mainnet.mirrornode.hedera.com',
  testnet: 'https://testnet.mirrornode.hedera.com',
  previewnet: 'https://previewnet.mirrornode.hedera.com',
};

/**
 * Detect what kind of input the user provided.
 * Returns: 'hedera-id' | 'evm-address' | 'hedera-tx-id' | 'tx-hash' | 'bytecode' | 'unknown'
 */
export function detectInputType(input) {
  const trimmed = input.trim();
  // Hedera contract ID: 0.0.XXXXX
  if (/^\d+\.\d+\.\d+$/.test(trimmed)) return 'hedera-id';
  // Hedera transaction ID: 0.0.XXXXX-SECS-NANOS (dash) or 0.0.XXXXX@SECS.NANOS (at)
  if (/^\d+\.\d+\.\d+-\d+-\d+$/.test(trimmed)) return 'hedera-tx-id';
  if (/^\d+\.\d+\.\d+@\d+\.\d+$/.test(trimmed))  return 'hedera-tx-id';
  // EVM address: 0x + 40 hex chars
  if (/^0x[0-9a-fA-F]{40}$/.test(trimmed)) return 'evm-address';
  // EVM tx hash: optional 0x + 64 hex chars (32 bytes — standard)
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(trimmed)) return 'tx-hash';
  // Hedera-native tx hash: optional 0x + 96 hex chars (48 bytes — shown on HashScan)
  if (/^(0x)?[0-9a-fA-F]{96}$/.test(trimmed)) return 'tx-hash';
  // Raw bytecode: optional 0x prefix + ≥20 hex chars (at least 10 bytes)
  if (/^(0x)?[0-9a-fA-F]{20,}$/.test(trimmed)) return 'bytecode';
  return 'unknown';
}

/**
 * Normalize a Hedera contract ID or EVM address for API lookup.
 * The Mirror Node accepts both `0.0.XXXXX` and EVM `0x...` addresses.
 */
function normalizeIdentifier(input) {
  return input.trim();
}

/**
 * Fetch contract metadata + bytecode from Mirror Node.
 * @param {string} input - Hedera ID, EVM address, or raw bytecode
 * @param {string} network - 'mainnet' | 'testnet' | 'previewnet'
 * @returns {Promise<ContractInfo>}
 */
export async function fetchContract(input, network = 'mainnet') {
  const inputType = detectInputType(input);

  if (inputType === 'bytecode') {
    // Raw bytecode — no network fetch needed
    const hex = input.trim().startsWith('0x') ? input.trim() : `0x${input.trim()}`;
    return {
      inputType: 'bytecode',
      runtime_bytecode: hex,
      bytecode: hex,
      effective_bytecode: hex,
      contract_id: null,
      evm_address: null,
      memo: null,
      created_timestamp: null,
      file_id: null,
      verified: false,
      verified_source: null,
    };
  }

  if (inputType === 'unknown') {
    throw new Error('Unrecognised input. Paste a Hedera contract ID (0.0.XXXXX), an EVM address (0x...), or raw hex bytecode.');
  }

  const base = MIRROR_NODES[network];
  if (!base) throw new Error(`Unknown network: ${network}`);

  const identifier = normalizeIdentifier(input);
  const url = `${base}/api/v1/contracts/${identifier}`;

  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    throw new Error(`Network error contacting Mirror Node: ${err.message}`);
  }

  if (res.status === 404) {
    throw new Error(`Contract not found on ${network}. Check the address or try a different network.`);
  }
  if (!res.ok) {
    throw new Error(`Mirror Node returned ${res.status}: ${res.statusText}`);
  }

  const data = await res.json();

  // Prefer runtime_bytecode (post-deployment), fall back to bytecode
  const bytecode = data.runtime_bytecode || data.bytecode || null;

  if (!bytecode || bytecode === '0x' || bytecode === '') {
    throw new Error(`No bytecode found for this contract. It may be a native Hedera account, not a smart contract.`);
  }

  // Check Sourcify for verified source, ABI & metadata
  let verified = false;
  let verified_source = null;
  let verified_abi = null;
  let compiler_version = null;
  if (data.evm_address) {
    const sourcifyResult = await checkSourcify(data.evm_address, network);
    verified = sourcifyResult.verified;
    verified_source = sourcifyResult.source;
    verified_abi = sourcifyResult.abi;
    compiler_version = sourcifyResult.compilerVersion;
  }

  return {
    inputType,
    runtime_bytecode: data.runtime_bytecode || null,
    bytecode: data.bytecode || null,
    effective_bytecode: bytecode,
    contract_id: data.contract_id || null,
    evm_address: data.evm_address || null,
    memo: data.memo || null,
    created_timestamp: data.created_timestamp || null,
    file_id: data.file_id || null,
    auto_renew_period: data.auto_renew_period || null,
    verified,
    verified_source,
    verified_abi,
    compiler_version,
    raw: data,
  };
}

/**
 * Check Sourcify (v2 API) for verified contract source, ABI & metadata.
 * Hedera Mainnet chain ID: 295, Testnet: 296, Previewnet: 297
 */
async function checkSourcify(evmAddress, network) {
  const chainIds = { mainnet: 295, testnet: 296, previewnet: 297 };
  const chainId = chainIds[network];
  if (!chainId) return { verified: false, source: null, abi: null, compilerVersion: null };

  const addr = evmAddress.toLowerCase();

  try {
    const url = `https://sourcify.dev/server/v2/contract/${chainId}/${addr}?fields=abi,sources,metadata`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      const matchType = data.match || data.runtimeMatch;
      if (matchType === 'exact_match' || matchType === 'partial_match') {
        let combinedSource = '';
        if (data.sources && typeof data.sources === 'object') {
          const files = Object.entries(data.sources);
          combinedSource = files.map(([filename, fileObj]) => `// File: ${filename}\n${fileObj.content || ''}`).join('\n\n');
        }
        return {
          verified: true,
          matchType,
          source: combinedSource || null,
          abi: data.abi || null,
          compilerVersion: data.metadata?.compiler?.version || null,
        };
      }
    }
  } catch {
    // Sourcify check is best-effort — don't fail the whole request
  }

  return { verified: false, source: null, abi: null, compilerVersion: null };
}

/**
 * Fetch contract call transaction results.
 * Accepts:
 *   - 64-char EVM tx hash (0x or bare)
 *   - 96-char Hedera-native tx hash (0x or bare) — looked up via timestamp
 *   - Hedera tx ID: 0.0.ACCOUNT-SECS-NANOS or 0.0.ACCOUNT@SECS.NANOS
 */
export async function fetchTransaction(hashOrTxId, network = 'mainnet') {
  const base = MIRROR_NODES[network];
  if (!base) throw new Error(`Unknown network: ${network}`);

  const inputType = detectInputType(hashOrTxId);

  // ── Hedera tx ID path ──────────────────────────────────────────────
  if (inputType === 'hedera-tx-id') {
    // Normalise to dash format: 0.0.ACCOUNT-SECS-NANOS
    const normalised = hashOrTxId.includes('@')
      ? hashOrTxId.replace('@', '-').replace(/\.(?=\d+$)/, '-')
      : hashOrTxId;

    let txRes, txData;
    try {
      txRes = await fetch(`${base}/api/v1/transactions/${normalised}`);
    } catch (err) {
      throw new Error(`Network error contacting Mirror Node: ${err.message}`);
    }
    if (txRes.status === 404) throw new Error(`Transaction not found: ${normalised}`);
    if (!txRes.ok) throw new Error(`Mirror Node returned ${txRes.status}: ${txRes.statusText}`);
    txData = await txRes.json();
    const tx = txData.transactions?.[0];
    if (!tx) throw new Error('Transaction not found.');

    // Look for contract results at this consensus timestamp
    const timestamp = tx.consensus_timestamp;
    const resultsRes = await fetch(`${base}/api/v1/contracts/results?timestamp=${timestamp}&limit=5`);
    const resultsData = resultsRes.ok ? await resultsRes.json() : { results: [] };
    const result = resultsData.results?.[0];
    if (!result) {
      throw new Error(
        `This transaction (${tx.name}) is not a contract call. ` +
        `Only smart contract calls can be decoded. Try pasting the EVM tx hash from HashScan instead.`
      );
    }

    return {
      contract_id: result.contract_id,
      evm_address: result.to,
      function_parameters: result.function_parameters,
      hash: result.hash,
      raw: result,
    };
  }

  // ── EVM hash / Hedera-native hash path ────────────────────────────
  let hash = hashOrTxId.trim();
  if (hash.length === 96 || hash.length === 98) {
    // 48-byte Hedera-native hash: can't be queried directly at /contracts/results.
    // Use the /transactions endpoint to get the consensus timestamp, then resolve.
    const hexHash = hash.startsWith('0x') ? hash : '0x' + hash;
    throw new Error(
      `HashScan-style transaction hashes (${hexHash.slice(0, 12)}...) are not queryable directly. ` +
      `Please use the EVM transaction hash (64 hex chars) from the \u201cEthereum Tx Hash\u201d field on HashScan, ` +
      `or paste the Hedera transaction ID (e.g. 0.0.12345-1234567890-000000000).`
    );
  }

  const formattedHash = hash.startsWith('0x') ? hash : `0x${hash}`;
  const url = `${base}/api/v1/contracts/results/${formattedHash}`;

  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    throw new Error(`Network error contacting Mirror Node: ${err.message}`);
  }

  if (res.status === 404) {
    throw new Error(`Transaction not found on ${network}. Ensure it was a contract call and the network is correct.`);
  }
  if (!res.ok) {
    throw new Error(`Mirror Node returned ${res.status}: ${res.statusText}`);
  }

  const data = await res.json();
  return {
    contract_id: data.contract_id,
    evm_address: data.to,
    function_parameters: data.function_parameters,
    hash: data.hash,
    raw: data,
  };
}

/**
 * Fetch contract state (storage slots).
 */
export async function fetchContractState(identifier, network = 'mainnet') {
  const base = MIRROR_NODES[network];
  if (!base) return [];
  const url = `${base}/api/v1/contracts/${identifier}/state`;
  
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return data.state || [];
  } catch (err) {
    return [];
  }
}

export { MIRROR_NODES };
