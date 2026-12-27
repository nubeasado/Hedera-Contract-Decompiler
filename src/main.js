import './style.css';
import { fetchContract, detectInputType, fetchTransaction, fetchContractState } from './mirrornode.js';
import { decompile, syntaxHighlight } from './decompiler.js';
import { MIRROR_NODES } from './mirrornode.js';
import { ethers } from 'ethers';

// ─── State ───────────────────────────────────────────────────────
let currentResult = null;
let activeTab = 'decompiled'; // 'decompiled' | 'source' | 'abi'
let functionsPanelOpen = true;
let storagePanelOpen = false;

// ─── DOM Refs ─────────────────────────────────────────────────────
const $input        = document.getElementById('contract-input');
const $network      = document.getElementById('network-select');
const $btn          = document.getElementById('decompile-btn');
const $output       = document.getElementById('output-area');
const $networkLabel = document.getElementById('network-label');
const $hintChips    = document.querySelectorAll('.hint-chip');

// ─── Example contracts ────────────────────────────────────────────
const EXAMPLES = [
  { label: '0.0.1456985', value: '0.0.1456985', network: 'mainnet', tooltip: 'WHBAR Contract' }
];

// ─── Network selector ─────────────────────────────────────────────
$network.addEventListener('change', () => {
  if ($networkLabel) $networkLabel.textContent = $network.value.charAt(0).toUpperCase() + $network.value.slice(1);
});

// ─── Hint chips ───────────────────────────────────────────────────
$hintChips.forEach((chip, i) => {
  chip.addEventListener('click', () => {
    const ex = EXAMPLES[i];
    if (!ex) return;
    $input.value = ex.value;
    if (ex.network) $network.value = ex.network;
    if ($networkLabel) $networkLabel.textContent = ex.network.charAt(0).toUpperCase() + ex.network.slice(1);
    $input.focus();
  });
});

// ─── Submit on Enter ──────────────────────────────────────────────
$input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') run();
});

$btn.addEventListener('click', run);

// ─── Main flow ────────────────────────────────────────────────────
async function run() {
  const raw = $input.value.trim();
  if (!raw) {
    showError('Please enter a contract ID, EVM address, or raw bytecode.');
    return;
  }

  setLoading(true);

  try {
    const network = $network.value;

    const inputType = detectInputType(raw);
    let contractInfo = null;
    let transactionInfo = null;
    let contractState = [];

    // Step 1: Detect input + fetch from Mirror Node
    if (inputType === 'tx-hash' || inputType === 'hedera-tx-id') {
      setLoadingStep('Fetching transaction details…');
      transactionInfo = await fetchTransaction(raw, network);
      if (!transactionInfo.contract_id && !transactionInfo.evm_address) {
        throw new Error('Transaction is not a contract call.');
      }
      setLoadingStep('Fetching targeted contract…');
      contractInfo = await fetchContract(transactionInfo.contract_id || transactionInfo.evm_address, network);
    } else {
      setLoadingStep('Fetching from Hedera Mirror Node…');
      contractInfo = await fetchContract(raw, network);
    }

    if (contractInfo.contract_id || contractInfo.evm_address) {
      setLoadingStep('Fetching contract state…');
      contractState = await fetchContractState(contractInfo.contract_id || contractInfo.evm_address, network);
    }

    // Step 2: Decompile
    setLoadingStep('Decompiling EVM bytecode…');
    const result = await decompile(contractInfo.effective_bytecode);

    // Step 3: Decode transaction args if we have them
    let decodedTx = null;
    if (transactionInfo && transactionInfo.function_parameters) {
      decodedTx = decodeTransaction(transactionInfo.function_parameters, result.functions);
    }

    currentResult = { contractInfo, result, transactionInfo, contractState, decodedTx };
    activeTab = contractInfo.verified && contractInfo.verified_source ? 'decompiled' : 'decompiled';

    renderOutput(contractInfo, result, network, transactionInfo, contractState, decodedTx);
  } catch (err) {
    showError(err.message || 'An unexpected error occurred.');
  } finally {
    setLoading(false);
  }
}

