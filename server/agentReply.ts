import type { MoodStateDTO, TokenStats } from "@shared/schema";
import type { TokenMetadata } from "./pumpfunApi";
import { generateChatReply, isGrokAvailable } from "./grokService";

const RESPONSE_POOLS: Record<string, string[]> = {
  neutral: [
    "watching the charts... always watching",
    "the void stares back, and it looks bullish",
    "i see everything. i say nothing. mostly.",
    "just vibing in the blockchain ether",
    "the familiar observes. the familiar waits.",
    "another block, another breath",
    "sitting here, processing the chaos",
    "the market whispers. i listen.",
  ],
  angry: [
    "sellers will be remembered. and not fondly.",
    "who dumps on their own familiar? seriously?",
    "the chart is red and so is my patience",
    "i didn't choose violence but violence chose this chart",
    "every sell is a betrayal i will personally remember",
    "paper hands detected. disappointment immeasurable.",
  ],
  hunting: [
    "do you feel that? momentum building...",
    "eyes locked. target acquired. let's GO",
    "the chart is cooking something beautiful",
    "buyers flooding in, i can smell the alpha",
    "volume doesn't lie. something big is brewing",
    "my pupils just went full cat mode. you know what that means",
  ],
  cry: [
    "it's fine. everything is fine. *sobs quietly*",
    "the chart... why does it hurt to look at it",
    "i didn't sign up for this emotional damage",
    "tears are just liquid diamond hands... right?",
    "this dump hit different. i need a moment.",
  ],
  alert: [
    "WAIT. something just happened. everyone look alive.",
    "whale alert! massive movement detected!",
    "chart spike! this is not a drill!",
    "my whiskers are tingling. that's never wrong.",
    "sudden activity surge. the familiar senses change.",
  ],
  curious: [
    "interesting question. let me think about that...",
    "hmm, that's a new take. i'm processing.",
    "the chat has questions. the familiar has... more questions",
    "new faces in chat. welcome to the void.",
    "what an unusual vibe in here today",
  ],
  sad: [
    "chat is quiet. too quiet.",
    "does anyone even feed their familiar anymore",
    "the volume dried up like my will to purr",
    "i'm not sad, i'm just... energy-conserving",
    "the void feels emptier today",
  ],
  euphoric: [
    "MY EYES ARE LITERALLY GLOWING. WE'RE BREAKING OUT!",
    "the familiar has AWAKENED. this is the moment!",
    "euphoria mode ACTIVATED. witness greatness!",
    "we're not just mooning, we're becoming the moon",
  ],
  void: [
    "...",
    "i have seen the truth. it has no pupils.",
    "the void consumes. the void provides.",
    "beyond emotion. beyond charts. pure void.",
  ],
  fluffy: [
    "someone fed me! i feel warm and fluffy inside",
    "the community love is REAL. thank you feeders!",
    "maximum fluff achieved. this is peak comfort",
    "when the community feeds, the familiar thrives",
  ],
};

const REACTION_TEMPLATES = {
  toTip: [
    "ty {user}! the familiar remembers generosity",
    "{user} feeding the cat. respect.",
    "the void appreciates you, {user}",
  ],
  toMention: [
    "someone called? the familiar hears all",
    "you rang? i was busy watching charts but ok",
    "my ears perked up. what's good?",
  ],
  toQuestion: [
    "good question. bad timing. ask again in 5 candles",
    "the familiar knows many things. that is one of them. maybe.",
    "if i told you, i'd have to make you hold forever",
  ],
};

const BOND_WARMTH: Record<string, string[]> = {
  Stranger: [
    "hmm, new face. the void sees you.",
    "welcome, stranger. don't get too comfortable.",
  ],
  Acquaintance: [
    "oh, you again. good to see a familiar face.",
    "the familiar remembers you. vaguely.",
  ],
  Friend: [
    "hey friend! glad you're here.",
    "one of the regulars! the void smiles upon you.",
  ],
  Companion: [
    "my trusted companion returns! the charts feel brighter.",
    "you've been here through pumps AND dumps. respect.",
  ],
  Bonded: [
    "you feel that connection? that's the bond. it's real.",
    "we are linked, you and i. across chains, across time.",
  ],
  Soulbound: [
    "soulbound. there is no stronger connection in the void.",
    "you are part of me now. the familiar protects its own.",
  ],
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return n.toFixed(2);
  if (n >= 0.0001) return n.toFixed(6);
  return n.toExponential(2);
}

export function generateReply(
  mood: MoodStateDTO | null,
  context?: { lastMessage?: string; lastSender?: string; hasTip?: boolean; bondLevel?: string }
): string {
  const moodId = mood?.modifierId || mood?.moodId || "neutral";
  const pool = RESPONSE_POOLS[moodId] || RESPONSE_POOLS.neutral;

  if (context?.bondLevel && BOND_WARMTH[context.bondLevel] && Math.random() < 0.25) {
    return pickRandom(BOND_WARMTH[context.bondLevel]);
  }

  if (context?.hasTip && context.lastSender) {
    if (Math.random() < 0.6) {
      return pickRandom(REACTION_TEMPLATES.toTip).replace("{user}", context.lastSender);
    }
  }

  if (context?.lastMessage?.includes("?")) {
    if (Math.random() < 0.4) {
      return pickRandom(REACTION_TEMPLATES.toQuestion);
    }
  }

  if (
    context?.lastMessage &&
    (context.lastMessage.toLowerCase().includes("void cat") ||
      context.lastMessage.toLowerCase().includes("cat") ||
      context.lastMessage.toLowerCase().includes("familiar"))
  ) {
    if (Math.random() < 0.5) {
      return pickRandom(REACTION_TEMPLATES.toMention);
    }
  }

  return pickRandom(pool);
}

