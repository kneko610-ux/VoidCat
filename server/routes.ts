import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { moodStateSchema, insertChatMessageSchema, foodTypes, FEED_COOLDOWN_MS, getTitleForAffinity, FEED_MILESTONES } from "@shared/schema";
import { startDexScreenerPoller, isLiveDataActive, getContractAddress } from "./dexscreener";
import { generateReply, generateProjectReply } from "./agentReply";
import { startThoughtsGenerator, getRecentThoughts } from "./thoughts";
import { startPumpPortalStream, isPumpPortalActive } from "./pumpPortal";
import { startPumpfunApiPoller, getTokenMetadata } from "./pumpfunApi";
import { startPumpfunChatPoller } from "./pumpfunChat";
import { generatePost, startContentGenerator } from "./xContentGenerator";
import { searchCT, getRecentMentions, getCTSummary, getCTFud, isCTResearchActive, startCTResearchPoller } from "./ctResearch";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/mood", async (_req, res) => {
    const mood = await storage.getCurrentMood();
    if (!mood) {
      return res.json({ mood: null });
    }
    return res.json({ mood });
  });

  app.get("/api/mood/history", async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const history = await storage.getMoodHistory(Math.min(limit, 100));
    return res.json({ entries: history });
  });

  app.post("/api/mood", async (req, res) => {
    const parsed = moodStateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }
    await storage.setCurrentMood(parsed.data);
    return res.json({ success: true, mood: parsed.data });
  });

  app.get("/api/messages", async (req, res) => {
    if (!getContractAddress()) {
      return res.json({ messages: [] });
    }
    const limit = parseInt(req.query.limit as string) || 50;
    const filter = (req.query.filter as string) || "all";
    const validFilter = ["all", "chat", "trades"].includes(filter) ? filter as "all" | "chat" | "trades" : "all";
    const messages = await storage.getMessages(Math.min(limit, 200), validFilter);
    return res.json({ messages });
  });

  app.post("/api/messages", async (req, res) => {
    if (!getContractAddress()) {
      return res.status(503).json({ error: "No token configured yet" });
    }
    const parsed = insertChatMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }
    const message = await storage.addMessage(parsed.data);
    return res.json({ message });
  });

  app.get("/api/token/stats", async (_req, res) => {
    const stats = await storage.getTokenStats();
    return res.json({
      stats,
      isLive: isLiveDataActive() || isPumpPortalActive(),
      contractAddress: getContractAddress(),
    });
  });

  app.get("/api/token/metadata", async (_req, res) => {
    const metadata = getTokenMetadata();
    return res.json({ metadata });
  });

  app.get("/api/bond/:visitorId", async (req, res) => {
    const bond = await storage.getBond(req.params.visitorId);
    return res.json({ bond });
  });

  app.get("/api/bond/leaderboard", async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 10;
    const bonds = await storage.getTopBonds(limit);
    return res.json({ bonds });
  });

  app.post("/api/bond/interact", async (req, res) => {
    const schema = z.object({
      visitorId: z.string(),
      visitorName: z.string(),
      type: z.enum(["chat", "feed", "tip", "visit"]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }

    const { visitorId, visitorName, type } = parsed.data;
    const existing = await storage.getBond(visitorId);
    const currentScore = existing?.affinityScore ?? 0;
    const currentInteractions = existing?.totalInteractions ?? 0;

    const bonusMap = { chat: 1, feed: 3, tip: 5, visit: 2 };
    const bonus = bonusMap[type];

    const bond = await storage.updateBond(visitorId, {
      visitorName,
      affinityScore: Math.min(100, currentScore + bonus),
      totalInteractions: currentInteractions + 1,
    });

    return res.json({ bond });
  });

  app.post("/api/feed", async (req, res) => {
    const schema = z.object({
      visitorId: z.string(),
      visitorName: z.string(),
      foodType: z.string(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }

    const { visitorId, visitorName, foodType } = parsed.data;
    const food = foodTypes[foodType];
    if (!food) {
      return res.status(400).json({ error: "Invalid food type" });
    }

    const bond = await storage.getBond(visitorId);
    const now = Date.now();

    if (bond?.lastFeedTime && (now - bond.lastFeedTime) < FEED_COOLDOWN_MS) {
      const remaining = FEED_COOLDOWN_MS - (now - bond.lastFeedTime);
      return res.status(429).json({
        error: "Cooldown active",
        remainingMs: remaining,
        nextFeedAt: bond.lastFeedTime + FEED_COOLDOWN_MS,
      });
    }

    const mood = await storage.getCurrentMood();

    const oneDayMs = 24 * 60 * 60 * 1000;
    const lastFeed = bond?.lastFeedTime ?? 0;
    const isConsecutiveDay = (now - lastFeed) < (oneDayMs * 1.5) && (now - lastFeed) > oneDayMs * 0.5;
    const newStreak = isConsecutiveDay ? (bond?.feedStreak ?? 0) + 1 : 1;
    const bestStreak = Math.max(newStreak, bond?.feedStreakBest ?? 0);

    const currentScore = bond?.affinityScore ?? 0;
    const newScore = Math.min(100, currentScore + food.affinityBonus);

    await storage.addFeedEvent({
      visitorId,
      timestamp: now,
      foodType,
      moodBefore: mood?.moodId ?? "neutral",
      moodAfter: "fluffy",
    });

    const previousTotalFeeds = bond?.totalFeeds ?? 0;
    const newTotalFeeds = previousTotalFeeds + 1;
    const existingMilestones = bond?.milestones ?? [];

    const newlyUnlocked = FEED_MILESTONES.filter(
      m => newTotalFeeds >= m.threshold && !existingMilestones.includes(m.id)
    );

    const updatedMilestones = [...existingMilestones, ...newlyUnlocked.map(m => m.id)];

    const updatedBond = await storage.updateBond(visitorId, {
      visitorName,
      affinityScore: newScore,
      totalInteractions: (bond?.totalInteractions ?? 0) + 1,
      feedStreak: newStreak,
      feedStreakBest: bestStreak,
      lastFeedTime: now,
      totalFeeds: newTotalFeeds,
      milestones: updatedMilestones,
    });

    for (const milestone of newlyUnlocked) {
      if (milestone.triggersPost) {
        try {
          const postContent = `a soul has reached "${milestone.label}" status. ${visitorName} fed the familiar ${milestone.threshold} times. the void remembers devotion like this.`;
          await storage.addGeneratedPost({
            content: postContent,
            mood: "fluffy",
            category: "milestone",
            createdAt: now,
            published: false,
          });
        } catch (err) {
          console.error(`[feed] Error generating milestone post for ${milestone.id}:`, err);
        }
      }
    }

    return res.json({
      success: true,
      bond: updatedBond,
      feedStreak: newStreak,
      moodEffect: "fluffy",
      foodUsed: food,
      totalFeeds: newTotalFeeds,
      newMilestones: newlyUnlocked.map(m => ({ id: m.id, label: m.label, description: m.description, expression: m.expression })),
    });
  });

  app.get("/api/feed/status/:visitorId", async (req, res) => {
    const bond = await storage.getBond(req.params.visitorId);
    const now = Date.now();
    const canFeed = !bond?.lastFeedTime || (now - bond.lastFeedTime) >= FEED_COOLDOWN_MS;
    const remainingMs = bond?.lastFeedTime ? Math.max(0, FEED_COOLDOWN_MS - (now - bond.lastFeedTime)) : 0;

    return res.json({
      canFeed,
      remainingMs,
      feedStreak: bond?.feedStreak ?? 0,
      feedStreakBest: bond?.feedStreakBest ?? 0,
      lastFeedTime: bond?.lastFeedTime ?? null,
      totalFeeds: bond?.totalFeeds ?? 0,
      milestones: bond?.milestones ?? [],
    });
  });

  app.get("/api/feed/community", async (_req, res) => {
    const todayCount = await storage.getTodayFeedCount();
    return res.json({ todayCount, goal: 100 });
  });

  app.get("/api/private/messages/:visitorId", async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 50;
    const messages = await storage.getPrivateMessages(req.params.visitorId, Math.min(limit, 200));
    return res.json({ messages });
  });

  app.post("/api/private/messages", async (req, res) => {
    const schema = z.object({
      visitorId: z.string(),
      visitorName: z.string(),
      content: z.string().min(1).max(500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }

    const { visitorId, visitorName, content } = parsed.data;

    const userMsg = await storage.addMessage({
      sender: visitorName,
      content,
      timestamp: Date.now(),
      isAi: false,
      amount: null,
      sentiment: "neutral",
      isPrivate: true,
      visitorId,
    });

    const existing = await storage.getBond(visitorId);
    const currentScore = existing?.affinityScore ?? 0;
    await storage.updateBond(visitorId, {
      visitorName,
      affinityScore: Math.min(100, currentScore + 1),
      totalInteractions: (existing?.totalInteractions ?? 0) + 1,
    });

    const bond = await storage.getBond(visitorId);
    const mood = await storage.getCurrentMood();
    const tokenStats = await storage.getTokenStats();
    const metadata = getTokenMetadata();

    const replyPromise = generateProjectReply(content, {
      mood,
      bondLevel: bond?.title ?? "Stranger",
      tokenStats,
      metadata,
    });

    replyPromise.then((reply) => {
      setTimeout(async () => {
        await storage.addMessage({
          sender: "Void Cat",
          content: reply,
          timestamp: Date.now(),
          isAi: true,
          amount: null,
          sentiment: "neutral",
          isPrivate: true,
          visitorId,
        });
      }, 500 + Math.random() * 1000);
    }).catch((err) => {
      console.error("[private-chat] Reply generation failed:", err);
    });

    return res.json({ message: userMsg });
  });

  app.get("/api/thoughts", async (_req, res) => {
    const thoughts = getRecentThoughts();
    return res.json({ thoughts });
  });

  app.get("/api/status", async (_req, res) => {
    return res.json({
      pumpPortalActive: isPumpPortalActive(),
      dexScreenerActive: isLiveDataActive(),
      contractAddress: getContractAddress(),
      hasMetadata: !!getTokenMetadata(),
      ctResearchActive: isCTResearchActive(),
    });
  });

  app.get("/api/x/posts", async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const posts = await storage.getGeneratedPosts(Math.min(limit, 50));
    const todayCount = await storage.getTodayPostCount();
    return res.json({ posts, todayCount, maxPerDay: 12 });
  });

  app.post("/api/x/generate", async (_req, res) => {
    const categoryParam = (_req.body as any)?.category;
    const result = await generatePost(categoryParam);
    if (!result) {
      return res.status(429).json({ error: "Rate limited — wait 30 minutes between posts or daily limit reached (12/day)" });
    }
    return res.json({ post: result });
  });

  app.patch("/api/x/posts/:id/publish", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid post ID" });
    const post = await storage.markPostPublished(id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    return res.json({ post });
  });

  app.get("/api/ct/mentions", async (req, res) => {
    const mentions = getRecentMentions();
    const summary = getCTSummary();
    const fud = getCTFud();
    return res.json({ mentions, summary, fud, active: isCTResearchActive() });
  });

  app.post("/api/ct/search", async (req, res) => {
    const schema = z.object({ query: z.string().min(1).max(200) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    if (!isCTResearchActive()) {
      return res.status(503).json({ error: "CT Research not active. Set X_BEARER_TOKEN to enable." });
    }
    const results = await searchCT(parsed.data.query);
    return res.json({ results });
  });

  startDexScreenerPoller();
  startPumpPortalStream();
  startPumpfunApiPoller();
  startPumpfunChatPoller();
  startThoughtsGenerator();
  startContentGenerator();
  startCTResearchPoller();

  return httpServer;
}
