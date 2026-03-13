const PUMPFUN_API = "https://frontend-api-v3.pump.fun/coins";
const FETCH_INTERVAL = 60_000;

export interface TokenMetadata {
  name: string;
  symbol: string;
  description: string;
  website: string | null;
  twitter: string | null;
  telegram: string | null;
  imageUri: string | null;
  marketCap: number;
  createdTimestamp: number;
  complete: boolean;
  replyCount: number;
}

let cachedMetadata: TokenMetadata | null = null;
let fetchTimer: ReturnType<typeof setInterval> | null = null;

async function fetchMetadata(contractAddress: string): Promise<TokenMetadata | null> {
  try {
    const resp = await fetch(`${PUMPFUN_API}/${contractAddress}`);
    if (!resp.ok) {
      console.error(`[pumpfun-api] Error fetching metadata: ${resp.status}`);
      return null;
    }

    const data = await resp.json() as Record<string, any>;

    const metadata: TokenMetadata = {
      name: data.name || "Unknown",
      symbol: data.symbol || "???",
      description: data.description || "",
      website: data.website || null,
      twitter: data.twitter || null,
      telegram: data.telegram || null,
      imageUri: data.image_uri || data.uri || null,
      marketCap: data.market_cap || 0,
      createdTimestamp: data.created_timestamp || 0,
      complete: data.complete || false,
      replyCount: data.reply_count || 0,
    };

    return metadata;
  } catch (err) {
    console.error("[pumpfun-api] Fetch error:", err);
    return null;
  }
}

async function tick(contractAddress: string) {
  const metadata = await fetchMetadata(contractAddress);
  if (metadata) {
    cachedMetadata = metadata;
  }
}

export function startPumpfunApiPoller() {
  const contractAddress = process.env.TOKEN_CONTRACT_ADDRESS;
  if (!contractAddress) {
    console.log("[pumpfun-api] No TOKEN_CONTRACT_ADDRESS set, skipping metadata fetch");
    return;
  }

  console.log(`[pumpfun-api] Starting metadata polling for ${contractAddress}`);
  tick(contractAddress);
  fetchTimer = setInterval(() => tick(contractAddress), FETCH_INTERVAL);
}

export function stopPumpfunApiPoller() {
  if (fetchTimer) {
    clearInterval(fetchTimer);
    fetchTimer = null;
  }
}

export function getTokenMetadata(): TokenMetadata | null {
  return cachedMetadata;
}
