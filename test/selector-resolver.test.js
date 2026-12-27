import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import {
  SELECTOR_CACHE_KEY,
  SOURCIFY_LOOKUP_URL,
  FOURBYTE_API_URL,
  normalizeSelector,
  extractAbiSelectors,
  pickBestSourcifyMatch,
  clearSelectorCache,
  resolveSelectors,
} from '../src/selector-resolver.js';
import { annotateOutput, decompile } from '../src/decompiler.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    _store: store,
  };
}

function makeJsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

const WHBAR_ABI = [
  {
    type: 'function',
    name: 'withdraw',
    inputs: [
      { name: 'src', type: 'address' },
      { name: 'dst', type: 'address' },
      { name: 'wad', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'deposit',
    inputs: [],
    outputs: [],
    stateMutability: 'payable',
  },
  {
    type: 'event',
    name: 'Deposit',
    inputs: [{ name: 'dst', type: 'address', indexed: true }],
  },
];

describe('normalizeSelector', () => {
  it('normalizes bare, 0x-prefixed, and uppercase selectors to lowercase 8-hex keys', () => {
    assert.equal(normalizeSelector('a9059cbb'), 'a9059cbb');
    assert.equal(normalizeSelector('0xa9059cbb'), 'a9059cbb');
    assert.equal(normalizeSelector('0XA9059CBB'), 'a9059cbb');
    assert.equal(normalizeSelector('  0xD9CAED12  '), 'd9caed12');
  });

  it('rejects invalid selectors', () => {
    assert.equal(normalizeSelector(''), null);
    assert.equal(normalizeSelector('0x1234'), null);
    assert.equal(normalizeSelector('0x1234567890'), null);
    assert.equal(normalizeSelector('zzzzzzzz'), null);
    assert.equal(normalizeSelector(null), null);
    assert.equal(normalizeSelector(12345678), null);
  });
});

describe('extractAbiSelectors', () => {
  it('extracts canonical function signatures via ethers.Interface', () => {
    const map = extractAbiSelectors(WHBAR_ABI);
    assert.equal(map['d9caed12'], 'withdraw(address,address,uint256)');
    assert.equal(map['d0e30db0'], 'deposit()');
    assert.equal(Object.keys(map).length, 2);
  });

  it('returns empty map for missing or malformed ABIs without throwing', () => {
    assert.deepEqual(extractAbiSelectors(null), {});
    assert.deepEqual(extractAbiSelectors([]), {});
    assert.deepEqual(extractAbiSelectors([{ type: 'function', name: 123 }]), {});
  });
});

describe('pickBestSourcifyMatch', () => {
  it('prefers hasVerifiedContract: true over unverified entries', () => {
    const entries = [
      { name: 'fakeFunc(uint256)', filtered: false, hasVerifiedContract: false },
      { name: 'transfer(address,uint256)', filtered: false, hasVerifiedContract: true },
    ];
    assert.equal(pickBestSourcifyMatch(entries), 'transfer(address,uint256)');
  });

  it('falls back to first unfiltered entry when none have verified contracts', () => {
    const entries = [
      { name: 'spamFunc()', filtered: true, hasVerifiedContract: false },
      { name: 'realFunc(uint256)', filtered: false, hasVerifiedContract: false },
    ];
    assert.equal(pickBestSourcifyMatch(entries), 'realFunc(uint256)');
  });

  it('returns null for null, empty, or all-filtered entries', () => {
    assert.equal(pickBestSourcifyMatch(null), null);
    assert.equal(pickBestSourcifyMatch([]), null);
    assert.equal(
      pickBestSourcifyMatch([{ name: 'spam()', filtered: true, hasVerifiedContract: false }]),
      null
    );
  });
});

describe('resolveSelectors', () => {
  beforeEach(() => {
    clearSelectorCache();
  });

  it('short-circuits verified ABI with 0 network requests and deduplicates variants', async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      throw new Error('Should not be called');
    };

    const result = await resolveSelectors(
      ['d9caed12', '0xD9CAED12', 'd0e30db0', '0xd0e30db0'],
      { verifiedAbi: WHBAR_ABI, fetchFn, storage: null }
    );

    assert.equal(calls, 0);
    assert.deepEqual(result, {
      d9caed12: 'withdraw(address,address,uint256)',
      d0e30db0: 'deposit()',
    });
  });

  it('deduplicates bare and 0x-prefixed selectors into one Sourcify batch request', async () => {
    const requestedUrls = [];
    const fetchFn = async (url, init) => {
      requestedUrls.push(url);
      assert.ok(init?.signal, 'AbortSignal timeout must be passed');
      return makeJsonResponse({
        ok: true,
        result: {
          function: {
            '0xa9059cbb': [{ name: 'transfer(address,uint256)', filtered: false, hasVerifiedContract: true }],
            '0x70a08231': [{ name: 'balanceOf(address)', filtered: false, hasVerifiedContract: true }],
          },
        },
      });
    };

    const storage = createMemoryStorage();
    const result = await resolveSelectors(
      ['a9059cbb', '0xa9059cbb', '0xA9059CBB', '70a08231', '0x70a08231'],
      { fetchFn, storage }
    );

    assert.equal(requestedUrls.length, 1);
    assert.equal(
      requestedUrls[0],
      `${SOURCIFY_LOOKUP_URL}?function=0xa9059cbb,0x70a08231&filter=true`
    );
    assert.deepEqual(result, {
      a9059cbb: 'transfer(address,uint256)',
      '70a08231': 'balanceOf(address)',
    });
  });

  it('chunks large selector lists to stay under URL length limits', async () => {
    const selectors = Array.from({ length: 120 }, (_, i) => i.toString(16).padStart(8, '0'));
    const requestedUrls = [];

    const fetchFn = async (url) => {
      requestedUrls.push(url);
      const parsed = new URL(url);
      const list = parsed.searchParams.get('function').split(',');
      const fnMap = {};
      for (const s of list) {
        fnMap[s] = [{ name: `fn_${s.slice(2)}()`, filtered: false, hasVerifiedContract: true }];
      }
      return makeJsonResponse({ ok: true, result: { function: fnMap } });
    };

    const result = await resolveSelectors(selectors, { fetchFn, storage: null });
    assert.equal(requestedUrls.length, 3); // 50 + 50 + 20
    assert.equal(Object.keys(result).length, 120);
  });

  it('serves repeat lookups from in-memory and versioned localStorage cache with 0 network requests', async () => {
    let calls = 0;
    const storage = createMemoryStorage();

    const fetchFn = async () => {
      calls++;
      return makeJsonResponse({
        ok: true,
        result: {
          function: {
            '0xa9059cbb': [{ name: 'transfer(address,uint256)', filtered: false, hasVerifiedContract: true }],
          },
        },
      });
    };

    // First call populates memory + localStorage
    const first = await resolveSelectors(['a9059cbb'], { fetchFn, storage });
    assert.equal(calls, 1);
    assert.equal(first['a9059cbb'], 'transfer(address,uint256)');
    assert.ok(storage.getItem(SELECTOR_CACHE_KEY));

    // Same session: served from memory cache
    const second = await resolveSelectors(['0xa9059cbb'], { fetchFn, storage });
    assert.equal(calls, 1);
    assert.equal(second['a9059cbb'], 'transfer(address,uint256)');

    // Simulated browser reload: clear memory cache, keep localStorage
    clearSelectorCache({ clearStorage: false });
    const third = await resolveSelectors(['a9059cbb'], { fetchFn, storage });
    assert.equal(calls, 1);
    assert.equal(third['a9059cbb'], 'transfer(address,uint256)');
  });

  it('handles storage QuotaExceededError and corrupt JSON safely without failing', async () => {
    const brokenStorage = {
      getItem() {
        return '{invalid-json';
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    const fetchFn = async () =>
      makeJsonResponse({
        ok: true,
        result: {
          function: {
            '0xa9059cbb': [{ name: 'transfer(address,uint256)', filtered: false, hasVerifiedContract: true }],
          },
        },
      });

    const result = await resolveSelectors(['a9059cbb'], { fetchFn, storage: brokenStorage });
    assert.equal(result['a9059cbb'], 'transfer(address,uint256)');
  });

  it('does not permanently cache failed or empty lookup responses', async () => {
    let batchCalls = 0;
    let fallbackCalls = 0;
    const storage = createMemoryStorage();

    const failingFetch = async (url) => {
      if (url.startsWith(SOURCIFY_LOOKUP_URL)) {
        batchCalls++;
        return makeJsonResponse({ ok: true, result: { function: { '0x11223344': null } } });
      }
      fallbackCalls++;
      return makeJsonResponse({ results: [] });
    };

    const first = await resolveSelectors(['11223344'], { fetchFn: failingFetch, storage });
    assert.deepEqual(first, {});
    assert.equal(batchCalls, 1);
    assert.equal(fallbackCalls, 1);
    assert.equal(storage.getItem(SELECTOR_CACHE_KEY), null);

    // Subsequent lookup retries and resolves once available
    const succeedingFetch = async (url) => {
      if (url.startsWith(SOURCIFY_LOOKUP_URL)) {
        batchCalls++;
        return makeJsonResponse({
          ok: true,
          result: {
            function: {
              '0x11223344': [{ name: 'newlyRegistered()', filtered: false, hasVerifiedContract: true }],
            },
          },
        });
      }
      throw new Error('Fallback should not be called');
    };

    const second = await resolveSelectors(['11223344'], { fetchFn: succeedingFetch, storage });
    assert.equal(batchCalls, 2);
    assert.equal(second['11223344'], 'newlyRegistered()');
  });

  it('falls back to bounded concurrent 4byte.directory requests (max 4 in-flight) on HTTP 500', async () => {
    const selectors = Array.from({ length: 10 }, (_, i) => `aa00000${i}`);
    let inFlight = 0;
    let maxInFlight = 0;
    let fallbackCount = 0;

    const fetchFn = async (url, init) => {
      assert.ok(init?.signal, 'AbortSignal timeout must be passed');
      if (url.startsWith(SOURCIFY_LOOKUP_URL)) {
        return makeJsonResponse({ error: 'Internal Server Error' }, 500);
      }

      assert.ok(url.startsWith(FOURBYTE_API_URL));
      fallbackCount++;
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight--;

      const sel = new URL(url).searchParams.get('hex_signature').replace(/^0x/, '');
      return makeJsonResponse({
        results: [
          { id: 200, text_signature: `newer_${sel}()` },
          { id: 100, text_signature: `oldest_${sel}()` },
        ],
      });
    };

    const start = Date.now();
    const result = await resolveSelectors(selectors, { fetchFn, storage: null });
    const elapsed = Date.now() - start;

    assert.equal(fallbackCount, 10);
    assert.ok(maxInFlight <= 4, `Expected maxInFlight <= 4, got ${maxInFlight}`);
    assert.ok(maxInFlight >= 2, `Expected concurrent fallback requests, got maxInFlight=${maxInFlight}`);
    // Without the old 200ms serial sleep (which would take >2000ms), 10 requests at 20ms with concurrency 4 finish fast
    assert.ok(elapsed < 500, `Expected concurrent fallback without 200ms sleep, took ${elapsed}ms`);
    assert.equal(result['aa000000'], 'oldest_aa000000()');
    assert.equal(result['aa000009'], 'oldest_aa000009()');
  });

  it('falls back to 4byte.directory only for missing selectors or on batch timeout', async () => {
    const fallbackRequested = [];
    const fetchFn = async (url) => {
      if (url.startsWith(SOURCIFY_LOOKUP_URL)) {
        return makeJsonResponse({
          ok: true,
          result: {
            function: {
              '0xa9059cbb': [{ name: 'transfer(address,uint256)', filtered: false, hasVerifiedContract: true }],
              '0xdeadbeef': null,
            },
          },
        });
      }
      fallbackRequested.push(url);
      return makeJsonResponse({
        results: [{ id: 1, text_signature: 'rareFunc()' }],
      });
    };

    const result = await resolveSelectors(['a9059cbb', 'deadbeef'], { fetchFn, storage: null });
    assert.equal(fallbackRequested.length, 1);
    assert.ok(fallbackRequested[0].includes('0xdeadbeef'));
    assert.deepEqual(result, {
      a9059cbb: 'transfer(address,uint256)',
      deadbeef: 'rareFunc()',
    });
  });

  it('falls back to 4byte.directory when batch request throws/times out', async () => {
    const fetchFn = async (url) => {
      if (url.startsWith(SOURCIFY_LOOKUP_URL)) {
        const err = new Error('The operation was aborted due to timeout');
        err.name = 'TimeoutError';
        throw err;
      }
      return makeJsonResponse({
        results: [{ id: 1, text_signature: 'deposit()' }],
      });
    };

    const result = await resolveSelectors(['d0e30db0'], { fetchFn, storage: null });
    assert.deepEqual(result, { d0e30db0: 'deposit()' });
  });
});

describe('annotateOutput', () => {
  it('annotates bare and 0x-prefixed selectors once without double-annotating or touching addresses', () => {
    const code = [
      'if ((0xd9caed12 > local0) == 0) {',
      '  function d9caed12() public {}',
      '  address a = 0x000000000000000000000000d9caed1200000000;',
      '}',
    ].join('\n');

    const selectorMap = { d9caed12: 'withdraw(address,uint256)' };
    const once = annotateOutput(code, selectorMap);
    assert.ok(once.includes('0xd9caed12 /* withdraw(address,uint256) */'));
    assert.ok(once.includes('function d9caed12 /* withdraw(address,uint256) */()'));
    assert.ok(
      once.includes('0x000000000000000000000000d9caed1200000000;'),
      'Address literals must not be modified'
    );

    // Calling annotateOutput again must not double-annotate
    const twice = annotateOutput(once, selectorMap);
    assert.equal(twice, once);
  });
});

describe('decompile integration & decodeTransaction compatibility', () => {
  const originalSevm = globalThis.sevm;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearSelectorCache();
    globalThis.sevm = {
      Contract: class MockContract {
        constructor() {
          this.functions = {
            d9caed12: {},
            d0e30db0: {},
          };
        }
        isERC() {
          return false;
        }
        solidify() {
          return 'if (0xd9caed12 == sig) { /* dispatch */ }';
        }
      },
    };
  });

  afterEach(() => {
    globalThis.sevm = originalSevm;
    globalThis.fetch = originalFetch;
  });

  it('keeps bare selector keys in result.functions and issues 0 fetches with verified ABI', async () => {
    let fetchCalls = 0;
    globalThis.fetch = async () => {
      fetchCalls++;
      throw new Error('Should not fetch for verified ABI');
    };

    const result = await decompile('0x6080604052', WHBAR_ABI);
    assert.equal(fetchCalls, 0);
    assert.deepEqual(result.functions, [
      { selector: 'd9caed12', name: 'withdraw(address,address,uint256)' },
      { selector: 'd0e30db0', name: 'deposit()' },
    ]);
    assert.ok(result.pseudocode.includes('0xd9caed12 /* withdraw(address,address,uint256) */'));
  });

  it('decodes calldata identically for verified and unverified contracts', async () => {
    globalThis.fetch = async () =>
      makeJsonResponse({
        ok: true,
        result: {
          function: {
            '0xd9caed12': [{ name: 'withdraw(address,address,uint256)', filtered: false, hasVerifiedContract: true }],
            '0xd0e30db0': [{ name: 'deposit()', filtered: false, hasVerifiedContract: true }],
          },
        },
      });

    const verifiedResult = await decompile('0x6080604052', WHBAR_ABI);
    clearSelectorCache();
    const unverifiedResult = await decompile('0x6080604052', null);

    // Mirror src/main.js decodeTransaction logic
    const iface = new ethers.Interface(WHBAR_ABI);
    const calldata = iface.encodeFunctionData('withdraw', [
      '0x0000000000000000000000000000000000000001',
      '0x0000000000000000000000000000000000000002',
      1000n,
    ]);

    function decodeLikeMain(cd, functions) {
      const selectorNoPrefix = cd.slice(2, 10);
      const data = '0x' + cd.slice(10);
      const fnMatch = functions.find((f) => f.selector === selectorNoPrefix);
      const argsString = fnMatch.name.substring(fnMatch.name.indexOf('(') + 1, fnMatch.name.lastIndexOf(')'));
      const types = argsString.split(',');
      const decoded = new ethers.AbiCoder().decode(types, data);
      return {
        name: fnMatch.name,
        args: types.map((type, i) => ({ type, value: decoded[i].toString() })),
      };
    }

    const decodedVerified = decodeLikeMain(calldata, verifiedResult.functions);
    const decodedUnverified = decodeLikeMain(calldata, unverifiedResult.functions);
    assert.deepEqual(decodedVerified, decodedUnverified);
    assert.equal(decodedVerified.args[2].value, '1000');
  });
});
