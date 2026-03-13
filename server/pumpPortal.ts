import WebSocket from "ws";
import { storage } from "./storage";
import { generateReply, shouldReply } from "./agentReply";
import type { TokenStats } from "@shared/schema";

const WS_URL = "wss://pumpportal.fun/api/data";
const RECONNECT_BASE_MS = 3000;
const RECONNECT_MAX_MS = 60000;

let ws: WebSocket | null = null;
let reconnectAttempts = 0;
let isActive = false;
let messagesSinceReply = 0;
let tradeVolume24h = 0;
let recentTrades: { solAmount: number; txType: string; timestamp: number }[] = [];

interface PumpTradeEvent {
  signature: string;
  mint: string;
  traderPublicKey: string;
  txType: "buy" | "sell";
  tokenAmount: number;
  solAmount: number;
  newTokenBalance: number;
  bondingCurveKey: string;
  vTokensInBondingCurve: number;
  vSolInBondingCurve: number;
  marketCapSol: number;
}

function shortAddress(addr: string): string {
  if (addr.length <= 8) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function formatSol(amount: number): string {
  if (amount >= 1) return `${amount.toFixed(2)} SOL`;
  if (amount >= 0.01) return `${amount.toFixed(3)} SOL`;
  return `${amount.toFixed(4)} SOL`;
}

function tradeToMessage(trade: PumpTradeEvent): {
  sender: string;
  content: string;
  sentiment: "positive" | "negative" | "neutral";
  amount: string | null;
} {
  const addr = shortAddress(trade.traderPublicKey);
  const solFormatted = formatSol(trade.solAmount);

  if (trade.txType === "buy") {
    const messages = [
      `🟢 ${addr} bought ${solFormatted}`,
      `🟢 ${addr} aped in with ${solFormatted}`,
      `🟢 New buy: ${solFormatted} by ${addr}`,
    ];
    return {
      sender: addr,
      content: messages[Math.floor(Math.random() * messages.length)],
      sentiment: "positive",
      amount: solFormatted,
    };
  } else {
    const messages = [
      `🔴 ${addr} sold ${solFormatted}`,
      `🔴 ${addr} dumped ${solFormatted}`,
      `🔴 Sell: ${solFormatted} by ${addr}`,
    ];
    return {
      sender: addr,
      content: messages[Math.floor(Math.random() * messages.length)],
      sentiment: "negative",
      amount: solFormatted,
    };
  }
}

function calculateStatsFromTrade(trade: PumpTradeEvent): Partial<TokenStats> {
  const now = Date.now();
  recentTrades.push({
    solAmount: trade.solAmount,
    txType: trade.txType,
    timestamp: now,
  });

  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  recentTrades = recentTrades.filter((t) => t.timestamp > oneDayAgo);

  tradeVolume24h = recentTrades.reduce((sum, t) => sum + t.solAmount, 0);

  const oneHourAgo = now - 60 * 60 * 1000;
  const recentHour = recentTrades.filter((t) => t.timestamp > oneHourAgo);
  const buysInHour = recentHour.filter((t) => t.txType === "buy").length;
  const totalInHour = recentHour.length;
  const buyRatio = totalInHour > 0 ? buysInHour / totalInHour : 0.5;

  const totalSupply = 1_000_000_000;
  const pricePerToken =
    trade.vSolInBondingCurve / (trade.vTokensInBondingCurve || 1);
  const marketCapSol = trade.marketCapSol || pricePerToken * totalSupply;

  return {
    marketCap: marketCapSol,
    volume: tradeVolume24h,
    buyRatio,
    timestamp: now,
  };
}

async function handleTradeEvent(trade: PumpTradeEvent) {
  const msg = tradeToMessage(trade);
  await storage.addMessage({
    sender: msg.sender,
    content: msg.content,
    timestamp: Date.now(),
    isAi: false,
    amount: msg.amount,
    sentiment: msg.sentiment,
  });

  const partialStats = calculateStatsFromTrade(trade);
  const currentStats = await storage.getTokenStats();
  if (currentStats) {
    await storage.setTokenStats({
      ...currentStats,
      ...partialStats,
    });
  }

  messagesSinceReply++;

  const trollScore = trade.txType === "sell" ? 0.4 : 0.1;
  if (shouldReply(messagesSinceReply, trollScore)) {
    const mood = await storage.getCurrentMood();
    const reply = generateReply(mood, {
      lastMessage: msg.content,
      lastSender: msg.sender,
      hasTip: false,
    });

    setTimeout(async () => {
      await storage.addMessage({
        sender: "Void Cat",
        content: reply,
        timestamp: Date.now(),
        isAi: true,
        amount: null,
        sentiment: "neutral",
      });
    }, 1000 + Math.random() * 2000);

    messagesSinceReply = 0;
  }
}

function connect(contractAddress: string) {
  if (ws) {
    try {
      ws.close();
    } catch {}
  }

  console.log(`[pumpportal] Connecting to ${WS_URL}...`);
  ws = new WebSocket(WS_URL);

  ws.on("open", () => {
    console.log(`[pumpportal] Connected. Subscribing to trades for ${contractAddress}`);
    reconnectAttempts = 0;
    isActive = true;

    ws!.send(
      JSON.stringify({
        method: "subscribeTokenTrade",
        keys: [contractAddress],
      })
    );
  });

  ws.on("message", async (data) => {
    try {
      const event = JSON.parse(data.toString());

      if (event.txType && event.mint) {
        await handleTradeEvent(event as PumpTradeEvent);
      }
    } catch (err) {
      console.error("[pumpportal] Error parsing message:", err);
    }
  });

  ws.on("close", () => {
    console.log("[pumpportal] Connection closed");
    isActive = false;
    scheduleReconnect(contractAddress);
  });

  ws.on("error", (err) => {
    console.error("[pumpportal] WebSocket error:", err.message);
    isActive = false;
  });
}

function scheduleReconnect(contractAddress: string) {
  const delay = Math.min(
    RECONNECT_BASE_MS * Math.pow(2, reconnectAttempts),
    RECONNECT_MAX_MS
  );
  reconnectAttempts++;
  console.log(
    `[pumpportal] Reconnecting in ${(delay / 1000).toFixed(1)}s (attempt ${reconnectAttempts})`
  );
  setTimeout(() => connect(contractAddress), delay);
}

export function startPumpPortalStream() {
  const contractAddress = process.env.TOKEN_CONTRACT_ADDRESS;
  if (!contractAddress) {
    console.log("[pumpportal] No TOKEN_CONTRACT_ADDRESS set, skipping real-time stream");
    return;
  }

  connect(contractAddress);
}

export function isPumpPortalActive(): boolean {
  return isActive;
}

export function stopPumpPortalStream() {
  if (ws) {
    try {
      ws.close();
    } catch {}
    ws = null;
  }
  isActive = false;
}
