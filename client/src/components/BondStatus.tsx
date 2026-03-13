import { useQuery } from "@tanstack/react-query";
import { Heart, Star } from "lucide-react";
import { getVisitorId } from "./FeedPanel";

interface Bond {
  visitorId: string;
  visitorName: string;
  affinityScore: number;
  totalInteractions: number;
  title: string;
  feedStreak: number;
}

const TITLE_COLORS: Record<string, string> = {
  Stranger: "text-muted-foreground",
  Acquaintance: "text-foreground/70",
  Friend: "text-blue-500",
  Companion: "text-purple-500",
  Bonded: "text-[#D4A574]",
  Soulbound: "text-amber-500",
};

export default function BondStatus() {
  const visitorId = getVisitorId();

  const { data } = useQuery<{ bond: Bond | null }>({
    queryKey: ["/api/bond", visitorId],
    queryFn: () => fetch(`/api/bond/${visitorId}`).then(r => r.json()),
    refetchInterval: 10000,
  });

  const bond = data?.bond;
  if (!bond) return null;

  const titleColor = TITLE_COLORS[bond.title] || "text-muted-foreground";

  return (
    <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-secondary" data-testid="bond-status">
      <div className="flex items-center gap-1.5">
        <Heart className={`w-3.5 h-3.5 ${bond.affinityScore >= 50 ? "text-[#D4A574] fill-[#D4A574]" : "text-muted-foreground"}`} />
        <span className={`text-xs font-bold ${titleColor}`} data-testid="text-bond-title">
          {bond.title}
        </span>
      </div>
      <div className="h-3 w-px bg-border" />
      <div className="flex items-center gap-1">
        <Star className="w-3 h-3 text-[#D4A574]/60" />
        <span className="text-[10px] text-muted-foreground" data-testid="text-bond-score">
          {bond.affinityScore}/100
        </span>
      </div>
    </div>
  );
}
