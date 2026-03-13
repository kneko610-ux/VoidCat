import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Send, Bot, Loader2, Sparkles } from "lucide-react";
import { playMeow } from "@/lib/catSounds";
import { getVisitorId, getVisitorName } from "./FeedPanel";

interface Message {
  id: string | number;
  sender: string;
  content: string;
  timestamp: number;
  isAi: boolean;
  amount: string | null;
  sentiment: string;
}

const QUICK_QUESTIONS = [
  "What's the price?",
  "Market cap?",
  "Volume?",
  "Website?",
  "Twitter?",
  "Tell me about this project",
  "How are you feeling?",
  "Give me a summary",
];

export default function PrivateChat() {
  const [input, setInput] = useState("");
  const [nameInput, setNameInput] = useState(getVisitorName());
  const [hasSetName, setHasSetName] = useState(!!localStorage.getItem("voidcat_visitor_name") || !!localStorage.getItem("nyako_visitor_name"));
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastAiCountRef = useRef<number>(-1);
  const visitorId = getVisitorId();

  const { data, isLoading } = useQuery<{ messages: Message[] }>({
    queryKey: ["/api/private/messages", visitorId],
    queryFn: () => fetch(`/api/private/messages/${visitorId}`).then(r => r.json()),
    refetchInterval: 2000,
    enabled: hasSetName,
  });

  const messages = data?.messages ?? [];

  const aiMsgCount = messages.filter((m) => m.isAi).length;
  useEffect(() => {
    if (lastAiCountRef.current === -1) {
      lastAiCountRef.current = aiMsgCount;
      return;
    }
    if (aiMsgCount > lastAiCountRef.current) {
      playMeow();
    }
    lastAiCountRef.current = aiMsgCount;
  }, [aiMsgCount]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", "/api/private/messages", {
        visitorId,
        visitorName: getVisitorName(),
        content,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/private/messages", visitorId] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = (text?: string) => {
    const trimmed = (text || input).trim();
    if (!trimmed || sendMutation.isPending) return;
    setInput("");
    sendMutation.mutate(trimmed);
  };

  const handleSetName = () => {
    const name = nameInput.trim();
    if (!name) return;
    localStorage.setItem("voidcat_visitor_name", name);
    setHasSetName(true);
  };

  if (!hasSetName) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4" data-testid="private-chat-name-prompt">
        <div className="w-12 h-12 rounded-full bg-[#FFDAB9] flex items-center justify-center">
          <Bot className="w-6 h-6 text-[#4A3728]" />
        </div>
        <p className="text-sm text-foreground font-semibold">
          Welcome, Anonymous!
        </p>
        <p className="text-sm text-muted-foreground text-center">
          Choose a name so Void Cat can remember you
        </p>
        <div className="flex gap-2 w-full max-w-[280px]">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSetName()}
            placeholder="Your name..."
            className="flex-1 bg-secondary text-foreground text-sm px-4 py-3 rounded-full border border-border outline-none focus:ring-2 focus:ring-[#FFDAB9]"
            data-testid="input-visitor-name"
          />
          <button
            onClick={handleSetName}
            className="px-4 py-2 bg-[#FFDAB9] hover:bg-[#EFCAA9] text-[#4A3728] font-bold text-sm rounded-full transition-colors"
            data-testid="button-set-name"
          >
            Enter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden" data-testid="private-chat">
      <div className="px-4 py-2 border-b border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="w-3 h-3 text-[#D4A574]" />
          <span>Ask Void Cat about the project — price, holders, socials, and more</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3" data-testid="private-messages">
        {isLoading && (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 text-[#D4A574] animate-spin" />
          </div>
        )}

        {!isLoading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-4 text-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFDAB9]/30 flex items-center justify-center">
              <Bot className="w-5 h-5 text-[#D4A574]" />
            </div>
            <p className="text-muted-foreground text-xs">Ask me anything about the project</p>
            <div className="flex flex-wrap gap-1.5 justify-center max-w-[280px]">
              {QUICK_QUESTIONS.slice(0, 4).map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="text-[10px] px-2 py-1 rounded-full bg-secondary text-[#D4A574] hover:bg-[#E5D5C5] transition-colors border border-border"
                  data-testid={`quick-q-${q.toLowerCase().replace(/[^a-z]/g, '-')}`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.isAi ? "justify-start" : "justify-end"}`}
          >
            <div
              className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                msg.isAi
                  ? "bg-[#FFDAB9]/20 text-foreground rounded-bl-sm"
                  : "bg-secondary text-foreground rounded-br-sm"
              }`}
              data-testid={`private-msg-${msg.id}`}
            >
              {msg.isAi && (
                <span className="text-[10px] text-[#D4A574] font-bold block mb-0.5">Void Cat</span>
              )}
              {msg.content}
            </div>
          </div>
        ))}
        <div className="h-8 shrink-0" aria-hidden="true" />
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask about price, holders, socials..."
            className="flex-1 bg-secondary text-foreground text-sm px-4 py-2.5 rounded-full border border-border outline-none focus:ring-2 focus:ring-[#FFDAB9] placeholder-muted-foreground"
            data-testid="input-private-message"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || sendMutation.isPending}
            className="w-10 h-10 flex items-center justify-center bg-[#FFDAB9] hover:bg-[#EFCAA9] disabled:bg-secondary text-[#4A3728] disabled:text-muted-foreground rounded-full transition-colors"
            data-testid="button-send-private"
          >
            {sendMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
