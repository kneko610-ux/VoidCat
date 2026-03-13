import { useState, useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ExternalLink,
  Copy,
  Check,
  Heart,
  Minus,
  Volume2,
  VolumeX,
  Bot,
  Brain,
  ChevronDown,
  Cat,
  Sparkles,
  Play,
} from "lucide-react"
import Live2DModel, { type Live2DModelHandle } from "@/components/Live2DModel"
import MoodDisplay, { MoodIcon } from "@/components/MoodDisplay"
import GroupChat from "@/components/GroupChat"
import TokenPulse from "@/components/TokenPulse"
import FeedPanel from "@/components/FeedPanel"
import PrivateChat from "@/components/PrivateChat"
import ThoughtsPanel from "@/components/ThoughtsPanel"
import BondStatus from "@/components/BondStatus"
import XContentPanel from "@/components/XContentPanel"
import CTResearchPanel from "@/components/CTResearchPanel"
import { useMoodEngine } from "@/hooks/useMoodEngine"
import { getMoodAccent, MOOD_CONFIGS, type MoodId } from "@/lib/moodEngine"
import { toggleMute as toggleSoundMute, isMuted as isSoundMuted } from "@/lib/catSounds"

const MANUAL_MOODS: { id: MoodId; label: string }[] = [
  { id: "neutral", label: "Neutral" },
  { id: "angry", label: "Angry" },
  { id: "hunting", label: "Hunting" },
  { id: "cry", label: "Cry" },
  { id: "alert", label: "Alert" },
  { id: "curious", label: "Curious" },
  { id: "sad", label: "Sad" },
  { id: "euphoric", label: "Euphoric" },
  { id: "void", label: "Void" },
  { id: "fluffy", label: "Fluffy" },
  { id: "knife", label: "Knife" },
  { id: "long", label: "Long" },
]

