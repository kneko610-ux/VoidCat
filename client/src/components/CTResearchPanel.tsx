import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Search, TrendingUp, TrendingDown, Minus, ExternalLink, AlertCircle, Brain, ShieldAlert } from "lucide-react";
import { useState } from "react";

interface CTMention {
  id: string;
  text: string;
  authorUsername: string;
  authorName: string;
  createdAt: string;
  likes: number;
  retweets: number;
  replies: number;
  impressions: number;
  sentiment: "bullish" | "bearish" | "neutral";
  credibilityScore: number;
}

const SENTIMENT_CONFIG = {
  bullish: { icon: TrendingUp, color: "text-[#6B9B8A]", bg: "bg-[#A8D5C2]/20", label: "Bullish" },
  bearish: { icon: TrendingDown, color: "text-[#D48A8A]", bg: "bg-[#EFA8A8]/20", label: "Bearish" },
  neutral: { icon: Minus, color: "text-muted-foreground", bg: "bg-secondary", label: "Neutral" },
};

function timeAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function shortenText(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.substring(0, max) + "...";
}

export default function CTResearchPanel() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: mentionsData, isLoading: mentionsLoading, isError: mentionsError } = useQuery<{ mentions: CTMention[]; summary: string | null; fud: { level: "low" | "medium" | "high"; reason: string } | null; active: boolean }>({
    queryKey: ["/api/ct/mentions"],
    refetchInterval: 60000,
  });

  const searchMutation = useMutation({
    mutationFn: (query: string) => apiRequest("POST", "/api/ct/search", { query }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/ct/mentions"] }),
  });

  const active = mentionsData?.active ?? false;
  const mentions = mentionsData?.mentions ?? [];
  const summary = mentionsData?.summary ?? null;
  const fud = mentionsData?.fud ?? null;

  const sentimentCounts = mentions.reduce(
    (acc, m) => { acc[m.sentiment]++; return acc; },
    { bullish: 0, bearish: 0, neutral: 0 }
  );
  const totalMentions = mentions.length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      searchMutation.mutate(searchQuery.trim());
    }
  };

  if (mentionsLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6" data-testid="ct-research-loading">
        <p className="text-xs text-muted-foreground">Loading CT data...</p>
      </div>
    );
  }

  if (mentionsError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center" data-testid="ct-research-error">
        <AlertCircle className="w-8 h-8 text-[#EFA8A8] mb-3" />
        <p className="text-sm text-foreground font-bold mb-1">Connection Error</p>
        <p className="text-xs text-muted-foreground">Could not reach CT Research API</p>
      </div>
    );
  }

  if (!active) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center" data-testid="ct-research-disabled">
        <AlertCircle className="w-8 h-8 text-muted-foreground mb-3" />
        <p className="text-sm text-foreground font-bold mb-1">CT Research Offline</p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Set X_BEARER_TOKEN to monitor what Crypto Twitter says about your token
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden" data-testid="ct-research-panel">
      <div className="p-3 border-b border-border">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search CT..."
            className="flex-1 bg-secondary text-foreground text-sm rounded-full px-4 py-3 border border-border focus:ring-2 focus:ring-[#FFDAB9] focus:outline-none placeholder:text-muted-foreground"
            data-testid="input-ct-search"
          />
          <button
            type="submit"
            disabled={searchMutation.isPending}
            className="w-12 h-12 bg-[#FFDAB9] hover:bg-[#EFCAA9] rounded-full flex items-center justify-center transition-colors disabled:opacity-40"
            data-testid="button-ct-search"
          >
            <Search className="w-5 h-5 text-[#4A3728]" />
          </button>
        </form>

        {totalMentions > 0 && (
          <div className="flex items-center gap-3 mt-2">
            <span className="text-[10px] text-muted-foreground">{totalMentions} mentions</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#6B9B8A]">{sentimentCounts.bullish} bullish</span>
              <span className="text-[10px] text-[#D48A8A]">{sentimentCounts.bearish} bearish</span>
              <span className="text-[10px] text-muted-foreground">{sentimentCounts.neutral} neutral</span>
            </div>
          </div>
        )}
      </div>

      {summary && (
        <div className="mx-2 mt-2 p-2.5 rounded-xl bg-[#A8D5C2]/10 border border-[#A8D5C2]/30" data-testid="ct-grok-summary">
          <div className="flex items-center gap-1.5 mb-1">
            <Brain className="w-3.5 h-3.5 text-[#6B9B8A]" />
            <span className="text-[10px] font-bold text-[#6B9B8A] uppercase tracking-wider">AI Analysis</span>
          </div>
          <p className="text-xs text-foreground/80 leading-relaxed">{summary}</p>
          {fud && (
            <div className={`flex items-center gap-1.5 mt-2 pt-2 border-t ${
              fud.level === "high" ? "border-[#EFA8A8]/30" : fud.level === "medium" ? "border-[#FFDAB9]/30" : "border-[#A8D5C2]/30"
            }`} data-testid="ct-fud-indicator">
              <ShieldAlert className={`w-3.5 h-3.5 ${
                fud.level === "high" ? "text-[#D48A8A]" : fud.level === "medium" ? "text-[#D4A574]" : "text-[#6B9B8A]"
              }`} />
              <span className={`text-[10px] font-bold uppercase tracking-wider ${
                fud.level === "high" ? "text-[#D48A8A]" : fud.level === "medium" ? "text-[#D4A574]" : "text-[#6B9B8A]"
              }`}>FUD: {fud.level}</span>
              {fud.reason && <span className="text-[10px] text-muted-foreground ml-1">— {fud.reason}</span>}
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {mentions.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center mb-4">
              <Search className="w-6 h-6 text-muted-foreground animate-pulse" />
            </div>
            <p className="text-sm text-muted-foreground">
              {searchMutation.isPending ? "Searching..." : "Waiting for mentions..."}
            </p>
          </div>
        )}

        {mentions.map((mention) => {
          const sentConfig = SENTIMENT_CONFIG[mention.sentiment];
          const SentIcon = sentConfig.icon;

          return (
            <div
              key={mention.id}
              className="p-2.5 rounded-xl bg-secondary border border-border hover:bg-[#E5D5C5] transition-colors"
              data-testid={`ct-mention-${mention.id}`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-foreground">@{mention.authorUsername}</span>
                  <span className="text-[10px] text-muted-foreground">{timeAgo(mention.createdAt)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${sentConfig.bg} ${sentConfig.color}`}>
                    <SentIcon className="w-2.5 h-2.5 inline mr-0.5" />
                    {sentConfig.label}
                  </span>
                </div>
              </div>
              <p className="text-xs text-foreground/80 leading-relaxed mb-1.5">
                {shortenText(mention.text, 200)}
              </p>
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <span>{mention.likes} likes</span>
                <span>{mention.retweets} RTs</span>
                <span>Score: {mention.credibilityScore}</span>
                <a
                  href={`https://x.com/${mention.authorUsername}/status/${mention.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto text-[#D4A574]/60 hover:text-[#D4A574] transition-colors"
                  data-testid={`link-tweet-${mention.id}`}
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
