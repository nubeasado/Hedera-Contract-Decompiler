import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { annotateOutput, syntaxHighlight } from '../src/decompiler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SAMPLE_CODE = fs.readFileSync(path.join(REPO_ROOT, 'decompiled_runtime.sol'), 'utf8');

/**
 * Reference copy of the original multi-pass annotateOutput implementation
 * for exact-equivalence verification.
 */
function legacyAnnotateOutput(code, selectorMap) {
  let annotated = code;

  for (const [selector, signature] of Object.entries(selectorMap)) {
    const selectorRegex = new RegExp(`\\b${selector}\\b`, 'gi');
    annotated = annotated.replace(selectorRegex, `${selector} /* ${signature} */`);
  }

  const precompiles = [
    { addr: '0x167', name: 'Hedera Token Service (HTS)' },
    { addr: '0x168', name: 'Exchange Rate' },
    { addr: '0x169', name: 'PRNG' },
    { addr: '0x16a', name: 'Hedera Account Service (HAS)' },
    { addr: '0x16b', name: 'Hedera Schedule Service' },
    { addr: '0x16c', name: 'Hedera Smart Contract Service' },
  ];

  for (const { addr, name } of precompiles) {
    const shortPattern = new RegExp(`\\b(${addr})\\b`, 'gi');
    annotated = annotated.replace(shortPattern, `$1 /* HEDERA: ${name} */`);
  }

  annotated = annotated.replace(
    /\(0x1 << 0xa0\) - 0x1/gi,
    '((0x1 << 0xa0) - 0x1) /* Hedera Account Mask */'
  );
  annotated = annotated.replace(
    /0xffffffffffffffffffffffffffffffffffffffff/gi,
    '0xffffffffffffffffffffffffffffffffffffffff /* Hedera Account Mask */'
  );

  return annotated;
}

function buildSelectorMap(count) {
  // Collect real unprefixed and 0x-prefixed 4-byte selectors from decompiled_runtime.sol
  const unprefixed = [...new Set([...SAMPLE_CODE.matchAll(/\bfunction\s+([0-9a-fA-F]{8})\b/g)].map(m => m[1]))];
  const prefixed = [...new Set([...SAMPLE_CODE.matchAll(/\b(0x[0-9a-fA-F]{8})\b/g)].map(m => m[1]))];
  const baseSelectors = [...new Set([...unprefixed, ...prefixed])];

  const map = {};
  for (let i = 0; i < count; i++) {
    const sel = i < baseSelectors.length
      ? baseSelectors[i]
      : (i % 2 === 0
          ? `0x${(0x10000000 + i).toString(16)}`
          : (0x20000000 + i).toString(16));
    map[sel] = `fn_${i}(uint256,address)`;
  }
  return map;
}

test('exact equivalence with legacy multi-pass output on decompiled_runtime.sol', () => {
  const selectorMap = buildSelectorMap(40);
  const expected = legacyAnnotateOutput(SAMPLE_CODE, selectorMap);
  const actual = annotateOutput(SAMPLE_CODE, selectorMap);

  assert.equal(actual, expected);
  assert.equal(actual.includes('HEDERA:'), true);
});

