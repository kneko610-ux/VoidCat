import { useQuery } from "@tanstack/react-query";
import { Brain } from "lucide-react";

interface Thought {
  id: string;
  content: string;
  mood: string;
  timestamp: number;
}

const MOOD_COLORS: Record<string, string> = {
  neutral: "text-muted-foreground",
  angry: "text-red-500",
  hunting: "text-emerald-600",
  cry: "text-blue-500",
  alert: "text-orange-500",
  curious: "text-purple-500",
  sad: "text-blue-400",
  euphoric: "text-amber-600",
  void: "text-gray-500",
  fluffy: "text-pink-400",
};

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 10) return "just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function ThoughtsPanel() {
  const { data } = useQuery<{ thoughts: Thought[] }>({
    queryKey: ["/api/thoughts"],
    refetchInterval: 8000,
  });

  const thoughts = data?.thoughts ?? [];
  const recent = thoughts.slice(-6).reverse();

  return (
    <div className="bg-card rounded-3xl p-6 shadow-sm border border-border" data-testid="thoughts-panel">
      <div className="flex items-center gap-2 mb-4">
        <Brain className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm font-semibold text-foreground tracking-wide">VOID CAT'S THOUGHTS</span>
      </div>

      <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
        {recent.length === 0 && (
          <p className="text-muted-foreground text-xs italic">the familiar's mind is quiet...</p>
        )}
        {recent.map((thought, i) => (
          <div
            key={thought.id}
            className={`flex items-start gap-3 transition-opacity ${
              i === 0 ? "opacity-100" : i === 1 ? "opacity-80" : "opacity-50"
            }`}
            data-testid={`thought-${thought.id}`}
          >
            <p className={`text-sm italic flex-1 ${MOOD_COLORS[thought.mood] || "text-muted-foreground"}`}>
              "{thought.content}"
            </p>
            <span className="text-xs text-muted-foreground/60 whitespace-nowrap">
              {timeAgo(thought.timestamp)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
