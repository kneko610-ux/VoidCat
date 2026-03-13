import { getTokenMetadata } from "./pumpfunApi";
import { analyzeCTMentions, isGrokAvailable } from "./grokService";

interface XApiTweet {
  id: string;
  text: string;
  author_id: string;
  created_at?: string;
  public_metrics?: {
    like_count?: number;
    retweet_count?: number;
    reply_count?: number;
    impression_count?: number;
  };
}

interface XApiUser {
  id: string;
  username: string;
  name: string;
}

interface XApiResponse {
  data?: XApiTweet[];
  includes?: {
    users?: XApiUser[];
  };
}

const X_API_BASE = "https://api.x.com/2";
const POLL_INTERVAL_MS = 15 * 60 * 1000;
const MAX_MENTIONS = 50;

export interface CTMention {
  id: string;
  text: string;
  authorUsername: string;
  authorName: string;
  createdAt: string;
  likes: number;
  retweets: number;
  replies: number;
  impressions: number;
  sentiment: "bullish" | "bearish" | "neutral";
  credibilityScore: number;
}

let recentMentions: CTMention[] = [];
let ctSummary: string | null = null;
let ctFudLevel: "low" | "medium" | "high" | null = null;
let ctFudReason: string | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let active = false;

function getBearerToken(): string | null {
  return process.env.X_BEARER_TOKEN || null;
}

function keywordSentiment(text: string): "bullish" | "bearish" | "neutral" {
  const lower = text.toLowerCase();
  const bullishWords = ["moon", "pump", "bullish", "lfg", "buy", "ape", "gem", "early", "based", "100x", "rocket", "launch", "send", "alpha", "green", "breakout", "accumulate"];
  const bearishWords = ["dump", "bearish", "sell", "rug", "scam", "dead", "rip", "crash", "exit", "red", "drop", "fade", "short"];

  let bullScore = 0;
  let bearScore = 0;
  for (const w of bullishWords) if (lower.includes(w)) bullScore++;
  for (const w of bearishWords) if (lower.includes(w)) bearScore++;

  if (bullScore > bearScore) return "bullish";
  if (bearScore > bullScore) return "bearish";
  return "neutral";
}

function calculateCredibility(tweet: { likes: number; retweets: number; replies: number; impressions: number }): number {
  const engagement = tweet.likes + tweet.retweets * 2 + tweet.replies;
  if (engagement === 0) return 10;
  if (engagement < 5) return 20;
  if (engagement < 20) return 40;
  if (engagement < 100) return 60;
  if (engagement < 500) return 80;
  return 95;
}

async function fetchFromXApi(query: string, maxResults = 20): Promise<CTMention[]> {
  const token = getBearerToken();
  if (!token) return [];

  try {
    const params = new URLSearchParams({
      query: `${query} -is:retweet lang:en`,
      max_results: Math.min(maxResults, 100).toString(),
      "tweet.fields": "created_at,public_metrics,author_id",
      "user.fields": "username,name",
      expansions: "author_id",
    });

    const response = await fetch(`${X_API_BASE}/tweets/search/recent?${params}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[ct-research] X API error ${response.status}: ${errorText}`);
      return [];
    }

    const data = await response.json() as XApiResponse;
    if (!data.data) return [];

    const users = new Map<string, { username: string; name: string }>();
    if (data.includes?.users) {
      for (const u of data.includes.users) {
        users.set(u.id, { username: u.username, name: u.name });
      }
    }

    return data.data.map((tweet: XApiTweet) => {
      const author = users.get(tweet.author_id) || { username: "unknown", name: "Unknown" };
      const metrics = tweet.public_metrics || {};
      const likes = metrics.like_count || 0;
      const retweets = metrics.retweet_count || 0;
      const replies = metrics.reply_count || 0;
      const impressions = metrics.impression_count || 0;

      return {
        id: tweet.id,
        text: tweet.text,
        authorUsername: author.username,
        authorName: author.name,
        createdAt: tweet.created_at || new Date().toISOString(),
        likes,
        retweets,
        replies,
        impressions,
        sentiment: keywordSentiment(tweet.text),
        credibilityScore: calculateCredibility({ likes, retweets, replies, impressions }),
      };
    });
  } catch (err) {
    console.error("[ct-research] Fetch error:", err);
    return [];
  }
}

