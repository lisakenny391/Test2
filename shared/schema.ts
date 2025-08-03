import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, numeric, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const wallets = pgTable("wallets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  address: text("address").notNull().unique(),
  encryptedPrivateKey: text("encrypted_private_key").notNull(),
  name: text("name").notNull(), // "Wallet A" or "Wallet B"
  network: text("network").notNull().default("monad"), // "monad" or "somnia"
  chainId: numeric("chain_id", { precision: 10, scale: 0 }).notNull().default("10143"), // 10143 for Monad, 50312 for Somnia
  balance: numeric("balance", { precision: 18, scale: 8 }).default("0"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromAddress: text("from_address").notNull(),
  toAddress: text("to_address").notNull(),
  amount: numeric("amount", { precision: 18, scale: 8 }).notNull(),
  network: text("network").notNull().default("monad"), // "monad" or "somnia"
  chainId: numeric("chain_id", { precision: 10, scale: 0 }).notNull().default("10143"),
  transactionHash: text("transaction_hash"),
  status: text("status").notNull(), // "pending", "success", "failed"
  direction: text("direction").notNull(), // "A_TO_B", "B_TO_A"
  isAutomatic: boolean("is_automatic").default(false),
  errorMessage: text("error_message"),
  gasUsed: numeric("gas_used", { precision: 18, scale: 0 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const transferConfig = pgTable("transfer_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  transferAmount: numeric("transfer_amount", { precision: 18, scale: 8 }).notNull(),
  intervalSeconds: numeric("interval_seconds", { precision: 10, scale: 0 }).notNull(),
  network: text("network").notNull().default("monad"), // "monad" or "somnia"
  isAutoTransferEnabled: boolean("is_auto_transfer_enabled").default(false),
  nextTransferDirection: text("next_transfer_direction").notNull(), // "A_TO_B", "B_TO_A"
  lastTransferAt: timestamp("last_transfer_at"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const systemLogs = pgTable("system_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  level: text("level").notNull(), // "info", "warning", "error", "success"
  message: text("message").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWalletSchema = createInsertSchema(wallets).omit({
  id: true,
  createdAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
});

export const insertTransferConfigSchema = createInsertSchema(transferConfig).omit({
  id: true,
  updatedAt: true,
});

export const insertSystemLogSchema = createInsertSchema(systemLogs).omit({
  id: true,
  createdAt: true,
});

export type Wallet = typeof wallets.$inferSelect;
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type TransferConfig = typeof transferConfig.$inferSelect;
export type InsertTransferConfig = z.infer<typeof insertTransferConfigSchema>;
export type SystemLog = typeof systemLogs.$inferSelect;
export type InsertSystemLog = z.infer<typeof insertSystemLogSchema>;
