import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  calculateMood,
  getMoodExpression,
  type MoodState,
  type MoodId,
  type MoodInput,
  MOOD_CONFIGS,
} from "@/lib/moodEngine";
import { createSimulator } from "@/lib/mockDataSimulator";
import { playForMood } from "@/lib/catSounds";
import type { Live2DModelHandle } from "@/components/Live2DModel";
import type { TokenStats } from "@shared/schema";

const TICK_INTERVAL_MS = 6000;
const MAX_HISTORY = 20;

function tokenStatsToMoodInput(stats: TokenStats): MoodInput {
  return {
    market: {
      priceChange5m: stats.priceChange5m,
      priceChange1h: stats.priceChange1h,
      priceChange24h: stats.priceChange24h,
      volume: stats.volume,
      volumeChange: 0,
      buyRatio: stats.buyRatio,
      marketCap: stats.marketCap,
      holders: stats.holders,
      holdersChange: stats.holdersChange,
    },
    chat: {
      messagesPerMinute: 5,
      sentimentScore: 0.1,
      uniqueUsers: 3,
      mentionCount: 2,
      trollScore: 0.05,
    },
    feed: {
      recentFeeds: 0,
      streakActive: false,
      lastFeedMinutesAgo: 30,
    },
  };
}

export function useMoodEngine(live2dRef: React.RefObject<Live2DModelHandle | null>) {
  const [currentMood, setCurrentMood] = useState<MoodState | null>(null);
  const [moodHistory, setMoodHistory] = useState<MoodState[]>([]);
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [scenario, setScenario] = useState<string>("calm");
  const [isLive, setIsLive] = useState(false);
  const simulatorRef = useRef(createSimulator());
  const lastExpressionRef = useRef<string>("");

  const { data: tokenData } = useQuery<{
    stats: TokenStats | null;
    isLive: boolean;
    contractAddress: string | null;
  }>({
    queryKey: ["/api/token/stats"],
    refetchInterval: TICK_INTERVAL_MS,
  });

  const applyExpression = useCallback(
    (state: MoodState) => {
      if (!live2dRef.current) return;

      const expressionName = getMoodExpression(state);

      if (expressionName === lastExpressionRef.current) return;
      lastExpressionRef.current = expressionName;

      playForMood(state.mood.id);

      if (!expressionName) {
        live2dRef.current.resetExpression();
      } else {
        live2dRef.current.setExpression(expressionName);
      }
    },
    [live2dRef]
  );

  const processTick = useCallback(() => {
    const liveDataAvailable = tokenData?.isLive && tokenData?.stats;
    const hasToken = tokenData?.contractAddress && tokenData.contractAddress !== "SOON";

    let input: MoodInput;
    let currentScenario: string;

    if (liveDataAvailable) {
      input = tokenStatsToMoodInput(tokenData.stats!);
      setIsLive(true);

      const pc5m = tokenData.stats!.priceChange5m;
      const pc1h = tokenData.stats!.priceChange1h;
      if (pc5m > 8 || pc1h > 30) {
        currentScenario = "LIVE: pump";
      } else if (pc5m < -8 || pc1h < -20) {
        currentScenario = "LIVE: dump";
      } else if (tokenData.stats!.buyRatio > 0.7) {
        currentScenario = "LIVE: bullish";
      } else if (tokenData.stats!.buyRatio < 0.3) {
        currentScenario = "LIVE: bearish";
      } else {
        currentScenario = "LIVE: calm";
      }
    } else if (!hasToken) {
      const idleMood: MoodState = {
        mood: MOOD_CONFIGS.neutral,
        intensity: 0.1,
        reason: "awaiting token",
        modifier: null,
        timestamp: Date.now(),
      };
      setCurrentMood(idleMood);
      setScenario("IDLE: awaiting token");
      setIsLive(false);
      applyExpression(idleMood);

      setMoodHistory((prev) => {
        const shouldAdd = prev.length === 0 || prev[prev.length - 1].mood.id !== "neutral";
        if (!shouldAdd) return prev;
        const next = [...prev, idleMood];
        return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
      });
      return;
    } else {
      const simulator = simulatorRef.current;
      input = simulator.tick();
      currentScenario = "SIM: " + simulator.getCurrentScenario();
      setIsLive(false);
    }

    const mood = calculateMood(input);

    setCurrentMood(mood);
    setScenario(currentScenario);
    setMoodHistory((prev) => {
      const shouldAdd =
        prev.length === 0 ||
        prev[prev.length - 1].mood.id !== mood.mood.id ||
        prev[prev.length - 1].modifier?.id !== mood.modifier?.id;

      if (!shouldAdd) return prev;

      const next = [...prev, mood];
      return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
    });

    applyExpression(mood);
  }, [tokenData, applyExpression]);

  useEffect(() => {
    if (!isAutoMode) return;

    processTick();

    const interval = setInterval(() => {
      processTick();
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isAutoMode, processTick]);

  const setManualMood = useCallback(
    (moodId: MoodId) => {
      const config = MOOD_CONFIGS[moodId];
      if (!config) return;

      const state: MoodState = {
        mood: config,
        intensity: 0.7,
        reason: "manual override",
        modifier: null,
        timestamp: Date.now(),
      };

      setCurrentMood(state);
      setMoodHistory((prev) => {
        const next = [...prev, state];
        return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
      });
      applyExpression(state);
    },
    [applyExpression]
  );

  const toggleAutoMode = useCallback(() => {
    setIsAutoMode((prev) => !prev);
  }, []);

  return {
    currentMood,
    moodHistory,
    isAutoMode,
    scenario,
    isLive,
    toggleAutoMode,
    setManualMood,
  };
}
