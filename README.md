# Hedera Contract Decompiler

A client-side web application designed to reverse-engineer and analyze smart contracts on the Hedera network. Whether a contract is verified or unverified, this tool lifts the raw EVM bytecode back into Solidity pseudocode.

## What you can search

- **Hedera Contract IDs** (e.g., `0.0.1456985`)
- **EVM Addresses** (e.g., `0x742d35Cc...`)
- **Transaction Hashes**
- **Raw EVM Bytecode**

## What is returned

- **Solidity Pseudocode:** The raw EVM bytecode is decompiled back into a readable Solidity format.
- **Discovered Functions:** A list of functions found in the bytecode, with their raw 4-byte selectors resolved to human-readable names (e.g., `collectFees()`).
- **Hedera Native Annotations:** Automatically detects and annotates calls to Hedera's native system contracts, such as the Hedera Token Service (HTS).
- **Live Contract Storage:** Displays the live state of the contract's storage slots by querying the Hedera Mirror Node, utilizing advanced heuristics to label the slots with their corresponding variable names.
- **Verified ABI:** Neatly formats and displays the verified ABI if the contract has been published to Sourcify.
- **Decoded Arguments:** If a transaction hash is searched, the function call and arguments are automatically decoded.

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


## Disclaimer

*Reconstructed output is a best-effort approximation — variable names, types, and control flow may differ from the original. Always verify critical behaviour against on-chain state.*
