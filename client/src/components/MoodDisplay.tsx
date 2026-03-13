import type { MoodState, MoodConfig } from "@/lib/moodEngine";
import { getMoodAccent } from "@/lib/moodEngine";
import {
  Eye,
  Flame,
  Crosshair,
  Droplets,
  Zap,
  HelpCircle,
  CloudRain,
  Sparkles,
  CircleDot,
  Heart,
  Skull,
  Dna,
  Cat,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LucideIcon } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Eye,
  Flame,
  Crosshair,
  Droplets,
  Zap,
  HelpCircle,
  CloudRain,
  Sparkles,
  CircleDot,
  Heart,
  Skull,
  Dna,
};

function MoodIcon({ config, size = 16 }: { config: MoodConfig; size?: number }) {
  const IconComponent = ICON_MAP[config.iconName];
  if (!IconComponent) return <Cat size={size} />;
  return <IconComponent size={size} />;
}

interface MoodDisplayProps {
  currentMood: MoodState | null;
  moodHistory: MoodState[];
  isAutoMode: boolean;
  onToggleAutoMode: () => void;
  scenario?: string;
}

export default function MoodDisplay({
  currentMood,
  moodHistory,
  isAutoMode,
  onToggleAutoMode,
  scenario,
}: MoodDisplayProps) {
  if (!currentMood) return null;

  const accent = getMoodAccent(currentMood);
  const recentHistory = moodHistory.slice(-5);
  const displayConfig = currentMood.modifier || currentMood.mood;

  return (
    <div className="flex flex-col gap-2" data-testid="mood-display">
      <div
        className="flex items-center gap-2 px-3 py-1.5 rounded-full shadow-sm transition-all duration-700"
        style={{
          backgroundColor: "#FFDAB9",
        }}
        data-testid="mood-pill"
      >
        <span
          className="transition-colors duration-500 text-[#4A3728]"
          data-testid="mood-icon"
        >
          <MoodIcon config={displayConfig} size={14} />
        </span>
        <span
          className="text-xs font-medium text-[#4A3728]"
          data-testid="mood-label"
        >
          {displayConfig.label}
          {currentMood.modifier && ` + ${currentMood.mood.label}`}
        </span>
      </div>

      <div className="flex items-center gap-2 px-1">
        <div className="flex gap-1" data-testid="mood-history-dots">
          {recentHistory.map((entry, i) => {
            const entryAccent = getMoodAccent(entry);
            return (
              <div
                key={entry.timestamp}
                className="w-2 h-2 rounded-full transition-all duration-300"
                style={{
                  backgroundColor: entryAccent.color,
                  opacity: 0.3 + (i / recentHistory.length) * 0.7,
                }}
                title={`${entry.modifier?.label || entry.mood.label}: ${entry.reason}`}
              />
            );
          })}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onToggleAutoMode}
          className={`ml-auto text-xs h-6 px-3 rounded-full ${
            isAutoMode
              ? "bg-[#FFDAB9]/30 text-[#4A3728] border-[#FFDAB9]/50 hover:bg-[#FFDAB9]/40 hover:text-[#4A3728]"
              : "bg-secondary text-muted-foreground border-border hover:bg-[#E5D5C5] hover:text-foreground"
          }`}
          data-testid="button-toggle-auto-mood"
        >
          {isAutoMode ? "AUTO" : "MANUAL"}
        </Button>
      </div>

      {scenario && (
        <div className="px-1">
          <span
            className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider"
            data-testid="text-scenario"
          >
            {scenario}
          </span>
        </div>
      )}
    </div>
  );
}

export { MoodIcon };
