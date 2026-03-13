import { storage } from "./storage";
import { PumpChatClient } from "pump-chat-client";
import type { IMessage } from "pump-chat-client";

const PUMPFUN_REPLIES_API = "https://frontend-api-v3.pump.fun/replies";
const POLL_INTERVAL_MS = 15_000;
const PAGE_SIZE = 50;
const MAX_PAGES_INITIAL = 10;

let pollTimer: ReturnType<typeof setInterval> | null = null;
let highestKnownOffset = 0;
let liveChatClient: PumpChatClient | null = null;

const seenLiveMsgIds = new Set<string>();

interface PumpfunReply {
  id: number;
  text: string;
  user: string;
  username: string | null;
  profile_image: string | null;
  timestamp: number;
  total_likes: number;
}

interface PumpfunRepliesResponse {
  replies: PumpfunReply[];
  hasMore: boolean;
  offset: number;
}

function shortWallet(wallet: string): string {
  if (wallet.length <= 8) return wallet;
  return `${wallet.slice(0, 4)}...${wallet.slice(-4)}`;
}

async function storeLiveMessage(msg: IMessage): Promise<boolean> {
  if (seenLiveMsgIds.has(msg.id)) return false;
  seenLiveMsgIds.add(msg.id);

  if (seenLiveMsgIds.size > 5000) {
    const ids = Array.from(seenLiveMsgIds);
    for (let i = 0; i < 2000; i++) {
      seenLiveMsgIds.delete(ids[i]);
    }
  }

  const sender = msg.username || shortWallet(msg.userAddress || "anon");
  const timestamp = msg.timestamp
    ? new Date(msg.timestamp).getTime()
    : Date.now();

  const replyId = `live-${msg.id}`;

  const existingIds = await storage.getExistingReplyIds([replyId]);
  if (existingIds.has(replyId)) return false;

  await storage.addMessage({
    sender,
    content: msg.message,
    timestamp,
    isAi: false,
    amount: null,
    sentiment: "neutral",
    replyId,
  });

  return true;
}

function startLiveChatClient(contractAddress: string) {
  console.log(`[pumpfun-live] Connecting to live chat for ${contractAddress}...`);

  liveChatClient = new PumpChatClient({
    roomId: contractAddress,
    username: "void-cat-listener",
    messageHistoryLimit: 200,
  });

  liveChatClient.on("connected", () => {
    console.log("[pumpfun-live] Connected to pump.fun live chat!");
  });

  liveChatClient.on("message", async (msg: IMessage) => {
    const stored = await storeLiveMessage(msg);
    if (stored) {
      console.log(`[pumpfun-live] New: ${msg.username}: ${msg.message.slice(0, 60)}`);
    }
  });

  liveChatClient.on("messageHistory", async (messages: IMessage[]) => {
    console.log(`[pumpfun-live] Received ${messages.length} historical messages`);
    const replyIds = messages.map(m => `live-${m.id}`);
    const existingIds = await storage.getExistingReplyIds(replyIds);
    let stored = 0;
    for (const msg of messages) {
      const replyId = `live-${msg.id}`;
      if (seenLiveMsgIds.has(msg.id) || existingIds.has(replyId)) continue;
      seenLiveMsgIds.add(msg.id);

      const sender = msg.username || shortWallet(msg.userAddress || "anon");
      const timestamp = msg.timestamp
        ? new Date(msg.timestamp).getTime()
        : Date.now();

      await storage.addMessage({
        sender,
        content: msg.message,
        timestamp,
        isAi: false,
        amount: null,
        sentiment: "neutral",
        replyId,
      });
      stored++;
    }
    if (stored > 0) {
      console.log(`[pumpfun-live] Stored ${stored} historical messages`);
    }
  });

  liveChatClient.on("error", (error: any) => {
    console.error("[pumpfun-live] Error:", error?.message || error);
  });

  liveChatClient.on("disconnected", () => {
    console.log("[pumpfun-live] Disconnected, will auto-reconnect...");
  });

  liveChatClient.on("maxReconnectAttemptsReached", () => {
    console.error("[pumpfun-live] Max reconnect attempts reached, restarting in 60s...");
    setTimeout(() => {
      if (liveChatClient) {
        liveChatClient.connect();
      }
    }, 60_000);
  });

  liveChatClient.connect();
}

