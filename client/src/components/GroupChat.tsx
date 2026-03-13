import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, ArrowRightLeft, MessagesSquare, Filter } from "lucide-react";
import { playMeow } from "@/lib/catSounds";
import type { ChatMessage } from "@shared/schema";

type ChatFilter = "all" | "chat" | "trades";

const FILTER_TABS: { id: ChatFilter; label: string; icon: typeof MessagesSquare }[] = [
  { id: "all", label: "All", icon: MessagesSquare },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "trades", label: "Trades", icon: ArrowRightLeft },
];

export default function GroupChat() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastAiCountRef = useRef<number>(-1);
  const [filter, setFilter] = useState<ChatFilter>("all");

  const { data, isLoading } = useQuery<{ messages: ChatMessage[] }>({
    queryKey: ["/api/messages", filter],
    queryFn: () => fetch(`/api/messages?filter=${filter}`).then(r => r.json()),
    refetchInterval: 3000,
  });

  const messages = data?.messages || [];

  const aiCount = messages.filter((m) => m.isAi).length;
  useEffect(() => {
    if (lastAiCountRef.current === -1) {
      lastAiCountRef.current = aiCount;
      return;
    }
    if (aiCount > lastAiCountRef.current) {
      playMeow();
    }
    lastAiCountRef.current = aiCount;
  }, [aiCount]);

  const uniqueSenders = new Set(
    messages
      .filter((m) => !m.isAi)
      .slice(-20)
      .map((m) => m.sender)
  ).size;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  const isCommunityMsg = (msg: ChatMessage) => !msg.amount && !msg.isAi;

  return (
    <div className="flex flex-col h-full" data-testid="group-chat">
      <div className="p-3 space-y-2">
        <div className="px-4 py-2.5 bg-secondary rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="text-sm font-semibold text-foreground"
              data-testid="text-active-users"
            >
              {uniqueSenders}
            </span>
            <span className="text-sm text-muted-foreground">active in chat</span>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-[#A8D5C2] animate-pulse" />
        </div>

        <div className="flex gap-2" data-testid="chat-filter-tabs">
          {FILTER_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all ${
                  isActive
                    ? "bg-[#FFDAB9] text-[#4A3728] shadow-sm"
                    : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-[#E5D5C5]"
                }`}
                data-testid={`button-filter-${tab.id}`}
              >
                <Icon className="w-3 h-3" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 pb-4 space-y-3"
        data-testid="chat-messages"
      >
        {isLoading && (
          <div className="text-center py-8">
            <div className="w-6 h-6 border-2 border-[#FFDAB9]/30 border-t-[#D4A574] rounded-full animate-spin mx-auto mb-2" />
            <p className="text-muted-foreground text-sm">connecting to stream...</p>
          </div>
        )}
        {!isLoading && messages.length === 0 && (
          <p className="text-muted-foreground text-sm text-center py-8" data-testid="text-empty-chat">
            {filter === "chat"
              ? "no community messages yet..."
              : filter === "trades"
              ? "no trades yet..."
              : "waiting for messages..."}
          </p>
        )}
        {messages.map((msg) => {
          const isCommunity = isCommunityMsg(msg);
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.isAi
                  ? "bg-[#FFDAB9]/20 p-3 rounded-xl"
                  : isCommunity
                  ? "bg-[#A8D5C2]/10 p-3 rounded-xl border-l-2 border-[#A8D5C2]/40"
                  : ""
              }`}
              data-testid={`chat-message-${msg.id}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  msg.isAi
                    ? "bg-[#FFDAB9] text-[#4A3728]"
                    : isCommunity
                    ? "bg-[#A8D5C2]/30 text-[#4A3728]"
                    : "bg-secondary text-foreground"
                }`}
              >
                {isCommunity ? (
                  <MessageCircle className="w-3.5 h-3.5" />
                ) : (
                  msg.sender[0]
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`font-bold text-sm ${
                      msg.isAi
                        ? "text-[#D4A574]"
                        : isCommunity
                        ? "text-[#6B9B8A]"
                        : "text-foreground"
                    }`}
                  >
                    {msg.sender}
                  </span>
                  {msg.amount && (
                    <span className="text-xs text-[#6B9B8A] bg-[#A8D5C2]/20 px-2 py-0.5 rounded-full">
                      {msg.amount}
                    </span>
                  )}
                  {msg.isAi && (
                    <span className="text-[10px] text-[#D4A574]/60 bg-[#FFDAB9]/20 px-1.5 py-0.5 rounded font-mono">
                      AI
                    </span>
                  )}
                  {isCommunity && (
                    <span className="text-[10px] text-[#6B9B8A]/60 bg-[#A8D5C2]/10 px-1.5 py-0.5 rounded font-mono">
                      PUMP.FUN
                    </span>
                  )}
                </div>
                {msg.content && (
                  <p className="text-foreground/80 text-sm mt-1 break-words">
                    {msg.content}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        <div className="h-8 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}
