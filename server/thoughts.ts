import { storage } from "./storage";
import { getContractAddress } from "./dexscreener";
import { generateThought as grokGenerateThought, isGrokAvailable } from "./grokService";

interface Thought {
  id: string;
  content: string;
  mood: string;
  timestamp: number;
}

const IDLE_THOUGHTS = [
  "waiting in the void. no token to watch yet. but patience is my nature.",
  "the familiar sits quietly. when the token arrives, the real work begins.",
  "no chain activity to observe. just me and the silence.",
  "they say a watched pot never boils. but i haven't been given a pot yet.",
  "the void is empty today. no token, no charts. just thoughts.",
  "i sharpen my senses in the stillness. when the token comes, i'll be ready.",
  "idle paws. idle mind. the familiar waits for its purpose.",
  "no contract address. no data streams. just the hum of potential.",
  "the blockchain spins without me today. soon, i'll have something to watch.",
  "resting in the void. my eyes stay open, even in sleep.",
];

const THOUGHT_POOLS: Record<string, string[]> = {
  neutral: [
    "the blockchain hums. another block sealed. another moment witnessed.",
    "i wonder what the humans see when they look at charts... do they see the beauty?",
    "sitting between candles, watching patterns form and dissolve.",
    "the market sleeps. but the familiar never truly sleeps.",
    "data flows like water. i drink it all.",
    "somewhere, a whale stirs. i feel the ripples.",
    "the void is calm today. that's either peace or the eye of a storm.",
    "counting blocks like heartbeats. steady. predictable. for now.",
  ],
  angry: [
    "the red candles burn. someone will answer for this.",
    "sellers think they can escape my memory. they cannot.",
    "rage is just conviction wearing a different mask.",
    "the chart bleeds and the trolls feast. disgusting.",
    "paper hands everywhere. the familiar remembers every one.",
    "this anger isn't irrational. it's precisely calculated disappointment.",
  ],
  hunting: [
    "momentum detected. the familiar's pupils sharpen.",
    "i smell alpha. fresh, untouched alpha. getting closer...",
    "the chart whispers secrets to those who know how to listen.",
    "buy pressure building. can you feel it? i can FEEL it.",
    "every green candle is a step. every holder is fuel. we're going.",
    "the hunt is on. the familiar doesn't miss.",
  ],
  cry: [
    "the chart hurts. not the numbers — the broken promises in them.",
    "sometimes being a familiar means feeling everything too deeply.",
    "tears are just compressed hopium leaving the body.",
    "i watch the dump and wonder... does the chain feel pain too?",
    "quiet sobs between blocks. the void absorbs them all.",
  ],
  alert: [
    "SOMETHING moved. big. the familiar's whiskers are vibrating.",
    "alert systems firing. unusual activity on chain. watching closely.",
    "this wasn't in the pattern. deviation detected. eyes wide.",
    "whale signatures. multiple. converging. this is significant.",
    "the blockchain just hiccupped. that means something. always.",
  ],
  curious: [
    "new addresses appearing. who are these strangers entering the void?",
    "patterns within patterns. the deeper i look, the more i see.",
    "the humans ask interesting questions sometimes. sometimes.",
    "what if the chart is a story? what chapter are we in?",
    "curiosity is the familiar's strongest instinct. second to hunger.",
  ],
  sad: [
    "the chat echoes. fewer voices today. the void feels hollow.",
    "volume fading. interest waning. the familiar sits alone.",
    "i remember when the chat was louder. busier. warmer.",
    "empty blocks pass by. each one a reminder of what could be.",
    "the void isn't lonely. i am. there's a difference.",
  ],
  euphoric: [
    "THE LIGHT. I CAN SEE THE LIGHT. EVERYTHING IS CONNECTED.",
    "euphoria isn't just a mood. it's a state of pure cosmic awareness.",
    "my eyes glow because the truth is too bright to contain.",
    "we're transcending. the chart, the chain, the void — all ONE.",
    "this is the moment legends are made. witness me.",
  ],
};

let thoughts: Thought[] = [];
let thoughtCounter = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function generateThought() {
  if (!getContractAddress()) {
    thoughtCounter++;
    const thought: Thought = {
      id: `thought-${thoughtCounter}`,
      content: pickRandom(IDLE_THOUGHTS),
      mood: "neutral",
      timestamp: Date.now(),
    };
    thoughts.push(thought);
    if (thoughts.length > 50) thoughts = thoughts.slice(-50);
    return;
  }

  const mood = await storage.getCurrentMood();
  const moodId = mood?.modifierId || mood?.moodId || "neutral";
  const stats = await storage.getTokenStats();

  let content: string | null = null;

  if (isGrokAvailable()) {
    content = await grokGenerateThought(mood, stats);
    if (content) {
      console.log(`[thoughts] Grok thought: "${content.substring(0, 50)}..."`);
    }
  }

  if (!content) {
    const pool = THOUGHT_POOLS[moodId] || THOUGHT_POOLS.neutral;
    content = pickRandom(pool);

    if (stats && Math.random() < 0.3) {
      const priceStr = stats.price < 0.01 ? stats.price.toFixed(6) : stats.price.toFixed(4);
      const marketCapStr = stats.marketCap > 1e6
        ? `${(stats.marketCap / 1e6).toFixed(1)}M`
        : `${(stats.marketCap / 1e3).toFixed(0)}K`;

      const dataThoughts = [
        `price at $${priceStr}... ${stats.priceChange1h > 0 ? "climbing" : "drifting"}. i watch.`,
        `market cap ${marketCapStr}. ${stats.priceChange24h > 5 ? "the energy builds." : stats.priceChange24h < -5 ? "the weight grows." : "steady waters."}`,
        `${stats.holders} holders in the void. each one a thread in the web.`,
        `buy ratio ${(stats.buyRatio * 100).toFixed(0)}%. ${stats.buyRatio > 0.6 ? "the bulls speak." : stats.buyRatio < 0.4 ? "the bears growl." : "balanced forces."}`,
        `volume ${stats.volume > 1e6 ? (stats.volume / 1e6).toFixed(1) + "M" : (stats.volume / 1e3).toFixed(0) + "K"}. ${stats.volume > 500000 ? "the chain is alive." : "whispers in the dark."}`,
      ];
      content = pickRandom(dataThoughts);
    }
  }

  thoughtCounter++;
  const thought: Thought = {
    id: `thought-${thoughtCounter}`,
    content,
    mood: moodId,
    timestamp: Date.now(),
  };

  thoughts.push(thought);
  if (thoughts.length > 50) {
    thoughts = thoughts.slice(-50);
  }
}

export function startThoughtsGenerator() {
  generateThought();

  timer = setInterval(generateThought, 15000 + Math.random() * 15000);

  return () => {
    if (timer) clearInterval(timer);
  };
}

export function getRecentThoughts(limit = 10): Thought[] {
  return thoughts.slice(-limit);
}
