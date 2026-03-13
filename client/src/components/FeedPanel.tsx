import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Heart, Clock, Trophy, Star, Lock, Unlock, Sparkles, Flame } from "lucide-react";
import { playEating } from "@/lib/catSounds";
import { FEED_MILESTONES } from "@shared/schema";

const FOOD_TYPES = [
  { id: "fish", label: "Fish Toy", image: "/images/fish-toy.png", bonus: 3 },
  { id: "milk", label: "Milk", image: "/images/milk.png", bonus: 2 },
  { id: "void_essence", label: "Yarn", image: "/images/yarn.png", bonus: 5 },
  { id: "golden_treat", label: "Cookie", image: "/images/cookie.png", bonus: 4 },
];

function getVisitorId(): string {
  let id = localStorage.getItem("voidcat_visitor_id") || localStorage.getItem("nyako_visitor_id");
  if (!id) {
    id = "visitor-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
  localStorage.setItem("voidcat_visitor_id", id);
  return id;
}

function getVisitorName(): string {
  return localStorage.getItem("voidcat_visitor_name") || localStorage.getItem("nyako_visitor_name") || "Anonymous";
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

interface FeedStatusData {
  canFeed: boolean;
  remainingMs: number;
  feedStreak: number;
  feedStreakBest: number;
  lastFeedTime: number | null;
  totalFeeds: number;
  milestones: string[];
}

interface NewMilestone {
  id: string;
  label: string;
  description: string;
  expression: string | null;
}

export default function FeedPanel() {
  const [selectedFood, setSelectedFood] = useState("fish");
  const [now, setNow] = useState(Date.now());
  const [celebratingMilestone, setCelebratingMilestone] = useState<NewMilestone | null>(null);
  const visitorId = getVisitorId();

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (celebratingMilestone) {
      const timer = setTimeout(() => setCelebratingMilestone(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [celebratingMilestone]);

  const { data: feedStatus } = useQuery<FeedStatusData>({
    queryKey: ["/api/feed/status", visitorId],
    queryFn: () => fetch(`/api/feed/status/${visitorId}`).then(r => r.json()),
    refetchInterval: 10000,
  });

  const { data: communityData } = useQuery<{ todayCount: number; goal: number }>({
    queryKey: ["/api/feed/community"],
    refetchInterval: 15000,
  });

  const feedMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/feed", {
        visitorId,
        visitorName: getVisitorName(),
        foodType: selectedFood,
      });
      return res.json();
    },
    onSuccess: (data) => {
      playEating();
      queryClient.invalidateQueries({ queryKey: ["/api/feed/status", visitorId] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed/community"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bond", visitorId] });
      if (data.newMilestones && data.newMilestones.length > 0) {
        setCelebratingMilestone(data.newMilestones[0]);
      }
    },
  });

  const canFeed = feedStatus?.canFeed ?? true;
  const remainingMs = feedStatus?.lastFeedTime
    ? Math.max(0, (4 * 60 * 60 * 1000) - (now - feedStatus.lastFeedTime))
    : 0;
  const streak = feedStatus?.feedStreak ?? 0;
  const bestStreak = feedStatus?.feedStreakBest ?? 0;
  const todayFeeds = communityData?.todayCount ?? 0;
  const feedGoal = communityData?.goal ?? 100;
  const communityProgress = Math.min(100, (todayFeeds / feedGoal) * 100);
  const totalFeeds = feedStatus?.totalFeeds ?? 0;
  const unlockedMilestones = feedStatus?.milestones ?? [];

  const nextMilestone = FEED_MILESTONES.find(m => !unlockedMilestones.includes(m.id));
  const milestoneProgress = nextMilestone
    ? Math.min(100, (totalFeeds / nextMilestone.threshold) * 100)
    : 100;

  return (
    <div className="bg-card rounded-3xl p-6 shadow-sm border border-border space-y-4" data-testid="feed-panel">
      {celebratingMilestone && (
        <div className="p-3 rounded-xl bg-[#FFDAB9]/30 border border-[#FFDAB9]/50 animate-pulse" data-testid="milestone-celebration">
          <div className="flex items-center gap-2 text-[#4A3728]">
            <Sparkles className="w-5 h-5" />
            <span className="font-bold text-sm">Milestone Unlocked!</span>
          </div>
          <p className="text-[#4A3728]/80 text-xs mt-1">{celebratingMilestone.label} — {celebratingMilestone.description}</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-1">
        <span className="text-sm font-semibold text-foreground tracking-wide">FEED THE FAMILIAR</span>
        <div className="flex items-center gap-2 flex-wrap">
          {streak > 0 && (
            <span className="flex items-center gap-1 text-xs text-[#D4A574] bg-[#FFDAB9]/20 px-2 py-1 rounded-full" data-testid="text-feed-streak">
              <Flame className="w-3 h-3" />
              {streak} day streak
            </span>
          )}
          {bestStreak > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground" data-testid="text-feed-best-streak">
              <Trophy className="w-3 h-3" />
              Best: {bestStreak}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {FOOD_TYPES.map((food) => (
          <button
            key={food.id}
            onClick={() => setSelectedFood(food.id)}
            className={`flex flex-col items-center gap-3 p-4 rounded-2xl transition-colors group ${
              selectedFood === food.id
                ? "bg-[#FFDAB9]/30 border-2 border-[#FFDAB9]"
                : "bg-secondary hover:bg-[#E5D5C5] border-2 border-transparent"
            }`}
            data-testid={`button-food-${food.id}`}
          >
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl bg-[#FFDAB9] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform overflow-hidden">
                <img
                  src={food.image}
                  alt={food.label}
                  className="object-contain w-16 h-16"
                />
              </div>
              <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-14 h-2 bg-[#E5D5C5] rounded-full" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-sm font-medium text-foreground">{food.label}</span>
              <span className="text-sm font-semibold text-[#A8D5C2]">+{food.bonus}</span>
            </div>
          </button>
        ))}
      </div>

      <button
        onClick={() => feedMutation.mutate()}
        disabled={!canFeed || feedMutation.isPending}
        className={`w-full px-4 py-4 rounded-2xl flex items-center justify-center gap-2 font-semibold text-base transition-colors shadow-sm ${
          canFeed
            ? "bg-[#FFDAB9] hover:bg-[#EFCAA9] text-[#4A3728]"
            : "bg-secondary text-muted-foreground cursor-not-allowed"
        }`}
        data-testid="button-feed"
      >
        {feedMutation.isPending ? (
          "Feeding..."
        ) : canFeed ? (
          <>
            <Heart className="w-5 h-5" />
            Give Treats
          </>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Clock className="w-4 h-4" />
            Cooldown: {formatTime(remainingMs)}
          </span>
        )}
      </button>

      {nextMilestone && (
        <div className="space-y-1" data-testid="milestone-progress">
          <div className="flex justify-between gap-1 text-xs">
            <span className="text-muted-foreground flex items-center gap-1">
              <Star className="w-3 h-3" />
              Next: {nextMilestone.label}
            </span>
            <span className="text-[#D4A574]">{totalFeeds}/{nextMilestone.threshold}</span>
          </div>
          <div className="h-2 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#FFDAB9] to-[#A8D5C2] rounded-full transition-all duration-500"
              style={{ width: `${milestoneProgress}%` }}
              data-testid="bar-milestone-progress"
            />
          </div>
        </div>
      )}

      {unlockedMilestones.length > 0 && (
        <div className="space-y-2" data-testid="unlocked-milestones">
          <span className="text-xs text-muted-foreground">Milestones</span>
          <div className="flex flex-wrap gap-1">
            {FEED_MILESTONES.map((m) => {
              const unlocked = unlockedMilestones.includes(m.id);
              return (
                <span
                  key={m.id}
                  className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-full ${
                    unlocked
                      ? "bg-[#FFDAB9]/20 text-[#D4A574] border border-[#FFDAB9]/30"
                      : "bg-secondary text-muted-foreground border border-border"
                  }`}
                  title={m.description}
                  data-testid={`milestone-badge-${m.id}`}
                >
                  {unlocked ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                  {m.label}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1">
        <div className="flex justify-between gap-1 text-xs">
          <span className="text-muted-foreground">Community feeds today</span>
          <span className="text-[#D4A574]">{todayFeeds}/{feedGoal}</span>
        </div>
        <div className="h-2 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#FFDAB9] to-[#A8D5C2] rounded-full transition-all duration-500"
            style={{ width: `${communityProgress}%` }}
            data-testid="bar-community-feeds"
          />
        </div>
      </div>
    </div>
  );
}

export { getVisitorId, getVisitorName };
