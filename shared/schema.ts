import { sql } from "drizzle-orm";
import { pgTable, text, varchar, real, integer, timestamp, boolean, jsonb, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  sender: text("sender").notNull(),
  content: text("content").notNull(),
  timestamp: real("timestamp").notNull(),
  isAi: boolean("is_ai").notNull().default(false),
  amount: text("amount"),
  sentiment: text("sentiment").notNull().default("neutral"),
  isPrivate: boolean("is_private").notNull().default(false),
  visitorId: text("visitor_id"),
  replyId: text("reply_id"),
});

export const userBonds = pgTable("user_bonds", {
  id: serial("id").primaryKey(),
  visitorId: text("visitor_id").notNull().unique(),
  visitorName: text("visitor_name").notNull(),
  affinityScore: integer("affinity_score").notNull().default(0),
  totalInteractions: integer("total_interactions").notNull().default(0),
  lastSeen: real("last_seen").notNull(),
  feedStreak: integer("feed_streak").notNull().default(0),
  feedStreakBest: integer("feed_streak_best").notNull().default(0),
  lastFeedTime: real("last_feed_time"),
  title: text("title").notNull().default("Stranger"),
  notes: text("notes").array().notNull().default(sql`'{}'::text[]`),
  milestones: text("milestones").array().notNull().default(sql`'{}'::text[]`),
  totalFeeds: integer("total_feeds").notNull().default(0),
});

export const feedEvents = pgTable("feed_events", {
  id: serial("id").primaryKey(),
  visitorId: text("visitor_id").notNull(),
  timestamp: real("timestamp").notNull(),
  foodType: text("food_type").notNull(),
  moodBefore: text("mood_before"),
  moodAfter: text("mood_after"),
});

export const insertUserBondSchema = createInsertSchema(userBonds).omit({ id: true });
export type InsertUserBond = z.infer<typeof insertUserBondSchema>;
export type UserBond = typeof userBonds.$inferSelect;

export const insertFeedEventSchema = createInsertSchema(feedEvents).omit({ id: true });
export type InsertFeedEvent = z.infer<typeof insertFeedEventSchema>;
export type FeedEvent = typeof feedEvents.$inferSelect;

export const moodStateSchema = z.object({
  moodId: z.string(),
  moodLabel: z.string(),
  expressionName: z.string(),
  intensity: z.number().min(0).max(1),
  reason: z.string(),
  modifierId: z.string().nullable(),
  modifierLabel: z.string().nullable(),
  accentColor: z.string(),
  glowColor: z.string(),
  timestamp: z.number(),
});

export type MoodStateDTO = z.infer<typeof moodStateSchema>;

export const moodHistorySchema = z.object({
  entries: z.array(moodStateSchema),
});

export type MoodHistoryDTO = z.infer<typeof moodHistorySchema>;

export const chatMessageSchema = z.object({
  id: z.union([z.string(), z.number()]),
  sender: z.string(),
  content: z.string(),
  timestamp: z.number(),
  isAi: z.boolean(),
  amount: z.string().nullable(),
  sentiment: z.enum(["positive", "negative", "neutral"]),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const insertChatMessageSchema = chatMessageSchema.omit({ id: true });
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export const tokenStatsSchema = z.object({
  price: z.number(),
  marketCap: z.number(),
  volume: z.number(),
  priceChange5m: z.number(),
  priceChange1h: z.number(),
  priceChange24h: z.number(),
  holders: z.number(),
  holdersChange: z.number(),
  buyRatio: z.number(),
  timestamp: z.number(),
});

export type TokenStats = z.infer<typeof tokenStatsSchema>;

export const bondTitles: { threshold: number; title: string }[] = [
  { threshold: 0, title: "Stranger" },
  { threshold: 10, title: "Acquaintance" },
  { threshold: 30, title: "Friend" },
  { threshold: 50, title: "Companion" },
  { threshold: 75, title: "Bonded" },
  { threshold: 90, title: "Soulbound" },
];

export function getTitleForAffinity(score: number): string {
  let result = "Stranger";
  for (const { threshold, title } of bondTitles) {
    if (score >= threshold) result = title;
  }
  return result;
}

export const FEED_COOLDOWN_MS = 4 * 60 * 60 * 1000;

export const FEED_MILESTONES = [
  { id: "first_bond", threshold: 5, label: "First Bond", description: "Fed the familiar 5 times", expression: "fluffy", triggersPost: false },
  { id: "devoted", threshold: 15, label: "Devoted", description: "Fed the familiar 15 times", expression: null, triggersPost: true },
  { id: "inner_circle", threshold: 30, label: "Inner Circle", description: "Fed the familiar 30 times", expression: null, triggersPost: false },
  { id: "void_touched", threshold: 50, label: "Void Touched", description: "Fed the familiar 50 times", expression: "eye_glow", triggersPost: true },
  { id: "eternal_bond", threshold: 100, label: "Eternal Bond", description: "Fed the familiar 100 times", expression: "fluffy", triggersPost: true },
] as const;

export type FeedMilestone = typeof FEED_MILESTONES[number];

export const foodTypes: Record<string, { label: string; emoji: string; affinityBonus: number }> = {
  fish: { label: "Fish", emoji: "🐟", affinityBonus: 3 },
  milk: { label: "Milk", emoji: "🥛", affinityBonus: 2 },
  void_essence: { label: "Void Essence", emoji: "🌑", affinityBonus: 5 },
  golden_treat: { label: "Golden Treat", emoji: "✨", affinityBonus: 4 },
};

export const generatedPosts = pgTable("generated_posts", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  mood: text("mood").notNull(),
  category: text("category").notNull(),
  createdAt: real("created_at").notNull(),
  published: boolean("published").notNull().default(false),
});

export const insertGeneratedPostSchema = createInsertSchema(generatedPosts).omit({ id: true });
export type InsertGeneratedPost = z.infer<typeof insertGeneratedPostSchema>;
export type GeneratedPost = typeof generatedPosts.$inferSelect;

export const POST_CATEGORIES = ["market_commentary", "vibe_check", "community_shoutout", "milestone", "mood_update"] as const;
export type PostCategory = typeof POST_CATEGORIES[number];
