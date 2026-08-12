# Hedera Contract Decompiler

A powerful, entirely client-side web application designed to reverse-engineer and analyze smart contracts on the Hedera network. Whether a contract is verified or unverified, this tool lifts the raw EVM bytecode back into readable Solidity pseudocode.

Built to assist security researchers, auditors, and developers, this decompiler provides deep insights into on-chain logic, storage layout, and native Hedera integrations.

## Features

- **Bytecode Decompilation:** Paste any Hedera contract ID (e.g., `0.0.123456`), EVM address, or raw bytecode to immediately decompile it into Solidity pseudocode.
- **Hedera Native Annotations:** Automatically detects and annotates calls to Hedera's system contracts (like the Hedera Token Service precompiles) within the decompiled output.
- **Transaction Decoding:** Provide a transaction hash to automatically decode the function call and its arguments using the decompiled ABI.
- **Function Resolution:** Resolves raw 4-byte function selectors against `4byte.directory` to provide human-readable function names.
- **Live Contract Storage:** Queries the Hedera Mirror Node to display the live state of the contract's storage slots, using advanced heuristics to label slots with their corresponding variable/getter names.
- **ABI Reconstruction:** Generates and neatly formats a reconstructed ABI (Application Binary Interface) for the contract.

## Tech Stack

- **Vanilla JavaScript & HTML/CSS**: Lightweight, blazing-fast, and heavily optimized for the browser.
- **Vite**: Modern frontend tooling for rapid development.
- **sevm**: EVM bytecode decompilation engine.
- **Hedera Mirror Node API**: Real-time on-chain data retrieval.

## How to Run Locally

To run this project locally on your machine, you'll need [Node.js](https://nodejs.org/) installed.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/nubeasado/Hedera-Contract-Decompiler.git
   cd Hedera-Contract-Decompiler
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to the local server address provided in the terminal (usually `http://localhost:5173`).

## Why I Built This

I built this project to demonstrate my ability to handle complex web3 data, interface with public APIs (like the Hedera Mirror Node), and process raw, low-level data structures (EVM bytecode) into a user-friendly, highly polished frontend interface.

It showcases a deep understanding of EVM architecture, frontend development, and the unique quirks of the Hedera network (such as the HTS precompiles).

## Disclaimer

*Reconstructed output is a best-effort approximation — variable names, types, and control flow may differ from the original. Always verify critical behaviour against on-chain state.*
