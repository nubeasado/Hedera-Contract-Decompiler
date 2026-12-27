/**
 * Function selector normalization, verified ABI extraction, versioned caching,
 * batch Sourcify 4byte resolution, and bounded concurrent 4byte.directory fallback.
 */

import { ethers } from 'ethers';

export const SELECTOR_CACHE_KEY = 'hedera-decompiler:selector-cache:v1';
export const SOURCIFY_LOOKUP_URL = 'https://api.4byte.sourcify.dev/signature-database/v1/lookup';
export const FOURBYTE_API_URL = 'https://www.4byte.directory/api/v1/signatures/';
export const BATCH_CHUNK_SIZE = 50;
export const FALLBACK_CONCURRENCY = 4;
export const DEFAULT_TIMEOUT_MS = 4000;

const SELECTOR_HEX_RE = /^[0-9a-f]{8}$/;

let memoryCache = new Map();
let cacheHydrated = false;

/**
 * Normalize a 4-byte function selector to a canonical bare lowercase 8-hex-char string.
 * Returns null for invalid inputs.
 * @param {unknown} selector
 * @returns {string | null}
 */
export function normalizeSelector(selector) {
  if (typeof selector !== 'string') return null;
  const cleaned = selector.trim().replace(/^0x/i, '').toLowerCase();
  return SELECTOR_HEX_RE.test(cleaned) ? cleaned : null;
}

/**
 * Extract canonical function signatures (e.g. `withdraw(address,address,uint256)`)
 * from a verified ABI array using ethers.Interface.
 * Keys are normalized bare lowercase 8-hex-character selectors.
 * @param {unknown} verifiedAbi
 * @returns {Record<string, string>}
 */
export function extractAbiSelectors(verifiedAbi) {
  const map = {};
  if (!Array.isArray(verifiedAbi) || verifiedAbi.length === 0) return map;

  try {
    const iface = new ethers.Interface(verifiedAbi);
    iface.forEachFunction((fn) => {
      const bare = normalizeSelector(fn.selector);
      if (bare) {
        map[bare] = fn.format('sighash');
      }
    });
  } catch {
    // Gracefully ignore malformed ABI definitions
  }

  return map;
}

function getStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function hydrateCache(customStorage) {
  if (cacheHydrated && customStorage === undefined) return;
  const storage = getStorage(customStorage);
  if (customStorage === undefined) {
    cacheHydrated = true;
  }
  if (!storage || typeof storage.getItem !== 'function') return;

  try {
    const raw = storage.getItem(SELECTOR_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;

    for (const [key, value] of Object.entries(parsed)) {
      const bare = normalizeSelector(key);
      if (bare && typeof value === 'string' && value.length > 0 && !memoryCache.has(bare)) {
        memoryCache.set(bare, value);
      }
    }
  } catch {
    // Ignore storage read or JSON parse errors
  }
}

function persistCacheEntries(entries, customStorage) {
  let updated = false;
  for (const [key, value] of Object.entries(entries)) {
    const bare = normalizeSelector(key);
    if (bare && typeof value === 'string' && value.length > 0) {
      if (memoryCache.get(bare) !== value) {
        memoryCache.set(bare, value);
        updated = true;
      }
    }
  }

  if (!updated) return;

  const storage = getStorage(customStorage);
  if (!storage || typeof storage.setItem !== 'function') return;

  try {
    const serialized = JSON.stringify(Object.fromEntries(memoryCache.entries()));
    storage.setItem(SELECTOR_CACHE_KEY, serialized);
  } catch {
    // Safely skip persistence when storage is unavailable or full (QuotaExceededError)
  }
}

/**
 * Reset in-memory selector cache (and optionally clear localStorage).
 * Intended primarily for testing.
 */
export function clearSelectorCache({ clearStorage = false, storage } = {}) {
  memoryCache = new Map();
  cacheHydrated = false;
  if (clearStorage) {
    const target = getStorage(storage);
    if (target && typeof target.removeItem === 'function') {
      try {
        target.removeItem(SELECTOR_CACHE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }
}

/**
 * Pick the best signature candidate from a Sourcify 4byte lookup entry array.
 * Prefers entries with `hasVerifiedContract: true`, then the first unfiltered match.
 * @param {unknown} entries
 * @returns {string | null}
 */
export function pickBestSourcifyMatch(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const valid = entries.filter(
    (entry) => entry && typeof entry.name === 'string' && entry.name.length > 0
  );
  if (valid.length === 0) return null;

  const verifiedUnfiltered = valid.find(
    (entry) => entry.hasVerifiedContract === true && !entry.filtered
  );
  if (verifiedUnfiltered) return verifiedUnfiltered.name;

  const verified = valid.find((entry) => entry.hasVerifiedContract === true);
  if (verified) return verified.name;

  const unfiltered = valid.find((entry) => !entry.filtered);
  if (unfiltered) return unfiltered.name;

  return null;
}

/**
 * Batch-resolve bare normalized selectors against api.4byte.sourcify.dev.
 * Chunks requests to stay safely under URL length limits.
 * @param {string[]} selectors - Unique bare lowercase 8-hex-char selectors
 * @param {object} [options]
 * @returns {Promise<{ resolved: Record<string, string>, unresolved: string[] }>}
 */
export async function fetchSourcifyBatch(
  selectors,
  { fetchFn = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS, chunkSize = BATCH_CHUNK_SIZE } = {}
) {
  const resolved = {};
  const unresolved = [];
  if (!selectors || selectors.length === 0 || typeof fetchFn !== 'function') {
    return { resolved, unresolved: [...(selectors || [])] };
  }

  for (let i = 0; i < selectors.length; i += chunkSize) {
    const chunk = selectors.slice(i, i + chunkSize);
    const queryParam = chunk.map((sel) => `0x${sel}`).join(',');
    const url = `${SOURCIFY_LOOKUP_URL}?function=${queryParam}&filter=true`;

    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        unresolved.push(...chunk);
        continue;
      }

      const data = await res.json();
      const fnMap = data?.result?.function;
      if (!fnMap || typeof fnMap !== 'object') {
        unresolved.push(...chunk);
        continue;
      }

      // Build case-insensitive lookup map for returned keys
      const normalizedFnMap = {};
      for (const [k, v] of Object.entries(fnMap)) {
        const bare = normalizeSelector(k);
        if (bare) normalizedFnMap[bare] = v;
      }

      for (const sel of chunk) {
        const match = pickBestSourcifyMatch(normalizedFnMap[sel]);
        if (match) {
          resolved[sel] = match;
        } else {
          unresolved.push(sel);
        }
      }
    } catch {
      unresolved.push(...chunk);
    }
  }

  return { resolved, unresolved };
}

/**
 * Fallback resolver using bounded concurrent requests to 4byte.directory.
 * @param {string[]} selectors - Unique bare lowercase 8-hex-char selectors
 * @param {object} [options]
 * @returns {Promise<Record<string, string>>}
 */
export async function fetch4byteFallback(
  selectors,
  {
    fetchFn = globalThis.fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    concurrency = FALLBACK_CONCURRENCY,
  } = {}
) {
  const resolved = {};
  if (!selectors || selectors.length === 0 || typeof fetchFn !== 'function') {
    return resolved;
  }

  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), selectors.length);

  async function worker() {
    while (cursor < selectors.length) {
      const idx = cursor++;
      const sel = selectors[idx];
      try {
        const res = await fetchFn(
          `${FOURBYTE_API_URL}?hex_signature=0x${sel}`,
          { signal: AbortSignal.timeout(timeoutMs) }
        );
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data?.results) && data.results.length > 0) {
          const bestMatch = data.results
            .slice()
            .sort((a, b) => (a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER))[0];
          if (bestMatch && typeof bestMatch.text_signature === 'string' && bestMatch.text_signature.length > 0) {
            resolved[sel] = bestMatch.text_signature;
          }
        }
      } catch {
        // Best-effort fallback
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return resolved;
}

/**
 * Resolve an array of selectors (bare or 0x-prefixed) to human-readable signatures.
 * Resolution order:
 *   1. Verified ABI (0 network requests)
 *   2. In-memory + versioned localStorage cache (0 network requests)
 *   3. Chunked batch GET to api.4byte.sourcify.dev
 *   4. Bounded concurrent fallback to 4byte.directory for misses or batch errors
 *
 * Returns a map keyed by normalized bare lowercase 8-hex-character selectors.
 * @param {string[]} selectors
 * @param {object} [options]
 * @returns {Promise<Record<string, string>>}
 */
export async function resolveSelectors(
  selectors,
  {
    verifiedAbi = null,
    fetchFn = globalThis.fetch,
    storage,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    chunkSize = BATCH_CHUNK_SIZE,
    concurrency = FALLBACK_CONCURRENCY,
  } = {}
) {
  const results = {};
  if (!Array.isArray(selectors) || selectors.length === 0) return results;

  // Normalize and deduplicate selectors
  const uniqueSelectors = [];
  const seen = new Set();
  for (const raw of selectors) {
    const bare = normalizeSelector(raw);
    if (bare && !seen.has(bare)) {
      seen.add(bare);
      uniqueSelectors.push(bare);
    }
  }
  if (uniqueSelectors.length === 0) return results;

  // 1. Short-circuit from verified ABI
  const abiMap = extractAbiSelectors(verifiedAbi);
  const remainingAfterAbi = [];
  for (const sel of uniqueSelectors) {
    if (abiMap[sel]) {
      results[sel] = abiMap[sel];
    } else {
      remainingAfterAbi.push(sel);
    }
  }
  if (remainingAfterAbi.length === 0) return results;

  // 2. Check in-memory / localStorage cache
  hydrateCache(storage);
  const uncached = [];
  for (const sel of remainingAfterAbi) {
    const cached = memoryCache.get(sel);
    if (cached) {
      results[sel] = cached;
    } else {
      uncached.push(sel);
    }
  }
  if (uncached.length === 0) return results;

  // 3. Batch lookup via Sourcify 4byte
  const { resolved: batchResolved, unresolved } = await fetchSourcifyBatch(uncached, {
    fetchFn,
    timeoutMs,
    chunkSize,
  });
  Object.assign(results, batchResolved);
  persistCacheEntries(batchResolved, storage);

  // 4. Bounded concurrent fallback to 4byte.directory only for unresolved selectors
  if (unresolved.length > 0) {
    const fallbackResolved = await fetch4byteFallback(unresolved, {
      fetchFn,
      timeoutMs,
      concurrency,
    });
    Object.assign(results, fallbackResolved);
    persistCacheEntries(fallbackResolved, storage);
  }

  return results;
}
