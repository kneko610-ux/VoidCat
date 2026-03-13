import { type User, type InsertUser, type MoodStateDTO, type ChatMessage, type InsertChatMessage, type TokenStats, type UserBond, type InsertUserBond, type InsertFeedEvent, type FeedEvent, type GeneratedPost, type InsertGeneratedPost, getTitleForAffinity } from "@shared/schema";
import { users, chatMessages, userBonds, feedEvents, generatedPosts } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, sql, and, isNull, isNotNull, inArray } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getCurrentMood(): Promise<MoodStateDTO | null>;
  setCurrentMood(mood: MoodStateDTO): Promise<void>;
  getMoodHistory(limit?: number): Promise<MoodStateDTO[]>;
  getMessages(limit?: number, filter?: "all" | "chat" | "trades"): Promise<ChatMessage[]>;
  getPrivateMessages(visitorId: string, limit?: number): Promise<ChatMessage[]>;
  addMessage(msg: InsertChatMessage & { isPrivate?: boolean; visitorId?: string; replyId?: string }): Promise<ChatMessage>;
  getExistingReplyIds(replyIds: string[]): Promise<Set<string>>;
  getMessageCount(): Promise<number>;
  getTokenStats(): Promise<TokenStats | null>;
  setTokenStats(stats: TokenStats): Promise<void>;
  getBond(visitorId: string): Promise<UserBond | null>;
  updateBond(visitorId: string, data: Partial<InsertUserBond>): Promise<UserBond>;
  getTopBonds(limit?: number): Promise<UserBond[]>;
  addFeedEvent(event: InsertFeedEvent): Promise<FeedEvent>;
  getFeedEvents(visitorId: string, limit?: number): Promise<FeedEvent[]>;
  getTodayFeedCount(): Promise<number>;
  addGeneratedPost(post: InsertGeneratedPost): Promise<GeneratedPost>;
  getGeneratedPosts(limit?: number): Promise<GeneratedPost[]>;
  markPostPublished(id: number): Promise<GeneratedPost | null>;
  getTodayPostCount(): Promise<number>;
  clearMessages(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  private currentMood: MoodStateDTO | null = null;
  private moodHistory: MoodStateDTO[] = [];
  private tokenStats: TokenStats | null = null;

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getCurrentMood(): Promise<MoodStateDTO | null> {
    return this.currentMood;
  }

  async setCurrentMood(mood: MoodStateDTO): Promise<void> {
    this.currentMood = mood;
    this.moodHistory.push(mood);
    if (this.moodHistory.length > 100) {
      this.moodHistory = this.moodHistory.slice(-100);
    }
  }

  async getMoodHistory(limit = 20): Promise<MoodStateDTO[]> {
    return this.moodHistory.slice(-limit);
  }

  async getMessages(limit = 50, filter: "all" | "chat" | "trades" = "all"): Promise<ChatMessage[]> {
    const conditions = [eq(chatMessages.isPrivate, false)];

    if (filter === "chat") {
      conditions.push(isNull(chatMessages.amount));
      conditions.push(eq(chatMessages.isAi, false));
    } else if (filter === "trades") {
      conditions.push(isNotNull(chatMessages.amount));
    }

    const rows = await db.select().from(chatMessages)
      .where(and(...conditions))
      .orderBy(desc(chatMessages.id))
      .limit(limit);

    return rows.reverse().map(r => ({
      id: r.id,
      sender: r.sender,
      content: r.content,
      timestamp: r.timestamp,
      isAi: r.isAi,
      amount: r.amount,
      sentiment: r.sentiment as "positive" | "negative" | "neutral",
    }));
  }

  async getPrivateMessages(visitorId: string, limit = 50): Promise<ChatMessage[]> {
    const rows = await db.select().from(chatMessages)
      .where(and(eq(chatMessages.isPrivate, true), eq(chatMessages.visitorId, visitorId)))
      .orderBy(desc(chatMessages.id))
      .limit(limit);

    return rows.reverse().map(r => ({
      id: r.id,
      sender: r.sender,
      content: r.content,
      timestamp: r.timestamp,
      isAi: r.isAi,
      amount: r.amount,
      sentiment: r.sentiment as "positive" | "negative" | "neutral",
    }));
  }

  async addMessage(msg: InsertChatMessage & { isPrivate?: boolean; visitorId?: string; replyId?: string }): Promise<ChatMessage> {
    const [row] = await db.insert(chatMessages).values({
      sender: msg.sender,
      content: msg.content,
      timestamp: msg.timestamp,
      isAi: msg.isAi,
      amount: msg.amount,
      sentiment: msg.sentiment,
      isPrivate: msg.isPrivate ?? false,
      visitorId: msg.visitorId ?? null,
      replyId: msg.replyId ?? null,
    }).returning();

    return {
      id: row.id,
      sender: row.sender,
      content: row.content,
      timestamp: row.timestamp,
      isAi: row.isAi,
      amount: row.amount,
      sentiment: row.sentiment as "positive" | "negative" | "neutral",
    };
  }

  async getExistingReplyIds(replyIds: string[]): Promise<Set<string>> {
    if (replyIds.length === 0) return new Set();
    const rows = await db.select({ replyId: chatMessages.replyId })
      .from(chatMessages)
      .where(inArray(chatMessages.replyId, replyIds));
    return new Set(rows.map(r => r.replyId).filter(Boolean) as string[]);
  }

  async getMessageCount(): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(chatMessages)
      .where(eq(chatMessages.isPrivate, false));
    return Number(result.count);
  }

  async getTokenStats(): Promise<TokenStats | null> {
    return this.tokenStats;
  }

  async setTokenStats(stats: TokenStats): Promise<void> {
    this.tokenStats = stats;
  }

  async getBond(visitorId: string): Promise<UserBond | null> {
    const [bond] = await db.select().from(userBonds).where(eq(userBonds.visitorId, visitorId));
    return bond ?? null;
  }

  async updateBond(visitorId: string, data: Partial<InsertUserBond>): Promise<UserBond> {
    const existing = await this.getBond(visitorId);

    if (existing) {
      const newScore = Math.min(100, (data.affinityScore !== undefined ? data.affinityScore : existing.affinityScore));
      const newTitle = getTitleForAffinity(newScore);
      const updateFields: Record<string, any> = {
        affinityScore: newScore,
        title: newTitle,
        lastSeen: Date.now(),
      };
      if (data.visitorName !== undefined) updateFields.visitorName = data.visitorName;
      if (data.totalInteractions !== undefined) updateFields.totalInteractions = data.totalInteractions;
      if (data.feedStreak !== undefined) updateFields.feedStreak = data.feedStreak;
      if (data.feedStreakBest !== undefined) updateFields.feedStreakBest = data.feedStreakBest;
      if (data.lastFeedTime !== undefined) updateFields.lastFeedTime = data.lastFeedTime;
      if (data.notes !== undefined) updateFields.notes = data.notes;
      if (data.milestones !== undefined) updateFields.milestones = data.milestones;
      if (data.totalFeeds !== undefined) updateFields.totalFeeds = data.totalFeeds;

      const [updated] = await db.update(userBonds)
        .set(updateFields)
        .where(eq(userBonds.visitorId, visitorId))
        .returning();
      return updated;
    }

    const score = Math.min(100, data.affinityScore ?? 0);
    const [created] = await db.insert(userBonds).values({
      visitorId,
      visitorName: data.visitorName ?? "Anonymous",
      affinityScore: score,
      totalInteractions: data.totalInteractions ?? 0,
      lastSeen: Date.now(),
      feedStreak: data.feedStreak ?? 0,
      feedStreakBest: data.feedStreakBest ?? 0,
      lastFeedTime: data.lastFeedTime ?? null,
      title: getTitleForAffinity(score),
      notes: data.notes ?? [],
      milestones: data.milestones ?? [],
      totalFeeds: data.totalFeeds ?? 0,
    }).returning();
    return created;
  }

  async getTopBonds(limit = 10): Promise<UserBond[]> {
    return db.select().from(userBonds)
      .orderBy(desc(userBonds.affinityScore))
      .limit(limit);
  }

  async addFeedEvent(event: InsertFeedEvent): Promise<FeedEvent> {
    const [row] = await db.insert(feedEvents).values(event).returning();
    return row;
  }

  async getFeedEvents(visitorId: string, limit = 10): Promise<FeedEvent[]> {
    return db.select().from(feedEvents)
      .where(eq(feedEvents.visitorId, visitorId))
      .orderBy(desc(feedEvents.id))
      .limit(limit);
  }

  async getTodayFeedCount(): Promise<number> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(feedEvents)
      .where(sql`${feedEvents.timestamp} >= ${todayStart.getTime()}`);
    return Number(result.count);
  }

  async addGeneratedPost(post: InsertGeneratedPost): Promise<GeneratedPost> {
    const [row] = await db.insert(generatedPosts).values(post).returning();
    return row;
  }

  async getGeneratedPosts(limit = 20): Promise<GeneratedPost[]> {
    return db.select().from(generatedPosts)
      .orderBy(desc(generatedPosts.id))
      .limit(limit);
  }

  async markPostPublished(id: number): Promise<GeneratedPost | null> {
    const [row] = await db.update(generatedPosts)
      .set({ published: true })
      .where(eq(generatedPosts.id, id))
      .returning();
    return row ?? null;
  }

  async getTodayPostCount(): Promise<number> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(generatedPosts)
      .where(sql`${generatedPosts.createdAt} >= ${todayStart.getTime()}`);
    return Number(result.count);
  }
  async clearMessages(): Promise<void> {
    await db.delete(chatMessages);
  }
}

export const storage = new DatabaseStorage();
