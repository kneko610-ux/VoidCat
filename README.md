<p align="center">
  <img src="https://img.shields.io/badge/Void_Cat-Autonomous_Onchain_Familiar-8B5CF6?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0id2hpdGUiPjxwYXRoIGQ9Ik0xMiAyQzYuNDggMiAyIDYuNDggMiAxMnM0LjQ4IDEwIDEwIDEwIDEwLTQuNDggMTAtMTBTMTcuNTIgMiAxMiAyem0wIDE4Yy00LjQyIDAtOC0zLjU4LTgtOHMzLjU4LTggOC04IDggMy41OCA4IDgtMy41OCA4LTggOHoiLz48L3N2Zz4=" alt="Void Cat" />
</p>

<h1 align="center">🐱 Void Cat</h1>
<h3 align="center">Autonomous Onchain Familiar</h3>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img src="https://img.shields.io/badge/Live2D-FF6699?style=flat-square" />
  <img src="https://img.shields.io/badge/Solana-9945FF?style=flat-square&logo=solana&logoColor=white" />
</p>

<p align="center">
  An interactive AI cat companion linked to a Solana memecoin — complete with a Live2D avatar, mood engine driven by real-time market data, bonding mechanics, and crypto-native utilities.
</p>

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎭 **Live2D Avatar** | Fully rigged cat model with physics, expressions, and mood-reactive animations powered by pixi.js and the Cubism 4 SDK |
| 😸 **Mood Engine** | Real-time mood calculated from market data — price swings, volume, and buy/sell ratio shift the cat's emotions and visuals |
| 💜 **Bonding System** | Track affinity with users across interactions. Feed the familiar, build streaks, unlock milestones and titles (Stranger → Soulbound) |
| 📊 **Crypto Dashboard** | Live token stats via DexScreener — price, market cap, volume, 5m/1h/24h changes — displayed alongside the familiar |
| 🤖 **AI Chat** | Private 1:1 and group chat powered by Grok AI (`grok-3-mini-fast`). Mood-aware, bond-aware personality with template fallback |
| 📝 **Content Generator** | Generate tweet-ready posts in the cat's voice, context-aware of market mood and community activity |
| 🔍 **CT Alpha Research** | Monitor Crypto Twitter for token mentions via X API v2, with Grok-powered sentiment analysis and AI summaries |
| 🍣 **Feed the Familiar** | Ritual feeding system with food types, cooldowns, streaks, and community meters that trigger milestones |
| 🔊 **Cat Sounds** | Real audio meows, purrs, and reactions triggered by mood changes, chats, and feeding events |

---

## 🛠 Tech Stack

### Frontend
- **React 18** + **TypeScript** — UI framework
- **Vite** — build tool with HMR
- **Tailwind CSS** — utility-first styling (warm cream/peach aesthetic)
- **shadcn/ui** + **Radix UI** — accessible component primitives
- **pixi.js** + **pixi-live2d-display** — Live2D model rendering
- **TanStack Query** — server state management
- **Recharts** — data visualization
- **wouter** — lightweight routing

### Backend
- **Express 5** + **TypeScript** — REST API server
- **Drizzle ORM** + **Neon PostgreSQL** — type-safe database access
- **Grok AI** (`grok-3-mini-fast` via x.ai) — AI chat, content generation, sentiment analysis
- **WebSocket** — real-time trade data via PumpPortal

### Integrations
- **DexScreener API** — live token price, volume, and market cap
- **Pump.fun API** — token metadata, bonding curve data, chat replies
- **X API v2** — Crypto Twitter monitoring and tweet posting
- **PumpPortal WebSocket** — real-time Solana trade stream

---

## 📦 Project Structure

```
├── client/                  # React frontend
│   └── src/
│       ├── components/      # UI components (chat, mood panel, feed, etc.)
│       ├── hooks/           # Custom React hooks
│       ├── lib/             # Utilities, mood engine, and query client
│       └── pages/           # Route pages
│   └── public/              # Static assets (Live2D model, sounds, images)
├── server/                  # Express backend
│   ├── routes.ts            # API route definitions
│   ├── storage.ts           # Database access layer
│   ├── grokService.ts       # Grok AI integration
│   ├── ctResearch.ts        # CT Alpha Twitter research
│   ├── dexscreener.ts       # DexScreener price poller
│   ├── pumpfunApi.ts        # Pump.fun metadata poller
│   └── db.ts                # Database connection
├── shared/
│   └── schema.ts            # Drizzle schema & shared types
└── .env.example             # Required environment variables
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18+
- **PostgreSQL** database (Neon serverless recommended)
- API keys for optional integrations (see below)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/void-cat.git
cd void-cat

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your values (see section below)

# Push the database schema
npm run db:push

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5000`.

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | **Yes** | PostgreSQL connection string |
| `PORT` | No | Server port (default: `5000`) |
| `TOKEN_CONTRACT_ADDRESS` | No | Solana token address for live market data |
| `GROK_API_KEY` | No | Grok AI key for chat, content gen, and sentiment analysis |
| `X_BEARER_TOKEN` | No | X API v2 bearer token for CT research |
| `X_CONSUMER_KEY` | No | X OAuth 1.0a consumer key (for posting) |
| `X_CONSUMER_SECRET` | No | X OAuth 1.0a consumer secret |
| `X_ACCESS_TOKEN` | No | X OAuth 1.0a access token |
| `X_ACCESS_TOKEN_SECRET` | No | X OAuth 1.0a access token secret |

> **Note:** The app runs with only `DATABASE_URL` set. All other integrations gracefully degrade — AI features fall back to template-based responses, and market data uses simulated values.

---

## 📄 License

MIT

---

<p align="center">
  <sub>Built with 💜 — an experiment in AI companionship meets onchain culture</sub>
</p>