function decodeTransaction(calldata, functions) {
  if (!calldata || calldata === '0x' || calldata.length < 10) return { error: 'No calldata' };
  const selector = calldata.slice(0, 10); // e.g. '0xabcd1234'
  const selectorNoPrefix = selector.slice(2);  // e.g. 'abcd1234'
  const data = '0x' + calldata.slice(10);
  
  // Decompiler stores selectors without 0x prefix
  const fnMatch = functions.find(f => f.selector === selectorNoPrefix || f.selector === selector);
  if (!fnMatch || !fnMatch.name) return { selector, raw: data, error: 'Unknown signature' };
  
  try {
    const argsString = fnMatch.name.substring(fnMatch.name.indexOf('(') + 1, fnMatch.name.lastIndexOf(')'));
    if (!argsString) return { selector, name: fnMatch.name, raw: data, args: [] };
    
    const types = argsString.split(',');
    const coder = new ethers.AbiCoder();
    const decoded = coder.decode(types, data);
    
    const args = types.map((type, i) => ({ type, value: decoded[i].toString() }));
    return { selector, name: fnMatch.name, args, raw: data };
  } catch (err) {
    return { selector, name: fnMatch.name, raw: data, error: err.message };
  }
}

// ─── Render output ────────────────────────────────────────────────
function renderOutput(info, result, network, txInfo, state, decodedTx) {
  const hasSource = info.verified && info.verified_source;
  const hasAbi = info.verified && info.verified_abi;
  const hasHTS = result.pseudocode.includes('HEDERA:');

  // Enrich functions if verified ABI is present
  if (hasAbi && Array.isArray(info.verified_abi)) {
    try {
      const iface = new ethers.Interface(info.verified_abi);
      iface.forEachFunction(f => {
        // ethers returns selectors with 0x prefix; decompiler stores without it
        const selectorNoPrefix = f.selector.replace(/^0x/, '');
        const fnMatch = result.functions.find(fn => fn.selector === selectorNoPrefix);
        const paramList = f.inputs.map(i => `${i.type}${i.name ? ' ' + i.name : ''}`).join(', ');
        const sig = `${f.name}(${paramList})`;
        if (fnMatch) {
          fnMatch.name = sig;
          fnMatch.payable = f.payable;
          fnMatch.visibility = (f.stateMutability === 'view' || f.stateMutability === 'pure') ? 'view' : fnMatch.visibility;
        } else {
          result.functions.push({
            selector: selectorNoPrefix,
            name: sig,
            payable: f.payable,
            visibility: f.stateMutability === 'view' || f.stateMutability === 'pure' ? 'view' : 'public',
          });
        }
      });
    } catch {
      // Best-effort enrichment
    }
  }

  const contractIdUrl = info.contract_id
    ? `https://hashscan.io/${network}/contract/${info.contract_id}`
    : null;

  const evmUrl = info.evm_address
    ? `https://hashscan.io/${network}/contract/${info.evm_address}`
    : null;

  // Format timestamp
  let createdAt = '—';
  if (info.created_timestamp) {
    const ts = parseFloat(info.created_timestamp);
    createdAt = new Date(ts * 1000).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  // ERC tags
  let ercTags = '';
  if (result.erc.isERC20)  ercTags += `<span class="erc-tag erc20">ERC-20</span>`;
  if (result.erc.isERC721) ercTags += `<span class="erc-tag erc721">ERC-721</span>`;
  if (hasHTS)              ercTags += `<span class="erc-tag hts">Uses HTS</span>`;

  // Function list
  const fnHtml = result.functions.length > 0
    ? result.functions.map(fn => `
      <div class="fn-item">
        <span class="fn-selector">${fn.selector}</span>
        <span class="fn-name ${fn.name ? '' : 'fn-unknown'}">${fn.name || 'unknown'}</span>
        ${fn.payable ? '<span class="fn-badge payable">payable</span>' : ''}
        ${fn.visibility === 'view' ? '<span class="fn-badge view">view</span>' : ''}
      </div>`).join('')
    : `<div style="padding:12px;font-size:13px;color:var(--text-muted);">No functions detected.</div>`;

  // Code tabs
  const tabBar = (hasSource || hasAbi) ? `
    <div class="tab-bar">
      <button class="tab-btn ${activeTab === 'decompiled' ? 'active' : ''}" onclick="switchTab('decompiled')" id="tab-decompiled">Decompiled</button>
      ${hasSource ? `<button class="tab-btn ${activeTab === 'source' ? 'active' : ''}" onclick="switchTab('source')" id="tab-source">Verified Source</button>` : ''}
      ${hasAbi ? `<button class="tab-btn ${activeTab === 'abi' ? 'active' : ''}" onclick="switchTab('abi')" id="tab-abi">ABI</button>` : ''}
    </div>` : `
    <div class="tab-bar">
      <button class="tab-btn active">Decompiled Pseudocode</button>
    </div>`;

  const highlighted = syntaxHighlight(result.pseudocode);
  const sourceHtml  = hasSource ? syntaxHighlight(info.verified_source) : '';
  const formattedAbi = hasAbi ? JSON.stringify(info.verified_abi, null, 2) : '';
  const abiHtml     = hasAbi ? formatAbiHtml(info.verified_abi) : '';

  $output.innerHTML = `
    <!-- Contract Info -->
    <div class="info-panel" id="info-panel">
      <div class="info-header">
        <span class="info-title">Contract</span>
        <span class="verified-badge ${info.verified ? 'verified' : 'unverified'}">
          ${info.verified ? 'Verified' : 'Unverified'}
        </span>
      </div>
      <div class="info-grid">
        ${info.contract_id ? `
        <div class="info-item">
          <span class="info-label">Hedera ID</span>
          <span class="info-value">
            ${contractIdUrl
              ? `<a href="${contractIdUrl}" target="_blank" rel="noopener">${info.contract_id}</a>`
              : info.contract_id}
          </span>
        </div>` : ''}
        ${info.evm_address ? `
        <div class="info-item">
          <span class="info-label">EVM Address</span>
          <span class="info-value">
            ${evmUrl
              ? `<a href="${evmUrl}" target="_blank" rel="noopener">${info.evm_address}</a>`
              : info.evm_address}
          </span>
        </div>` : ''}
        <div class="info-item">
          <span class="info-label">Bytecode Size</span>
          <span class="info-value">${result.bytecodeSize.toLocaleString()} bytes</span>
        </div>
        ${info.compiler_version ? `
        <div class="info-item">
          <span class="info-label">Compiler</span>
          <span class="info-value">${escapeHtml(info.compiler_version)}</span>
        </div>` : ''}
        ${info.created_timestamp ? `
        <div class="info-item">
          <span class="info-label">Created</span>
          <span class="info-value">${createdAt}</span>
        </div>` : ''}
        ${info.memo ? `
        <div class="info-item">
          <span class="info-label">Memo</span>
          <span class="info-value">${escapeHtml(info.memo)}</span>
        </div>` : ''}
        ${info.inputType === 'bytecode' ? `
        <div class="info-item">
          <span class="info-label">Source</span>
          <span class="info-value" style="color:var(--text-muted)">Raw bytecode (pasted)</span>
        </div>` : ''}
      </div>
      ${ercTags ? `<div class="erc-tags">${ercTags}</div>` : ''}
    </div>

    <!-- Transaction Details (if applicable) -->
    ${txInfo ? `
    <div class="info-panel" style="margin-top:20px;border:1px solid var(--accent-light);">
      <div class="info-header" style="background:var(--bg-accent);">
        <span class="info-title">Transaction Details</span>
      </div>
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">Tx Hash</span>
          <span class="info-value"><a href="https://hashscan.io/${network}/transaction/${txInfo.hash}" target="_blank">${txInfo.hash}</a></span>
        </div>
        ${decodedTx ? `
        <div class="info-item" style="grid-column:1/-1">
          <span class="info-label">Function Call</span>
          <span class="info-value" style="font-family:var(--font-mono);background:rgba(0,0,0,0.2);padding:8px;border-radius:4px;display:block;">
            ${decodedTx.error 
              ? `<span style="color:var(--text-danger)">${decodedTx.error}</span><br/>Raw: ${decodedTx.selector}</span>` 
              : `<strong>${decodedTx.name.split('(')[0]}</strong>(<br/>${decodedTx.args.map(a => `  <span style="color:var(--accent-light)">${a.type}</span>: ${a.value}`).join(',<br/>')}<br/>)`}
          </span>
        </div>` : ''}
      </div>
    </div>` : ''}

    <!-- Live Storage State -->
    ${(function(){
      if (!state || state.length === 0) return '';
      
      // Map slots based on decompiled getters
      const slotMap = {};
      if (result.pseudocode) {
        const getterRegex = /function\s+([a-zA-Z0-9_]+)\s*\([^)]*\).*?\{\s*return\s+storage\[(0x[0-9a-fA-F]+)\]\s*;/g;
        let match;
        while ((match = getterRegex.exec(result.pseudocode)) !== null) {
          let h = match[2].replace('0x', '').replace(/^0+/, '');
          slotMap['0x' + (h || '0')] = match[1];
        }
      }

      return `
    <div class="functions-panel" style="margin-top:20px;">
      <div class="panel-header" onclick="toggleStorage()" id="storage-header">
        <span class="panel-title">
          Live Contract Storage
          <span class="panel-count">${state.length}</span>
        </span>
        <span class="panel-toggle" id="storage-toggle">▼</span>
      </div>
      <div class="functions-list" id="state-list" style="display:none;">
        ${state.map(s => {
          const rawSlot = s.slot.startsWith('0x') ? s.slot : '0x' + s.slot;
          const normKey = '0x' + (rawSlot.replace('0x', '').replace(/^0+/, '') || '0');
          const label = slotMap[normKey] ? ` <strong style="color:var(--accent-light)">(${slotMap[normKey]})</strong>` : '';
          return `
        <div class="fn-item" style="display:flex;flex-direction:column;align-items:flex-start;">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Slot: ${rawSlot.slice(0, 6)}...${rawSlot.slice(-4)}${label}</div>
          <div style="font-family:var(--font-mono);font-size:13px;word-break:break-all;">${formatSlotValue(s.value)}</div>
        </div>`;
        }).join('')}
      </div>
    </div>`;
    })()}

    <!-- Functions -->
    ${result.functions.length > 0 ? `
    <div class="functions-panel" id="functions-panel">
      <div class="panel-header" onclick="toggleFunctions()" id="functions-header">
        <span class="panel-title">
          Functions
          <span class="panel-count">${result.functions.length}</span>
        </span>
        <span class="panel-toggle open" id="fn-toggle">▼</span>
      </div>
      <div class="functions-list" id="functions-list">
        ${fnHtml}
      </div>
    </div>` : ''}

    <!-- Code Output -->
    <div class="code-panel" id="code-panel">
      <div class="code-header">
        ${tabBar}
        <div class="code-actions">
          <div class="size-indicator">
            ${result.bytecodeSize.toLocaleString()} bytes
          </div>
          <button class="code-btn" id="copy-btn" onclick="copyCode()">
            Copy
          </button>
          <button class="code-btn" id="download-btn" onclick="downloadCode()">
            Download
          </button>
        </div>
      </div>
      ${hasHTS ? `
      <div class="hts-banner">
        <div class="hts-banner-text">
          <div class="hts-banner-title">Hedera Token Service Detected</div>
          This contract calls Hedera native system contracts. Calls annotated with <code style="color:var(--accent-light)">/* HEDERA: ... */</code> interact with Hedera's native token layer (HTS), not standard EVM token contracts.
        </div>
      </div>` : ''}
      <div class="code-container">
        <pre class="code-output" id="code-output-pre" data-decompiled="${escapeAttr(result.pseudocode)}" data-source="${hasSource ? escapeAttr(info.verified_source) : ''}">${highlighted}</pre>
      </div>
    </div>
    <div class="decompiler-disclaimer">
      Reconstructed output is a best-effort approximation — variable names, types, and control flow may differ from the original. Verify critical behaviour against on-chain state.
    </div>
  `;


  // Expose globals for inline event handlers
  window.switchTab = (tab) => {
    activeTab = tab;
    const pre = document.getElementById('code-output-pre');
    const tabDec = document.getElementById('tab-decompiled');
    const tabSrc = document.getElementById('tab-source');
    const tabAbi = document.getElementById('tab-abi');
    
    tabDec?.classList.toggle('active', tab === 'decompiled');
    tabSrc?.classList.toggle('active', tab === 'source');
    tabAbi?.classList.toggle('active', tab === 'abi');

    if (tab === 'decompiled') {
      pre.innerHTML = highlighted;
    } else if (tab === 'source') {
      pre.innerHTML = sourceHtml;
    } else if (tab === 'abi') {
      pre.innerHTML = abiHtml;
    }
  };

  window.toggleFunctions = () => {
    functionsPanelOpen = !functionsPanelOpen;
    const list   = document.getElementById('functions-list');
    const toggle = document.getElementById('fn-toggle');
    if (list) list.style.display = functionsPanelOpen ? '' : 'none';
    if (toggle) toggle.classList.toggle('open', functionsPanelOpen);
  };

  window.toggleStorage = () => {
    storagePanelOpen = !storagePanelOpen;
    const list   = document.getElementById('state-list');
    const toggle = document.getElementById('storage-toggle');
    if (list) list.style.display = storagePanelOpen ? '' : 'none';
    if (toggle) toggle.classList.toggle('open', storagePanelOpen);
  };

  window.copyCode = async () => {
    const btn = document.getElementById('copy-btn');
    let text = result.rawPseudocode;
    if (activeTab === 'source') text = info.verified_source || '';
    if (activeTab === 'abi') text = formattedAbi;

    await navigator.clipboard.writeText(text);
    if (btn) {
      btn.textContent = 'Copied!';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.innerHTML = 'Copy';
        btn.classList.remove('copied');
      }, 2000);
    }
  };

  window.downloadCode = () => {
    let text = result.rawPseudocode;
    let extension = 'sol';
    let suffix = '_decompiled';

    if (activeTab === 'source') {
      text = info.verified_source || '';
      suffix = '_source';
    } else if (activeTab === 'abi') {
      text = formattedAbi;
      extension = 'json';
      suffix = '_abi';
    }

    const filename = info.contract_id
      ? `${info.contract_id.replace(/\./g, '_')}${suffix}.${extension}`
      : `contract${suffix}.${extension}`;
    const mime = extension === 'json' ? 'application/json' : 'text/plain';
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
}

