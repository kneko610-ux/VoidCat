import { storage } from "./storage";
import type { TokenStats } from "@shared/schema";

const DEXSCREENER_API = "https://api.dexscreener.com/latest/dex/tokens";
const FETCH_INTERVAL = 30_000;

let contractAddress: string | null = process.env.TOKEN_CONTRACT_ADDRESS || null;
let lastFetchedStats: TokenStats | null = null;
let fetchTimer: ReturnType<typeof setInterval> | null = null;
let isRunning = false;

export function setContractAddress(address: string) {
  contractAddress = address;
}

export function getContractAddress(): string | null {
  return contractAddress;
}

export function isLiveDataActive(): boolean {
  return isRunning && !!contractAddress && !!lastFetchedStats;
}

interface DexPair {
  baseToken: { symbol: string; name: string; address: string };
  quoteToken: { symbol: string };
  priceUsd: string;
  volume: { h24: number; h6: number; h1: number; m5: number };
  priceChange: { m5: number; h1: number; h6: number; h24: number };
  liquidity: { usd: number };
  fdv: number;
  marketCap: number;
  txns: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
  pairAddress: string;
  chainId: string;
}

async function fetchTokenData(): Promise<TokenStats | null> {
  if (!contractAddress) return null;

  try {
    const resp = await fetch(`${DEXSCREENER_API}/${contractAddress}`);
    if (!resp.ok) {
      console.error(`DexScreener API error: ${resp.status}`);
      return null;
    }

    const data = await resp.json() as { pairs?: DexPair[] };
    if (!data.pairs || data.pairs.length === 0) {
      console.error("DexScreener: no pairs found for address", contractAddress);
      return null;
    }

    const pair = data.pairs[0];

    const txns1h = pair.txns?.h1 || { buys: 0, sells: 0 };
    const totalTxns = txns1h.buys + txns1h.sells;
    const buyRatio = totalTxns > 0 ? txns1h.buys / totalTxns : 0.5;

    const stats: TokenStats = {
      price: parseFloat(pair.priceUsd) || 0,
      marketCap: pair.marketCap || pair.fdv || 0,
      volume: pair.volume?.h24 || 0,
      priceChange5m: pair.priceChange?.m5 || 0,
      priceChange1h: pair.priceChange?.h1 || 0,
      priceChange24h: pair.priceChange?.h24 || 0,
      holders: 0,
      holdersChange: 0,
      buyRatio,
      timestamp: Date.now(),
    };

    return stats;
  } catch (err) {
    console.error("DexScreener fetch error:", err);
    return null;
  }
}

async function tick() {
  const stats = await fetchTokenData();
  if (stats) {
    lastFetchedStats = stats;
    await storage.setTokenStats(stats);
  }
}

export function startDexScreenerPoller() {
  if (!contractAddress) {
    console.log("[dexscreener] No TOKEN_CONTRACT_ADDRESS set, skipping price data");
    return;
  }

  console.log(`[dexscreener] Starting live data for ${contractAddress}`);
  isRunning = true;

  tick();

  fetchTimer = setInterval(tick, FETCH_INTERVAL);
}

export function stopDexScreenerPoller() {
  if (fetchTimer) {
    clearInterval(fetchTimer);
    fetchTimer = null;
  }
  isRunning = false;
}

export function getLastFetchedStats(): TokenStats | null {
  return lastFetchedStats;
}