test('preserves selector key casing and precompile matched token casing', () => {
  const code = [
    'if (msg.sig == DEADBEEF) { $deadbeef(); }',
    'call(gasleft(), 0x167, 0x0, 0x16A, 0X16b, 0x16C, 0x168, 0x169);',
    'uint256 a = 0xCAFEBABE;',
  ].join('\n');

  const selectorMap = {
    DeadBeef: 'doThing(uint256)',
    '0xCafeBabe': 'otherThing()',
  };

  const expected = legacyAnnotateOutput(code, selectorMap);
  const actual = annotateOutput(code, selectorMap);

  assert.equal(actual, expected);
  assert.match(actual, /DeadBeef \/\* doThing\(uint256\) \*\//);
  assert.match(actual, /0xCafeBabe \/\* otherThing\(\) \*\//);
  assert.match(actual, /0x167 \/\* HEDERA: Hedera Token Service \(HTS\) \*\//);
  assert.match(actual, /0x16A \/\* HEDERA: Hedera Account Service \(HAS\) \*\//);
  assert.match(actual, /0X16b \/\* HEDERA: Hedera Schedule Service \*\//);
  assert.match(actual, /0x16C \/\* HEDERA: Hedera Smart Contract Service \*\//);
  assert.match(actual, /0x168 \/\* HEDERA: Exchange Rate \*\//);
  assert.match(actual, /0x169 \/\* HEDERA: PRNG \*\//);
});

test('annotates both Hedera account masks and preserves syntaxHighlight HEDERA class', () => {
  const code = [
    'addr = (0x1 << 0xa0) - 0x1 & slot0;',
    'mask = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF & slot1;',
    'call(gasleft(), 0x167, 0, 0, 0, 0, 0);',
  ].join('\n');

  const expected = legacyAnnotateOutput(code, {});
  const actual = annotateOutput(code, {});

  assert.equal(actual, expected);
  assert.equal(actual.includes('((0x1 << 0xa0) - 0x1) /* Hedera Account Mask */'), true);
  assert.equal(
    actual.includes('0xffffffffffffffffffffffffffffffffffffffff /* Hedera Account Mask */'),
    true
  );

  const highlighted = syntaxHighlight(actual);
  assert.equal(highlighted.includes('<span class="syn-hedera">'), true);
});

test('handles mixed 0x-prefixed and unprefixed selectors without cross-matching', () => {
  const code = 'if (msg.sig == b31c98d9) { return 0xb31c98d9; }';
  const unprefixedOnly = { b31c98d9: 'unprefixedFn()' };
  assert.equal(annotateOutput(code, unprefixedOnly), legacyAnnotateOutput(code, unprefixedOnly));

  const both = { b31c98d9: 'unprefixedFn()', '0xb31c98d9': 'prefixedFn()' };
  assert.equal(annotateOutput(code, both), legacyAnnotateOutput(code, both));
});

test('handles empty, nullish, and non-standard selectorMap inputs safely', () => {
  const code = 'call(gasleft(), 0x167, foo.bar, custom_key);';

  assert.equal(annotateOutput('', {}), '');
  assert.equal(annotateOutput(code, null), legacyAnnotateOutput(code, {}));
  assert.equal(annotateOutput(code, undefined), legacyAnnotateOutput(code, {}));
  assert.equal(annotateOutput(code, {}), legacyAnnotateOutput(code, {}));

  // Non-standard selector keys with regex metacharacters should be escaped safely
  const nonStandard = annotateOutput(code, {
    'foo.bar': 'dottedFn()',
    '': 'ignoredEmpty()',
  });
  assert.equal(nonStandard.includes('foo.bar /* dottedFn() */'), true);
  assert.equal(nonStandard.includes('0x167 /* HEDERA: Hedera Token Service (HTS) */'), true);
  assert.equal(nonStandard.includes('ignoredEmpty'), false);
});

test('avoids double-annotating text inside inserted comments', () => {
  const code = 'if (msg.sig == deadbeef) {}';
  // Signature mentions another selector and a precompile address
  const actual = annotateOutput(code, {
    deadbeef: 'calls_0x167_and_cafebabe()',
    cafebabe: 'innerFn()',
  });

  assert.equal(actual, 'if (msg.sig == deadbeef /* calls_0x167_and_cafebabe() */) {}');
});

test('scales linearly across 40, 120, and 240 selectors on scaled decompiled_runtime.sol', () => {
  const cases = [
    { copies: 1, selectors: 40 },
    { copies: 3, selectors: 120 },
    { copies: 6, selectors: 240 },
  ];

  const results = [];

  for (const { copies, selectors } of cases) {
    const code = SAMPLE_CODE.repeat(copies);
    const selectorMap = buildSelectorMap(selectors);

    // Verify exact equivalence at every scale
    const expected = legacyAnnotateOutput(code, selectorMap);
    const actual = annotateOutput(code, selectorMap);
    assert.equal(actual, expected);

    // Warmup
    for (let i = 0; i < 3; i++) {
      annotateOutput(code, selectorMap);
      legacyAnnotateOutput(code, selectorMap);
    }

    const iterations = 15;
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) {
      annotateOutput(code, selectorMap);
    }
    const singlePassMs = (performance.now() - t0) / iterations;

    const t1 = performance.now();
    for (let i = 0; i < iterations; i++) {
      legacyAnnotateOutput(code, selectorMap);
    }
    const legacyMs = (performance.now() - t1) / iterations;

    results.push({
      copies,
      chars: code.length,
      selectors,
      singlePassMs,
      legacyMs,
      speedup: legacyMs / singlePassMs,
    });
  }

  // Single-pass should be faster than legacy at 240 selectors and scale roughly linearly with input size (6x)
  const small = results[0];
  const large = results[2];
  assert.ok(
    large.singlePassMs < large.legacyMs,
    `Expected single-pass (${large.singlePassMs.toFixed(2)}ms) < legacy (${large.legacyMs.toFixed(2)}ms)`
  );

  // At 6x input size and 6x selectors, O(S * L) grows ~36x whereas O(L) grows ~6x.
  // Allow generous headroom for JIT/GC noise while still catching quadratic regressions.
  const growthRatio = large.singlePassMs / small.singlePassMs;
  assert.ok(
    growthRatio < 15,
    `Expected near-linear growth (<15x for 6x input, 6x selectors), got ${growthRatio.toFixed(2)}x`
  );
});
