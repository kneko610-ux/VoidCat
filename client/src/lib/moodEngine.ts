export type MoodId =
  | "neutral"
  | "angry"
  | "hunting"
  | "cry"
  | "alert"
  | "curious"
  | "sad"
  | "euphoric"
  | "void"
  | "fluffy"
  | "knife"
  | "long";

export type MoodLayer = "primary" | "modifier";

export interface MoodConfig {
  id: MoodId;
  label: string;
  expressionName: string;
  layer: MoodLayer;
  accentColor: string;
  glowColor: string;
  iconName: string;
}

export interface MoodState {
  mood: MoodConfig;
  intensity: number;
  reason: string;
  modifier: MoodConfig | null;
  timestamp: number;
}

export interface MarketSignal {
  priceChange5m: number;
  priceChange1h: number;
  priceChange24h: number;
  volume: number;
  volumeChange: number;
  buyRatio: number;
  marketCap: number;
  holders: number;
  holdersChange: number;
}

export interface ChatSignal {
  messagesPerMinute: number;
  sentimentScore: number;
  uniqueUsers: number;
  mentionCount: number;
  trollScore: number;
}

export interface FeedSignal {
  recentFeeds: number;
  streakActive: boolean;
  lastFeedMinutesAgo: number;
}

export interface MoodInput {
  market: MarketSignal;
  chat: ChatSignal;
  feed: FeedSignal;
}

export const MOOD_CONFIGS: Record<MoodId, MoodConfig> = {
  neutral: {
    id: "neutral",
    label: "Watching",
    expressionName: "",
    layer: "primary",
    accentColor: "#fbbf24",
    glowColor: "rgba(251,191,36,0.4)",
    iconName: "Eye",
  },
  angry: {
    id: "angry",
    label: "Angry",
    expressionName: "angry",
    layer: "primary",
    accentColor: "#ef4444",
    glowColor: "rgba(239,68,68,0.4)",
    iconName: "Flame",
  },
  hunting: {
    id: "hunting",
    label: "Hunting",
    expressionName: "cat_pupil",
    layer: "primary",
    accentColor: "#22c55e",
    glowColor: "rgba(34,197,94,0.4)",
    iconName: "Crosshair",
  },
  cry: {
    id: "cry",
    label: "Wounded",
    expressionName: "cry",
    layer: "primary",
    accentColor: "#3b82f6",
    glowColor: "rgba(59,130,246,0.4)",
    iconName: "Droplets",
  },
  alert: {
    id: "alert",
    label: "Alert",
    expressionName: "expl",
    layer: "primary",
    accentColor: "#f97316",
    glowColor: "rgba(249,115,22,0.4)",
    iconName: "Zap",
  },
  curious: {
    id: "curious",
    label: "Curious",
    expressionName: "question",
    layer: "primary",
    accentColor: "#a78bfa",
    glowColor: "rgba(167,139,250,0.4)",
    iconName: "HelpCircle",
  },
  sad: {
    id: "sad",
    label: "Sad",
    expressionName: "sad",
    layer: "primary",
    accentColor: "#64748b",
    glowColor: "rgba(100,116,139,0.4)",
    iconName: "CloudRain",
  },
  euphoric: {
    id: "euphoric",
    label: "Euphoric",
    expressionName: "eye_glow",
    layer: "modifier",
    accentColor: "#e879f9",
    glowColor: "rgba(232,121,249,0.5)",
    iconName: "Sparkles",
  },
  void: {
    id: "void",
    label: "Void",
    expressionName: "no_pupil",
    layer: "modifier",
    accentColor: "#1e1b4b",
    glowColor: "rgba(30,27,75,0.5)",
    iconName: "CircleDot",
  },
  fluffy: {
    id: "fluffy",
    label: "Warm",
    expressionName: "fluffy",
    layer: "modifier",
    accentColor: "#fb923c",
    glowColor: "rgba(251,146,60,0.5)",
    iconName: "Heart",
  },
  knife: {
    id: "knife",
    label: "Dark Mode",
    expressionName: "knife",
    layer: "modifier",
    accentColor: "#dc2626",
    glowColor: "rgba(220,38,38,0.5)",
    iconName: "Skull",
  },
  long: {
    id: "long",
    label: "Mutated",
    expressionName: "long",
    layer: "modifier",
    accentColor: "#06b6d4",
    glowColor: "rgba(6,182,212,0.5)",
    iconName: "Dna",
  },
};

const PRIMARY_MOODS: MoodId[] = [
  "neutral",
  "angry",
  "hunting",
  "cry",
  "alert",
  "curious",
  "sad",
];