async function fetchPage(contractAddress: string, offset: number): Promise<PumpfunRepliesResponse | null> {
  try {
    const url = `${PUMPFUN_REPLIES_API}/${contractAddress}?limit=${PAGE_SIZE}&offset=${offset}&sort=desc`;
    const resp = await fetch(url, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!resp.ok) {
      console.error(`[pumpfun-chat] API error: ${resp.status}`);
      return null;
    }

    const data = await resp.json() as any;

    if (Array.isArray(data)) {
      return { replies: data, hasMore: false, offset: offset + data.length };
    }

    if (data && Array.isArray(data.replies)) {
      return data as PumpfunRepliesResponse;
    }

    return null;
  } catch (err) {
    console.error("[pumpfun-chat] Fetch error:", err);
    return null;
  }
}

async function storeReplies(replies: PumpfunReply[]): Promise<number> {
  if (replies.length === 0) return 0;

  const replyIds = replies.map(r => String(r.id));
  const existingIds = await storage.getExistingReplyIds(replyIds);

  let newCount = 0;
  for (const reply of replies) {
    const replyId = String(reply.id);
    if (existingIds.has(replyId)) continue;

    const sender = reply.username || shortWallet(reply.user);
    const timestamp = typeof reply.timestamp === "number"
      ? reply.timestamp
      : new Date(reply.timestamp as any).getTime();

    await storage.addMessage({
      sender,
      content: reply.text,
      timestamp,
      isAi: false,
      amount: null,
      sentiment: "neutral",
      replyId,
    });
    newCount++;
  }

  return newCount;
}

async function initialFetchAll(contractAddress: string) {
  console.log(`[pumpfun-chat] Initial fetch — paginating through all replies...`);
  let offset = 0;
  let totalNew = 0;
  let pages = 0;

  while (pages < MAX_PAGES_INITIAL) {
    const result = await fetchPage(contractAddress, offset);
    if (!result || result.replies.length === 0) break;

    const newCount = await storeReplies(result.replies);
    totalNew += newCount;
    pages++;
    offset = result.offset;

    if (!result.hasMore) break;
  }

  highestKnownOffset = offset;
  console.log(`[pumpfun-chat] Initial fetch complete: ${pages} pages, ${totalNew} new messages, offset=${highestKnownOffset}`);
}

async function pollNewReplies(contractAddress: string) {
  let offset = highestKnownOffset;
  let totalNew = 0;
  let hasMore = true;
  let pages = 0;

  while (hasMore && pages < 5) {
    const result = await fetchPage(contractAddress, offset);
    if (!result || result.replies.length === 0) break;

    const newCount = await storeReplies(result.replies);
    totalNew += newCount;
    pages++;
    offset = result.offset;
    hasMore = result.hasMore;
  }

  if (offset > highestKnownOffset) {
    highestKnownOffset = offset;
  }

  if (totalNew > 0) {
    console.log(`[pumpfun-chat] Poll: Added ${totalNew} new messages (offset now ${highestKnownOffset})`);
  }
}

export function startPumpfunChatPoller() {
  const contractAddress = process.env.TOKEN_CONTRACT_ADDRESS;
  if (!contractAddress) {
    console.log("[pumpfun-chat] No TOKEN_CONTRACT_ADDRESS set, skipping chat polling");
    return;
  }

  stopPumpfunChatPoller();

  console.log(`[pumpfun-chat] Starting for ${contractAddress}`);

  startLiveChatClient(contractAddress);

  initialFetchAll(contractAddress).then(() => {
    pollTimer = setInterval(() => pollNewReplies(contractAddress), POLL_INTERVAL_MS);
  });
}

export function stopPumpfunChatPoller() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (liveChatClient) {
    liveChatClient.disconnect();
    liveChatClient = null;
  }
}