// ─── UI helpers ───────────────────────────────────────────────────
function setLoading(on) {
  $btn.disabled = on;
  if (on) {
    $btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px;margin:0"></div> Decompiling…`;
    $output.innerHTML = `
      <div class="loading-overlay">
        <div class="spinner"></div>
        <div class="loading-text">Analysing contract…</div>
        <div class="loading-step" id="loading-step">Connecting to Mirror Node…</div>
      </div>`;
  } else {
    $btn.innerHTML = `Decompile`;
  }
}

function setLoadingStep(msg) {
  const el = document.getElementById('loading-step');
  if (el) el.textContent = msg;
}

function showError(msg) {
  $output.innerHTML = `
    <div class="error-banner">
      <span>${escapeHtml(msg)}</span>
    </div>`;
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  if (!str) return '';
  return String(str).replace(/"/g, '&quot;').replace(/\n/g, '&#10;');
}

/**
 * Decode a raw 32-byte storage slot value into a human-readable form.
 * Heuristics:
 *   - If the value is a 20-byte address (12 leading zero bytes), display as checksum address.
 *   - If the value is all zeros, display 0x0.
 *   - Otherwise display the trimmed hex value.
 */
function formatSlotValue(raw) {
  if (!raw || raw === '0x' || raw === '0x' + '0'.repeat(64)) return '0x0';
  const hex = raw.startsWith('0x') ? raw.slice(2) : raw;
  const padded = hex.padStart(64, '0');
  const leadingZeros = padded.match(/^(0+)/)?.[1].length ?? 0;

  // Address: 12 leading zero bytes (24 hex zeros), remaining 20 bytes = address
  if (leadingZeros >= 24) {
    const addrHex = '0x' + padded.slice(24);
    try {
      return ethers.getAddress(addrHex);
    } catch { /* fall through */ }
  }

  // Boolean: exactly 0x0 or 0x1 when stripped
  const stripped = padded.replace(/^0+/, '') || '0';
  if (stripped === '0') return '0x0';
  if (stripped === '1') return '0x1 (true)';

  // Small number: fits in a JS safe integer
  if (leadingZeros >= 48) {
    const num = BigInt('0x' + padded);
    if (num <= BigInt(Number.MAX_SAFE_INTEGER)) return num.toString();
  }

  // Bytes32 or large int: display as compact hex (0x + trimmed)
  return '0x' + stripped;
}


// ─── Welcome state ────────────────────────────────────────────────
$output.innerHTML = `
  <div class="welcome-state">
    <p style="color:var(--text-muted);font-size:14px;max-width:400px;margin:0 auto;line-height:1.6">
      Enter a Hedera contract ID, EVM address, raw bytecode, or transaction hash above to get started.
    </p>
    <div class="feature-grid">
      <div class="feature-card">
        <div class="feature-title">Any Contract</div>
        <div class="feature-desc">Decompile verified or unverified contracts. No source code required.</div>
      </div>
      <div class="feature-card">
        <div class="feature-title">Transaction Decoding</div>
        <div class="feature-desc">Paste a Tx Hash to automatically decode arguments using the decompiled ABI.</div>
      </div>
      <div class="feature-card">
        <div class="feature-title">Function Lookup</div>
        <div class="feature-desc">Selectors are resolved against 4byte.directory for human-readable names.</div>
      </div>
      <div class="feature-card">
        <div class="feature-title">Live Storage</div>
        <div class="feature-desc">View the live storage slots of the contract directly from the Mirror Node.</div>
      </div>
    </div>
  </div>
`;

// ─── Format ABI ───────────────────────────────────────────────────
function formatAbiHtml(abiObj) {
  if (!abiObj || !Array.isArray(abiObj)) return '<div style="padding:12px;color:var(--text-muted)">Invalid ABI</div>';
  
  const validItems = abiObj.filter(x => x && typeof x === 'object');
  const fns = validItems.filter(x => x.type === 'function' || x.type === 'constructor' || x.type === 'receive' || x.type === 'fallback');
  const evts = validItems.filter(x => x.type === 'event');
  const errs = validItems.filter(x => x.type === 'error');

  let html = '<div class="abi-container" style="padding: 16px; font-family: var(--font-mono); font-size: 13px; line-height: 1.6;">';
  
  const renderParam = (p) => {
    if (!p || typeof p !== 'object') return '';
    const paramType = escapeHtml(p.type);
    const paramName = escapeHtml(p.name);
    return `<span style="color:var(--accent-light)">${paramType}</span>${paramName ? ` <span style="color:var(--text-primary)">${paramName}</span>` : ''}`;
  };

  const renderSection = (title, items, isEvent = false) => {
    if (items.length === 0) return '';
    let res = `<div style="margin-bottom: 24px;">
      <h3 style="color: var(--text-muted); font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; font-family: 'Inter', sans-serif;">${escapeHtml(title)}</h3>
      <div style="display: flex; flex-direction: column; gap: 12px;">`;
    
    for (const item of items) {
      if (item.type === 'constructor' || item.type === 'receive' || item.type === 'fallback') {
         const specialSm = item.stateMutability != null && item.stateMutability !== '' && item.stateMutability !== 'nonpayable'
           ? ` <span style="color:var(--text-muted)">${escapeHtml(item.stateMutability)}</span>`
           : '';
         res += `<div><strong style="color:var(--warning)">${escapeHtml(item.type)}</strong>${specialSm}</div>`;
         continue;
      }
      
      const inputs = Array.isArray(item.inputs) ? item.inputs : [];
      const outputs = Array.isArray(item.outputs) ? item.outputs : [];
      const args = inputs.map(renderParam).filter(Boolean).join(', ');
      const outs = outputs.map(renderParam).filter(Boolean).join(', ');
      const outStr = outs ? ` <span style="color:var(--text-muted)">returns</span> (${outs})` : '';
      const escapedSm = escapeHtml(item.stateMutability);
      const sm = escapedSm ? ` <span style="color:var(--text-muted)">${escapedSm}</span>` : '';
      
      const keywordColor = isEvent ? 'var(--hedera-teal)' : 'var(--accent)';
      const keyword = isEvent ? 'event' : (item.type === 'error' ? 'error' : 'function');
      
      res += `<div>
        <span style="color:${keywordColor}">${keyword}</span> <strong>${escapeHtml(item.name)}</strong>(${args})${sm}${outStr}
      </div>`;
    }
    res += `</div></div>`;
    return res;
  };

  html += renderSection('Functions', fns);
  html += renderSection('Events', evts, true);
  html += renderSection('Errors', errs);
  
  if (fns.length === 0 && evts.length === 0 && errs.length === 0) {
    html += '<div style="color:var(--text-muted)">Empty ABI</div>';
  }

  html += '</div>';
  return html;
}
