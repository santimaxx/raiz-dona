# Raíz Dóna

**Transparent donations. Funds released only when goals are verified.**

Raíz Dóna is a donation platform built with Stellar Soroban. It holds contributions in a smart contract and releases them to a foundation only after an authorized verifier confirms that a fundraising goal has been reached.

The MVP runs on **Stellar Testnet**. It uses test funds only and does not store personal data about children or patients.

## 🎬 Project Pitch

**Discover Raíz Dóna in our official pitch video.**

[![Watch the Raíz Dóna pitch on YouTube](https://img.youtube.com/vi/z0qBGioFeJ4/maxresdefault.jpg)](https://youtu.be/z0qBGioFeJ4)

▶️ **[Watch the full pitch on YouTube](https://youtu.be/z0qBGioFeJ4)**

---

## How it works

1. Create a fundraising goal with a beneficiary, token, target amount, and authorized verifier.
2. Contributors deposit testnet tokens into the Soroban escrow contract.
3. The contract prevents deposits from exceeding the target.
4. An authorized verifier confirms that the goal has been reached.
5. The contract releases the funds to the beneficiary.
6. The application records transaction hashes and audit events in PostgreSQL.

## Technology stack

- Next.js 16, React 19, TypeScript
- Stellar Soroban smart contracts (Rust)
- Stellar SDK and Freighter Wallet
- PostgreSQL and Prisma ORM 6
- Next.js API Route Handlers

## Deployed contract

- **Network:** Stellar Testnet
- **Contract ID:** `CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA`
- [View contract on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA)

### Contract functions

| Function | Purpose |
|---|---|
| `create_goal` | Creates a fundraising goal. |
| `deposit` | Deposits tokens into escrow. |
| `verify_goal` | Confirms the goal through an authorized verifier. |
| `release` | Transfers escrowed funds to the beneficiary. |
| `get_goal` | Reads the goal's on-chain state. |

## Local setup

Requirements: Node.js, npm, PostgreSQL, Rust/Cargo, Stellar CLI, and Freighter Wallet.

Clone the repository and install dependencies:

```bash
git clone https://github.com/santimaxx/raiz-dona.git
cd raiz-dona
npm install
```

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/raiz_dona?schema=public"
```

Replace `USER` and `PASSWORD` with your local PostgreSQL credentials.

Generate Prisma Client and apply migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

Start the application:

```bash
npm run dev
```

Open http://localhost:3000.

To use blockchain features, connect Freighter to Stellar Testnet.

## API endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Checks application and database connectivity. |
| `/api/donations` | GET, POST | Reads and registers donations. |
| `/api/evidence` | POST | Validates and records Stellar transaction evidence. |
| `/api/goals/[id]` | GET | Reads a goal's on-chain state. |

## Database models

- `Donation`
- `DonationItem`
- `InventoryItem`
- `InventoryMovement`
- `AuditEvent`
- `BlockchainEvidence`

## Verification

Run TypeScript checks:

```bash
npx tsc --noEmit
```

Run the production build:

```bash
npm run build
```

Run Soroban contract tests:

```bash
cd stellar
cargo test
```

## Testnet demonstration

The complete escrow flow was successfully executed for Goal #3.

| Stage | Result |
|---|---|
| Target | 10 XLM |
| Additional test deposit | 7 XLM |
| Total raised | 10 XLM |
| Authorized verification | Successful |
| Release to beneficiary | Successful |
| Final state | `verified: true`, `released: true` |

The goal already had 3 XLM before the additional 7 XLM deposit.

Transaction evidence:

- [Goal verification transaction](https://stellar.expert/explorer/testnet/tx/e3087a32cfdc10d6aeca22b92e4f8c82b6cf88cb57d64a99c90d7e117e26f7ab)
- [Funds release transaction](https://stellar.expert/explorer/testnet/tx/c84c9a44556a08a3aeaed432f6f8fa2ad9c8a21526b2b32ac2a5ed58f3772d6f)

Transaction evidence and audit events were also successfully registered in PostgreSQL.

## Security and scope

- Testnet only; no real funds.
- Never commit `.env`, private keys, or credentials.
- No personal data about children or patients is used.
- Fund release requires authorization enforced by the smart contract.

## Project status

**Functional MVP:** the deposit, verification, and release workflow has been successfully tested end-to-end on Stellar Testnet.

Repository: https://github.com/santimaxx/raiz-dona