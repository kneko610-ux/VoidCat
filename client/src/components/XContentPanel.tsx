import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Copy, Check, Send, Sparkles, RefreshCw } from "lucide-react";
import { useState } from "react";

interface GeneratedPost {
  id: number;
  content: string;
  mood: string;
  category: string;
  createdAt: number;
  published: boolean;
}

const CATEGORY_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  market_commentary: { label: "Market", color: "#A8D5C2", bg: "rgba(168,213,194,0.2)" },
  vibe_check: { label: "Vibe", color: "#C4A8D5", bg: "rgba(196,168,213,0.2)" },
  community_shoutout: { label: "Community", color: "#FFDAB9", bg: "rgba(255,218,185,0.2)" },
  milestone: { label: "Milestone", color: "#FFDAB9", bg: "rgba(255,218,185,0.2)" },
  mood_update: { label: "Mood", color: "#EFA8A8", bg: "rgba(239,168,168,0.2)" },
};

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function XContentPanel() {
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const { data, isLoading } = useQuery<{ posts: GeneratedPost[]; todayCount: number; maxPerDay: number }>({
    queryKey: ["/api/x/posts"],
    refetchInterval: 30000,
  });

  const generateMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/x/generate"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/x/posts"] }),
  });

  const publishMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/x/posts/${id}/publish`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/x/posts"] }),
  });

  const posts = data?.posts ?? [];
  const todayCount = data?.todayCount ?? 0;
  const maxPerDay = data?.maxPerDay ?? 12;

  const handleCopy = (id: number, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="bg-card rounded-3xl p-6 shadow-sm border border-border space-y-4" data-testid="x-content-panel">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Send className="w-4 h-4 text-foreground" />
          <span className="text-sm font-semibold text-foreground tracking-wide">VOID CAT'S POSTS</span>
        </div>
        <span className="text-sm text-muted-foreground" data-testid="text-post-count">
          {todayCount}/{maxPerDay} today
        </span>
      </div>

      <button
        onClick={() => generateMutation.mutate()}
        disabled={generateMutation.isPending || todayCount >= maxPerDay}
        className="w-full px-4 py-3 rounded-full border-2 border-[#FFDAB9] bg-transparent hover:bg-[#FFDAB9]/20 transition-colors flex items-center justify-center gap-2 text-foreground font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
        data-testid="button-generate-post"
      >
        {generateMutation.isPending ? (
          <RefreshCw className="w-4 h-4 animate-spin text-[#D4A574]" />
        ) : (
          <Sparkles className="w-4 h-4 text-[#D4A574]" />
        )}
        {generateMutation.isPending ? "Generating..." : "Generate Post"}
      </button>

      {generateMutation.isError && (
        <p className="text-xs text-[#EFA8A8] text-center" data-testid="text-generate-error">
          Rate limited — wait 30 min between posts
        </p>
      )}

      <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
        {isLoading && (
          <p className="text-xs text-muted-foreground text-center">Loading posts...</p>
        )}
        {!isLoading && posts.length === 0 && (
          <p className="text-xs text-muted-foreground text-center italic">
            No posts yet. Generate the first one!
          </p>
        )}
        {posts.map((post) => {
          const catInfo = CATEGORY_LABELS[post.category] || { label: post.category, color: "#D4C4B0", bg: "rgba(212,196,176,0.2)" };

          return (
            <div
              key={post.id}
              className="p-4 rounded-2xl bg-secondary border border-border hover:bg-[#E5D5C5] transition-colors"
              data-testid={`post-card-${post.id}`}
            >
              <p className="text-sm text-foreground mb-3 leading-relaxed" data-testid={`text-post-content-${post.id}`}>
                {post.content}
              </p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: catInfo.color }}
                    />
                    <span
                      className="text-xs font-medium"
                      style={{ color: catInfo.color }}
                    >
                      {catInfo.label}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {timeAgo(post.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(post.id, post.content)}
                    className="p-1.5 rounded-lg hover:bg-card transition-colors"
                    title="Copy to clipboard"
                    data-testid={`button-copy-post-${post.id}`}
                  >
                    {copiedId === post.id ? (
                      <Check className="w-3.5 h-3.5 text-[#A8D5C2]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </button>
                  {!post.published ? (
                    <button
                      onClick={() => publishMutation.mutate(post.id)}
                      className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#FFDAB9]/30 text-[#D4A574] hover:bg-[#FFDAB9]/50 transition-colors"
                      title="Mark as published"
                      data-testid={`button-publish-post-${post.id}`}
                    >
                      Publish
                    </button>
                  ) : (
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#A8D5C2]/30 text-[#6B9B8A]">
                      Posted
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