function shortenAddress(address: string): string {
  if (!address || address.length < 10) return address || "\u2014"
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(true)
  const [copied, setCopied] = useState<"contract" | "wallet" | null>(null)

  const { data: statusData } = useQuery<{
    pumpPortalActive: boolean
    dexScreenerActive: boolean
    contractAddress: string | null
    hasMetadata: boolean
  }>({
    queryKey: ["/api/status"],
    refetchInterval: 30000,
  })

  const contractAddress = statusData?.contractAddress ?? null
  const displayContract = contractAddress ? shortenAddress(contractAddress) : "SOON"
  const [activeTab, setActiveTab] = useState<"group" | "private" | "ct">("group")
  const [isMuted, setIsMuted] = useState(false)
  const [showExpressions, setShowExpressions] = useState(false)
  const live2dRef = useRef<Live2DModelHandle>(null)
  const { currentMood, moodHistory, isAutoMode, scenario, isLive, toggleAutoMode, setManualMood } = useMoodEngine(live2dRef)

  const moodAccent = currentMood ? getMoodAccent(currentMood) : { color: "#D4A574", glow: "rgba(212,165,116,0.4)" }

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 3000)
    return () => clearTimeout(timer)
  }, [])

  const handleCopy = (type: "contract" | "wallet", text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background">
        <div className="relative">
          <div className="relative bg-card px-16 py-10 rounded-3xl shadow-sm border border-border">
            <div className="flex items-center justify-center gap-6 mb-6">
              <div className="w-8 h-8 rounded-full bg-[#FFDAB9] animate-pulse" />
              <div className="w-8 h-8 rounded-full bg-[#FFDAB9] animate-pulse" style={{ animationDelay: '100ms' }} />
            </div>
            <h2 className="text-2xl font-bold tracking-wider text-foreground text-center">Loading...</h2>
          </div>
        </div>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-background p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-card rounded-3xl p-6 shadow-sm border border-border" data-testid="header-card">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#FFDAB9] flex items-center justify-center shadow-sm overflow-hidden">
                <img
                  src="/images/gatologo.png"
                  alt="Void Cat"
                  className="object-contain w-14 h-14"
                />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-3 py-1 bg-[#A8D5C2] text-[#4A3728] text-xs font-semibold rounded-full">
                    AI COMPANION
                  </span>
                  <BondStatus />
                </div>
                <p className="text-muted-foreground text-sm">
                  Powered by Grok. Living on Solana...
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <div
                className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2 cursor-pointer hover:bg-[#E5D5C5] transition-colors"
                onClick={() => contractAddress && handleCopy("contract", contractAddress)}
                data-testid="button-copy-contract"
              >
                <span className="text-xs text-muted-foreground font-medium">CONTRACT</span>
                <span className="text-xs font-semibold text-foreground font-mono" data-testid="text-contract-address">{displayContract}</span>
                {copied === "contract" ? (
                  <Check className="w-3 h-3 text-[#A8D5C2]" />
                ) : (
                  <Copy className="w-3 h-3 text-muted-foreground" />
                )}
              </div>
              <TokenPulse />
              <button
                onClick={() => {
                  toggleSoundMute()
                  setIsMuted(isSoundMuted())
                }}
                className="px-3 py-2 bg-secondary rounded-full hover:bg-[#E5D5C5] transition-colors"
                data-testid="button-mute"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-muted-foreground" /> : <Volume2 className="w-4 h-4 text-foreground" />}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          <div className="space-y-6">
            <div className="relative bg-card rounded-3xl p-1 shadow-sm border-2 border-[#E5D5C5]" style={{
              background: `linear-gradient(135deg, hsl(var(--card)) 0%, #FFDAB9 50%, hsl(var(--card)) 100%)`,
            }}>
              <div
                className="bg-card rounded-[1.25rem] relative overflow-hidden"
                style={{
                  background: `radial-gradient(ellipse at center, ${moodAccent.glow.replace(/[\d.]+\)$/, "0.08)")} 0%, hsl(var(--card)) 70%)`,
                  transition: "background 1.5s ease",
                  height: "500px",
                }}
              >
                <Live2DModel
                  ref={live2dRef}
                  className="absolute inset-0 w-full h-full"
                />

                <div className="absolute top-4 left-4 z-10">
                  <MoodDisplay
                    currentMood={currentMood}
                    moodHistory={moodHistory}
                    isAutoMode={isAutoMode}
                    onToggleAutoMode={toggleAutoMode}
                    scenario={scenario}
                  />
                  {!isAutoMode && (
                    <div className="mt-2">
                      <button
                        onClick={() => setShowExpressions(!showExpressions)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/90 hover:bg-[#E5D5C5] backdrop-blur-sm transition-colors shadow-sm"
                        data-testid="button-expressions-toggle"
                      >
                        <Bot className="w-3.5 h-3.5 text-[#D4A574]" />
                        <span className="text-foreground text-xs font-medium">Set Mood</span>
                        <ChevronDown className={`w-3.5 h-3.5 text-[#D4A574] transition-transform ${showExpressions ? "rotate-180" : ""}`} />
                      </button>
                      {showExpressions && (
                        <div className="absolute top-full left-0 mt-2 bg-card/95 backdrop-blur-sm rounded-2xl p-2 shadow-lg min-w-[160px] border border-border max-h-[300px] overflow-y-auto z-20">
                          {MANUAL_MOODS.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => {
                                setManualMood(m.id)
                                setShowExpressions(false)
                              }}
                              className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors flex items-center gap-2 ${
                                currentMood?.mood.id === m.id
                                  ? "text-[#D4A574] bg-[#FFDAB9]/20"
                                  : "text-foreground hover:text-[#D4A574] hover:bg-secondary"
                              }`}
                              data-testid={`button-mood-${m.id}`}
                            >
                              <MoodIcon config={MOOD_CONFIGS[m.id]} size={14} />
                              {m.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="absolute top-4 right-4 flex gap-2 z-10">
                  <button
                    className="px-3 py-1.5 bg-secondary/90 hover:bg-[#E5D5C5] rounded-full flex items-center gap-1.5 text-xs font-medium text-foreground transition-colors shadow-sm backdrop-blur-sm"
                    data-testid="button-thoughts"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A574]" />
                    Thoughts
                  </button>
                </div>

                <div className="absolute bottom-4 left-4 z-10">
                  {currentMood?.modifier && (
                    <span className="px-3 py-1 bg-[#A8D5C2] text-[#4A3728] text-xs font-medium rounded-full shadow-sm">
                      {currentMood.modifier.label}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <ThoughtsPanel />
            <XContentPanel />
          </div>

          <div className="space-y-6">
            <div className="bg-card rounded-3xl shadow-sm border border-border overflow-hidden">
              <div className="flex gap-1 p-1 bg-secondary rounded-t-3xl">
                <button
                  onClick={() => setActiveTab("group")}
                  className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeTab === "group"
                      ? "bg-[#FFDAB9] text-[#4A3728] shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  data-testid="tab-group-chat"
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <Cat className="w-4 h-4" />
                    Group Chat
                  </span>
                </button>
                <button
                  onClick={() => setActiveTab("private")}
                  className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeTab === "private"
                      ? "bg-[#FFDAB9] text-[#4A3728] shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  data-testid="tab-private-chat"
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <Bot className="w-4 h-4" />
                    Ask Void Cat
                  </span>
                </button>
                <button
                  onClick={() => setActiveTab("ct")}
                  className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeTab === "ct"
                      ? "bg-[#FFDAB9] text-[#4A3728] shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  data-testid="tab-ct-research"
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <Brain className="w-4 h-4" />
                    CT Alpha
                  </span>
                </button>
              </div>

              <div className="h-[500px] md:h-[550px]">
                {activeTab === "group" && <GroupChat />}
                {activeTab === "private" && <PrivateChat />}
                {activeTab === "ct" && <CTResearchPanel />}
              </div>
            </div>

            <div className="bg-card rounded-3xl p-6 shadow-sm border border-border space-y-4">
              <span className="text-sm font-semibold text-foreground tracking-wide">TRADE</span>
              <div className="flex gap-3">
                <button className="flex-1 px-4 py-4 bg-[#A8D5C2] hover:bg-[#98C5B2] rounded-2xl flex items-center justify-center gap-3 text-[#4A3728] font-semibold transition-colors shadow-sm text-base" data-testid="button-buy">
                  <img src="/images/buy.png" alt="Buy" className="w-10 h-10 object-contain" />
                  Buy
                </button>
                <button className="flex-1 px-4 py-4 bg-[#EFA8A8] hover:bg-[#DF9898] rounded-2xl flex items-center justify-center gap-3 text-[#4A3728] font-semibold transition-colors shadow-sm text-base" data-testid="button-sell">
                  <img src="/images/sell.png" alt="Sell" className="w-10 h-10 object-contain" />
                  Sell
                </button>
              </div>
              <button className="w-full px-4 py-3 bg-secondary hover:bg-[#E5D5C5] rounded-full text-sm font-medium text-foreground transition-colors" data-testid="button-view-chart">
                View Chart
              </button>
            </div>

            <FeedPanel />

            <div className="bg-card rounded-3xl p-6 shadow-sm border-2 border-[#FFDAB9]">
              <h3 className="text-base font-semibold text-foreground italic tracking-wide mb-4">
                SUBSCRIBE
              </h3>
              <button className="w-full px-6 py-4 bg-[#FFDAB9] hover:bg-[#EFCAA9] rounded-2xl flex items-center justify-center gap-3 text-[#4A3728] font-bold transition-colors shadow-sm text-lg mb-3" data-testid="button-subscribe">
                <ExternalLink className="w-5 h-5" />
                JOIN NOW
              </button>
              <p className="text-center text-sm text-muted-foreground">
                Unlock exclusive chats & features
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
