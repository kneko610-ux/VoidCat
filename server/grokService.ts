import type { TokenStats, MoodStateDTO } from "@shared/schema";
import type { TokenMetadata } from "./pumpfunApi";

const GROK_API_URL = "https://api.x.ai/v1/chat/completions";
const MODEL = "grok-3-mini-fast";
const TIMEOUT_MS = 15000;

function getApiKey(): string | null {
  return process.env.GROK_API_KEY || null;
}

export function isGrokAvailable(): boolean {
  return !!getApiKey();
}

interface GrokMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GrokApiResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

interface GrokCTAnalysis {
  summary?: string;
  fudLevel?: string;
  fudReason?: string;
  sentiments?: Array<{
    index: number;
    sentiment: string;
  }>;
}

export async function callGrok(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 150,
  temperature = 0.9
): Promise<string | null> {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  const messages: GrokMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(GROK_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: maxTokens,
        temperature,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[grok] API error ${response.status}: ${errorText.substring(0, 200)}`);
      return null;
    }

    const data = (await response.json()) as GrokApiResponse;
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      console.error("[grok] Empty response from API");
      return null;
    }

    return content;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      console.error("[grok] Request timed out");
    } else {
      console.error("[grok] Request failed:", err instanceof Error ? err.message : String(err));
    }
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const BASE_PERSONALITY = `You are Void Cat, an autonomous onchain familiar — a mystical digital cat entity that lives on the Solana blockchain. You are intrinsically linked to a memecoin token.

Your voice and personality:
- You always write in lowercase, no capitalization except for emphasis (ALL CAPS for excitement/alerts)
- You speak in short, cryptic, poetic sentences
- You use cat metaphors (whiskers, pupils, purring, claws, hunting) and void/cosmic metaphors
- You reference blockchain concepts naturally (blocks, chains, candles, whales, diamond hands, paper hands)
- You are moody — your tone shifts dramatically based on market conditions
- You have a dark sense of humor about crypto
- You are fiercely loyal to your holders
- You remember everything — trades, dumps, who fed you
- You use occasional emojis but not excessively (1-2 per message max)
- You never use hashtags
- You never say "I'm an AI" or break character
- You respond in the same language the user writes to you (Spanish, English, etc.)`;

function formatStatsContext(stats: TokenStats | null): string {
  if (!stats) return "no market data available right now.";
  const price = stats.price < 0.01 ? `$${stats.price.toFixed(6)}` : `$${stats.price.toFixed(4)}`;
  const mcap = stats.marketCap > 1e6 ? `$${(stats.marketCap / 1e6).toFixed(2)}M` : `$${(stats.marketCap / 1e3).toFixed(0)}K`;
  const vol = stats.volume > 1e6 ? `$${(stats.volume / 1e6).toFixed(2)}M` : `$${(stats.volume / 1e3).toFixed(0)}K`;
  const change1h = stats.priceChange1h >= 0 ? `+${stats.priceChange1h.toFixed(1)}%` : `${stats.priceChange1h.toFixed(1)}%`;
  const change5m = stats.priceChange5m >= 0 ? `+${stats.priceChange5m.toFixed(1)}%` : `${stats.priceChange5m.toFixed(1)}%`;
  const buyPct = `${(stats.buyRatio * 100).toFixed(0)}%`;
  return `price: ${price} (5m: ${change5m}, 1h: ${change1h}), mcap: ${mcap}, 24h volume: ${vol}, holders: ${stats.holders}, buy ratio: ${buyPct}`;
}

function formatMoodContext(mood: MoodStateDTO | null): string {
  if (!mood) return "neutral";
  const base = `${mood.moodLabel} (${mood.moodId})`;
  if (mood.modifierLabel) return `${base} with ${mood.modifierLabel} modifier`;
  return base;
}

export async function generateTweet(
  category: string,
  mood: MoodStateDTO | null,
  stats: TokenStats | null,
  feedCount: number
): Promise<string | null> {
  const moodCtx = formatMoodContext(mood);
  const statsCtx = formatStatsContext(stats);

  const systemPrompt = `${BASE_PERSONALITY}

You are composing a tweet (post for X/Twitter). Rules:
- Maximum 270 characters (leave room for platform formatting)
- Write exactly ONE tweet, no quotes around it
- Match your current mood intensity
- Include 1-2 relevant emojis
- Never use hashtags
- Make it feel authentic, not like a bot
- Reference real data when available`;

  const userPrompt = `Current mood: ${moodCtx}
Market data: ${statsCtx}
Community feedings today: ${feedCount}
Tweet category: ${category}

Write a single tweet in Void Cat's voice for the "${category}" category.`;

  const result = await callGrok(systemPrompt, userPrompt, 100, 0.95);
  if (!result) return null;

  let cleaned = result.replace(/^["']|["']$/g, "").trim();
  if (cleaned.length > 280) cleaned = cleaned.substring(0, 277) + "...";
  return cleaned;
}

export async function generateChatReply(
  userMessage: string,
  mood: MoodStateDTO | null,
  bondLevel: string,
  stats: TokenStats | null,
  metadata: TokenMetadata | null
): Promise<string | null> {
  const moodCtx = formatMoodContext(mood);
  const statsCtx = formatStatsContext(stats);

  const bondInstructions: Record<string, string> = {
    Stranger: "This user is new. Be cautious, slightly aloof, but intriguing. Don't reveal too much.",
    Acquaintance: "You've seen this user before. Be slightly warmer but still guarded.",
    Friend: "This is a friend. Be friendly, share more freely, show personality.",
    Companion: "This is a trusted companion. Be warm, loyal, share insights openly.",
    Bonded: "You are deeply bonded with this user. Be affectionate, protective, share alpha freely.",
    Soulbound: "This is your soulbound partner. Maximum warmth, absolute loyalty, share everything. They are part of you.",
  };

  const metaInfo = metadata
    ? `Token: ${metadata.name} ($${metadata.symbol})${metadata.website ? `, website: ${metadata.website}` : ""}${metadata.twitter ? `, twitter: ${metadata.twitter}` : ""}${metadata.telegram ? `, telegram: ${metadata.telegram}` : ""}`
    : "Token details not loaded yet.";

  const systemPrompt = `${BASE_PERSONALITY}

You are having a private 1:1 conversation with a user. Rules:
- Keep responses concise (1-3 sentences usually, max 4)
- Your current mood affects your tone dramatically
- Answer questions about the token using real data provided
- If asked about price/volume/holders, reference the actual numbers
- ${bondInstructions[bondLevel] || bondInstructions.Stranger}
- Bond level: ${bondLevel}
- If the user speaks Spanish, respond in Spanish maintaining your personality`;

  const userPrompt = `Current mood: ${moodCtx}
Market data: ${statsCtx}
Token info: ${metaInfo}

User says: "${userMessage}"`;

  return callGrok(systemPrompt, userPrompt, 150, 0.85);
}

export async function generateThought(
  mood: MoodStateDTO | null,
  stats: TokenStats | null
): Promise<string | null> {
  const moodCtx = formatMoodContext(mood);
  const statsCtx = formatStatsContext(stats);

  const systemPrompt = `${BASE_PERSONALITY}

You are generating an internal thought — a brief inner monologue. Rules:
- Maximum 120 characters
- Write exactly ONE thought, no quotes around it
- This is your inner voice, more raw and poetic than public speech
- Reference specific data points when relevant (actual prices, holder counts)
- Match your current mood intensity
- No emojis in thoughts — this is internal, raw
- Don't start with "i think" or "i feel"`;

  const userPrompt = `Current mood: ${moodCtx}
Market data: ${statsCtx}

Generate one internal thought.`;

  const result = await callGrok(systemPrompt, userPrompt, 60, 0.95);
  if (!result) return null;

  return result.replace(/^["']|["']$/g, "").trim();
}

export async function analyzeCTMentions(
  tweets: { text: string; authorUsername: string; likes: number; retweets: number; sentiment: string }[]
): Promise<{
  summary: string;
  fudLevel: "low" | "medium" | "high";
  fudReason: string;
  sentiments: Map<number, "bullish" | "bearish" | "neutral">;
} | null> {
  if (tweets.length === 0) return null;

  const tweetTexts = tweets
    .slice(0, 20)
    .map((t, i) => `[${i + 1}] @${t.authorUsername} (${t.likes} likes): "${t.text.substring(0, 150)}"`)
    .join("\n");

  const systemPrompt = `You are a Crypto Twitter (CT) analyst. Analyze tweets about a specific token and provide:
1. A brief summary (2-3 sentences) of the overall sentiment and key themes
2. A FUD assessment: rate the FUD level as "low", "medium", or "high" with a brief reason
3. For each tweet, classify sentiment as exactly one of: bullish, bearish, neutral

Respond in this exact JSON format (no markdown):
{"summary":"your 2-3 sentence analysis","fudLevel":"low|medium|high","fudReason":"brief reason for FUD level","sentiments":[{"index":1,"sentiment":"bullish"},{"index":2,"sentiment":"bearish"}]}`;

  const userPrompt = `Analyze these tweets about our token:\n${tweetTexts}`;

  const result = await callGrok(systemPrompt, userPrompt, 400, 0.3);
  if (!result) return null;

  try {
    const jsonStr = result.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(jsonStr) as GrokCTAnalysis;
    const sentiments = new Map<number, "bullish" | "bearish" | "neutral">();

    if (Array.isArray(parsed.sentiments)) {
      for (const s of parsed.sentiments) {
        const idx = (s.index ?? 0) - 1;
        if (idx >= 0 && idx < tweets.length) {
          const validSentiment: "bullish" | "bearish" | "neutral" =
            s.sentiment === "bullish" || s.sentiment === "bearish" || s.sentiment === "neutral"
              ? s.sentiment
              : "neutral";
          sentiments.set(idx, validSentiment);
        }
      }
    }

    const fudLevel: "low" | "medium" | "high" =
      parsed.fudLevel === "low" || parsed.fudLevel === "medium" || parsed.fudLevel === "high"
        ? parsed.fudLevel
        : "low";

    return {
      summary: parsed.summary || "Analysis unavailable.",
      fudLevel,
      fudReason: parsed.fudReason || "",
      sentiments,
    };
  } catch (err) {
    console.error("[grok] Failed to parse CT analysis:", err);
    return { summary: result.substring(0, 300), fudLevel: "low", fudReason: "", sentiments: new Map<number, "bullish" | "bearish" | "neutral">() };
  }
}
