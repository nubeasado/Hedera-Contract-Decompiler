/**
 * Decompiler pipeline.
 * Uses global sevm for EVM bytecode → Solidity pseudocode,
 * then post-processes for Hedera-specific annotations.
 */

// Use global sevm from CDN script tag to avoid Vite CJS/ESM bundling issues
const { Contract } = globalThis.window?.sevm ?? globalThis.sevm ?? {};
import { resolvePrecompile } from './hts-precompiles.js';

/**
 * Batch-resolve function selectors against 4byte.directory.
 * Maps selector hex → human-readable signature.
 */
async function resolve4byteSelectors(selectors) {
  const results = {};
  if (!selectors || selectors.length === 0) return results;

  // Process sequentially to avoid 4byte.directory rate limits (HTTP 429)
  for (const sel of selectors) {
    try {
      const res = await fetch(
        `https://www.4byte.directory/api/v1/signatures/?hex_signature=${sel}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        // Pick the most likely match (lowest ID = oldest, most established)
        const bestMatch = data.results.sort((a, b) => a.id - b.id)[0];
        results[sel] = bestMatch.text_signature;
      }
      // Small delay to respect rate limits
      await new Promise(r => setTimeout(r, 200));
    } catch {
      // best effort
    }
  }
  return results;
}

const ACCOUNT_MASK_SHIFT = '(0x1 << 0xa0) - 0x1';
const ACCOUNT_MASK_HEX = '0xffffffffffffffffffffffffffffffffffffffff';
const ACCOUNT_MASK_SHIFT_REPLACEMENT = '((0x1 << 0xa0) - 0x1) /* Hedera Account Mask */';
const ACCOUNT_MASK_HEX_REPLACEMENT = '0xffffffffffffffffffffffffffffffffffffffff /* Hedera Account Mask */';

const PRECOMPILE_LABELS = new Map([
  ['0x167', 'Hedera Token Service (HTS)'],
  ['0x168', 'Exchange Rate'],
  ['0x169', 'PRNG'],
  ['0x16a', 'Hedera Account Service (HAS)'],
  ['0x16b', 'Hedera Schedule Service'],
  ['0x16c', 'Hedera Smart Contract Service'],
]);

const STANDARD_SELECTOR_RE = /^(?:0x)?[0-9a-fA-F]{8}$/;

const STATIC_HEDERA_PATTERN =
  /\(0x1 << 0xa0\) - 0x1|0xffffffffffffffffffffffffffffffffffffffff|\b0x16[7-9a-c]\b/gi;

const ANNOTATION_PATTERN =
  /\(0x1 << 0xa0\) - 0x1|0xffffffffffffffffffffffffffffffffffffffff|\b0x16[7-9a-c]\b|\b(?:0x)?[0-9a-fA-F]{8}\b/gi;

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Annotate decompiled Solidity pseudocode with Hedera context:
 * - Mark CALL instructions targeting HTS precompile addresses
 * - Add inline comments explaining what each precompile does
 */
export function annotateOutput(code, selectorMap) {
  if (!code) return code;

  const selectorLookup = new Map();
  let extraPatterns = null;

  if (selectorMap && typeof selectorMap === 'object') {
    for (const [selector, signature] of Object.entries(selectorMap)) {
      if (!selector) continue;
      const lower = selector.toLowerCase();
      selectorLookup.set(lower, `${selector} /* ${signature} */`);
      if (!STANDARD_SELECTOR_RE.test(selector)) {
        if (!extraPatterns) extraPatterns = [];
        extraPatterns.push(`\\b${escapeRegExp(selector)}\\b`);
      }
    }
  }

  let pattern;
  if (extraPatterns) {
    extraPatterns.sort((a, b) => b.length - a.length);
    pattern = new RegExp(`${extraPatterns.join('|')}|${ANNOTATION_PATTERN.source}`, 'gi');
  } else {
    pattern = selectorLookup.size > 0 ? ANNOTATION_PATTERN : STATIC_HEDERA_PATTERN;
  }

  return code.replace(pattern, (match) => {
    const lower = match.toLowerCase();

    if (selectorLookup.size > 0) {
      const selectorReplacement = selectorLookup.get(lower);
      if (selectorReplacement !== undefined) {
        return selectorReplacement;
      }
    }

    const precompileName = PRECOMPILE_LABELS.get(lower);
    if (precompileName !== undefined) {
      return `${match} /* HEDERA: ${precompileName} */`;
    }

    if (lower === ACCOUNT_MASK_SHIFT) {
      return ACCOUNT_MASK_SHIFT_REPLACEMENT;
    }

    if (lower === ACCOUNT_MASK_HEX) {
      return ACCOUNT_MASK_HEX_REPLACEMENT;
    }

    return match;
  });
}

/**
 * Proper single-pass tokenizing syntax highlighter.
 * Returns an HTML string with <span> tags. Safe against double-encoding.
 */
export function syntaxHighlight(rawCode) {
  // Rules: order matters — first match wins for each character position
  const KEYWORDS = new Set([
    'function', 'returns', 'return', 'public', 'private', 'external', 'internal',
    'view', 'pure', 'payable', 'memory', 'storage', 'calldata', 'event',
    'if', 'else', 'for', 'while', 'do', 'emit', 'mapping', 'struct',
    'contract', 'interface', 'library', 'modifier', 'require', 'assert',
    'revert', 'assembly', 'true', 'false', 'this', 'msg', 'block', 'tx',
    'fallback', 'unknown', 'undefined', 'throw', 'gasleft', 'address',
    'uint256', 'uint128', 'uint64', 'uint32', 'uint16', 'uint8', 'uint',
    'int256', 'int128', 'int64', 'int32', 'int16', 'int8', 'int',
    'bytes32', 'bytes16', 'bytes8', 'bytes4', 'bytes1', 'bytes',
    'bool', 'string', 'tuple', 'call', 'delegatecall', 'staticcall',
    'pragma', 'solidity', 'SPDX-License-Identifier', 'log', 'returndatasize',
    'new',
  ]);

  // Tokenize using a combined regex
  const TOKEN_RE = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|0x[0-9a-fA-F]+|\b\d+\b|[a-zA-Z_$][a-zA-Z0-9_$]*|[^\w\s]|\s+/g;

  let result = '';
  let m;
  while ((m = TOKEN_RE.exec(rawCode)) !== null) {
    const tok = m[0];

    if (tok.startsWith('//') || tok.startsWith('/*')) {
      // Comments — check for Hedera annotation
      if (tok.includes('HEDERA')) {
        result += `<span class="syn-hedera">${esc(tok)}</span>`;
      } else {
        result += `<span class="syn-comment">${esc(tok)}</span>`;
      }
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      result += `<span class="syn-string">${esc(tok)}</span>`;
    } else if (/^0x[0-9a-fA-F]+$/i.test(tok)) {
      result += `<span class="syn-address">${esc(tok)}</span>`;
    } else if (/^\d+$/.test(tok)) {
      result += `<span class="syn-number">${esc(tok)}</span>`;
    } else if (/^[a-zA-Z_$][a-zA-Z0-9_$-]*$/.test(tok)) {
      if (KEYWORDS.has(tok)) {
        const cls = tok === 'undefined' ? 'syn-type-undef' : 'syn-keyword';
        result += `<span class="${cls}">${esc(tok)}</span>`;
      } else {
        result += esc(tok);
      }
    } else {
      result += esc(tok);
    }
  }

  return result;
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Main decompilation entry point.
 * @param {string} bytecodeHex - 0x-prefixed hex string
 * @returns {Promise<DecompileResult>}
 */
export async function decompile(bytecodeHex) {
  if (!bytecodeHex || bytecodeHex === '0x') {
    throw new Error('Empty bytecode — nothing to decompile.');
  }

  // Ensure 0x prefix
  const hex = bytecodeHex.startsWith('0x') ? bytecodeHex : `0x${bytecodeHex}`;

  let contract;
  try {
    contract = new Contract(hex);
  } catch (err) {
    throw new Error(`Failed to parse bytecode: ${err.message}`);
  }

  // Extract functions and events via sevm's API
  let functions = [];
  let events = [];
  let erc = { isERC20: false, isERC721: false, isERC165: false };
  let selectorsToResolve = [];

  try {
    // Get selectors from functions map (since patchdb isn't loaded)
    if (contract.functions) {
      for (const selector of Object.keys(contract.functions)) {
        functions.push({ selector, name: null });
        selectorsToResolve.push(selector);
      }
    }
  } catch {
    // Non-fatal
  }

  // ERC detection
  try {
    erc.isERC20  = contract.isERC('ERC20');
    erc.isERC721 = contract.isERC('ERC721');
    erc.isERC165 = contract.isERC('ERC165');
  } catch {
    // Basic fallback based on known selectors
    const selIds = functions.map(f => f.selector);
    erc.isERC20  = ['0xa9059cbb', '0x70a08231'].every(s => selIds.includes(s));
    erc.isERC721 = ['0x6352211e', '0x42842e0e'].every(s => selIds.includes(s));
  }

  // Generate pseudocode
  let rawPseudocode = '';
  try {
    rawPseudocode = contract.solidify();
  } catch (err) {
    // Try disassembly fallback
    try {
      rawPseudocode = `// sevm solidify() failed: ${err.message}\n// Showing opcode disassembly\n\n`;
      const opcodes = contract.opcodes();
      rawPseudocode += opcodes
        .map(op => `${String(op.offset ?? '').padStart(6, '0')}: ${op.mnemonic ?? op.name ?? '??'}${op.pushData ? ` 0x${op.pushData.toString('hex')}` : ''}`)
        .join('\n');
    } catch {
      rawPseudocode = `// Could not decompile this bytecode.\n// The contract may use unusual patterns or unsupported opcodes.`;
    }
  }

  // Find any other 4-byte selectors in the code
  const extraSelectors = [...rawPseudocode.matchAll(/\b0x([0-9a-fA-F]{8})\b/g)].map(m => `0x${m[1]}`);
  selectorsToResolve = [...new Set([...selectorsToResolve, ...extraSelectors])];

  // Resolve against 4byte.directory
  const selectorMap = await resolve4byteSelectors(selectorsToResolve);

  // Backfill function names
  for (const fn of functions) {
    if (selectorMap[fn.selector]) {
      fn.name = selectorMap[fn.selector];
    }
  }

  // Annotate with Hedera HTS precompile labels & selector names
  const annotated = annotateOutput(rawPseudocode, selectorMap);

  // Detect HTS usage
  const hasHTS = annotated.includes('HEDERA:');

  return {
    pseudocode: annotated,
    rawPseudocode,
    functions,
    events,
    erc,
    hasHTS,
    bytecodeSize: Math.floor((hex.length - 2) / 2),
  };
}