async function enhanceWithGrok(mentions: CTMention[]): Promise<void> {
  if (!isGrokAvailable() || mentions.length === 0) return;

  try {
    const result = await analyzeCTMentions(
      mentions.slice(0, 20).map((m) => ({
        text: m.text,
        authorUsername: m.authorUsername,
        likes: m.likes,
        retweets: m.retweets,
        sentiment: m.sentiment,
      }))
    );

    if (!result) return;

    ctSummary = result.summary;
    ctFudLevel = result.fudLevel;
    ctFudReason = result.fudReason;
    console.log(`[ct-research] Grok analysis: "${ctSummary.substring(0, 80)}..." | FUD: ${ctFudLevel}`);

    for (let i = 0; i < mentions.length && i < 20; i++) {
      const grokSentiment = result.sentiments.get(i);
      if (grokSentiment) {
        mentions[i].sentiment = grokSentiment;
      }
    }
  } catch (err) {
    console.error("[ct-research] Grok analysis failed:", err);
  }
}

async function pollMentions() {
  const metadata = getTokenMetadata();
  if (!metadata) return;

  const queries: string[] = [];

  if (metadata.symbol) {
    queries.push(`$${metadata.symbol}`);
  }
  if (metadata.name && metadata.name.length > 2) {
    queries.push(metadata.name);
  }

  const ca = process.env.TOKEN_CONTRACT_ADDRESS;
  if (ca) {
    queries.push(ca.slice(0, 10));
  }

  if (queries.length === 0) return;

  ctSummary = null;
  ctFudLevel = null;
  ctFudReason = null;

  const allMentions: CTMention[] = [];
  for (const query of queries) {
    const results = await fetchFromXApi(query, 25);
    allMentions.push(...results);
    await new Promise(r => setTimeout(r, 1000));
  }

  const seen = new Set<string>();
  const deduplicated = allMentions.filter(m => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  deduplicated.sort((a, b) => {
    const scoreA = a.credibilityScore + a.likes;
    const scoreB = b.credibilityScore + b.likes;
    return scoreB - scoreA;
  });

  recentMentions = deduplicated.slice(0, MAX_MENTIONS);
  console.log(`[ct-research] Fetched ${recentMentions.length} mentions for ${queries.join(", ")}`);

  await enhanceWithGrok(recentMentions);
}

export async function searchCT(query: string): Promise<CTMention[]> {
  return fetchFromXApi(query, 20);
}

export function getRecentMentions(): CTMention[] {
  return recentMentions;
}

export function getCTSummary(): string | null {
  return ctSummary;
}

export function getCTFud(): { level: "low" | "medium" | "high"; reason: string } | null {
  if (!ctFudLevel) return null;
  return { level: ctFudLevel, reason: ctFudReason || "" };
}

export function isCTResearchActive(): boolean {
  return active;
}

export function startCTResearchPoller() {
  const token = getBearerToken();
  if (!token) {
    console.log("[ct-research] X_BEARER_TOKEN not set — CT Research disabled");
    active = false;
    return;
  }

  active = true;
  console.log(`[ct-research] Starting CT Research poller (every 15 min) — Grok analysis: ${isGrokAvailable() ? "ON" : "OFF"}`);

  setTimeout(async () => {
    try {
      await pollMentions();
    } catch (err) {
      console.error("[ct-research] Initial poll error:", err);
    }
  }, 5000);

  pollTimer = setInterval(async () => {
    try {
      await pollMentions();
    } catch (err) {
      console.error("[ct-research] Poll error:", err);
    }
  }, POLL_INTERVAL_MS);
}

export function stopCTResearchPoller() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  active = false;
}