function scoreMood(
  mood: MoodId,
  input: MoodInput
): { score: number; reason: string } {
  const { market, chat, feed } = input;

  switch (mood) {
    case "angry": {
      let score = 0;
      const reasons: string[] = [];
      if (market.buyRatio < 0.3) {
        score += 30;
        reasons.push("heavy sell pressure");
      }
      if (chat.trollScore > 0.6) {
        score += 25;
        reasons.push("trolls in chat");
      }
      if (chat.sentimentScore < -0.5) {
        score += 20;
        reasons.push("negative sentiment");
      }
      if (market.priceChange1h < -10) {
        score += 15;
        reasons.push("price dropping");
      }
      return { score, reason: reasons.join(", ") || "something feels off" };
    }

    case "hunting": {
      let score = 0;
      const reasons: string[] = [];
      if (market.volumeChange > 50) {
        score += 30;
        reasons.push("volume surging");
      }
      if (market.buyRatio > 0.65) {
        score += 25;
        reasons.push("buyers flooding in");
      }
      if (market.holdersChange > 5) {
        score += 20;
        reasons.push("new holders appearing");
      }
      if (market.priceChange5m > 3) {
        score += 15;
        reasons.push("price moving fast");
      }
      return { score, reason: reasons.join(", ") || "tracking something" };
    }

    case "cry": {
      let score = 0;
      const reasons: string[] = [];
      if (market.priceChange1h < -20) {
        score += 35;
        reasons.push("massive dump");
      }
      if (market.priceChange24h < -30) {
        score += 25;
        reasons.push("24h bloodbath");
      }
      if (chat.sentimentScore < -0.7) {
        score += 20;
        reasons.push("chat is in panic");
      }
      if (market.buyRatio < 0.2) {
        score += 15;
        reasons.push("almost no buyers");
      }
      return { score, reason: reasons.join(", ") || "everything hurts" };
    }

    case "alert": {
      let score = 0;
      const reasons: string[] = [];
      if (Math.abs(market.priceChange5m) > 8) {
        score += 30;
        reasons.push("sudden price spike");
      }
      if (market.volumeChange > 100) {
        score += 25;
        reasons.push("volume explosion");
      }
      if (chat.messagesPerMinute > 20) {
        score += 20;
        reasons.push("chat going crazy");
      }
      if (market.holdersChange > 15) {
        score += 15;
        reasons.push("whale activity detected");
      }
      return { score, reason: reasons.join(", ") || "something's happening" };
    }

    case "curious": {
      let score = 0;
      const reasons: string[] = [];
      if (chat.mentionCount > 5) {
        score += 25;
        reasons.push("lots of questions");
      }
      if (chat.uniqueUsers > 10 && chat.sentimentScore > -0.2 && chat.sentimentScore < 0.3) {
        score += 20;
        reasons.push("new faces in chat");
      }
      if (Math.abs(market.priceChange1h) < 2 && market.volumeChange > 20) {
        score += 20;
        reasons.push("quiet price but active trading");
      }
      return { score, reason: reasons.join(", ") || "what's going on?" };
    }

    case "sad": {
      let score = 0;
      const reasons: string[] = [];
      if (chat.messagesPerMinute < 2) {
        score += 25;
        reasons.push("chat is dead");
      }
      if (market.volumeChange < -30) {
        score += 20;
        reasons.push("volume drying up");
      }
      if (market.priceChange24h < -10 && market.priceChange24h > -30) {
        score += 20;
        reasons.push("slow bleed");
      }
      if (feed.lastFeedMinutesAgo > 60) {
        score += 15;
        reasons.push("no one has fed me");
      }
      return { score, reason: reasons.join(", ") || "feeling empty" };
    }

    default:
      return { score: 0, reason: "" };
  }
}

function checkModifier(input: MoodInput): MoodConfig | null {
  const { market, chat, feed } = input;

  if (market.priceChange1h > 30 && market.buyRatio > 0.8) {
    return MOOD_CONFIGS.euphoric;
  }

  if (
    market.priceChange24h < -50 &&
    chat.messagesPerMinute < 1 &&
    chat.sentimentScore < -0.8
  ) {
    return MOOD_CONFIGS.void;
  }

  if (feed.recentFeeds > 3 && feed.streakActive) {
    return MOOD_CONFIGS.fluffy;
  }

  if (chat.trollScore > 0.9 && market.priceChange5m < -5) {
    return MOOD_CONFIGS.knife;
  }

  return null;
}

export function calculateMood(input: MoodInput): MoodState {
  let bestMood: MoodId = "neutral";
  let bestScore = 0;
  let bestReason = "observing the void";

  for (const mood of PRIMARY_MOODS) {
    if (mood === "neutral") continue;
    const { score, reason } = scoreMood(mood, input);
    if (score > bestScore) {
      bestScore = score;
      bestMood = mood;
      bestReason = reason;
    }
  }

  if (bestScore < 25) {
    bestMood = "neutral";
    bestReason = "observing the void";
    bestScore = 10;
  }

  const intensity = Math.min(bestScore / 80, 1);

  const modifier = checkModifier(input);

  return {
    mood: modifier && modifier.layer === "modifier"
      ? { ...MOOD_CONFIGS[bestMood] }
      : MOOD_CONFIGS[bestMood],
    intensity,
    reason: bestReason,
    modifier,
    timestamp: Date.now(),
  };
}

export function getMoodExpression(state: MoodState): string {
  if (state.modifier) {
    return state.modifier.expressionName;
  }
  return state.mood.expressionName;
}

export function getMoodAccent(state: MoodState): {
  color: string;
  glow: string;
} {
  if (state.modifier) {
    return {
      color: state.modifier.accentColor,
      glow: state.modifier.glowColor,
    };
  }
  return {
    color: state.mood.accentColor,
    glow: state.mood.glowColor,
  };
}
