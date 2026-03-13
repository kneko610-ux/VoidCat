import type { MoodInput, MarketSignal, ChatSignal, FeedSignal } from "./moodEngine";

interface SimulatorState {
  price: number;
  prevPrice5m: number;
  prevPrice1h: number;
  prevPrice24h: number;
  volume: number;
  prevVolume: number;
  holders: number;
  prevHolders: number;
  chatRate: number;
  sentiment: number;
  feedCount: number;
  lastFeedTime: number;
  streakActive: boolean;
  scenario: ScenarioType;
  scenarioTick: number;
}

type ScenarioType =
  | "calm"
  | "pump"
  | "dump"
  | "whale"
  | "dead"
  | "euphoria"
  | "fud"
  | "raid"
  | "feeding";

interface ScenarioBias {
  priceDrift: number;
  volumeMult: number;
  sentimentBias: number;
  chatRateMult: number;
  trollChance: number;
  feedChance: number;
  duration: number;
}

const SCENARIO_BIASES: Record<ScenarioType, ScenarioBias> = {
  calm: {
    priceDrift: 0,
    volumeMult: 1,
    sentimentBias: 0.1,
    chatRateMult: 1,
    trollChance: 0.05,
    feedChance: 0.1,
    duration: 6,
  },
  pump: {
    priceDrift: 5,
    volumeMult: 3,
    sentimentBias: 0.6,
    chatRateMult: 2.5,
    trollChance: 0.02,
    feedChance: 0.3,
    duration: 4,
  },
  dump: {
    priceDrift: -6,
    volumeMult: 2.5,
    sentimentBias: -0.5,
    chatRateMult: 2,
    trollChance: 0.15,
    feedChance: 0.02,
    duration: 4,
  },
  whale: {
    priceDrift: 8,
    volumeMult: 5,
    sentimentBias: 0.3,
    chatRateMult: 3,
    trollChance: 0.05,
    feedChance: 0.15,
    duration: 3,
  },
  dead: {
    priceDrift: -1,
    volumeMult: 0.2,
    sentimentBias: -0.2,
    chatRateMult: 0.15,
    trollChance: 0.02,
    feedChance: 0.01,
    duration: 5,
  },
  euphoria: {
    priceDrift: 12,
    volumeMult: 6,
    sentimentBias: 0.9,
    chatRateMult: 4,
    trollChance: 0.01,
    feedChance: 0.4,
    duration: 3,
  },
  fud: {
    priceDrift: -3,
    volumeMult: 1.5,
    sentimentBias: -0.6,
    chatRateMult: 2,
    trollChance: 0.4,
    feedChance: 0.02,
    duration: 4,
  },
  raid: {
    priceDrift: -4,
    volumeMult: 2,
    sentimentBias: -0.8,
    chatRateMult: 3.5,
    trollChance: 0.8,
    feedChance: 0.01,
    duration: 3,
  },
  feeding: {
    priceDrift: 2,
    volumeMult: 1.5,
    sentimentBias: 0.5,
    chatRateMult: 1.5,
    trollChance: 0.02,
    feedChance: 0.7,
    duration: 4,
  },
};

const SCENARIO_SEQUENCE: ScenarioType[] = [
  "calm",
  "pump",
  "calm",
  "dump",
  "dead",
  "whale",
  "euphoria",
  "calm",
  "fud",
  "raid",
  "calm",
  "feeding",
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randomNormal(): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1 || 0.001)) * Math.cos(2 * Math.PI * u2);
}

