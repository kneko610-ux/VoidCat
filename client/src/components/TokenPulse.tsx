import { useQuery } from "@tanstack/react-query";
import type { TokenStats } from "@shared/schema";
import { TrendingUp, TrendingDown } from "lucide-react";

function formatNumber(num: number): string {
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(0)}K`;
  return `$${num.toFixed(0)}`;
}

function formatPrice(price: number): string {
  if (price >= 1) return `$${price.toFixed(2)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  const str = price.toFixed(12);
  const match = str.match(/^0\.(0*[1-9]\d{3})/);
  if (match) return `$0.${match[1]}`;
  return `$${price.toPrecision(4)}`;
}

function formatPercent(val: number): string {
  const sign = val >= 0 ? "+" : "";
  return `${sign}${val.toFixed(2)}%`;
}

export default function TokenPulse() {
  const { data } = useQuery<{ stats: TokenStats | null }>({
    queryKey: ["/api/token/stats"],
    refetchInterval: 5000,
  });

  const stats = data?.stats;

  const marketCap = stats ? formatNumber(stats.marketCap) : "\u2014";
  const price = stats ? formatPrice(stats.price) : "\u2014";
  const volume = stats ? formatNumber(stats.volume) : "\u2014";
  const holders = stats ? stats.holders.toLocaleString() : "\u2014";
  const priceChange = stats?.priceChange1h ?? 0;
  const buyRatio = stats?.buyRatio ?? 0.5;
  const isUp = priceChange >= 0;

  return (
    <div className="flex flex-wrap gap-2" data-testid="token-pulse">
      <div className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2">
        <span className="text-xs text-muted-foreground font-medium">PRICE</span>
        <span className="text-xs font-semibold text-foreground" data-testid="text-price">{price}</span>
        <span className={`text-[10px] font-medium flex items-center gap-0.5 ${isUp ? "text-[#6B9B8A]" : "text-[#D48A8A]"}`} data-testid="text-price-change">
          {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {formatPercent(priceChange)}
        </span>
      </div>
      <div className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2">
        <span className="text-xs text-muted-foreground font-medium">MARKET CAP</span>
        <span className="text-xs font-semibold text-foreground" data-testid="text-market-cap">{marketCap}</span>
      </div>
      <div className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2">
        <span className="text-xs text-muted-foreground font-medium">VOLUME</span>
        <span className="text-xs font-semibold text-foreground" data-testid="text-volume">{volume}</span>
      </div>
      <div className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2">
        <span className="text-xs text-muted-foreground font-medium">HOLDERS</span>
        <span className="text-xs font-semibold text-foreground" data-testid="text-holders">{holders}</span>
      </div>
      <div className="px-4 py-2 bg-secondary rounded-full flex items-center gap-2">
        <span className="text-xs text-muted-foreground font-medium">BUY PRESSURE</span>
        <div className="w-12 h-2 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-[#A8D5C2] rounded-full transition-all duration-700"
            style={{ width: `${buyRatio * 100}%` }}
            data-testid="bar-buy-ratio"
          />
        </div>
        <span className={`text-[10px] font-medium ${buyRatio > 0.5 ? "text-[#6B9B8A]" : "text-[#D48A8A]"}`} data-testid="text-buy-ratio">
          {(buyRatio * 100).toFixed(0)}%
        </span>
      </div>
    </div>
  );
}