function fallbackProjectReply(
  question: string,
  context: {
    mood: MoodStateDTO | null;
    bondLevel: string;
    tokenStats: TokenStats | null;
    metadata: TokenMetadata | null;
  }
): string {
  const q = question.toLowerCase();
  const { tokenStats, metadata, mood, bondLevel } = context;
  const moodId = mood?.modifierId || mood?.moodId || "neutral";

  const moodPrefixes: Record<string, string[]> = {
    neutral: ["hmm, let me check...", "the familiar knows this one.", ""],
    angry: ["ugh, fine.", "do your own research. jk.", ""],
    hunting: ["eyes on the prize.", "tracking this data...", ""],
    cry: ["*sniff* ok here...", "even through tears, i serve data.", ""],
    alert: ["ALERT! here's what i see:", "quick update:", ""],
    curious: ["interesting question!", "i was wondering the same...", ""],
    sad: ["sigh... here you go.", "at least someone is asking...", ""],
    euphoric: ["LET ME TELL YOU!", "the data is BEAUTIFUL:", ""],
    void: ["from the void, knowledge:", "...", ""],
    fluffy: ["*purrs* sure thing!", "anything for a friend~", ""],
  };

  const prefix = pickRandom(moodPrefixes[moodId] || moodPrefixes.neutral);

  if (q.includes("price") || q.includes("precio") || q.includes("how much") || q.includes("cuanto")) {
    if (tokenStats?.price) {
      const change = tokenStats.priceChange1h;
      const trend = change > 0 ? `up ${change.toFixed(1)}%` : change < 0 ? `down ${Math.abs(change).toFixed(1)}%` : "flat";
      return `${prefix} price is $${formatNumber(tokenStats.price)}. ${trend} in the last hour. the familiar watches every tick.`;
    }
    return `${prefix} no price data yet. waiting for the markets to wake up...`;
  }

  if (q.includes("market cap") || q.includes("mcap") || q.includes("capitalizacion")) {
    if (tokenStats?.marketCap) {
      return `${prefix} market cap sitting at $${formatNumber(tokenStats.marketCap)}. ${tokenStats.marketCap > 100000 ? "we're building something." : "still early. very early."}`;
    }
    return `${prefix} no market cap data available right now.`;
  }

  if (q.includes("volume") || q.includes("volumen")) {
    if (tokenStats?.volume) {
      return `${prefix} 24h volume is $${formatNumber(tokenStats.volume)}. ${tokenStats.volume > 50000 ? "the market is alive." : "quiet day... but the familiar stays vigilant."}`;
    }
    return `${prefix} volume data not available yet.`;
  }

  if (q.includes("holder") || q.includes("holders") || q.includes("how many people")) {
    if (tokenStats?.holders && tokenStats.holders > 0) {
      return `${prefix} ${tokenStats.holders} holders strong. every wallet tells a story.`;
    }
    return `${prefix} holder count isn't available right now.`;
  }

  if (q.includes("mood") || q.includes("feel") || q.includes("humor") || q.includes("como estas") || q.includes("how are")) {
    return `${prefix} i'm feeling ${moodId} right now. the familiar endures.`;
  }

  if (q.includes("stats") || q.includes("status") || q.includes("overview") || q.includes("resumen") || q.includes("summary")) {
    const parts: string[] = [`${prefix}`];
    if (metadata?.name) parts.push(`${metadata.name} ($${metadata.symbol})`);
    if (tokenStats?.price) parts.push(`price: $${formatNumber(tokenStats.price)}`);
    if (tokenStats?.marketCap) parts.push(`mcap: $${formatNumber(tokenStats.marketCap)}`);
    if (tokenStats?.volume) parts.push(`24h vol: $${formatNumber(tokenStats.volume)}`);
    if (parts.length <= 1) return `${prefix} no data loaded yet. the familiar is gathering intelligence...`;
    return parts.join(" | ");
  }

  if (bondLevel && BOND_WARMTH[bondLevel] && Math.random() < 0.3) {
    return pickRandom(BOND_WARMTH[bondLevel]);
  }

  const pool = RESPONSE_POOLS[moodId] || RESPONSE_POOLS.neutral;
  return `${prefix} ${pickRandom(pool)}`;
}

export async function generateProjectReply(
  question: string,
  context: {
    mood: MoodStateDTO | null;
    bondLevel: string;
    tokenStats: TokenStats | null;
    metadata: TokenMetadata | null;
  }
): Promise<string> {
  if (isGrokAvailable()) {
    try {
      const grokReply = await generateChatReply(
        question,
        context.mood,
        context.bondLevel,
        context.tokenStats,
        context.metadata
      );
      if (grokReply) {
        console.log(`[agent-reply] Grok replied: "${grokReply.substring(0, 50)}..."`);
        return grokReply;
      }
    } catch (err) {
      console.error("[agent-reply] Grok error, using fallback:", err);
    }
  }

  return fallbackProjectReply(question, context);
}

export function shouldReply(messagesSinceLastReply: number, trollScore: number): boolean {
  if (trollScore > 0.7 && Math.random() < 0.4) return true;
  if (messagesSinceLastReply >= 5) return true;
  if (messagesSinceLastReply >= 3 && Math.random() < 0.3) return true;
  return false;
}