export function createSimulator() {
  const state: SimulatorState = {
    price: 0.00074,
    prevPrice5m: 0.00074,
    prevPrice1h: 0.00074,
    prevPrice24h: 0.00074,
    volume: 583204,
    prevVolume: 583204,
    holders: 1247,
    prevHolders: 1247,
    chatRate: 5,
    sentiment: 0.1,
    feedCount: 0,
    lastFeedTime: Date.now() - 30 * 60 * 1000,
    streakActive: false,
    scenario: "calm",
    scenarioTick: 0,
  };

  let scenarioIndex = 0;

  function nextScenario() {
    scenarioIndex = (scenarioIndex + 1) % SCENARIO_SEQUENCE.length;
    state.scenario = SCENARIO_SEQUENCE[scenarioIndex];
    state.scenarioTick = 0;
  }

  function tick(): MoodInput {
    const bias = SCENARIO_BIASES[state.scenario];

    state.scenarioTick++;
    if (state.scenarioTick >= bias.duration) {
      nextScenario();
    }

    const priceDelta =
      bias.priceDrift + randomNormal() * 3;
    state.prevPrice5m = state.price;
    state.price = Math.max(
      0.0000001,
      state.price * (1 + priceDelta / 100)
    );

    const volumeNoise = 1 + randomNormal() * 0.3;
    state.prevVolume = state.volume;
    state.volume = Math.max(
      1000,
      state.volume * bias.volumeMult * volumeNoise * 0.95
    );

    const holderDelta = Math.round(
      (bias.priceDrift > 0 ? 3 : -1) + randomNormal() * 2
    );
    state.prevHolders = state.holders;
    state.holders = Math.max(10, state.holders + holderDelta);

    state.chatRate = clamp(
      (3 + randomNormal() * 2) * bias.chatRateMult,
      0,
      40
    );

    state.sentiment = clamp(
      bias.sentimentBias + randomNormal() * 0.2,
      -1,
      1
    );

    if (Math.random() < bias.feedChance) {
      state.feedCount++;
      state.lastFeedTime = Date.now();
      state.streakActive = true;
    }

    const priceChange5m =
      ((state.price - state.prevPrice5m) / state.prevPrice5m) * 100;
    const priceChange1h =
      ((state.price - state.prevPrice1h) / state.prevPrice1h) * 100;
    const priceChange24h =
      ((state.price - state.prevPrice24h) / state.prevPrice24h) * 100;

    const volumeChange =
      ((state.volume - state.prevVolume) / (state.prevVolume || 1)) * 100;

    const buyRatio = clamp(
      0.5 + bias.priceDrift * 0.03 + randomNormal() * 0.1,
      0,
      1
    );

    const trollScore = clamp(
      Math.random() < bias.trollChance ? 0.5 + Math.random() * 0.5 : randomNormal() * 0.15,
      0,
      1
    );

    const minutesSinceLastFeed =
      (Date.now() - state.lastFeedTime) / 60000;

    const market: MarketSignal = {
      priceChange5m: priceChange5m,
      priceChange1h: priceChange1h,
      priceChange24h: priceChange24h,
      volume: state.volume,
      volumeChange: volumeChange,
      buyRatio: buyRatio,
      marketCap: state.price * 1e9,
      holders: state.holders,
      holdersChange:
        ((state.holders - state.prevHolders) / (state.prevHolders || 1)) * 100,
    };

    const chat: ChatSignal = {
      messagesPerMinute: state.chatRate,
      sentimentScore: state.sentiment,
      uniqueUsers: Math.max(1, Math.round(state.chatRate * 0.6)),
      mentionCount: Math.round(Math.max(0, randomNormal() * 3 + 2)),
      trollScore: trollScore,
    };

    const feed: FeedSignal = {
      recentFeeds: state.feedCount,
      streakActive: state.streakActive,
      lastFeedMinutesAgo: minutesSinceLastFeed,
    };

    return { market, chat, feed };
  }

  function getCurrentScenario(): ScenarioType {
    return state.scenario;
  }

  function getPrice(): number {
    return state.price;
  }

  function getMarketCap(): number {
    return state.price * 1e9;
  }

  function getVolume(): number {
    return state.volume;
  }

  function getHolders(): number {
    return state.holders;
  }

  return {
    tick,
    getCurrentScenario,
    getPrice,
    getMarketCap,
    getVolume,
    getHolders,
  };
}
