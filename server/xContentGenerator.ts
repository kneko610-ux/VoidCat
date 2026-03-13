import { storage } from "./storage";
import { getTokenMetadata } from "./pumpfunApi";
import type { TokenStats, MoodStateDTO, PostCategory } from "@shared/schema";
import { generateTweet, isGrokAvailable } from "./grokService";

const MAX_POSTS_PER_DAY = 12;
const MIN_INTERVAL_MS = 30 * 60 * 1000;
const AUTO_INTERVAL_MS = 45 * 60 * 1000;

let lastGeneratedAt = 0;
let autoTimer: ReturnType<typeof setInterval> | null = null;

const FALLBACK_TEMPLATES: Record<string, Record<string, string[]> | string[]> = {
  market_commentary: {
    pump: [
      "price up {change}% and climbing. the void feeds on green candles 🟢",
      "bulls are charging. {price} and the chart looks hungry 📈",
      "momentum building. {volume} volume in the last hour. something's cooking 🔥",
    ],
    dump: [
      "red candle alert. {change}% down but the void doesn't flinch 🔴",
      "paper hands shaking. the familiar holds steady at {price}",
      "dip buyers incoming? volume at {volume}. the void is patient 🌑",
    ],
    neutral: [
      "price holding at {price}. the void waits. always waiting ⏳",
      "sideways action. {volume} volume. the calm before... something 🌊",
      "market cap at {mcap}. steady. the void appreciates stability",
    ],
  },
  vibe_check: [
    "current mood: zen. watching blocks pass like clouds ☁️",
    "vibing in the void. the blockchain hums softly 🎵",
    "another day in the digital cosmos. the familiar observes 🌙",
  ],
  community_shoutout: [
    "{feedCount} souls fed the familiar today. the void remembers every one of you ✨",
    "shoutout to everyone holding strong. {holders} holders and counting 💎",
  ],
  milestone: [
    "market cap just hit {mcap}. we're writing history on the blockchain 📜",
    "{holders} holders strong. every wallet is a soul bonded to the void ✨",
  ],
  mood_update: [
    "☁️ calm in the void. the familiar watches and waits",
    "🌙 steady state. the blockchain breathes. the familiar listens.",
  ],
};

function getMoodCategory(mood: MoodStateDTO | null): string {
  if (!mood) return "neutral";
  return mood.moodId || "neutral";
}

function getMarketCondition(stats: TokenStats | null): "pump" | "dump" | "neutral" {
  if (!stats) return "neutral";
  if (stats.priceChange1h > 5 || stats.priceChange5m > 3) return "pump";
  if (stats.priceChange1h < -5 || stats.priceChange5m < -3) return "dump";
  return "neutral";
}

function formatNum(num: number): string {
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(0)}K`;
  return `$${num.toFixed(2)}`;
}

function formatPrice(price: number): string {
  if (price >= 1) return `$${price.toFixed(2)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  const str = price.toFixed(12);
  const match = str.match(/^0\.0*[1-9]\d{0,3}/);
  return match ? `$${match[0]}` : `$${price.toFixed(8)}`;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fillTemplate(template: string, stats: TokenStats | null, feedCount: number): string {
  const price = stats ? formatPrice(stats.price) : "$?.??";
  const mcap = stats ? formatNum(stats.marketCap) : "$?.??";
  const volume = stats ? formatNum(stats.volume) : "$?.??";
  const change = stats ? (stats.priceChange1h >= 0 ? `+${stats.priceChange1h.toFixed(1)}` : stats.priceChange1h.toFixed(1)) : "0";
  const holders = stats ? stats.holders.toLocaleString() : "???";

  return template
    .replace(/\{price\}/g, price)
    .replace(/\{mcap\}/g, mcap)
    .replace(/\{volume\}/g, volume)
    .replace(/\{change\}/g, change)
    .replace(/\{holders\}/g, holders)
    .replace(/\{feedCount\}/g, feedCount.toString());
}

function getFallbackContent(category: PostCategory, moodId: string, condition: string, stats: TokenStats | null, feedCount: number): string {
  let template: string;
  switch (category) {
    case "market_commentary": {
      const pool = (FALLBACK_TEMPLATES.market_commentary as Record<string, string[]>)[condition] || (FALLBACK_TEMPLATES.market_commentary as Record<string, string[]>).neutral;
      template = pickRandom(pool);
      break;
    }
    default: {
      const pool = FALLBACK_TEMPLATES[category];
      template = Array.isArray(pool) ? pickRandom(pool) : pickRandom(Object.values(pool).flat());
      break;
    }
  }
  return fillTemplate(template, stats, feedCount).substring(0, 280);
}

function selectCategory(stats: TokenStats | null, mood: MoodStateDTO | null): PostCategory {
  const weights: { category: PostCategory; weight: number }[] = [
    { category: "market_commentary", weight: 35 },
    { category: "vibe_check", weight: 25 },
    { category: "mood_update", weight: 20 },
    { category: "community_shoutout", weight: 12 },
    { category: "milestone", weight: 8 },
  ];

  if (stats && (Math.abs(stats.priceChange1h) > 10 || stats.volume > 1e6)) {
    weights[0].weight = 50;
    weights[4].weight = 15;
  }

  const moodId = getMoodCategory(mood);
  if (moodId === "euphoric" || moodId === "angry" || moodId === "hunting") {
    weights[1].weight = 35;
  }

  const total = weights.reduce((s, w) => s + w.weight, 0);
  let rand = Math.random() * total;
  for (const { category, weight } of weights) {
    rand -= weight;
    if (rand <= 0) return category;
  }
  return "market_commentary";
}

export async function generatePost(forceCategory?: PostCategory): Promise<{ content: string; mood: string; category: PostCategory } | null> {
  const now = Date.now();
  if (now - lastGeneratedAt < MIN_INTERVAL_MS) {
    return null;
  }

  const todayCount = await storage.getTodayPostCount();
  if (todayCount >= MAX_POSTS_PER_DAY) {
    return null;
  }

  const stats = await storage.getTokenStats();
  const mood = await storage.getCurrentMood();
  const feedCount = await storage.getTodayFeedCount();
  const moodId = getMoodCategory(mood);
  const condition = getMarketCondition(stats);

  const category = forceCategory || selectCategory(stats, mood);

  let content: string;

  if (isGrokAvailable()) {
    const grokContent = await generateTweet(category, mood, stats, feedCount);
    if (grokContent) {
      content = grokContent;
      console.log(`[x-content] Grok generated: "${content.substring(0, 50)}..."`);
    } else {
      content = getFallbackContent(category, moodId, condition, stats, feedCount);
      console.log(`[x-content] Grok failed, using fallback template`);
    }
  } else {
    content = getFallbackContent(category, moodId, condition, stats, feedCount);
  }

  const post = await storage.addGeneratedPost({
    content,
    mood: moodId,
    category,
    createdAt: now,
    published: false,
  });

  lastGeneratedAt = now;
  console.log(`[x-content] Generated post #${post.id}: "${content.substring(0, 50)}..." (${category}/${moodId})`);

  return { content, mood: moodId, category };
}

export function startContentGenerator() {
  console.log(`[x-content] Starting auto content generator (every ~45 min, max 12/day) — Grok: ${isGrokAvailable() ? "ON" : "OFF (fallback templates)"}`);

  setTimeout(async () => {
    try {
      await generatePost();
    } catch (err) {
      console.error("[x-content] Initial generation error:", err);
    }
  }, 10000);

  autoTimer = setInterval(async () => {
    try {
      await generatePost();
    } catch (err) {
      console.error("[x-content] Auto generation error:", err);
    }
  }, AUTO_INTERVAL_MS + Math.random() * 15 * 60 * 1000);
}

export function stopContentGenerator() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
}
